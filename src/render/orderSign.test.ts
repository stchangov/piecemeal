import { expect, it } from 'vitest'
import { orderSign } from '../data/bar.ts'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef } from '../data/types.ts'
import { STEP } from '../game/clock.ts'
import { fakeMap, fakeRules } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type World } from '../game/world.ts'
import { signStrength, squadAt } from './orderSign.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 300 }, lanes: fakeMap.lanes.map((lane) => ({ ...lane, walls: [150] })) }

function runFor(world: World, seconds: number): void {
  for (let i = 0; i < seconds / STEP; i++) stepWorld(world, STEP)
}

/** One squad on the wall with its man at 150, and one waiting behind it at 135. */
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
  expect(squadAt(world, 0, 171)).toBe(first)
  expect(squadAt(world, 0, 173)).toBeUndefined()
  expect(squadAt(world, 0, 144)).toBe(first)
  expect(squadAt(world, 0, 141)).toBe(second)
  expect(squadAt(world, 0, 114)).toBe(second)
  expect(squadAt(world, 1, 150)).toBeUndefined()
})

it('ignores squads on the move', () => {
  const { world, second } = twoSquads()
  runFor(world, 1)
  expect(squadAt(world, 0, second.men[0].x)).toBeUndefined()
  expect(signStrength(second, true)).toBe(0)
})

it('is dim at a wall, bright under the mouse, and only shows under the mouse in the open', () => {
  const { world, first } = twoSquads()
  runFor(world, 0.1)
  expect(signStrength(first, false)).toBe(orderSign.dim)
  expect(signStrength(first, true)).toBe(orderSign.bright)
  Object.assign(first, { settled: false, wall: undefined, halted: true })
  expect(signStrength(first, false)).toBe(0)
  expect(signStrength(first, true)).toBe(orderSign.bright)
})
