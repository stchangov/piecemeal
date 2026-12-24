import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'

it.each([1, 2, 3, 4])('a long battle with walls never leaves a squad stuck, crossed or inside another, run %i', (seed) => {
  playLongBattle(testMap, seed)
}, 60_000)
