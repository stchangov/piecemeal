import { squadRules, type SquadRules } from '../data/rules.ts'
import type { BurstDef, MapDef, UnitDef, WeaponDef } from '../data/types.ts'
import { chooseShift, climbing, closeUp, kneelsInLine, nextClimb, resetClimb, rowOf, slotFor, stepShift, TINY, type Shift } from './line.ts'
import { brake, brakeRoom, canBrake, chooseGait, isStopping, isTooSudden, leadSpeed, speedOf } from './pace.ts'
import { finishPassing, lookAhead, mayAdvance, nextStep, onMap } from './spacing.ts'
import { canFire, createCrew, handOver, isGunner, kneelsAtWeapon, liesDown, reloadTimeOf, stepCrew, type Crew } from './crew.ts'
import { breakThrough, stepThrough } from './breakthrough.ts'
import { seesGrenade, stepGrenades, type Grenade, type Throwing } from './grenades.ts'
import { fillGaps, isMixed } from './gaps.ts'
import { fireOnTheMove, marchTarget } from './marching.ts'
import { aimUnderFire, createSuppression, press, stepSuppression, type Suppression } from './suppression.ts'
import { chooseTargets, isAhead, isThreat, reachIn } from './targets.ts'
import { claimWalls, coverShare, createWalls, freeWalls, frontOf, goalOf, isRushing, keepsBack, meetFaceToFace, settle, stepsBackTo, type Wall } from './walls.ts'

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
  /** Where he is across the lane, down the screen from its line. */
  across: number
  /** Set while he walks to another place across the lane. */
  shift?: Shift
  /** His place in the line behind his squad's wall. The first is the middle. */
  place?: number
  /** Whether he has got there. From then on he is in cover. */
  inLine: boolean
  /** On his way to an empty place in the line of another squad than he came with. */
  filling: boolean
  /** How far past the middle of the wall he was when his squad left it. Below 0 is behind it. */
  climbsFrom?: number
  /** Seconds until it is his turn to climb over the wall. */
  setOff: number
  /** How fast he is moving along the lane. Only jogging men brake, so for the others it says little. */
  speed: number
  /** Jogging, not walking. */
  jogs: boolean
  /** Braking to a stop from a jog. */
  stopping: boolean
  /** How fast he is walking as a share of his full speed. He gets going slowly when he leaves a wall. */
  pace: number
  /** Not yet back in the row behind the man in front of him after leaving a wall. */
  fallingIn: boolean
  state: SoldierState
  health: number
  /** 0 weapon lowered, 1 level and ready to fire. */
  raised: number
  /** 0 on his feet, 1 down on one knee. */
  kneel: number
  /** 0 on his feet, 1 lying down. Only for the gunner of a team. */
  prone: number
  /** Shots left before he has to reload. */
  rounds: number
  /** Shots left in the burst he is firing. 0 between bursts. */
  burst: number
  /** How far through a reload he is, from 0 to 1. */
  reload?: number
  /** Seconds until he can fire again. */
  cooldown: number
  /** Seconds he is still shaken by a blast. He does not fire or go on reloading until then. */
  shaken: number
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
  /** Living men, front to back when they walk in a row. */
  men: Soldier[]
  /** How many it had when it came in. It never gets more than that. */
  size: number
  /** Stopped to fight. */
  halted: boolean
  suppression: Suppression
  /** Set if it works a heavy weapon together. */
  crew?: Crew
  /** Still coming onto the map. Nobody can shoot him until he could shoot back. */
  entering: boolean
  /** The wall it holds. It may still be walking into place behind it. */
  wall?: Wall
  /** In place on its wall, or waiting behind a friend's. */
  settled: boolean
  /** Waits behind friends for an order. Stays so while it moves up in the queue. */
  queued: boolean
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
  /** Seconds until one of its men can throw a grenade, and the man who is throwing one now. */
  untilGrenade: number
  throwing?: Throwing
}

/** Things that happened in the rules, for the drawing to show. */
export type GameEvent =
  /** Who was shot at, and whether it hit him. */
  | { type: 'shot'; soldier: Soldier; target: Soldier; hit: boolean }
  /** fatal is only true for the one hit that kills him. */
  | { type: 'hit'; soldier: Soldier; fatal: boolean }
  | { type: 'died'; soldier: Soldier; headshot: boolean; blast?: Grenade }
  /** A grenade the soldier threw has gone off. Comes before the deaths it causes. */
  | { type: 'blast'; soldier: Soldier; grenade: Grenade }
  /** A squad got to the far end of its lane and is out of the battle. The soldier is its front man. */
  | { type: 'left'; squad: Squad; soldier: Soldier }

