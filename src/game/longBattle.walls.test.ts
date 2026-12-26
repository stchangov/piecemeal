import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'
import { onlyRifles } from './testMap.ts'

it.each([1, 2])('a long battle with walls never leaves a squad stuck, crossed or inside another, run %i', (seed) => {
  playLongBattle(onlyRifles(testMap), seed)
}, 60_000)
