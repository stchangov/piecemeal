import { expect, it } from 'vitest'
import { laneArrow } from '../data/bar.ts'
import { createLaneArrow } from './laneArrow.ts'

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
