import { describe, expect, it } from 'vitest'
import { testUnit as unit } from '../data/testUnit.ts'
import type { MapDef } from '../data/types.ts'
import { createClock, STEP } from './clock.ts'
import { addSoldier, createWorld, stepWorld } from './world.ts'

// Made up numbers, so tuning the real data never breaks these tests.
const map: MapDef = {
  id: 'fake', name: 'Fake', width: 200, leftEnd: 10, rightEnd: 110,
  lanes: [{ groundY: 0 }, { groundY: 50 }], laneThickness: 10, horizonY: 0, bottomY: 100,
  colors: { sky: '', ground: '', lane: '', laneEdge: '', bar: '' },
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
    expect(soldier.state).toBe('stopped')
  })

  it('works the same way going left', () => {
    const world = createWorld(map)
    const soldier = addSoldier(world, unit, 0, -1)
    expect(soldier.x).toBe(110)
    stepWorld(world, 1)
    expect(soldier.x).toBe(90)
    stepWorld(world, 10)
    expect(soldier.x).toBe(10)
    expect(soldier.state).toBe('stopped')
  })

  it('refuses a lane the map does not have', () => {
    expect(() => addSoldier(createWorld(map), unit, 2, 1)).toThrow()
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
