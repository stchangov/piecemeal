import { expect, it } from 'vitest'
import { createDebris } from './debris.ts'

const piece = { lane: 0, groundY: 100, scale: 0.25, x: 0, y: 80, vx: 50, vy: -200, w: 10, h: 10, color: '' }

it('never holds more pieces than its limit', () => {
  const debris = createDebris(5)
  for (let i = 0; i < 20; i++) debris.add(piece)
  expect(debris.count()).toBe(5)
})

it('clears pieces after they have lain there and faded', () => {
  const debris = createDebris(5)
  debris.add({ ...piece, stay: 1, fade: 0.5 })
  for (let i = 0; i < 60; i++) debris.step(1 / 60)
  expect(debris.count()).toBe(1)
  for (let i = 0; i < 60; i++) debris.step(1 / 60)
  expect(debris.count()).toBe(0)
})
