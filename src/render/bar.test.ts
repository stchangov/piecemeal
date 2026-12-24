import { expect, it } from 'vitest'
import { laneArea } from '../data/bar.ts'
import { lineUp } from '../data/rules.ts'
import { testMap as map } from '../data/ww2/maps/test.ts'
import { cardAt } from './bar.ts'
import { laneAt } from './map.ts'

it('finds the lane under the pointer, counting the soldiers standing in it', () => {
  for (const [index, { groundY }] of map.lanes.entries()) {
    expect(laneAt(map, groundY)).toBe(index)
    expect(laneAt(map, groundY - 30)).toBe(index)
  }
  // Just past halfway between two lines, counted from the bodies and not the feet.
  expect(laneAt(map, (map.lanes[0].groundY + map.lanes[1].groundY) / 2 - laneArea.rise + 1)).toBe(1)
  expect(laneArea.rise).toBeGreaterThan(0)
  for (let y = map.horizonY; y < map.bottomY; y++) expect(laneAt(map, y)).toBeDefined()
  // The highest helmet in the top lane.
  const top = map.lanes[0].groundY - Math.max(...map.cards.map((unit) => unit.height))
  expect(laneAt(map, top + Math.min(...lineUp.rows) - lineUp.jitter)).toBe(0)
  expect(laneAt(map, map.horizonY - 30)).toBeUndefined()
  expect(laneAt(map, map.bottomY)).toBeUndefined()
})

it('keeps the current lane a few pixels past its border, both ways', () => {
  const border = (map.lanes[0].groundY + map.lanes[1].groundY) / 2 - laneArea.rise
  const { give } = laneArea
  expect(laneAt(map, border + give - 1, 0)).toBe(0)
  expect(laneAt(map, border + give + 1, 0)).toBe(1)
  expect(laneAt(map, border - give + 1, 1)).toBe(1)
  expect(laneAt(map, border - give - 1, 1)).toBe(0)
})

it('finds the card under the pointer', () => {
  expect(cardAt(map, 2, 20, 500)).toBe(0)
  expect(cardAt(map, 2, 150, 500)).toBe(1)
  expect(cardAt(map, 1, 150, 500)).toBeUndefined()
  expect(cardAt(map, 2, 20, 400)).toBeUndefined()
})
