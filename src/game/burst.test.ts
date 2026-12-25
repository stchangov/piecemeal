import { expect, it } from 'vitest'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef, WeaponDef } from '../data/types.ts'
import { STEP } from './clock.ts'
import { fakeMap, fakeRules, seeded } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents } from './world.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 300 }, enemy: { enter: 350, stop: 100 } }
const armed = (weapon: Partial<WeaponDef>): UnitDef => ({ ...testUnit, walkSpeed: 0, jogSpeed: 0, weapon: { ...testUnit.weapon, hitChance: 0, ...weapon } })

/** The times one man shoots at an enemy who stands in range. */
function shotsOf(weapon: Partial<WeaponDef>, seconds: number): number[] {
  const world = createWorld(map, seeded(3), fakeRules)
  for (const [direction, x] of [[1, 160], [-1, 195]] as const) {
    const squad = addSquad(world, armed(direction === 1 ? weapon : {}), 0, direction)
    squad.entering = false
    squad.men[0].x = x
  }
  const times: number[] = []
  for (let time = 0; time < seconds; time += STEP) {
    stepWorld(world, STEP)
    for (const event of takeEvents(world)) if (event.type === 'shot' && event.soldier.direction === 1) times.push(time)
  }
  return times
}

/** Splits shots into bursts wherever there is a gap longer than this. */
function burstsOf(times: number[], gap: number): { sizes: number[]; pauses: number[] } {
  const sizes = [1]
  const pauses: number[] = []
  times.slice(1).forEach((time, index) => {
    const wait = time - times[index]
    if (wait < gap) sizes[sizes.length - 1]++
    else {
      sizes.push(1)
      pauses.push(wait)
    }
  })
  return { sizes: sizes.slice(0, -1), pauses }
}

const burst = { min: 4, max: 8, pauseMin: 0.7, pauseMax: 1.5 }

it('fires bursts of every length allowed, with pauses of different lengths in between', () => {
  const { sizes, pauses } = burstsOf(shotsOf({ interval: 0.1, burst }, 200), 0.3)
  expect(new Set(sizes)).toEqual(new Set([4, 5, 6, 7, 8]))
  expect(Math.min(...pauses)).toBeGreaterThan(0.69)
  expect(Math.min(...pauses)).toBeLessThan(0.8)
  expect(Math.max(...pauses)).toBeLessThan(1.53)
  expect(Math.max(...pauses)).toBeGreaterThan(1.4)
})

it('ends a burst with the magazine and starts a new one after the reload', () => {
  const { sizes, pauses } = burstsOf(shotsOf({ interval: 0.1, magazine: 6, firstMagazine: 6, reloadTime: 3, burst: { ...burst, min: 4, max: 4 } }, 30), 0.3)
  expect(sizes.slice(0, 4)).toEqual([4, 2, 4, 2])
  expect(pauses[1]).toBeCloseTo(3, 1)
})
