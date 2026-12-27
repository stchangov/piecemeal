import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner } from '../data/ww2/units.ts'
import { playLongBattle } from './longBattle.ts'

it('a long battle against nothing but gun teams never leaves a squad stuck, crossed or inside another, run 8', () => {
  playLongBattle({ ...testMap, waves: { ...testMap.waves, pile: [machineGunner] } }, 8)
}, 150_000)
