import { afterEach, expect, it, vi } from 'vitest'
import { clampCamera, fitCanvas, VIEW_HEIGHT, VIEW_WIDTH } from './view.ts'

it('never scrolls a map that fits the view', () => {
  expect(clampCamera(300, VIEW_WIDTH)).toBe(0)
})

it('keeps the camera inside a wide map', () => {
  expect(clampCamera(-50, VIEW_WIDTH + 500)).toBe(0)
  expect(clampCamera(200, VIEW_WIDTH + 500)).toBe(200)
  expect(clampCamera(900, VIEW_WIDTH + 500)).toBe(500)
})

afterEach(() => vi.unstubAllGlobals())

it.each([[1470, 797, 2], [1277, 719, 1.5], [811, 933, 1]])('has one canvas pixel for every screen pixel, in a window of %i by %i at %f', (innerWidth, innerHeight, devicePixelRatio) => {
  vi.stubGlobal('window', { innerWidth, innerHeight, devicePixelRatio })
  const canvas = { width: 0, height: 0, style: {} as Record<string, string> }
  const scale = fitCanvas(canvas as unknown as HTMLCanvasElement)
  const real = (length: string) => parseFloat(length) * devicePixelRatio
  expect(Number.isInteger(canvas.width) && Number.isInteger(canvas.height)).toBe(true)
  expect(real(canvas.style.width)).toBeCloseTo(canvas.width)
  expect(real(canvas.style.height)).toBeCloseTo(canvas.height)
  // It fills the window one way, and starts on a whole pixel.
  expect(Math.abs(canvas.width - VIEW_WIDTH * scale)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(canvas.height - VIEW_HEIGHT * scale)).toBeLessThanOrEqual(0.5)
  expect(Math.max(canvas.width / innerWidth, canvas.height / innerHeight)).toBeCloseTo(devicePixelRatio, 2)
  for (const side of [canvas.style.left, canvas.style.top]) expect(real(side)).toBeCloseTo(Math.round(real(side)))
})
