import { describe, expect, it } from 'vitest'
import { kneeDeath, lastShotsDeath, leanDeath, rollingHelmetDeath, spinDeath, type Death } from '../data/deaths.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from '../game/clock.ts'
import { garrison, withoutWalls } from '../game/testMap.ts'
import { orderAdvance } from '../game/orders.ts'
import { addSquad, createWorld, stepWorld, type Direction, type Soldier, type World } from '../game/world.ts'
import { createSoldierView } from './soldiers.ts'

// What the game tells the choice of a death about a man, checked by killing many men in the same spot.

const [rifleman] = testMap.cards
const harmless = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }

const kill = (world: World, soldier: Soldier) =>
  world.events.push({ type: 'hit', soldier, fatal: true }, { type: 'died', soldier, headshot: false })

/** Every death the man gets. Set up makes a new world and says who dies. */
function deathsOf(setUp: () => { world: World; man: Soldier }): Set<Death> {
  const seen = new Set<Death>()
  for (let i = 0; i < 300; i++) {
    const { world, man } = setUp()
    const view = createSoldierView()
    kill(world, man)
    view.step(world, STEP)
    seen.add(view.bodies()[0].death)
  }
  return seen
}

function inTheOpen(change: Partial<Soldier> = {}, map = withoutWalls(testMap)) {
  const world = createWorld(map, () => 0.5)
  const [man] = addSquad(world, harmless, 0, 1).men
  Object.assign(man, { x: 480, speed: 0, jogs: false, ...change })
  return { world, man }
}

it('gives a standing man in the open every death', () => {
  const seen = deathsOf(() => inTheOpen())
  for (const death of [kneeDeath, spinDeath, lastShotsDeath, leanDeath, rollingHelmetDeath]) expect(seen).toContain(death)
})

it('fires no last shots from an empty weapon, or in the middle of a reload', () => {
  expect(deathsOf(() => inTheOpen({ rounds: 0 }))).not.toContain(lastShotsDeath)
  expect(deathsOf(() => inTheOpen({ reload: 0.5 }))).not.toContain(lastShotsDeath)
})

describe.each([1, -1] as const)('close to a wall, facing %i', (direction: Direction) => {
  const [near, far] = testMap.lanes[0].walls
  const wall = direction === 1 ? near : far
  const forward = [kneeDeath, leanDeath]

  it('never lets a man fall forward into it, even if his squad does not hold it', () => {
    for (const before of [12, 20, 35]) {
      const seen = deathsOf(() => inTheOpen({ x: wall - before * direction, direction }, testMap))
      for (const death of forward) expect(seen).not.toContain(death)
    }
    const past = deathsOf(() => inTheOpen({ x: wall + 30 * direction, direction }, testMap))
    for (const death of forward) expect(past).toContain(death)
  })

  it('never does while his squad waits its turn to climb', () => {
    const seen = deathsOf(() => {
      const world = createWorld(testMap, () => 0.5)
      const squad = garrison(world, harmless, 0, direction)
      orderAdvance(world, squad)
      stepWorld(world, STEP)
      return { world, man: squad.men[4] }
    })
    for (const death of forward) expect(seen).not.toContain(death)
  })
})

it('drops a man who dies up on a wall down to the ground, by a fall or a spin only', () => {
  const seen = deathsOf(() => climber().set)
  for (const death of [kneeDeath, leanDeath, lastShotsDeath, rollingHelmetDeath]) expect(seen).not.toContain(death)
  const { set: { world, man }, view } = climber()
  expect(view.poseOf(man).up).toBeGreaterThan(20)
  kill(world, man)
  world.soldiers = []
  for (let i = 0; i < 120; i++) view.step(world, STEP)
  const [body] = view.bodies()
  // Lying on the ground, he is as high as in any other fall.
  expect(view.bodyPose(body).up).toBeCloseTo(body.death.lieHeight)
})

/** A man at the top of a wall. */
function climber() {
  const world = createWorld(testMap, () => 0.5)
  const squad = garrison(world, harmless, 0, 1)
  const view = createSoldierView()
  orderAdvance(world, squad)
  const [man] = squad.men
  for (let i = 0; i < 300 && view.poseOf(man).up < 25; i++) {
    stepWorld(world, STEP)
    view.step(world, STEP)
  }
  man.x = testMap.lanes[0].walls[0]
  view.step(world, 0)
  return { set: { world, man }, view }
}

it('tells it about earlier deaths, so neighbors never fall the same way and rare ones wait until it is calm', () => {
  for (let i = 0; i < 60; i++) {
    const { world, man } = inTheOpen()
    const view = createSoldierView()
    const { men } = man.squad
    men.forEach((mate, rank) => Object.assign(mate, { x: 480 - 14 * rank, speed: 0, jogs: false }))
    for (const mate of men) {
      kill(world, mate)
      view.step(world, STEP)
    }
    const deaths = view.bodies().map(({ death }) => death)
    deaths.slice(1).forEach((death, index) => expect(death).not.toBe(deaths[index]))
    for (const death of deaths.slice(2)) expect([lastShotsDeath, leanDeath, rollingHelmetDeath]).not.toContain(death)
  }
})
