import { expect, it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { garrison } from './garrison.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type GameEvent, type Squad, type World } from './world.ts'

const assault = { ...assaultTrooper, grenade: undefined }
const dummy = {
  ...rifleman, health: 10_000, jogSpeed: 0, walkSpeed: 0,
  weapon: { ...rifleman.weapon, range: -1_000 },
}

function fireFor(world: World, squad: Squad, seconds: number) {
  const shots: Extract<GameEvent, { type: 'shot' }>[] = []
  for (let step = 0; step < seconds / STEP; step++) {
    stepWorld(world, STEP)
    for (const event of takeEvents(world)) {
      if (event.type === 'shot' && event.soldier.squad === squad) shots.push(event)
    }
  }
  return shots
}

it.each([1, -1] as const)('damages the neighboring lane without refreshing suppression, moving %i', (direction) => {
  const world = createWorld(testMap, () => 0.04)
  const shooter = garrison(world, assault, 0, direction)
  const enemy = garrison(world, dummy, 1, direction === 1 ? -1 : 1)
  enemy.suppression.level = 0.5
  enemy.suppression.quiet = 0

  const shots = fireFor(world, shooter, 4)

  expect(shots.length).toBeGreaterThan(5)
  expect(shots.every(({ target }) => target.squad === enemy)).toBe(true)
  expect(enemy.men.some(({ health }) => health < dummy.health)).toBe(true)
  expect(enemy.suppression.level).toBe(0)
  expect(enemy.suppression.quiet).toBeCloseTo(4)
})

it('keeps firing down its own lane when a closer enemy is to the side', () => {
  const world = createWorld(testMap, () => 0.04)
  const shooter = garrison(world, assault, 0, 1)
  const forward = garrison(world, dummy, 0, -1)
  garrison(world, dummy, 1, -1)

  const shots = fireFor(world, shooter, 4)

  expect(shots.length).toBeGreaterThan(5)
  expect(shots.every(({ target }) => target.squad === forward)).toBe(true)
  expect(forward.suppression.level).toBeGreaterThan(0)
})

it.each([1, -1] as const)('keeps its weapon down once queued behind a friendly wall, moving %i', (direction) => {
  const world = createWorld(testMap, () => 0.04)
  garrison(world, dummy, 0, direction)
  garrison(world, dummy, 0, direction === 1 ? -1 : 1)
  const waiting = addSquad(world, assault, 0, direction)
  fireFor(world, waiting, 18)
  expect(waiting).toMatchObject({ queued: true, settled: true })
  expect(waiting.wall).toBeUndefined()
  expect(waiting.men.every(({ state, raised }) => state === 'standing' && raised === 0)).toBe(true)
  expect(fireFor(world, waiting, 3)).toHaveLength(0)
})
