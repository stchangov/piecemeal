import type { MapDef } from '../../types.ts'
import { sandbags } from '../cover.ts'
import { assaultTrooper, enemyMachineGunner, enemyRifleman, machineGunner, rifleman } from '../units.ts'

export const testMap: MapDef = {
  id: 'test',
  name: 'Test map',
  width: 960,
  // Just outside the picture, weapons and all.
  player: { enter: -24, stop: 860 },
  enemy: { enter: 984, stop: 100 },
  cards: [rifleman, assaultTrooper, machineGunner],
  waves: { unit: enemyRifleman, first: 6, interval: 10, intervalSpread: 1, orderDelay: 2 },
  // The middle lane.
  enemyHolds: [{ unit: enemyMachineGunner, lane: 1 }],
  cover: sandbags,
  lanes: [
    { groundY: 290, walls: [320, 640] },
    { groundY: 360, walls: [380, 580] },
    { groundY: 430, walls: [320, 640] },
  ],
  horizonY: 250,
  bottomY: 470,
  colors: {
    sky: '#cfdde2',
    ground: '#c9bd94',
    bar: '#2b2d26',
  },
}
