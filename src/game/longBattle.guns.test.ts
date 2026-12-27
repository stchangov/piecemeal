import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'

// Twenty of them are checked with sims/orders/all.sh.
it('a long battle on the real map, with a gun team on each side, never leaves a squad stuck, crossed or inside another, run 18', () => {
  playLongBattle(testMap, 18)
}, 150_000)
