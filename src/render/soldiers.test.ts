import { expect, it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { testUnit } from '../data/testUnit.ts'
import { rowOf } from '../game/line.ts'
import { garrison } from '../game/testMap.ts'
import { createWorld } from '../game/world.ts'
import { createSoldierView } from './soldiers.ts'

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
  const { cover } = testMap
  const drawn: number[] = []
  let fill = ''
  // Only notes where each man stands, and the middle of each wall row where it meets the ground.
  const ctx = {
    save() {}, restore() {}, scale() {}, rotate() {},
    translate: (_: number, y: number) => drawn.push(y),
    set fillStyle(color: string) { fill = color },
    fillRect: (_: number, y: number, __: number, h: number) => {
      if (fill === cover.look.seam) drawn.push(y + h - cover.length / cover.look.rows / 2)
    },
  } as unknown as CanvasRenderingContext2D
  createSoldierView().draw(ctx, world)
  expect(drawn).toHaveLength(15 + 6 * cover.look.rows)
  expect(drawn).toEqual(drawn.toSorted((a, b) => a - b))
})
