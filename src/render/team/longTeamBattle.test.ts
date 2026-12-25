import { expect, it } from 'vitest'
import { testMap } from '../../data/ww2/maps/test.ts'
import { playTeamBattle } from './longTeamBattle.ts'

const total = { takeovers: 0, suppressed: 0, carried: 0, shots: 0 }

it.each([1, 2, 3, 4])('in a long battle no gun or man jumps, and nobody fires before he is down at the gun, whoever dies, run %i', (seed) => {
  const { problems, ...counts } = playTeamBattle(testMap, seed, 240)
  for (const key of Object.keys(total) as (keyof typeof total)[]) total[key] += counts[key]
  expect(problems.slice(0, 5)).toEqual([])
}, 60_000)

it('has had enough happen in those battles for them to mean anything', () => {
  expect(total.takeovers).toBeGreaterThan(60)
  expect(total.takeovers - total.carried).toBeGreaterThan(15)
  expect(total.suppressed).toBeGreaterThan(5)
  expect(total.shots).toBeGreaterThan(150)
})
