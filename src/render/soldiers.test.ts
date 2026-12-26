import { expect, it, vi } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { testUnit } from '../data/testUnit.ts'
import { rowOf } from '../game/line.ts'
import { garrison } from '../game/testMap.ts'
import { createWorld } from '../game/world.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'
import { pile, wallPieces } from './walls.ts'

it('draws every soldier clearly nearer his own lane than the next', () => {
  const rows = Array.from({ length: 200 }, (_, id) => rowOf({ id, rank: id % rifleman.squadSize }))
  const lanes = testMap.lanes.map((lane) => lane.groundY)
  const spacing = Math.min(...lanes.slice(1).map((y, index) => y - lanes[index]))
  // Even the lowest man of one lane and the highest of the next leave a soldier's height between their feet.
  expect(spacing - (Math.max(...rows) - Math.min(...rows))).toBeGreaterThan(rifleman.height)
  expect(new Set(rows.map((row) => row.toFixed(1))).size).toBeGreaterThan(20)
})

it('draws men and wall pieces in one order, from the top of the screen to the bottom', () => {
  const world = createWorld(testMap, () => 0.5)
  for (const lane of [2, 0, 1]) garrison(world, { ...testUnit, squadSize: 5 }, lane, lane === 1 ? -1 : 1)
  world.soldiers.reverse()
  // Notes where each man stands, and where every piece of a wall comes in that order.
  const drawn: number[] = []
  const inOrder = testMap.lanes.flatMap((_, lane) => wallPieces(testMap, lane))
  for (const piece of inOrder) {
    const { draw } = piece
    vi.spyOn(piece, 'draw').mockImplementation((ctx) => {
      drawn.push(piece.y)
      quiet = true
      draw(ctx)
      quiet = false
    })
  }
  let quiet = false
  const ctx = {
    save() {}, restore() {}, scale() {}, rotate() {}, fillRect() {},
    translate: (_: number, y: number) => quiet || drawn.push(y),
  } as unknown as CanvasRenderingContext2D
  createSoldierView().draw(ctx, world)
  vi.restoreAllMocks()
  expect(drawn).toHaveLength(15 + inOrder.length)
  expect(drawn).toEqual(drawn.toSorted((a, b) => a - b))
})

it('piles every wall differently, but the same way each time', () => {
  const record = (seed: number) => {
    const calls: number[][] = []
    const note = (...numbers: number[]) => calls.push(numbers)
    const ctx = { save() {}, restore() {}, translate: note, rotate: note, fillRect: note } as unknown as CanvasRenderingContext2D
    for (const { draw } of pile(testMap.cover, 0, 0, seed)) draw(ctx)
    return JSON.stringify(calls)
  }
  expect(record(3)).toBe(record(3))
  expect(new Set([1, 2, 3, 4, 5, 6].map(record)).size).toBe(6)
})

it('marks a wall by making its own bags whitish, and leaves everything else as it is', () => {
  const world = createWorld(testMap, () => 0.5)
  garrison(world, rifleman, 0, 1)
  const view = createSoldierView()
  const drawn = (marked?: { lane: number; x: number }) => {
    const { ctx, rects } = testCanvas()
    view.draw(ctx, world, marked && { whiteOf: (lane, wall) => (lane === marked.lane && wall === marked.x ? 0.2 : 0), layers: () => [] })
    return rects
  }
  const x = testMap.lanes[0].walls[0]
  const [plain, marked] = [drawn(), drawn({ lane: 0, x })]
  // The same blocks in the same places: no box around them.
  const places = (rects: typeof plain) => rects.map(({ color: _, ...place }) => place)
  expect(places(marked)).toEqual(places(plain))
  const changed = plain.filter(({ color }, i) => color !== marked[i].color)
  const bags = wallPieces(testMap, 0).filter(({ wall }) => wall === x)
  expect(changed.length).toBeGreaterThan(2 * bags.length)
  for (const rect of changed) expect(Math.abs(rect.x - x)).toBeLessThan(25)
  const uniform = rifleman.figure.parts.map(({ color }) => color)
  for (const { color } of changed) expect(uniform).not.toContain(color)
})

it('keeps the bags of every wall out of the lane below', () => {
  testMap.lanes.slice(0, -1).forEach(({ groundY }, lane) => {
    const halfway = (groundY + testMap.lanes[lane + 1].groundY) / 2
    let y = 0
    let turn = 0
    let lowest = 0
    const ctx = {
      save() {},
      restore() { [y, turn] = [0, 0] },
      translate(_: number, down: number) { y = down },
      rotate(angle: number) { turn = angle },
      fillRect(left: number, top: number, w: number, h: number) {
        for (const side of [left, left + w]) lowest = Math.max(lowest, y + side * Math.sin(turn) + (top + h) * Math.cos(turn))
      },
    } as unknown as CanvasRenderingContext2D
    for (const { draw } of wallPieces(testMap, lane)) draw(ctx)
    expect(lowest).toBeGreaterThan(groundY + 27)
    expect(lowest).toBeLessThanOrEqual(halfway)
  })
})

