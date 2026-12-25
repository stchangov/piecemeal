import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import { playLongBattle } from './longBattle.ts'

it('a long battle with gun teams among the riflemen never leaves a squad stuck, crossed or inside another, run 7', () => {
  playLongBattle({ ...testMap, cards: [rifleman, machineGunner] }, 7)
}, 60_000)

it('a long battle against nothing but gun teams never leaves a squad stuck, crossed or inside another, run 8', () => {
  playLongBattle({ ...testMap, waves: { ...testMap.waves, unit: machineGunner } }, 8)
}, 60_000)
