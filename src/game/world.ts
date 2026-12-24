import { squadRules, type SquadRules } from '../data/rules.ts'
import type { MapDef, UnitDef, WeaponDef } from '../data/types.ts'
import { finishPassing, lookAhead, mayAdvance, onMap } from './spacing.ts'
import { chooseTargets, isAhead, isThreat } from './targets.ts'
import { claimWalls, coverShare, createWalls, freeWalls, goalOf, isRushing, meetFaceToFace, settle, TINY, type Wall } from './walls.ts'

// Game rules only. Nothing in this folder may draw or read the screen.

/** 1 moves right, -1 moves left. Soldiers moving opposite ways are enemies. */
export type Direction = 1 | -1

/**
 * walking: heading for the end of the lane.
 * fighting: his squad has stopped to fight. He raises his weapon, then fires.
 * lowering: it is clear again. He lowers his weapon before walking on.
 * standing: nobody to fight and no room to walk, such as at the end of the lane.
 */
export type SoldierState = 'walking' | 'fighting' | 'lowering' | 'standing'

export interface Soldier {
  id: number
  unit: UnitDef
  squad: Squad
  /** Place in the squad when it entered, 0 for the front man. */
  rank: number
  lane: number
  direction: Direction
  x: number
  state: SoldierState
  health: number
  /** 0 weapon lowered, 1 level and ready to fire. */
  raised: number
  /** 0 on his feet, 1 down on one knee. */
  kneel: number
  /** Shots left before he has to reload. */
  rounds: number
  /** How far through a reload he is, from 0 to 1. */
  reload?: number
  /** Seconds until he can fire again. */
  cooldown: number
  target?: Soldier
  /** Stepping forward with his weapon up, so he holds his fire. */
  stepping: boolean
  /** Holding his weapon up with nobody to shoot yet. */
  idle: boolean
}

/** Soldiers sent in together. They stop and move on as one. */
export interface Squad {
  lane: number
  direction: Direction
  /** From the front man to the last when everybody was alive. */
  length: number
  /** Living men, front to back. */
  men: Soldier[]
  /** Stopped to fight. */
  halted: boolean
  /** Still coming onto the map. Nobody can shoot him until he could shoot back. */
  entering: boolean
  /** The wall it holds. It may still be walking into place behind it. */
  wall?: Wall
  /** In place on its wall, or waiting behind a friend's. */
  settled: boolean
  /** Told to advance, and not on a wall since. */
  ordered: boolean
  /** The wall it was told to leave, so it does not take the same one again. */
  leaving?: Wall
  /** The wall it touched in the same moment as an enemy squad. It can only stay and fight for it. */
  contesting?: Wall
  /** The furthest its front man has ever been, measured in his direction. */
  reached: number
  /** Seconds it has stood with weapons down and nowhere to walk. */
  stoodFor: number
  /** How far it has edged forward with weapons up without a break. */
  edged: number
  /** Enemy squads it has been face to face with. Cover does nothing between them. */
  faced: Set<Squad>
  /** Where the front man is heading on his way past a friendly squad, measured in his direction. */
  passingTo?: number
}

/** Things that happened in the rules, for the drawing to show. */
export type GameEvent =
  | { type: 'shot'; soldier: Soldier }
  /** fatal is only true for the one hit that kills him. */
  | { type: 'hit'; soldier: Soldier; fatal: boolean }
  | { type: 'died'; soldier: Soldier; headshot: boolean }

export interface World {
  map: MapDef
  rules: SquadRules
  walls: Wall[]
  squads: Squad[]
  /** Living soldiers only. */
  soldiers: Soldier[]
  /** Everything since takeEvents was last called, oldest first. */
  events: GameEvent[]
  nextId: number
  /** Returns 0 up to 1, like Math.random. Tests pass their own. */
  random: () => number
}

export function createWorld(
  map: MapDef,
  random: () => number = Math.random,
  rules: SquadRules = squadRules,
): World {
  return { map, rules, walls: createWalls(map), squads: [], soldiers: [], events: [], nextId: 1, random }
}

/**
 * Adds one squad where its side enters, front man first and the rest behind him.
 * If friends are standing there it starts further back and waits for room.
 */
export function addSquad(world: World, unit: UnitDef, lane: number, direction: Direction): Squad {
  const { map, rules } = world
  if (!map.lanes[lane]) throw new Error(`Map ${map.id} has no lane ${lane}`)
  let front = sideOf(map, direction).enter
  for (const { x } of world.soldiers.filter((man) => man.lane === lane && man.direction === direction)) {
    const behind = x - direction * rules.gap
    if ((behind - front) * direction < 0) front = behind
  }
  const squad: Squad = {
    lane, direction, length: (unit.squadSize - 1) * rules.gap, men: [],
    halted: false, entering: true, settled: false, ordered: false, reached: -Infinity, stoodFor: 0, edged: 0, faced: new Set(),
  }
  for (let rank = 0; rank < unit.squadSize; rank++) {
    squad.men.push({
      id: world.nextId++,
      unit,
      squad,
      rank,
      lane,
      direction,
      x: front - direction * rules.gap * rank,
      state: 'walking',
      health: unit.health,
      raised: 0,
      kneel: 0,
      rounds: firstRounds(unit.weapon, world.random),
      cooldown: 0,
      stepping: false,
      idle: false,
    })
  }
  world.squads.push(squad)
  world.soldiers.push(...squad.men)
  return squad
}

