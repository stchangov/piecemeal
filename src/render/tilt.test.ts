import { expect, it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type Direction } from '../game/world.ts'
import { createSoldierView } from './soldiers.ts'

const BARREL = rifleman.figure.parts.filter((part) => part.kind === 'gun').at(-1)!

/** Stands in for a canvas and notes how steeply the barrel is drawn. Positive points down the screen. */
function barrelSlope(draw: (ctx: CanvasRenderingContext2D) => void): number {
  let angle = 0
  let flip = 1
  let slope = NaN
  const saved: [number, number][] = []
  const ctx = {
    fillStyle: '',
    save: () => saved.push([angle, flip]),
    restore: () => ([angle, flip] = saved.pop()!),
    translate() {},
    scale: (x: number) => (flip *= Math.sign(x)),
    rotate: (by: number) => (angle += by),
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
    fillRect() {
      if (ctx.fillStyle === BARREL.color) slope = angle
    },
  }
  draw(ctx as unknown as CanvasRenderingContext2D)
  return slope
}

/** One soldier in the middle lane, aiming at an enemy in some lane. */
function slopeToward(lane: number, direction: Direction): number {
  const calm = { ...rifleman, squadSize: 1, weapon: { ...rifleman.weapon, hitChance: 0, interval: 100 } }
  const world = createWorld(withoutWalls(testMap), () => 0.5)
  const view = createSoldierView()
  const [man] = addSquad(world, calm, 1, direction).men
  const [enemy] = addSquad(world, calm, lane, -direction as Direction).men
  man.x = 480 - 100 * direction
  enemy.x = 480 + 100 * direction
  for (let i = 0; i < 4 / STEP; i++) {
    stepWorld(world, STEP)
    view.step(world, STEP)
  }
  expect(man.target).toBe(enemy)
  world.soldiers = [man]
  return barrelSlope((ctx) => view.draw(ctx, world))
}

it.each([1, -1] as const)('tilts the gun toward the lane he fires into, facing %i', (direction) => {
  const level = slopeToward(1, direction)
  expect(level).toBeCloseTo(0, 2)
  // A few degrees, no more.
  for (const tilt of [slopeToward(2, direction), -slopeToward(0, direction)]) {
    expect(tilt).toBeGreaterThan(0.05)
    expect(tilt).toBeLessThan(0.2)
  }
})
