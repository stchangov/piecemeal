import { expect, it } from 'vitest'
import { casing as look } from '../data/effects.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { garrison } from '../game/testMap.ts'
import { createWorld } from '../game/world.ts'
import { createCasings } from './casings.ts'
import { createSoldierView } from './soldiers.ts'

const fired = { groundY: 100, scale: 0.25, x: 0, y: 78, vx: 70, vy: -300, w: 10, h: 4.5 }

it('bounces once, lies there for a while and is gone', () => {
  const casings = createCasings()
  casings.add(fired)
  const [casing] = casings.all()
  let bounces = 0
  let last = 0
  let stillAt = 0
  for (let time = 0; casings.all().length > 0; time += STEP) {
    casings.step(STEP)
    if (last > 0 && casing.vy < 0) bounces++
    last = casing.vy
    if (casing.still && stillAt === 0) stillAt = time
    expect(time).toBeLessThan(look.stay + look.fade + 0.1)
  }
  expect(bounces).toBe(1)
  expect(casing.x).toBeGreaterThan(0)
  expect(Math.abs(casing.y - 100)).toBeLessThan(2)
  // The page counts its two seconds from the shot, so a little less on the ground.
  expect(look.stay + look.fade - stillAt).toBeGreaterThan(1.3)
})

it('never holds more casings than its limit', () => {
  const casings = createCasings(5)
  for (let i = 0; i < 20; i++) casings.add(fired)
  expect(casings.all()).toHaveLength(5)
})

it('throws out one casing for every shot', () => {
  const world = createWorld(testMap, () => 0.5)
  const squad = garrison(world, rifleman, 0, 1)
  const view = createSoldierView()
  view.step(world, STEP)
  expect(view.casings()).toBe(0)
  for (const soldier of squad.men.slice(0, 3)) world.events.push({ type: 'shot', soldier, target: soldier, hit: false })
  view.step(world, STEP)
  expect(view.casings()).toBe(3)
})
