import { describe, expect, it } from 'vitest'
import { testUnit as unit } from '../data/testUnit.ts'
import type { MapDef, UnitDef } from '../data/types.ts'
import { createClock, STEP } from './clock.ts'
import { TINY } from './line.ts'
import { fakeMap as map, fakeRules } from './testMap.ts'
import { addSquad, createWorld as newWorld, stepWorld, takeEvents, type Direction, type Soldier, type World } from './world.ts'

const createWorld = (on: MapDef, random?: () => number) => newWorld(on, random, fakeRules)
/** One soldier who is already past the entrance. */
function addSoldier(world: World, one: UnitDef, lane: number, direction: Direction): Soldier {
  const squad = addSquad(world, { ...one, squadSize: 1 }, lane, direction)
  squad.entering = false
  return squad.men[0]
}

describe('walking', () => {
  it('starts at the entry end and moves at the unit speed', () => {
    const world = createWorld(map)
    const soldier = addSoldier(world, unit, 1, 1)
    expect(soldier.x).toBe(10)
    stepWorld(world, 0.5)
    expect(soldier.x).toBe(20)
    expect(soldier.lane).toBe(1)
  })

  it('stops exactly at the end of the lane and stays there', () => {
    const world = createWorld(map)
    const soldier = addSoldier(world, unit, 0, 1)
    stepWorld(world, 4.9)
    expect(soldier.state).toBe('walking')
    stepWorld(world, 1)
    stepWorld(world, 1)
    expect(soldier.x).toBe(110)
    expect(soldier.state).toBe('standing')
  })

  it('works the same way going left', () => {
    const world = createWorld(map)
    const soldier = addSoldier(world, unit, 0, -1)
    expect(soldier.x).toBe(110)
    stepWorld(world, 1)
    expect(soldier.x).toBe(90)
    stepWorld(world, 10)
    stepWorld(world, 1)
    expect(soldier.x).toBe(10)
    expect(soldier.state).toBe('standing')
  })

  it('refuses a lane the map does not have', () => {
    expect(() => addSoldier(createWorld(map), unit, 3, 1)).toThrow()
  })
})

/** Two enemies in the same lane, 100 apart, with a weapon range of 40. */
function duel(random = () => 0.5, left = unit, right = unit) {
  const world = createWorld(map, random)
  return { world, green: addSoldier(world, left, 0, 1), gray: addSoldier(world, right, 0, -1) }
}

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

const types = (world: World) => takeEvents(world).map((event) => event.type)
const armed = (weapon: Partial<typeof unit.weapon>) => ({ ...unit, weapon: { ...unit.weapon, ...weapon } })
const harmless = armed({ hitChance: 0 })

describe('fighting', () => {
  it('stops both sides when they come into range', () => {
    const { world, green, gray } = duel(undefined, harmless, harmless)
    run(world, 3)
    expect(green.state).toBe('fighting')
    expect(gray.state).toBe('fighting')
    expect(gray.x - green.x).toBeLessThanOrEqual(40 + TINY)
    expect(gray.x - green.x).toBeGreaterThan(38)
  })

  it('ignores enemies two lanes away', () => {
    const world = createWorld(map)
    const green = addSoldier(world, unit, 0, 1)
    addSoldier(world, unit, 2, -1)
    run(world, 3)
    expect(green.state).toBe('walking')
  })

  it('raises the weapon before the first shot, then waits between shots', () => {
    const { world, green } = duel(undefined, harmless, harmless)
    let time = 0
    let met = 0
    const shots: number[] = []
    run(world, 5, () => {
      time += STEP
      if (!met && green.state === 'fighting') met = time
      for (const event of takeEvents(world)) {
        if (event.type === 'shot' && event.soldier === green) shots.push(time)
      }
    })
    expect(shots[0] - met).toBeCloseTo(0.5, 1)
    expect(shots[1] - shots[0]).toBeCloseTo(1, 1)
  })

  it('takes health on a hit and none on a miss', () => {
    const { world, green, gray } = duel(undefined, unit, harmless)
    run(world, 2.5)
    expect(gray.health).toBe(50)
    expect(green.health).toBe(100)
    expect(types(world)).toContain('hit')
  })

  it('lets two soldiers kill each other in the same moment', () => {
    const deadly = armed({ damageMin: 100, damageMax: 100 })
    const { world } = duel(undefined, deadly, deadly)
    run(world, 3)
    expect(world.soldiers).toEqual([])
    expect(types(world)).toEqual(['shot', 'hit', 'shot', 'hit', 'died', 'died'])
  })

  it('lowers the weapon before moving on, then walks to the end', () => {
    const deadly = armed({ damageMin: 100, damageMax: 100 })
    const { world, green } = duel(undefined, deadly, harmless)
    let stoppedAt = 0
    run(world, 8, () => {
      if (green.state === 'fighting') stoppedAt = green.x
      if (green.state === 'lowering') expect(green.x).toBe(stoppedAt)
      if (green.state === 'walking') expect(green.raised).toBe(0)
    })
    expect(world.soldiers).toEqual([green])
    expect(green).toMatchObject({ state: 'standing', raised: 0 })
    expect(green.x).toBeCloseTo(110)
  })

  it('fights an enemy who turns up while he waits at the end of the lane', () => {
    const world = createWorld(map, () => 0.5)
    const green = addSoldier(world, unit, 0, 1)
    run(world, 6)
    expect(green.state).toBe('standing')
    addSoldier(world, harmless, 0, -1)
    run(world, 3)
    expect(world.soldiers).toEqual([green])
    expect(green.state).toBe('standing')
  })
})

