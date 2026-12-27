import type { MapDef, UnitDef } from '../../types.ts'
import { sandbags } from '../cover.ts'
import { assaultTrooper, enemyAssaultTrooper, enemyMachineGunner, enemyRifleman, machineGunner, rifleman } from '../units.ts'

const times = (count: number, unit: UnitDef): UnitDef[] => Array.from({ length: count }, () => unit)

export const testMap: MapDef = {
  id: 'test',
  name: 'Test map',
  width: 960,
  // Just outside the picture, weapons and all.
  player: { enter: -24, stop: 860 },
  enemy: { enter: 984, stop: 100 },
  cards: [rifleman, assaultTrooper, machineGunner],
  waves: {
    pile: [...times(6, enemyRifleman), ...times(3, enemyAssaultTrooper), ...times(2, enemyMachineGunner)],
    first: 6,
    // As many squads as the player's three cards bring.
    interval: 5.45,
    intervalSpread: 0.5,
    orderDelay: 2,
    focus: 2,
    gathers: { squads: 3, withoutGrenades: 5 },
  },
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