const firstRounds = ({ magazine, firstMagazine }: WeaponDef, random: () => number): number =>
  firstMagazine + Math.floor(random() * (magazine - firstMagazine + 1))

const sideOf = (map: MapDef, direction: Direction) => (direction === 1 ? map.player : map.enemy)

/** Hands over the events so far and starts a new list. */
export function takeEvents(world: World): GameEvent[] {
  const events = world.events
  world.events = []
  return events
}

interface Shot {
  shooter: Soldier
  target: Soldier
}

/**
 * Moves the whole world forward by dt seconds. Every squad decides and picks targets before
 * anyone moves, and all shots land before anyone is removed, so list order never decides a fight.
 */
export function stepWorld(world: World, dt: number): void {
  claimWalls(world)
  meetFaceToFace(world)
  for (const squad of world.squads) {
    squad.reached = Math.max(squad.reached, squad.men[0].x * squad.direction)
    finishPassing(world, squad)
    settle(world, squad)
  }
  const halts = world.squads.map((squad) => shouldHalt(world, squad, dt))
  world.squads.forEach((squad, index) => {
    squad.halted = halts[index]
    if (squad.entering) squad.entering = !hasEntered(world, squad)
  })
  for (const squad of world.squads) chooseTargets(world, squad)
  const moving = world.squads.map((squad) => !squad.halted || stepsUp(world, squad))
  const advancing = world.squads.map((squad, index) => moving[index] && mayAdvance(world, squad, dt))
  const shots: Shot[] = []
  world.squads.forEach((squad, index) => {
    squad.men.forEach((man, place) => {
      man.cooldown = Math.max(0, man.cooldown - dt)
      if (man.reload !== undefined) keepReloading(man, dt)
      const room = moving[index] ? roomAhead(world, squad, place, advancing[index]) : 0
      if (!squad.halted) advance(man, room, world.rules, dt)
      else if (fight(man, room, place < world.rules.kneelers && !advancing[index], world, dt) && man.target) shots.push({ shooter: man, target: man.target })
    })
    const [front] = squad.men
    squad.stoodFor = front.state === 'standing' ? squad.stoodFor + dt : 0
    if (!front.stepping) squad.edged = 0
    else if (front.kneel === 0) squad.edged += front.unit.walkSpeed * dt
  })
  const headshots = new Set<Soldier>()
  for (const shot of shots) if (land(world, shot) === 'headshot') headshots.add(shot.target)
  removeDead(world, headshots)
}

/**
 * A squad stops once its front man has an enemy in range, and stays while any of its men can
 * reach one. It first walks fully onto the map and clear of friends, so nobody fights unseen
 * or inside someone else. A squad in place at a wall fights whenever any man can reach someone.
 * One heading for a wall or under orders fights only when it cannot go on.
 */
function shouldHalt(world: World, squad: Squad, dt: number): boolean {
  const { rules, soldiers } = world
  const anyReach = () =>
    squad.men.some((man) => soldiers.some((other) => isThreat(world, man, other, rules.extraReach)))
  const rushing = isRushing(world, squad)
  if (squad.halted) {
    if (!anyReach()) return false
    if (!rushing || isFacing(squad)) return true
    if (squad.edged >= rules.moveOnRoom) return false
    const ahead = lookAhead(world, squad, rules.moveOnRoom)
    return ahead === 'blocked' || ahead === 'wait'
  }
  if (squad.passingTo !== undefined || !squad.men.every((man) => onMap(world, man))) return false
  if (squad.settled) return anyReach()
  if (rushing) {
    const ahead = lookAhead(world, squad, squad.men[0].unit.walkSpeed * dt)
    // A friend on the move is soon out of the way, so it only fights if he is not.
    if (ahead !== 'blocked' && !(ahead === 'wait' && squad.stoodFor >= rules.patience)) return false
  }
  const [front] = squad.men
  return soldiers.some((other) => isThreat(world, front, other, 0))
}

/** Whether it is still up against an enemy squad it met face to face. */
export const isFacing = ({ faced }: Squad): boolean => [...faced].some((other) => other.men.length > 0)

/** Whether a squad that has stopped to fight should still edge forward, weapons up. Never off a wall. */
function stepsUp(world: World, squad: Squad): boolean {
  if (squad.settled) return false
  return isLeftOut(squad) || (isRushing(world, squad) && !isFacing(squad))
}

/** A squad is in once all its men are on the map and it can fight back, with its weapons up if it has to. */
function hasEntered(world: World, squad: Squad): boolean {
  if (squad.passingTo !== undefined || !squad.men.every((man) => onMap(world, man))) return false
  return !squad.halted || squad.men[0].raised === 1
}

