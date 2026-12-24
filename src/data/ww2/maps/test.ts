import type { MapDef } from '../../types.ts'
import { enemyRifleman, rifleman } from '../units.ts'

export const testMap: MapDef = {
  id: 'test',
  name: 'Test map',
  width: 960,
  player: { enter: 40, stop: 860 },
  enemy: { enter: 920, stop: 100 },
  cards: [rifleman],
  waves: { unit: enemyRifleman, first: 6, interval: 10, intervalSpread: 1 },
  lanes: [{ groundY: 290 }, { groundY: 360 }, { groundY: 430 }],
  laneThickness: 26,
  horizonY: 250,
  bottomY: 470,
  colors: {
    sky: '#cfdde2',
    ground: '#c9bd94',
    lane: '#b8aa7c',
    laneEdge: '#9c8f66',
    bar: '#2b2d26',
  },
}
