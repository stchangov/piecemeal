import { it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { playLongBattle } from './longBattle.ts'

it.each([[3, true], [4, false]])('a long battle with walls never leaves a squad stuck, crossed or inside another, run %i, waiting behind friends and holding fire: %s', (seed, waitingHoldsFire) => {
  playLongBattle(testMap, seed, { climbsPastFriends: false, waitingHoldsFire })
}, 60_000)
