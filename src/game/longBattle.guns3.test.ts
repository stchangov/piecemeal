import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'

// These two once ended with men inside each other in the queue behind a wall.
it.each([1, 10])('a long battle on the real map never leaves a squad stuck, crossed or inside another, run %i', (seed) => {
  playLongBattle(testMap, seed)
}, 150_000)
