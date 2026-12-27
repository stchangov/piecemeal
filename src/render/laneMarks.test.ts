import { describe, expect, it } from 'vitest'
import { deploying as look } from '../data/deploying.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { createLaneMarks, goalOf, lightAt, shareAt, type Goal } from './laneMarks.ts'
import { testCanvas } from './testCanvas.ts'

const FRAME = 1 / 60
const view = { left: 0, right: 960 }
const [near] = testMap.lanes[1].walls
const wall = (x: number) => ({ lane: 1, x, depth: { nearest: 0, furthest: 0 } })
const free = goalOf(testMap, 1, { over: [], to: wall(near) }, true)

type Marks = ReturnType<typeof createLaneMarks>
const run = (marks: Marks, seconds: number, target?: { lane: number; goal: Goal }) => {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) marks.step(FRAME, target)
}
const on = (lane: number, goal = free) => ({ lane, goal })
const drawn = (marks: Marks, at = view) => {
  const canvas = testCanvas()
  marks.draw(canvas.ctx, testMap, at)
  return canvas.rects
}
const isDot = ({ w, h }: { w: number; h: number }) => w === look.dots.w && h === look.dots.h

it('shows only on the lane under the mouse, and comes and goes quickly', () => {
  const marks = createLaneMarks()
  marks.step(FRAME)
  expect(drawn(marks)).toHaveLength(0)
  run(marks, look.fade / 2, on(1))
  expect(marks.shown(1)).toBeCloseTo(0.5)
  run(marks, look.fade, on(1))
  expect([0, 1, 2].map(marks.shown)).toEqual([0, 1, 0])
  run(marks, look.fade + FRAME, on(2))
  expect([0, 1, 2].map(marks.shown)).toEqual([0, 0, 1])
  run(marks, look.fade + FRAME)
  expect(drawn(marks)).toHaveLength(0)
})

it('runs along the whole lane in view, on both borders and in the middle, at the same spots however far it is scrolled', () => {
  const marks = createLaneMarks()
  run(marks, 1, on(1))
  const { groundY } = testMap.lanes[1]
  for (const left of [0, 137, 500]) {
    const rects = drawn(marks, { left, right: left + 960 })
    const dots = rects.filter(isDot)
    const row = rects.filter((rect) => !isDot(rect))
    expect(new Set(dots.map(({ y }) => y))).toEqual(new Set([groundY - look.dots.up, groundY + look.dots.down]))
    for (const some of [dots, row]) {
      const all = some.map(({ x }) => x)
      expect(Math.min(...all)).toBeLessThan(left + 32)
      expect(Math.max(...all)).toBeGreaterThan(left + 960 - 32)
    }
    for (const { x } of dots) expect((x - look.dots.w / 2 - look.dots.first) % look.dots.every).toBeCloseTo(0)
    expect(new Set(rects.map(({ color }) => color))).toEqual(new Set([look.color]))
  }
})

describe('past the wall', () => {
  it('is fainter at once where the squad stops', () => {
    expect(free.x).toBeLessThan(near)
    expect(free.x).toBeGreaterThan(near - 30)
    expect([0, free.x - 1, free.x + 1, 5000].map((at) => shareAt(at, free))).toEqual([1, 1, look.past.share, look.past.share])
  })

  it('gets fainter slowly after the last wall friends hold', () => {
    const goal = goalOf(testMap, 1, { over: [wall(200), wall(near)], to: undefined }, false)
    const [from, to] = look.past.slowly
    expect(shareAt(near + from, goal)).toBe(1)
    const half = shareAt(near + (from + to) / 2, goal)
    expect(half).toBeLessThan(1)
    expect(half).toBeGreaterThan(look.past.share)
    expect(shareAt(near + to, goal)).toBeCloseTo(look.past.share)
  })

  it('is fainter at once behind friends where the squad waits for an order', () => {
    const goal = goalOf(testMap, 1, { over: [], waits: { ...wall(near), depth: { nearest: 14, furthest: 24 } } }, true)
    expect(goal).toEqual({ x: near - 24, stops: true })
  })

  it('is at its faintest by the first wall if the squad may not get there', () => {
    for (const to of [undefined, wall(near)]) {
      const goal = goalOf(testMap, 1, { over: [], to }, false)
      expect(shareAt(near - 200, goal)).toBe(1)
      expect(shareAt(near, goal)).toBeCloseTo(look.past.share)
    }
  })
})

it('has a light that runs from left to right', () => {
  const { wait, speed } = look.light
  for (const at of [0, 200, 400]) expect(lightAt(at, wait + at / speed)).toBeCloseTo(1)
  expect(lightAt(400, wait + 200 / speed)).toBe(0)
})

it('stays for a moment after a click, and is gone soon after', () => {
  const marks = createLaneMarks()
  run(marks, 1, on(1))
  marks.send(1)
  run(marks, look.click[0])
  expect(marks.shown(1)).toBeCloseTo(1)
  run(marks, look.click[1] - look.click[0] + FRAME)
  expect(marks.shown(1)).toBe(0)
})
