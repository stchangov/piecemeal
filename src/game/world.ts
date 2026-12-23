import type { MapDef, UnitDef } from '../data/types.ts'

// Game rules only. Nothing in this folder may draw or read the screen.

/** 1 moves right, -1 moves left. Soldiers moving opposite ways are enemies. */
export type Direction = 1 | -1

/**
 * walking: heading for the end of the lane.
 * fighting: an enemy is in range. He raises his weapon, then fires.
 * lowering: it is clear again. He lowers his weapon before walking on.
 * arrived: at the end of the lane with nobody to fight.
 */
export type SoldierState = 'walking' | 'fighting' | 'lowering' | 'arrived'

export interface Soldier {
  id: number
  unit: UnitDef
  lane: number
  direction: Direction
  x: number
  state: SoldierState
  health: number
  /** 0 weapon lowered, 1 level and ready to fire. */
  raised: number
  /** Seconds until he can fire again. */
  cooldown: number
}

/** Things that happened in the rules, for the drawing to show. */
export type GameEvent =
  | { type: 'shot'; soldier: Soldier }
  /** fatal is only true for the one hit that kills him. */
  | { type: 'hit'; soldier: Soldier; fatal: boolean }
  | { type: 'died'; soldier: Soldier; headshot: boolean }

export interface World {
  map: MapDef
  /** Living soldiers only. */
  soldiers: Soldier[]
  /** Everything since takeEvents was last called, oldest first. */
  events: GameEvent[]
  nextId: number
  /** Returns 0 up to 1, like Math.random. Tests pass their own. */
  random: () => number
}

export function createWorld(map: MapDef, random: () => number = Math.random): World {
  return { map, soldiers: [], events: [], nextId: 1, random }
}

/** Adds one soldier at the end of the lane that his side enters from. */
export function addSoldier(world: World, unit: UnitDef, lane: number, direction: Direction): Soldier {
  if (!world.map.lanes[lane]) throw new Error(`Map ${world.map.id} has no lane ${lane}`)
  const soldier: Soldier = {
    id: world.nextId++,
    unit,
    lane,
    direction,
    x: direction === 1 ? world.map.leftEnd : world.map.rightEnd,
    state: 'walking',
    health: unit.health,
    raised: 0,
    cooldown: 0,
  }
  world.soldiers.push(soldier)
  return soldier
}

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
 * Moves the whole world forward by dt seconds. Everyone picks a target before anyone
 * moves, and all shots land before anyone is removed, so list order never decides a fight.
 */
export function stepWorld(world: World, dt: number): void {
  const targets = world.soldiers.map((soldier) => findTarget(world, soldier))
  const shots: Shot[] = []
  world.soldiers.forEach((soldier, index) => {
    const target = targets[index]
    soldier.cooldown = Math.max(0, soldier.cooldown - dt)
    if (!target) advance(soldier, world.map, dt)
    else if (fight(soldier, world, dt)) shots.push({ shooter: soldier, target })
  })
  const headshots = new Set<Soldier>()
  for (const shot of shots) if (land(world, shot) === 'headshot') headshots.add(shot.target)
  removeDead(world, headshots)
}

/** The nearest enemy ahead in the same lane, if one is in range. */
function findTarget(world: World, soldier: Soldier): Soldier | undefined {
  let nearest: Soldier | undefined
  let nearestDistance = soldier.unit.weapon.range
  for (const other of world.soldiers) {
    if (other.direction === soldier.direction || other.lane !== soldier.lane) continue
    const distance = (other.x - soldier.x) * soldier.direction
    if (distance < 0 || distance > nearestDistance) continue
    nearest = other
    nearestDistance = distance
  }
  return nearest
}

/** Raises the weapon and keeps firing. Returns true when he fires. */
function fight(soldier: Soldier, world: World, dt: number): boolean {
  const { weapon } = soldier.unit
  if (soldier.state !== 'fighting') {
    soldier.state = 'fighting'
    // A small random wait, so two soldiers who meet do not fire in sync.
    const ready = (1 - soldier.raised) * weapon.raiseTime + world.random() * weapon.intervalSpread
    soldier.cooldown = Math.max(soldier.cooldown, ready)
  }
  soldier.raised = Math.min(1, soldier.raised + dt / weapon.raiseTime)
  if (soldier.raised < 1 || soldier.cooldown > 0) return false
  soldier.cooldown = weapon.interval + (world.random() * 2 - 1) * weapon.intervalSpread
  return true
}

/** Lowers the weapon if it is up, then walks on to the end of the lane. */
function advance(soldier: Soldier, map: MapDef, dt: number): void {
  const goal = soldier.direction === 1 ? map.rightEnd : map.leftEnd
  if (soldier.state === 'fighting') soldier.state = soldier.x === goal ? 'arrived' : 'lowering'
  soldier.raised = Math.max(0, soldier.raised - dt / soldier.unit.weapon.raiseTime)
  if (soldier.state === 'lowering' && soldier.raised === 0) soldier.state = 'walking'
  if (soldier.state !== 'walking') return

  const distance = soldier.unit.walkSpeed * dt
  if (Math.abs(goal - soldier.x) <= distance) {
    soldier.x = goal
    soldier.state = 'arrived'
  } else {
    soldier.x += soldier.direction * distance
  }
}

/** Works out one shot. Says so if it killed with a headshot. */
function land(world: World, { shooter, target }: Shot): 'headshot' | undefined {
  const { weapon } = shooter.unit
  world.events.push({ type: 'shot', soldier: shooter })
  if (world.random() >= weapon.hitChance) return
  const wasAlive = target.health > 0
  const headshot = wasAlive && world.random() < weapon.headshotChance
  const damage = weapon.damageMin + world.random() * (weapon.damageMax - weapon.damageMin)
  target.health = headshot ? 0 : target.health - damage
  world.events.push({ type: 'hit', soldier: target, fatal: wasAlive && target.health <= 0 })
  return headshot ? 'headshot' : undefined
}

function removeDead(world: World, headshots: ReadonlySet<Soldier>): void {
  for (const soldier of world.soldiers) {
    if (soldier.health <= 0) world.events.push({ type: 'died', soldier, headshot: headshots.has(soldier) })
  }
  world.soldiers = world.soldiers.filter((soldier) => soldier.health > 0)
}
