import { describe, expect, it } from 'vitest'
import { deploying as look } from '../data/deploying.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { createLaneMarks, goalOf, lightAt, type Goal } from './laneMarks.ts'
import { testCanvas } from './testCanvas.ts'

const FRAME = 1 / 60
const view = { left: 0, right: 960 }
const [near] = testMap.lanes[1].walls
const free: Goal = { over: [], x: near, stops: true }
const wall = (x: number) => ({ lane: 1, x, depth: { nearest: 0, furthest: 0 } })

type Marks = ReturnType<typeof createLaneMarks>
const run = (marks: Marks, seconds: number, target?: { lane: number; full: boolean; goal: Goal }) => {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) marks.step(FRAME, target)
}
const on = (lane: number, goal = free, full = false) => ({ lane, full, goal })
const drawn = (marks: Marks, at = view) => {
  const canvas = testCanvas()
  marks.draw(canvas.ctx, testMap, at)
  return canvas
}
/** The size of the blocks of each chevron, by where its first block starts. */
const chevrons = (marks: Marks, at = view) => {
  const { rects } = drawn(marks, at)
  return Array.from({ length: rects.length / 5 }, (_, i) => ({ x: rects[i * 5].x - rects[i * 5].w / 2, tip: rects[i * 5 + 2].x + rects[i * 5 + 2].w / 2, h: rects[i * 5].h })).sort((a, b) => a.x - b.x)
}

it('shows only on the lane under the mouse, and comes and goes quickly', () => {
  const marks = createLaneMarks()
  marks.step(FRAME)
  expect(drawn(marks).rects).toHaveLength(0)
  run(marks, look.fade / 2, on(1))
  expect(marks.shown(1)).toBeCloseTo(0.5)
  run(marks, look.fade, on(1))
  expect([0, 1, 2].map(marks.shown)).toEqual([0, 1, 0])
  run(marks, look.fade + FRAME, on(2))
  expect([0, 1, 2].map(marks.shown)).toEqual([0, 0, 1])
  run(marks, look.fade + FRAME)
  expect(drawn(marks).rects).toHaveLength(0)
})

describe('a free wall', () => {
  it('has one row up to a bigger chevron right in front of it', () => {
    const marks = createLaneMarks()
    run(marks, look.fade + FRAME, on(1))
    const row = chevrons(marks)
    const last = row.at(-1)!
    expect(last.tip).toBeCloseTo(near - look.last.tip)
    expect(last.h).toBeCloseTo(look.chevron.h * look.last.size)
    for (const { h } of row.slice(0, -1)) expect(h).toBeLessThan(last.h)
    row.slice(1, -1).forEach(({ x }, i) => expect(Math.abs(x - row[i].x - look.row.every)).toBeLessThan(1))
  })

  it('whitens as its marks come, and no other wall does', () => {
    const marks = createLaneMarks()
    run(marks, 1, on(1))
    expect(marks.marks.whiteOf(1, near)).toBeCloseTo(look.wallMark.white)
    expect(marks.marks.whiteOf(1, testMap.lanes[1].walls[1])).toBe(0)
    expect(marks.marks.whiteOf(0, near)).toBe(0)
  })
})

describe('a wall friends hold', () => {
  const goal = goalOf(testMap, 1, { over: [wall(near)], to: undefined }, false)

  it('has a chevron on top of the bags and fainter ones past it, none bigger', () => {
    const marks = createLaneMarks()
    run(marks, look.fade + FRAME, on(1, goal))
    const row = chevrons(marks)
    expect(row.filter(({ x }) => x > near)).toHaveLength(look.onward.at.length)
    expect(Math.max(...row.map(({ h }) => h))).toBeLessThan(look.chevron.h * look.last.size)
    for (const { x, tip } of row) expect(tip < near - 16 || x > near + 16).toBe(true)
    expect(marks.marks.layers(testMap)).toHaveLength(1)
    expect(marks.marks.whiteOf(1, near)).toBe(0)
  })
})

it('fades out before the first wall if the squad may not get there', () => {
  const marks = createLaneMarks()
  for (const to of [undefined, wall(near)]) run(marks, 1, on(1, goalOf(testMap, 1, { over: [], to }, false)))
  const row = chevrons(marks)
  expect(row.at(-1)!.tip).toBeLessThan(near - 12)
  row.slice(1).forEach(({ x }, i) => expect(Math.abs(x - row[i].x - look.row.every)).toBeLessThan(1.1))
  expect(marks.marks.whiteOf(1, near)).toBe(0)
})

it('lights the chevrons from left to right, ending with the last', () => {
  const brightest = (before: number) => {
    const times = Array.from({ length: 130 }, (_, i) => i / 60)
    return times.reduce((best, time) => (lightAt(before, free, { time }) > lightAt(before, free, { time: best }) ? time : best), 0)
  }
  const [first, middle, last] = [300, 150, 32].map(brightest)
  expect(first).toBeLessThan(middle)
  expect(middle).toBeLessThan(last)
})

it('sends one quick light after a click, and is gone soon after', () => {
  const marks = createLaneMarks()
  run(marks, 1, on(1))
  marks.send(1)
  run(marks, look.click.fade[0])
  expect(marks.shown(1)).toBeCloseTo(1)
  run(marks, look.click.fade[1] - look.click.fade[0] + FRAME)
  expect(marks.shown(1)).toBe(0)
})

it('is gray with a bar on a full lane, with no chevrons or light', () => {
  const marks = createLaneMarks()
  run(marks, 1, on(1, free, true))
  const before = drawn(marks).rects
  expect(new Set(before.map(({ color }) => color))).toEqual(new Set([look.full.color]))
  run(marks, 0.7, on(1, free, true))
  expect(drawn(marks).rects).toEqual(before)
  expect(marks.marks.whiteOf(1, near)).toBe(0)
  // Scrolled, the bar stays at the edge of the view.
  expect(Math.min(...drawn(marks, { left: 200, right: 1160 }).rects.map(({ x }) => x))).toBeGreaterThan(200)
})

it('points back from the edge when the stop is out of view', () => {
  const marks = createLaneMarks()
  run(marks, 1, on(1))
  const row = chevrons(marks, { left: near + 100, right: near + 1060 })
  expect(row).toHaveLength(look.back.at.length)
  for (const { x, tip } of row) expect(tip).toBeLessThan(x)
})
