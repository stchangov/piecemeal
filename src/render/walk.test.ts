import { expect, it } from 'vitest'
import { testUnit } from '../data/testUnit.ts'
import { cycleLength, footAt } from './walk.ts'

const { walk, height, figure } = testUnit

it('keeps a planted foot still on the ground while the body moves on', () => {
  const pixels = height / figure.height
  const onScreen = (phase: number) => phase * cycleLength(testUnit) + footAt(phase, walk).x * pixels
  expect(onScreen(0.5)).toBeCloseTo(onScreen(0.05))
  expect(footAt(0.3, walk).lift).toBe(0)
})

it('always has at least one foot down', () => {
  for (let phase = 0; phase < 1; phase += 0.01) {
    expect(Math.min(footAt(phase, walk).lift, footAt(phase + 0.5, walk).lift)).toBe(0)
  }
})

it('peels the heel up at the back and lands heel first', () => {
  expect(footAt(0.2, walk).tilt).toBe(0)
  expect(footAt(walk.planted, walk).tilt).toBeCloseTo(walk.footTilt)
  const comingDown = walk.planted + (1 - walk.planted) * walk.comeDownAt
  expect(footAt(comingDown, walk).tilt).toBeCloseTo(-walk.toeUp)
  expect(footAt(0.999, walk).tilt).toBeCloseTo(0, 2)
})
