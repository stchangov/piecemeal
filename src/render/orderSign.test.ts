import { expect, it } from 'vitest'
import { orderSign } from '../data/bar.ts'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef } from '../data/types.ts'
import { STEP } from '../game/clock.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { fakeMap, fakeRules, garrison } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type World } from '../game/world.ts'
import { laneAt } from './map.ts'
import { nudgeAt, signStrength, squadAt, squadToSend } from './orderSign.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 300 }, lanes: fakeMap.lanes.map((lane) => ({ ...lane, walls: [150] })) }

function runFor(world: World, seconds: number): void {
  for (let i = 0; i < seconds / STEP; i++) stepWorld(world, STEP)
}

/** One squad on the wall with its man at 145, and one waiting behind it at 140. */
function twoSquads() {
  const world = createWorld(map, () => 0.5, fakeRules)
  const first = addSquad(world, testUnit, 0, 1)
  runFor(world, 8)
  const second = addSquad(world, testUnit, 0, 1)
  return { world, first, second }
}

it('finds the nearest squad under the mouse, in its own lane only', () => {
  const { world, first, second } = twoSquads()
  runFor(world, 8)
  // The patch of the squad on the wall takes in the wall, so its middle is at 143.5.
  expect(squadAt(world, 0, 165)).toBe(first)
  expect(squadAt(world, 0, 168)).toBeUndefined()
  expect(squadAt(world, 0, 143)).toBe(first)
  expect(squadAt(world, 0, 142)).toBe(second)
  expect(squadAt(world, 0, 119)).toBe(second)
  expect(squadAt(world, 0, 117)).toBeUndefined()
  expect(squadAt(world, 1, 150)).toBeUndefined()
})

it('finds a squad under heavy fire like any other, and shows its arrow', () => {
  const { world, first } = twoSquads()
  Object.assign(first.suppression, { level: 1, quiet: 0 })
  runFor(world, STEP)
  expect(first.suppression.ducks).toBe(true)
  expect(squadAt(world, 0, 150)).toBe(first)
  expect(squadToSend(world, 0, 150, -1000)).toBe(first)
  expect(signStrength(world, first, true)).toBe(orderSign.bright)
})

it('ignores squads on the move', () => {
  const { world, second } = twoSquads()
  runFor(world, 1)
  expect(squadAt(world, 0, second.men[0].x)).toBeUndefined()
  expect(signStrength(world, second, true)).toBe(0)
})

it('is dim at a wall, bright under the mouse, and only shows under the mouse in the open', () => {
  const { world, first } = twoSquads()
  runFor(world, 0.1)
  expect(signStrength(world, first, false)).toBe(orderSign.dim)
  expect(signStrength(world, first, true)).toBe(orderSign.bright)
  Object.assign(first, { settled: false, wall: undefined, halted: true })
  expect(signStrength(world, first, false)).toBe(0)
  expect(signStrength(world, first, true)).toBe(orderSign.bright)
})

it('takes in the wall a squad stands behind', () => {
  const world = createWorld(testMap, () => 0.5)
  const squad = garrison(world, testMap.cards[0], 0, 1)
  const [wall] = testMap.lanes[0].walls
  expect(squadAt(world, 0, wall + testMap.cover.width / 2)).toBe(squad)
  expect(squadAt(world, 0, wall + testMap.cover.width / 2 + 1)).toBeUndefined()
})

it('finds a squad by the head of its top man, even in the lane above', () => {
  const world = createWorld(testMap, () => 0.5)
  const [rifleman] = testMap.cards
  const squad = garrison(world, rifleman, 1, 1)
  const top = squad.men.toSorted((a, b) => a.across - b.across)[0]
  const head = testMap.lanes[1].groundY + top.across - rifleman.height + 2
  expect(laneAt(testMap, head)).toBe(0)
  expect(squadToSend(world, undefined, top.x, head)).toBe(squad)
  expect(squadToSend(world, undefined, top.x, head - 4)).toBeUndefined()
  // The man in front hides the one behind him, whichever squad he is in.
  const other = garrison(world, rifleman, 2, 1)
  top.x = other.men[3].x
  other.men[3].across = top.across + 16 + testMap.lanes[1].groundY - testMap.lanes[2].groundY
  expect(squadToSend(world, undefined, top.x, head + 20)).toBe(other)
})

it('sends nobody when the man under the mouse is in a squad that takes no order', () => {
  const world = createWorld(testMap, () => 0.5)
  const [rifleman] = testMap.cards
  const holder = garrison(world, rifleman, 0, 1)
  const passing = addSquad(world, rifleman, 0, 1)
  Object.assign(passing, { entering: false, ordered: true })
  const [first] = passing.men
  first.x = holder.men[0].x - 9
  const y = testMap.lanes[0].groundY + first.across - 30
  // Without a man there, the click is for the squad on the wall.
  expect(squadToSend(world, 0, first.x + 60, y)).toBeUndefined()
  expect(squadToSend(world, 0, first.x, y)).toBeUndefined()
  passing.men.forEach((man) => (man.x = 20))
  expect(squadToSend(world, 0, holder.men[0].x - 9, y)).toBe(holder)
  // A moving man right beside one on the wall does not take his click.
  first.x = holder.men[4].x - 8
  first.across = holder.men[4].across + 5
  expect(squadToSend(world, 0, holder.men[4].x, testMap.lanes[0].groundY + holder.men[4].across - 10)).toBe(holder)
})

it('stands out above a squad that waits for an order, and nudges forward now and then', () => {
  const { world, first, second } = twoSquads()
  runFor(world, 8)
  expect(second.settled && !second.wall).toBe(true)
  expect(signStrength(world, second, false)).toBe(orderSign.waiting)
  expect(signStrength(world, first, false)).toBe(orderSign.dim)
  const { by, every, time } = orderSign.nudge
  expect(nudgeAt(0)).toBe(0)
  expect(nudgeAt(every + time / 2)).toBeCloseTo(by)
  expect(nudgeAt((time + every) / 2)).toBe(0)
})
