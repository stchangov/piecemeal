import { testUnit } from '../data/testUnit.ts'
import type { SquadRules } from '../data/rules.ts'
import type { MapDef } from '../data/types.ts'

/** Made up numbers for tests, so tuning the real data never breaks them. */
export const fakeMap: MapDef = {
  id: 'fake', name: 'Fake', width: 200,
  player: { enter: 10, stop: 110 },
  enemy: { enter: 110, stop: 10 },
  cards: [testUnit],
  waves: { pile: [testUnit], first: 2, interval: 3, intervalSpread: 0, orderDelay: 1 },
  enemyHolds: [],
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

export const fakeRules: SquadRules = { gap: 5, extraReach: 20, menPerTarget: 2, neighborAccuracy: 0.5, closest: 10, closestEntering: 5, faceToFace: 12, moveOnRoom: 8, patience: 0.5, spreadTime: 0.2, regroupTime: 0.2, sideBySide: 2, setOffGap: 0.1, getGoing: 0.1, brakeTime: 0, creep: 0.25, jogFrom: 0, holdBack: 1, fallInSpeed: 0.6, climbsPastFriends: false, attackNeedsOrder: false, breaksThrough: false, runOut: 0, pastSpot: 4, fillsGaps: false, limitsLanes: false, squadsPerLane: 2, squadsPerWall: 0, climbersRunOn: false, orderTakesAll: false, sharesWalls: false, manyBeside: 3, waitingStaysDown: false, burstsSideways: false, waitingHoldsFire: false, waitingRange: 15, kneelers: 2, kneelTime: 0.5, kneelAccuracy: 1, suppressed: { easeAfter: 0.15, easeTime: 1, duckAt: 0.9, upAt: 0.2, aim: 0.5, hit: { covered: 0.25, open: 0.75 }, far: 20 }, squadsBeforeFull: 2 }

export { garrison } from './garrison.ts'

/** The same map with nobody but riflemen on it. */
export const onlyRifles = (map: MapDef): MapDef => ({
  ...map, cards: map.cards.slice(0, 1), enemyHolds: [], waves: { ...map.waves, pile: map.waves.pile.filter(({ grenade, weapon }) => !grenade && !weapon.team), gathers: undefined },
})

/** The same map with nothing to hide behind. */
export const withoutWalls = (map: MapDef): MapDef => ({ ...map, enemyHolds: [], lanes: map.lanes.map((lane) => ({ ...lane, walls: [] })) })

/** The same numbers on every run, so a failure can be repeated. */
export function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}
