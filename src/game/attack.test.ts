import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from './clock.ts'
import { orderAdvance } from './orders.ts'
import { seeded } from './testMap.ts'
import { addSquad, createWorld, stepWorld, type Direction } from './world.ts'

/** How often rifle squads clear the second wall of a lane, on the real map with the real numbers. */
describe('attacking a wall', () => {
  const [rifle] = testMap.cards
  const RUNS = 100

  interface Attack {
    /** A second squad stays on the first wall and fires while the other goes past it. */
    support?: boolean
    /** Another squad fires from the first wall of the next lane. */
    flank?: boolean
    defenders?: 1 | 2
  }

  function wins(lane: number, { support, flank, defenders = 1 }: Attack): number {
    const next = lane === 1 ? 0 : 1
    const [near, far] = testMap.lanes[lane].walls
    const half = (squadRules.gap * (rifle.squadSize - 1)) / 2
    const behind = testMap.cover.width / 2 + squadRules.gap
    let won = 0
    for (let seed = 1; seed <= RUNS; seed++) {
      const world = createWorld(testMap, seeded(seed * 7919))
      const put = (direction: Direction, x: number, at = lane) => {
        const squad = addSquad(world, rifle, at, direction)
        squad.entering = false
        // Half a pixel short, so they still walk into place.
        squad.men.forEach((man, rank) => (man.x = x - direction * (squadRules.gap * rank + 0.5)))
        return squad
      }
      const holding = put(-1, far - half)
      if (defenders === 2) put(-1, far + behind)
      const onWall = put(1, near + half)
      const charge = support ? put(1, near - behind) : onWall
      if (flank) put(1, testMap.lanes[next].walls[0] + half, next)
      for (let step = 0; step < 6; step++) stepWorld(world, STEP)
      expect(holding.settled).toBe(true)
      expect(orderAdvance(charge)).toBe(true)
      const alive = (direction: Direction) => world.soldiers.some((man) => man.direction === direction)
      for (let time = 0; time < 120 && alive(1) && alive(-1); time += STEP) stepWorld(world, STEP)
      if (!alive(-1)) won++
    }
    return won / RUNS
  }

  it.each([0, 1, 2])('almost never works for one squad walking up alone under free fire, lane %i', (lane) => {
    expect(wins(lane, {})).toBeLessThan(0.15)
  })

  it.each([0, 1])('usually works with a second squad firing from the wall behind, lane %i', (lane) => {
    expect(wins(lane, { support: true })).toBeGreaterThan(0.7)
  })

  it('works about half the time in the lowest lane, where the walls are too far apart for everybody to help', () => {
    const share = wins(2, { support: true })
    expect(share).toBeGreaterThan(0.3)
    expect(share).toBeLessThan(0.7)
  })

  it('usually works with a second squad firing from the next lane', () => {
    expect(wins(0, { flank: true })).toBeGreaterThan(0.7)
  })

  it('usually fails with two squads against two, but not with a third in the next lane', () => {
    expect(wins(0, { support: true, defenders: 2 })).toBeLessThan(0.3)
    expect(wins(0, { support: true, flank: true, defenders: 2 })).toBeGreaterThan(0.6)
  })
})
