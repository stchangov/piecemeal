import { expect, it } from 'vitest'
import { laneArrow } from '../data/bar.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { createWorld } from '../game/world.ts'
import { createLaneArrow, tipOf } from './laneArrow.ts'
import { testCanvas } from './testCanvas.ts'

const { fade, pulse } = laneArrow
const shown = (arrow: ReturnType<typeof createLaneArrow>) => [0, 1, 2].map(arrow.shown)

it('appears and switches lanes at once, and only fades when it leaves', () => {
  const arrow = createLaneArrow()
  expect(shown(arrow)).toEqual([0, 0, 0])
  arrow.step(1, 0.001)
  expect(shown(arrow)).toEqual([0, 1, 0])
  arrow.step(2, 0.001)
  expect(shown(arrow)).toEqual([0, 0, 1])
  arrow.step(undefined, fade / 2)
  expect(arrow.shown(2)).toBeCloseTo(0.5)
  arrow.step(undefined, fade)
  expect(shown(arrow)).toEqual([0, 0, 0])
})

it('pulses slightly, and carries on when the lane changes', () => {
  const arrow = createLaneArrow()
  expect(arrow.pulse()).toBe(1)
  arrow.step(0, pulse.seconds / 4)
  arrow.step(1, pulse.seconds / 4)
  expect(arrow.pulse()).toBeCloseTo(1 - pulse.depth)
  arrow.step(1, pulse.seconds / 2)
  expect(arrow.pulse()).toBeCloseTo(1)
})

it('does not pulse when the lane is full', () => {
  const arrow = createLaneArrow()
  arrow.step(0, pulse.seconds / 2, true)
  expect(arrow.pulse()).toBe(1)
  arrow.step(1, 0, false)
  expect(arrow.pulse()).toBeCloseTo(1 - pulse.depth)
})

it('puts its tip just before the wall the squad takes, or past the one it climbs over', () => {
  const world = createWorld(testMap)
  const [near] = testMap.lanes[1].walls
  const [over] = world.walls.filter((wall) => wall.lane === 1)
  expect(tipOf(world, 1, { to: over })).toBe(near - laneArrow.tip.before)
  expect(tipOf(world, 1, { over })).toBe(near + laneArrow.tip.past)
  expect(tipOf(world, 1)).toBe(near - laneArrow.tip.before)
  for (const tip of [near - 24, near + 66]) {
    const arrow = createLaneArrow()
    arrow.step(1, 0.01, false, tip)
    const { ctx, shapes } = testCanvas()
    arrow.draw(ctx, testMap)
    expect(Math.max(...shapes.flat().map(({ x }) => x))).toBeCloseTo(tip)
  }
})
