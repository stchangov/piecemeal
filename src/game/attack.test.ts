import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from './clock.ts'
import { orderAdvance } from './orders.ts'
import { garrison, seeded } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction } from './world.ts'

/** How often rifle squads clear the second wall of a lane, on the real map with the real numbers. */
describe('attacking a wall', () => {
  const [rifle] = testMap.cards
  const RUNS = 100

  interface Attack {
    /** A second squad stays on the first wall and fires while the other goes past it. */
    support?: boolean
    /** It climbs past its friends by itself, instead of waiting behind them for an order. */
    byItself?: boolean
    /** Another squad fires from the first wall of the next lane. */
    flank?: boolean
    defenders?: 1 | 2
  }

  function wins(lane: number, { support, byItself = false, flank, defenders = 1 }: Attack): number {
    const next = lane === 1 ? 0 : 1
    const [near, far] = testMap.lanes[lane].walls
    const { line, slant } = testMap.cover
    const waiting = Math.max(...line.map((spot) => spot.behind + Math.abs(spot.across) * slant)) + squadRules.gap
    let won = 0
    for (let seed = 1; seed <= RUNS; seed++) {
      const world = createWorld(testMap, seeded(seed * 7919), { ...squadRules, climbsPastFriends: byItself })
      const put = (direction: Direction, x: number) => {
        const squad = addSquad(world, rifle, lane, direction)
        squad.entering = false
        // Half a pixel short, so they still walk into place.
        squad.men.forEach((man, rank) => Object.assign(man, { x: x - direction * (squadRules.gap * rank + 0.5), speed: 0, jogs: false }))
        return squad
      }
      const holding = garrison(world, rifle, lane, -1)
      const onWall = garrison(world, rifle, lane, 1)
      if (flank) garrison(world, rifle, next, 1)
      if (defenders === 2) put(-1, far + waiting)
      const charge = support ? put(1, near - waiting) : onWall
      for (let step = 0; step < 6; step++) stepWorld(world, STEP)
      expect(holding.settled).toBe(true)
      if (!byItself) expect(orderAdvance(world, charge)).toBe(true)
      const alive = (direction: Direction) => world.soldiers.some((man) => man.direction === direction)
      // It is also over once nobody has fired for a while, because nobody left can reach anyone.
      for (let time = 0, quiet = 0; time < 120 && quiet < 12 && alive(1) && alive(-1); time += STEP) {
        stepWorld(world, STEP)
        quiet = takeEvents(world).length > 0 ? 0 : quiet + STEP
      }
      if (!alive(-1)) won++
    }
    return won / RUNS
  }

  it.each([0, 1, 2])('almost never works for one squad walking up alone under free fire, lane %i', (lane) => {
    expect(wins(lane, {})).toBeLessThan(0.15)
  }, 20_000)

  it.each([0, 1])('usually works with a second squad firing from the wall behind, lane %i', (lane) => {
    expect(wins(lane, { support: true })).toBeGreaterThan(0.7)
  }, 20_000)

  it('works more often than not in the lowest lane, where only some can reach across', () => {
    expect(wins(2, { support: true })).toBeGreaterThan(0.5)
  }, 20_000)

  it('usually works for a squad that climbs past its friends by itself', () => {
    expect(wins(0, { support: true, byItself: true })).toBeGreaterThan(0.7)
    expect(wins(2, { support: true, byItself: true })).toBeGreaterThan(0.7)
  }, 20_000)

  it('usually works with a second squad firing from the next lane', () => {
    expect(wins(0, { flank: true })).toBeGreaterThan(0.7)
    expect(wins(2, { flank: true })).toBeGreaterThan(0.7)
  }, 20_000)

  it('usually fails with two squads against two', () => {
    expect(wins(0, { support: true, defenders: 2 })).toBeLessThan(0.35)
  }, 20_000)

  it('usually works with two squads and a third in the next lane against two', () => {
    expect(wins(0, { support: true, flank: true, defenders: 2 })).toBeGreaterThan(0.6)
  }, 20_000)
})
