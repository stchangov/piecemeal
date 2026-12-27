import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'
import { onlyRifles } from './testMap.ts'

it('a long battle with walls never leaves a squad stuck, crossed or inside another, run 2', () => {
  playLongBattle(onlyRifles(testMap), 2)
}, 150_000)

it.each([[3, true], [4, false]])('a long battle with walls never leaves a squad stuck, crossed or inside another, run %i, waiting behind friends and holding fire: %s', (seed, waitingHoldsFire) => {
  playLongBattle(onlyRifles(testMap), seed, { climbsPastFriends: false, waitingHoldsFire })
}, 60_000)
