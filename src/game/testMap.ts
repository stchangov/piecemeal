import { testUnit } from '../data/testUnit.ts'
import type { SquadRules } from '../data/rules.ts'
import type { MapDef } from '../data/types.ts'

/** Made up numbers for tests, so tuning the real data never breaks them. */
export const fakeMap: MapDef = {
  id: 'fake', name: 'Fake', width: 200,
  player: { enter: 10, stop: 110 },
  enemy: { enter: 110, stop: 10 },
  cards: [testUnit],
  waves: { unit: testUnit, first: 2, interval: 3, intervalSpread: 0, orderDelay: 1 },
  cover: { id: 'fake', width: 20, height: 5, hitShare: { front: 0.5, side: 0.8 }, look: { rows: 1, blockWidth: 5, colors: [''], seam: '' } },
  lanes: [{ groundY: 0, walls: [] }, { groundY: 50, walls: [] }, { groundY: 100, walls: [] }], horizonY: 0, bottomY: 150,
  colors: { sky: '', ground: '', bar: '' },
}

export const fakeRules: SquadRules = { gap: 5, extraReach: 20, menPerTarget: 2, neighborAccuracy: 0.5, closest: 10, closestEntering: 5, faceToFace: 12, moveOnRoom: 8, patience: 0.5, kneelers: 2, kneelTime: 0.5, kneelAccuracy: 1, squadsBeforeFull: 2 }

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