/** Whether a man has nobody in reach, but would if the squad stepped closer to those his squadmates are shooting at. */
function isLeftOut({ men }: Squad): boolean {
  return men.some((man) => !man.target && men.some((mate) => mate.target && isAhead(man, mate.target)))
}

/** How far a man can walk before he reaches his stopping point or the man in front of him. */
function roomAhead(world: World, squad: Squad, place: number, advancing: boolean): number {
  const man = squad.men[place]
  let limit: number
  if (place > 0) limit = squad.men[place - 1].x - squad.direction * world.rules.gap
  else if (advancing) limit = goalOf(world, squad) * squad.direction
  else return 0
  const room = (limit - man.x) * squad.direction
  return room > TINY ? room : 0
}

/** He carries on whatever his squad does, on the move too. */
function keepReloading(soldier: Soldier, dt: number): void {
  const { reloadTime, magazine } = soldier.unit.weapon
  soldier.reload = soldier.reload! + dt / reloadTime
  if (soldier.reload < 1) return
  soldier.reload = undefined
  soldier.rounds = magazine
}

/** Goes down on one knee or gets up. */
function bend(soldier: Soldier, down: boolean, { kneelTime }: SquadRules, dt: number): void {
  soldier.kneel = Math.min(1, Math.max(0, soldier.kneel + (down ? dt : -dt) / kneelTime))
}

/**
 * Raises the weapon and holds it up. Down says whether he should kneel. If there is room he gets
 * up and steps forward. Returns true when he fires at his target.
 */
function fight(soldier: Soldier, room: number, down: boolean, world: World, dt: number): boolean {
  const { weapon } = soldier.unit
  if (soldier.state !== 'fighting') {
    soldier.state = 'fighting'
    // A small random wait, so two soldiers who meet do not fire in sync.
    const ready = (1 - soldier.raised) * weapon.raiseTime + world.random() * weapon.intervalSpread
    soldier.cooldown = Math.max(soldier.cooldown, ready)
  }
  // The same wait when somebody turns up in front of raised weapons, so they do not all fire at once.
  if (soldier.idle && soldier.target) {
    soldier.cooldown = Math.max(soldier.cooldown, world.random() * weapon.intervalSpread)
  }
  soldier.idle = !soldier.target
  soldier.raised = Math.min(1, soldier.raised + dt / weapon.raiseTime)
  soldier.stepping = room > 0
  bend(soldier, down && soldier.unit.kneels && room === 0, world.rules, dt)
  if (room > 0 && soldier.kneel === 0) walk(soldier, room, dt)
  if (soldier.stepping || !soldier.target || soldier.raised < 1 || soldier.cooldown > 0) return false
  if (soldier.reload !== undefined) return false
  soldier.cooldown = weapon.interval + (world.random() * 2 - 1) * weapon.intervalSpread
  soldier.rounds--
  if (soldier.rounds <= 0) soldier.reload = 0
  return true
}

/** Lowers the weapon if it is up and gets off his knee, then walks on as far as there is room. */
function advance(soldier: Soldier, room: number, rules: SquadRules, dt: number): void {
  soldier.stepping = false
  if (soldier.state === 'fighting') soldier.state = 'lowering'
  soldier.raised = Math.max(0, soldier.raised - dt / soldier.unit.weapon.raiseTime)
  bend(soldier, false, rules, dt)
  if (soldier.state === 'lowering' && (soldier.raised > 0 || soldier.kneel > 0)) return

  soldier.state = room > 0 ? 'walking' : 'standing'
  walk(soldier, room, dt)
}

function walk(soldier: Soldier, room: number, dt: number): void {
  soldier.x += soldier.direction * Math.min(room, soldier.unit.walkSpeed * dt)
}

/** Works out one shot. Says so if it killed with a headshot. */
function land(world: World, { shooter, target }: Shot): 'headshot' | undefined {
  const { weapon } = shooter.unit
  world.events.push({ type: 'shot', soldier: shooter })
  const accuracy = shooter.lane === target.lane ? 1 : world.rules.neighborAccuracy
  const steady = shooter.kneel === 1 ? world.rules.kneelAccuracy : 1
  if (world.random() >= weapon.hitChance * steady * accuracy * coverShare(world, shooter, target)) return
  const wasAlive = target.health > 0
  const headshot = wasAlive && world.random() < weapon.headshotChance
  const damage = weapon.damageMin + world.random() * (weapon.damageMax - weapon.damageMin)
  target.health = headshot ? 0 : target.health - damage
  world.events.push({ type: 'hit', soldier: target, fatal: wasAlive && target.health <= 0 })
  return headshot ? 'headshot' : undefined
}

function removeDead(world: World, headshots: ReadonlySet<Soldier>): void {
  const dead = world.soldiers.filter((soldier) => soldier.health <= 0)
  if (dead.length === 0) return
  for (const soldier of dead) world.events.push({ type: 'died', soldier, headshot: headshots.has(soldier) })
  const alive = (soldier: Soldier) => soldier.health > 0
  world.soldiers = world.soldiers.filter(alive)
  for (const squad of world.squads) squad.men = squad.men.filter(alive)
  world.squads = world.squads.filter((squad) => squad.men.length > 0)
  freeWalls(world)
}
