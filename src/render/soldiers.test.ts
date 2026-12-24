import { expect, it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { rowOf } from './soldiers.ts'

it('draws every soldier clearly nearer his own lane than the next', () => {
  const rows = Array.from({ length: 200 }, (_, id) => rowOf({ id, rank: id % rifleman.squadSize }))
  const lanes = testMap.lanes.map((lane) => lane.groundY)
  const spacing = Math.min(...lanes.slice(1).map((y, index) => y - lanes[index]))
  // Even the lowest man of one lane and the highest of the next leave a soldier's height between their feet.
  expect(spacing - (Math.max(...rows) - Math.min(...rows))).toBeGreaterThan(rifleman.height)
  expect(new Set(rows.map((row) => row.toFixed(1))).size).toBeGreaterThan(20)
})
