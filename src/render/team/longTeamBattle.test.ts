import { expect, it } from 'vitest'
import { testMap } from '../../data/ww2/maps/test.ts'
import { playTeamBattle } from './longTeamBattle.ts'

it.each([1, 2, 3, 4])('in a long battle no gun or man jumps, and nobody fires before he is down at the gun, whoever dies, run %i', (seed) => {
  const { problems, takeovers, suppressed, carried, shots } = playTeamBattle(testMap, seed, 240)
  expect(problems.slice(0, 5)).toEqual([])
  // Enough has to happen for this to mean anything.
  expect(takeovers).toBeGreaterThan(15)
  expect(takeovers - carried).toBeGreaterThan(3)
  expect(suppressed).toBeGreaterThan(0)
  expect(shots).toBeGreaterThan(30)
}, 60_000)