export interface World {
  map: MapDef
  rules: SquadRules
  walls: Wall[]
  squads: Squad[]
  /** Living soldiers only. */
  soldiers: Soldier[]
  /** Squads that have broken through and only jog off the map. None of their men are among the soldiers. */
  through: Squad[]
  /** In the air or on the ground. */
  grenades: Grenade[]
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
  return { map, rules, walls: createWalls(map), squads: [], soldiers: [], through: [], grenades: [], events: [], nextId: 1, random }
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
    lane, direction, men: [], size: unit.squadSize, suppression: createSuppression(),
    halted: false, entering: true, settled: false, queued: false, ordered: false, reached: -Infinity, stoodFor: 0, edged: 0, faced: new Set(), untilGrenade: 0,
  }
  for (let rank = 0; rank < unit.squadSize; rank++) {
    const id = world.nextId++
    squad.men.push({
      id,
      unit,
      squad,
      rank,
      lane,
      direction,
      x: front - direction * rules.gap * rank,
      across: rowOf({ rank, id, unit }),
      inLine: false,
      filling: false,
      setOff: 0,
      speed: unit.jogSpeed,
      jogs: true,
      stopping: false,
      pace: 1,
      fallingIn: false,
      state: 'walking',
      health: unit.health,
      raised: 0,
      kneel: 0,
      prone: 0,
      rounds: firstRounds(unit.weapon, world.random),
      burst: 0,
      cooldown: 0,
      shaken: 0,
      stepping: false,
      idle: false,
    })
  }
  squad.crew = createCrew(squad)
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

export interface Shot {
  shooter: Soldier
  target: Soldier
  /** Fired on the move. */
  marching?: boolean
}

/**
 * Moves the whole world forward by dt seconds. Every squad decides and picks targets before
 * anyone moves, and all shots land before anyone is removed, so list order never decides a fight.
 */
