import { testUnit } from '../data/testUnit.ts'
import type { SquadRules } from '../data/rules.ts'
import type { MapDef, UnitDef } from '../data/types.ts'
import { placeOf, slotFor } from './line.ts'
import { firstWall } from './walls.ts'
import { addSquad, type Direction, type Squad, type World } from './world.ts'

/** Made up numbers for tests, so tuning the real data never breaks them. */
export const fakeMap: MapDef = {
  id: 'fake', name: 'Fake', width: 200,
  player: { enter: 10, stop: 110 },
  enemy: { enter: 110, stop: 10 },
  cards: [testUnit],
  waves: { unit: testUnit, first: 2, interval: 3, intervalSpread: 0, orderDelay: 1 },
  cover: {
    id: 'fake', width: 2, height: 5, slant: 0, reach: 10, climb: { from: -3, to: 3, top: 0 },
    line: [
      { across: 0, behind: 5, kneels: false },
      { across: -3, behind: 4, kneels: true }, { across: 3, behind: 4, kneels: true },
      { across: -6, behind: 5, kneels: false }, { across: 6, behind: 5, kneels: false },
    ],
    hitShare: { front: 0.5, side: 0.8 }, look: { rows: 1, top: 0, near: 0, order: { first: 0, last: 0 }, layers: [], stepBack: 0, inset: 0 },
  },
  lanes: [{ groundY: 0, walls: [] }, { groundY: 50, walls: [] }, { groundY: 100, walls: [] }], horizonY: 0, bottomY: 150,
  colors: { sky: '', ground: '', bar: '' },
}

export const fakeRules: SquadRules = { gap: 5, extraReach: 20, menPerTarget: 2, neighborAccuracy: 0.5, closest: 10, closestEntering: 5, faceToFace: 12, moveOnRoom: 8, patience: 0.5, spreadTime: 0.2, regroupTime: 0.2, sideBySide: 2, setOffGap: 0.1, getGoing: 0.1, brakeTime: 0, creep: 0.25, jogFrom: 0, holdBack: 1, fallInSpeed: 0.6, climbsPastFriends: false, limitsLanes: false, squadsPerLane: 2, waitingHoldsFire: false, waitingRange: 15, kneelers: 2, kneelTime: 0.5, kneelAccuracy: 1, pinTime: 1, pinFadeAfter: 0.6, pinFade: 1, pinnedFire: 1 / 8, pinnedHit: 0.25, pinnedFar: 20, squadsBeforeFull: 2 }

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

/** The same map with nothing to hide behind. */
export const withoutWalls = (map: MapDef): MapDef => ({ ...map, lanes: map.lanes.map((lane) => ({ ...lane, walls: [] })) })

/** The same numbers on every run, so a failure can be repeated. */
export function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}
