import { testUnit } from '../data/testUnit.ts'
import type { SquadRules } from '../data/rules.ts'
import type { MapDef } from '../data/types.ts'

/** Made up numbers for tests, so tuning the real data never breaks them. */
export const fakeMap: MapDef = {
  id: 'fake', name: 'Fake', width: 200,
  player: { enter: 10, stop: 110 },
  enemy: { enter: 110, stop: 10 },
  cards: [testUnit],
  waves: { unit: testUnit, first: 2, interval: 3, intervalSpread: 0 },
  lanes: [{ groundY: 0 }, { groundY: 50 }, { groundY: 100 }], laneThickness: 10, horizonY: 0, bottomY: 150,
  colors: { sky: '', ground: '', lane: '', laneEdge: '', bar: '' },
}

export const fakeRules: SquadRules = { gap: 5, extraReach: 20, menPerTarget: 2, neighborAccuracy: 0.5, closest: 10 }
