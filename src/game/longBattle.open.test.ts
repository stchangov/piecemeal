import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'
import { onlyRifles, withoutWalls } from './testMap.ts'

it.each([5, 6])('a long battle in the open never leaves a squad stuck, crossed or inside another, run %i', (seed) => {
  playLongBattle(onlyRifles(withoutWalls(testMap)), seed)
}, 60_000)
