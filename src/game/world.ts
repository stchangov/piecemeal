import type { MapDef, UnitDef } from '../data/types.ts'

// Game rules only. Nothing in this folder may draw or read the screen.

/** 1 moves right, -1 moves left. */
export type Direction = 1 | -1

export interface Soldier {
  id: number
  unit: UnitDef
  lane: number
  direction: Direction
  x: number
  state: 'walking' | 'stopped'
}

export interface World {
  map: MapDef
  soldiers: Soldier[]
  nextId: number
}

export function createWorld(map: MapDef): World {
  return { map, soldiers: [], nextId: 1 }
}

/** Adds one soldier at the end of the lane that his side enters from. */
export function addSoldier(world: World, unit: UnitDef, lane: number, direction: Direction): Soldier {
  if (!world.map.lanes[lane]) throw new Error(`Map ${world.map.id} has no lane ${lane}`)
  const x = direction === 1 ? world.map.leftEnd : world.map.rightEnd
  const soldier: Soldier = { id: world.nextId++, unit, lane, direction, x, state: 'walking' }
  world.soldiers.push(soldier)
  return soldier
}

/** Moves the whole world forward by dt seconds. */
export function stepWorld(world: World, dt: number): void {
  for (const soldier of world.soldiers) walk(soldier, world.map, dt)
}

function walk(soldier: Soldier, map: MapDef, dt: number): void {
  if (soldier.state !== 'walking') return
  const goal = soldier.direction === 1 ? map.rightEnd : map.leftEnd
  const distance = soldier.unit.walkSpeed * dt
  if (Math.abs(goal - soldier.x) <= distance) {
    soldier.x = goal
    soldier.state = 'stopped'
  } else {
    soldier.x += soldier.direction * distance
  }
}
