import type { UnitDef } from '../data/types.ts'
import { placeOf, slotFor } from './line.ts'
import { firstWall } from './walls.ts'
import { addSquad, type Direction, type Squad, type World } from './world.ts'

/** A full squad already in line behind its side's first wall. */
export function garrison(world: World, unit: UnitDef, lane: number, direction: Direction): Squad {
  const wall = firstWall(world, lane, direction)!
  const squad = addSquad(world, unit, lane, direction)
  Object.assign(squad, { wall, entering: false, settled: true })
  wall.holder = squad
  squad.men.forEach((man, place) => {
    Object.assign(man, { place, inLine: true, speed: 0, jogs: false })
    man.across = placeOf(world, man).across
    man.x = slotFor(world, wall, man) * direction
  })
  return squad
}