/** A soldier facing one enemy who is already in range. The enemy never hits back. */
function range(weapon: Partial<typeof unit.weapon>, random: () => number) {
  const world = createWorld({ ...map, enemy: { enter: 40, stop: 10 } }, random)
  return { world, shooter: addSoldier(world, armed(weapon), 0, 1), target: addSoldier(world, harmless, 0, -1) }
}

/** Runs until the soldier has fired this many shots and returns when each one came. */
function shotTimes(world: World, shooter: object, count: number): number[] {
  const times: number[] = []
  for (let step = 1; times.length < count && step < 6000; step++) {
    stepWorld(world, STEP)
    for (const event of takeEvents(world)) {
      if (event.type === 'shot' && event.soldier === shooter) times.push(step * STEP)
    }
  }
  return times
}

describe('chance', () => {
  // Hits always land here, so a fixed random only picks the damage and the timing.
  const spread = { damageMin: 10, damageMax: 20, intervalSpread: 0.2 }

  it('keeps damage between the lowest and highest', () => {
    const low = range(spread, () => 0)
    shotTimes(low.world, low.shooter, 1)
    expect(low.target.health).toBe(90)
    const high = range(spread, () => 0.999)
    shotTimes(high.world, high.shooter, 1)
    expect(high.target.health).toBeCloseTo(80, 1)
  })

  it('varies the first shot and the time between shots', () => {
    const early = range({ ...spread, hitChance: 0 }, () => 0)
    const late = range({ ...spread, hitChance: 0 }, () => 0.999)
    const [firstEarly, secondEarly] = shotTimes(early.world, early.shooter, 2)
    const [firstLate, secondLate] = shotTimes(late.world, late.shooter, 2)
    expect(firstEarly).toBeCloseTo(0.5, 1)
    expect(firstLate).toBeCloseTo(0.7, 1)
    expect(secondEarly - firstEarly).toBeCloseTo(0.8, 1)
    expect(secondLate - firstLate).toBeCloseTo(1.2, 1)
  })

  it('kills with a headshot whatever health is left', () => {
    const { world, shooter } = range({ headshotChance: 0.05 }, () => 0.04)
    shotTimes(world, shooter, 1)
    expect(world.soldiers).toEqual([shooter])
  })

  it('reports a headshot death, and a normal one as normal', () => {
    const died = (headshotChance: number) => {
      const { world } = range({ headshotChance, damageMin: 100, damageMax: 100 }, () => 0.04)
      const deaths: boolean[] = []
      run(world, 1, () => {
        for (const event of takeEvents(world)) if (event.type === 'died') deaths.push(event.headshot)
      })
      return deaths
    }
    expect(died(0.05)).toEqual([true])
    expect(died(0.03)).toEqual([false])
  })
})

describe('several soldiers', () => {
  it('shoots the nearest enemy', () => {
    const world = createWorld({ ...map, enemy: { enter: 40, stop: 10 } }, () => 0.5)
    const green = addSoldier(world, unit, 0, 1)
    const far = addSoldier(world, harmless, 0, -1)
    const near = addSoldier(world, harmless, 0, -1)
    near.x = 30
    shotTimes(world, green, 1)
    expect(near.health).toBe(50)
    expect(far.health).toBe(100)
  })

  it('counts only one of several hits as the one that killed him', () => {
    const world = createWorld({ ...map, enemy: { enter: 40, stop: 10 } }, () => 0.5)
    const deadly = armed({ damageMin: 100, damageMax: 100, headshotChance: 1 })
    addSquad(world, { ...deadly, squadSize: 4 }, 0, 1)
    for (const man of world.soldiers) man.x = 10
    addSoldier(world, harmless, 0, -1)
    const fatal: boolean[] = []
    let deaths = 0
    run(world, 1, () => {
      for (const event of takeEvents(world)) {
        if (event.type === 'hit') fatal.push(event.fatal)
        if (event.type === 'died') deaths++
      }
    })
    expect(fatal).toEqual([true, false, false, false])
    expect(deaths).toBe(1)
  })
})

describe('clock', () => {
  it('runs equal steps and carries the remainder over', () => {
    const steps: number[] = []
    const run = createClock((dt) => steps.push(dt))
    run(STEP * 1.5)
    expect(steps).toEqual([STEP])
    run(STEP * 0.75)
    expect(steps).toEqual([STEP, STEP])
  })

  it('does not race ahead after a long pause', () => {
    let time = 0
    createClock((dt) => (time += dt))(60)
    expect(time).toBeLessThanOrEqual(0.25 + STEP)
  })
})