export function stepWorld(world: World, dt: number): void {
  stepSuppression(world, dt)
  claimWalls(world)
  meetFaceToFace(world)
  for (const squad of world.squads) {
    squad.reached = Math.max(squad.reached, frontOf(squad))
    finishPassing(world, squad)
    settle(world, squad)
  }
  fillGaps(world)
  const halts = world.squads.map((squad) => shouldHalt(world, squad, dt))
  world.squads.forEach((squad, index) => {
    squad.halted = halts[index]
    if (squad.entering) squad.entering = !hasEntered(world, squad)
  })
  for (const squad of world.squads) {
    chooseTargets(world, squad)
    chooseGait(world, squad)
  }
  const moving = world.squads.map((squad) => !squad.halted || stepsUp(world, squad))
  const speeds = world.squads.map((squad) => leadSpeed(world, squad, (squad.passingTo !== undefined || squad.entering) && seesEnemy(world, squad), dt))
  const advancing = world.squads.map((squad, index) => moving[index] && mayAdvance(world, squad, speeds[index] * dt))
  const staysBack = world.squads.map((squad) => keepsBack(world, squad))
  const backTo = world.squads.map((squad) => stepsBackTo(world, squad))
  const queueBrakes = world.squads.map((squad, index) =>
    world.rules.squadsPerWall > 0 && backTo[index] !== undefined && squad.men.some((man) => man.jogs && man.speed > 0),
  )
  const shots: Shot[] = []
  world.squads.forEach((squad, index) => {
    squad.men.forEach((man, place) => {
      man.cooldown = Math.max(0, man.cooldown - dt)
      man.shaken = Math.max(0, man.shaken - dt)
      if (man.reload !== undefined && man.shaken === 0) keepReloading(man, dt)
      if (seesGrenade(world, man)) return
      chooseShift(world, man, !advancing[index])
      const climb = climbing(world, man)
      const lining = isLining(man, advancing[index]) && !staysBack[index]
      let room = 0
      if (lining) room = slotFor(world, squad.wall!, man) - man.x * man.direction
      else if (backTo[index] !== undefined) {
        if (!queueBrakes[index]) {
          const behind = squad.men[place + 1]
          const clear = world.rules.squadsPerWall > 0 && behind ? Math.max(0, (man.x - behind.x) * man.direction - world.rules.gap) : Infinity
          room = Math.max(-clear, Math.min(0, backTo[index] - place * world.rules.gap - man.x * man.direction))
        }
      }
      else if (moving[index]) room = roomAhead(world, squad, place, advancing[index], dt)
      // He gets down from a wall even if there is no room for him in the row yet.
      if (climb) room = Math.max(climb.left, room)
      if (Math.abs(room) < TINY) room = 0
      // On top of a wall, or still on the way to his place behind one, he walks on whatever the others do.
      const advances = !squad.halted || climb || (lining && !man.inLine)
      // Stationary assault troops can use weak fire when nobody is in normal range.
      const stationary = room === 0 && !man.shift && !climb && (!man.jogs || man.speed === 0)
      const mixed = !advances && !man.target && isMixed(squad)
      const weakFire = advances || (!man.target && (stationary || mixed))
      const target = weakFire ? marchTarget(world, man, stationary) : undefined
      if (advances || (target && (target.lane !== man.lane || mixed))) {
        advance(world, man, room, lining, speeds[index], dt, target !== undefined)
        if (target && man.state !== 'lowering' && fireOnTheMove(world, man, dt)) shots.push({ shooter: man, target, marching: true })
      } else {
        const down = lining ? kneelsInLine(world, man) : place < world.rules.kneelers && !advancing[index]
        if (fight(man, room, down, world, dt) && man.target) shots.push({ shooter: man, target: man.target })
      }
      if (lining && !man.shift && Math.abs(slotFor(world, squad.wall!, man) - man.x * man.direction) < TINY) Object.assign(man, { inLine: true, filling: false })
    })
    const [front] = squad.men
    // In a mixed squad the front man can stand or walk like on the move while the squad fights.
    squad.stoodFor = front.state === 'standing' && !squad.halted ? squad.stoodFor + dt : 0
    stepCrew(squad, dt)
    if (squad.halted && isMixed(squad) && front.state === 'walking') squad.edged += front.speed * dt
    else if (!front.stepping) squad.edged = 0
    else if (front.kneel === 0) squad.edged += front.unit.walkSpeed * dt
  })
  const blown = stepGrenades(world, dt)
  const headshots = new Set<Soldier>()
  for (const shot of shots) if (land(world, shot) === 'headshot') headshots.add(shot.target)
  press(world, shots)
  removeDead(world, headshots, blown)
  stepThrough(world, dt)
  breakThrough(world)
}

/**
 * A squad stops once its front man has an enemy in range, and stays while any of its men can
 * reach one. It first walks fully onto the map and clear of friends, so nobody fights unseen
 * or inside someone else. A squad in place at a wall fights whenever any man can reach someone.
 * One heading for a wall or under orders fights only when it cannot go on. Heavy fire stops nobody.
 */
function shouldHalt(world: World, squad: Squad, dt: number): boolean {
  const { rules, soldiers } = world
  // Only the gunner of a team counts, or it would stay for an enemy nobody can shoot.
  const shooters = squad.crew ? [squad.crew.gunner] : squad.men
  const anyReach = () => {
    const reachOf = reachIn(world, squad, rules.extraReach)
    return shooters.some((man) => {
      const far = reachOf(man)
      return soldiers.some((other) => isThreat(world, man, other, far))
    })
  }
  const rushing = isRushing(world, squad)
  if (squad.halted) {
    if (!anyReach()) return false
    if (!rushing || isFacing(squad)) return true
    if (squad.edged >= rules.moveOnRoom) return false
    const ahead = lookAhead(world, squad, Math.max(rules.moveOnRoom, nextStep(world, squad, squad.men[0].unit.walkSpeed * dt)))
    return ahead === 'blocked' || ahead === 'wait'
  }
  if (squad.passingTo !== undefined || !squad.men.every((man) => onMap(world, man))) return false
  if (climbing(world, squad.men[0])) return false
  if (squad.settled) return anyReach()
  // Friends who climb off its wall are soon gone, unless they are held up themselves.
  if (keepsBack(world, squad) && !world.squads.some((other) => other.leaving === squad.wall && other.direction === squad.direction && other.halted)) return false
  if (rushing) {
    const ahead = lookAhead(world, squad, nextStep(world, squad, squad.men[0].unit.walkSpeed * dt))
    // A friend on the move is soon out of the way, so it only fights if he is not.
    if (ahead !== 'blocked' && !(ahead === 'wait' && squad.stoodFor >= rules.patience)) return false
  }
  return seesEnemy(world, squad)
}

