import { expect, it } from 'vitest'
import { clampCamera, VIEW_WIDTH } from './view.ts'

it('never scrolls a map that fits the view', () => {
  expect(clampCamera(300, VIEW_WIDTH)).toBe(0)
})

it('keeps the camera inside a wide map', () => {
  expect(clampCamera(-50, VIEW_WIDTH + 500)).toBe(0)
  expect(clampCamera(200, VIEW_WIDTH + 500)).toBe(200)
  expect(clampCamera(900, VIEW_WIDTH + 500)).toBe(500)
})
