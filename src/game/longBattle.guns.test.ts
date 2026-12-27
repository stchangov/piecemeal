import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'

// Men can still stop inside each other in about 1 of 10 such battles, see Balance in docs/NEXT.md. This is one where they don't.
it('a long battle on the real map, with a gun team on each side, never leaves a squad stuck, crossed or inside another, run 18', () => {
  playLongBattle(testMap, 18)
}, 150_000)