/** Whether the front man has an enemy as close as any of them can shoot, or will by the time he has stopped. */
function seesEnemy(world: World, squad: Squad): boolean {
  const [front] = squad.men
  const reach = Math.max(...squad.men.map(reachIn(world, squad, 0))) + brakeRoom(world, front)
  return world.soldiers.some((other) => isThreat(world, front, other, reach))
}

/**
 * Whether a man goes straight to his own place behind the wall. Once the front man is in place everybody
 * does, and a man who comes in at a jog before that, so he does not have to stop on the way.
 * If the front man has to stop short of it, the others still brake for whoever stands in their own way.
 */
const isLining = ({ squad, jogs, speed }: Soldier, advancing: boolean): boolean =>
  squad.wall !== undefined && (squad.settled || ((advancing || speed > 0) && jogs && !squad.halted))

/** Whether it is still up against an enemy squad it met face to face. */
export const isFacing = ({ faced }: Squad): boolean => [...faced].some((other) => other.men.length > 0)

/** Whether a squad that has stopped to fight should still edge forward, weapons up. Never off a wall. */
function stepsUp(world: World, squad: Squad): boolean {
  // Edging up would cost a team everything it has set up.
  if (squad.settled || squad.crew) return false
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
function roomAhead(world: World, squad: Squad, place: number, advancing: boolean, dt: number): number {
  const man = squad.men[place]
  if (place === 0) return advancing ? Math.max(0, goalOf(world, squad) - man.x * squad.direction) : 0
  const lead = (squad.men[place - 1].x - man.x) * squad.direction
  let room = lead - world.rules.gap
  if (man.fallingIn) {
    // The man in front has already moved in this step. A jogging man needs room for his own, or he would stop dead for a moment.
    if (room >= (man.jogs && advancing ? man.speed * dt : 0) - TINY) man.fallingIn = false
    // Just off the wall the men are too close together. He walks slower than the man in front until they are
    // not, and lets him go first if they are almost in the same spot.
    else room = advancing && lead >= world.rules.gap / 2 ? lead : 0
  }
  const climb = nextClimb(world, man)
  // Nobody climbs before the man in front of him, who may have no room on the far side.
  if (climb && nextClimb(world, squad.men[place - 1])?.wall === climb.wall) room = Math.min(room, climb.start)
  // With nobody moving up ahead he would be left standing on top of the wall, so he stays behind it.
  if (climb && !advancing && room > climb.start && room < climb.end) room = climb.start
  return Math.max(0, room)
}

/** He carries on whatever his squad does, on the move too. */
function keepReloading(soldier: Soldier, dt: number): void {
  const { magazine } = soldier.unit.weapon
  soldier.reload = soldier.reload! + dt / reloadTimeOf(soldier)
  if (soldier.reload < 1) return
  soldier.reload = undefined
  soldier.rounds = magazine
}

/** Lies down with his weapon or gets up. */
function drop(soldier: Soldier, down: boolean, dt: number): void {
  const { team } = soldier.unit.weapon
  if (team) soldier.prone = Math.min(1, Math.max(0, soldier.prone + (down ? dt / team.dropTime : -dt / team.riseTime)))
}

/** Goes down on one knee or gets up. With a heavy weapon that takes him longer, once he has it. */
function bend(soldier: Soldier, down: boolean, { kneelTime }: SquadRules, dt: number): void {
  const hasWeapon = isGunner(soldier) && soldier.squad.crew!.takeOver === 0
  const upTime = hasWeapon ? soldier.unit.weapon.team!.riseTime : kneelTime
  soldier.kneel = Math.min(1, Math.max(0, soldier.kneel + (down ? dt / kneelTime : -dt / upTime)))
}

/**
 * Raises the weapon and holds it up. Down says whether he should kneel. If he has somewhere to go
 * he gets up and steps there. Returns true when he fires at his target.
 */
function fight(soldier: Soldier, room: number, down: boolean, world: World, dt: number): boolean {
  const { weapon } = soldier.unit
  const startsWithin = weapon.burst?.startsWithin ?? weapon.intervalSpread
  if (soldier.state !== 'fighting') {
    soldier.state = 'fighting'
    // A small random wait, so two soldiers who meet do not fire in sync.
    const ready = (1 - soldier.raised) * weapon.raiseTime + world.random() * startsWithin
    soldier.cooldown = Math.max(soldier.cooldown, ready)
  }
  // The same wait when somebody turns up in front of raised weapons, so they do not all fire at once.
  if (soldier.idle && soldier.target) {
    soldier.cooldown = Math.max(soldier.cooldown, world.random() * startsWithin)
  }
  soldier.idle = !soldier.target
  if (soldier.idle) cutBurst(soldier, world.random)
  soldier.raised = Math.min(1, soldier.raised + dt / weapon.raiseTime)
  const coasting = coast(world, soldier, false, dt)
  soldier.stepping = coasting || room !== 0 || soldier.shift !== undefined
  bend(soldier, (isGunner(soldier) ? kneelsAtWeapon(soldier) : down && soldier.unit.kneels) && !soldier.stepping, world.rules, dt)
  drop(soldier, liesDown(world, soldier) && !soldier.stepping, dt)
  if (!coasting && soldier.stepping && soldier.kneel === 0 && soldier.prone === 0) walk(world, soldier, room, false, soldier.unit.walkSpeed, dt)
  if (soldier.stepping || !soldier.target || soldier.raised < 1 || soldier.cooldown > 0) return false
  if (soldier.reload !== undefined || soldier.shaken > 0 || soldier.squad.throwing?.man === soldier || !canFire(soldier)) return false
  soldier.cooldown = weapon.interval + (world.random() * 2 - 1) * weapon.intervalSpread
  soldier.rounds--
  if (weapon.burst) countBurst(soldier, weapon.burst, world.random)
  if (soldier.rounds <= 0) {
    soldier.reload = 0
    soldier.burst = 0
  }
  return true
}

/** Counts a shot of a burst, starting a new one if he was between bursts. After the last he pauses. */
export function countBurst(soldier: Soldier, { min, max, pauseMin, pauseMax }: BurstDef, random: () => number): void {
  if (soldier.burst === 0) soldier.burst = min + Math.floor(random() * (max - min + 1))
  soldier.burst--
  if (soldier.burst === 0) soldier.cooldown = pauseMin + random() * (pauseMax - pauseMin)
}

/** Ends a burst early, with the same pause as after a whole one. */
export function cutBurst(soldier: Soldier, random: () => number): void {
  const { burst } = soldier.unit.weapon
  if (!burst || soldier.burst === 0) return
  soldier.burst = 1
  countBurst(soldier, burst, random)
}

/** Lets a jogging man brake to a stop once his squad stops to fight or has no way on. Returns whether he did in this step. */
function coast(world: World, soldier: Soldier, lining: boolean, dt: number): boolean {
  if (!soldier.jogs || soldier.speed === 0) {
    soldier.stopping = false
    // A walking man stops at once. Else he would still have this speed when he next sets off at a jog.
    soldier.speed = 0
    return false
  }
  soldier.x += soldier.direction * brake(world, soldier, lining, dt)
  // Sent off his wall before he had stopped there, he only starts to climb from where he stops. Once his turn to go
  // has come this must not move any more, or a man already on the bags would drop back down.
  if (soldier.setOff > 0) resetClimb(world, soldier)
  soldier.stopping = soldier.jogs
  stepShift(soldier, dt)
  return true
}

/** Lowers the weapon if it is up and gets to his feet, then goes on as far as there is room. Lead is how fast the front man goes. Marches is for a man who fires as he goes: once he is on his way his weapon stays up. */
function advance(world: World, soldier: Soldier, room: number, lining: boolean, lead: number, dt: number, marches = false): void {
  soldier.stepping = false
  if (soldier.state === 'fighting') soldier.state = 'lowering'
  if (!marches) cutBurst(soldier, world.random)
  if (!marches || soldier.state === 'lowering') soldier.raised = Math.max(0, soldier.raised - dt / soldier.unit.weapon.raiseTime)
  const staysDown = kneelsAtWeapon(soldier) && room === 0 && !soldier.shift
  bend(soldier, staysDown, world.rules, dt)
  drop(soldier, false, dt)
  const isLow = !staysDown && (soldier.kneel > 0 || soldier.prone > 0)
  // One who fills a gap and is on his feet goes at once, and lowers it on the way.
  if (soldier.state === 'lowering' && !(soldier.filling && !isLow) && (coast(world, soldier, lining, dt) || soldier.raised > 0 || isLow)) return
  // Off a wall with no enemy near, his weapon was not up. He still has to get to his feet with it.
  if (isLow && isGunner(soldier)) return

  if (soldier.setOff > 0) {
    soldier.setOff -= dt
    // Called off the wall before he was in place, he first comes to a stop.
    const coasting = coast(world, soldier, lining, dt)
    // By then he can be too close behind the man in front.
    if (coasting && soldier !== soldier.squad.men[0]) soldier.fallingIn = true
    soldier.state = coasting && soldier.speed > 0 ? 'walking' : 'standing'
    return
  }
  soldier.state = room !== 0 || soldier.shift ? 'walking' : 'standing'
  walk(world, soldier, room, lining, lead, dt)
  if (soldier.stopping) soldier.state = 'walking'
}

/** Closing up behind a wall can take him back a little, so room can be negative. */
function walk(world: World, soldier: Soldier, room: number, lining: boolean, lead: number, dt: number): void {
  if (room !== 0) soldier.pace = Math.min(1, soldier.pace + dt / world.rules.getGoing)
  const speed = room === 0 ? 0 : speedOf(world, soldier, room, lining, lead, dt)
  const step = Math.min(Math.abs(room), speed * dt)
  // His way on is suddenly taken, or the men close up when somebody falls and he has too little room left. Then he
  // stops as fast as he can, and steps back afterward if he has to.
  if (isTooSudden(world, soldier, room < 0 ? 0 : step / dt, dt) && canBrake(world, soldier, lining, dt)) {
    coast(world, soldier, lining, dt)
    return
  }
  soldier.stopping = soldier.jogs && speed > 0 && isStopping(world, soldier, speed, lining, dt)
  soldier.speed = step / dt
  soldier.x += soldier.direction * Math.sign(room) * step
  stepShift(soldier, dt)
}

/** How much of what a weapon does more to men in the open counts here, from 0 to 1. */
export function exposure({ x, unit: { weapon } }: Soldier, target: Soldier): number {
  const { exposed } = weapon
  if (!exposed || (target.squad.wall && target.inLine)) return 0
  const { from, close, near, far } = exposed
  const away = Math.abs(target.x - x)
  if (away <= from || away >= far) return 0
  return Math.min(1, (away - from) / (close - from), (far - away) / (far - near))
}

/** Works out one shot. Says so if it killed with a headshot. */
function land(world: World, { shooter, target, marching }: Shot): 'headshot' | undefined {
  const { weapon } = shooter.unit
  const accuracy = shooter.lane === target.lane ? 1 : world.rules.neighborAccuracy
  const steady = shooter.kneel === 1 && !isGunner(shooter) ? world.rules.kneelAccuracy : 1
  const { hit: more = 1, damage: harder = 1 } = weapon.exposed ?? {}
  const open = exposure(shooter, target)
  const hit = world.random() < weapon.hitChance * (1 + (more - 1) * open) * (marching ? weapon.marching!.accuracy : 1) * steady * aimUnderFire(world, shooter) * accuracy * coverShare(world, shooter, target)
  world.events.push({ type: 'shot', soldier: shooter, target, hit })
  if (!hit) return
  const wasAlive = target.health > 0
  const headshot = wasAlive && world.random() < weapon.headshotChance
  const damage = (weapon.damageMin + world.random() * (weapon.damageMax - weapon.damageMin)) * (1 + (harder - 1) * open)
  target.health = headshot ? 0 : target.health - damage
  world.events.push({ type: 'hit', soldier: target, fatal: wasAlive && target.health <= 0 })
  return headshot ? 'headshot' : undefined
}

function removeDead(world: World, headshots: ReadonlySet<Soldier>, blown: ReadonlyMap<Soldier, Grenade>): void {
  const dead = world.soldiers.filter((soldier) => soldier.health <= 0)
  if (dead.length === 0) return
  for (const soldier of dead) world.events.push({ type: 'died', soldier, headshot: headshots.has(soldier), blast: blown.get(soldier) })
  const alive = (soldier: Soldier) => soldier.health > 0
  world.soldiers = world.soldiers.filter(alive)
  for (const squad of world.squads) {
    if (squad.men.every(alive)) continue
    squad.men = squad.men.filter(alive)
    handOver(squad)
    closeUp(world, squad)
  }
  world.squads = world.squads.filter((squad) => squad.men.length > 0)
  freeWalls(world)
}
