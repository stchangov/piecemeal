import { expect, it } from 'vitest'
import { testMap as map } from '../data/ww2/maps/test.ts'
import { cardAt } from './bar.ts'
import { laneAt } from './map.ts'

it('finds the lane under the pointer, counting the soldiers standing in it', () => {
  for (const [index, { groundY }] of map.lanes.entries()) {
    expect(laneAt(map, groundY)).toBe(index)
    expect(laneAt(map, groundY - 30)).toBe(index)
  }
  expect(laneAt(map, map.horizonY - 1)).toBeUndefined()
  expect(laneAt(map, map.bottomY)).toBeUndefined()
})

it('finds the card under the pointer', () => {
  expect(cardAt(map, 2, 20, 500)).toBe(0)
  expect(cardAt(map, 2, 150, 500)).toBe(1)
  expect(cardAt(map, 1, 150, 500)).toBeUndefined()
  expect(cardAt(map, 2, 20, 400)).toBeUndefined()
})
