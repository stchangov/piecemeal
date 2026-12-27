import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'
import { onlyRifles } from './testMap.ts'

// Up to 40 squads are on the map at once in this one.
it('a long battle with walls never leaves a squad stuck, crossed or inside another, run 1', () => {
  playLongBattle(onlyRifles(testMap), 1)
}, 150_000)
