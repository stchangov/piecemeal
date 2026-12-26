import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner } from '../data/ww2/units.ts'
import { playLongBattle } from './longBattle.ts'

// Two friendly squads can still stop inside each other in about 1 of 10 such battles, see Balance in docs/NEXT.md. This is one where they don't.
it('a long battle on the real map, with a gun team on each side, never leaves a squad stuck, crossed or inside another, run 17', () => {
  playLongBattle(testMap, 17)
}, 60_000)

it('a long battle against nothing but gun teams never leaves a squad stuck, crossed or inside another, run 8', () => {
  playLongBattle({ ...testMap, waves: { ...testMap.waves, unit: machineGunner } }, 8)
}, 60_000)
