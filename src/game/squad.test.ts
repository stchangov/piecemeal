import { describe, expect, it } from 'vitest'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef } from '../data/types.ts'
import { STEP } from './clock.ts'
import { fakeMap, fakeRules } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Squad, type World } from './world.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 300 }, enemy: { enter: 350, stop: 100 } }
const three: UnitDef = { ...testUnit, squadSize: 3 }
const harmless: UnitDef = { ...three, weapon: { ...testUnit.weapon, hitChance: 0 } }

const newWorld = (random = () => 0.5) => createWorld(map, random, fakeRules)
const places = (squad: Squad) => squad.men.map((man) => Math.round(man.x))

/** Moves a squad so its front man stands at x. */
function putAt(squad: Squad, x: number): void {
  squad.men.forEach((man, place) => (man.x = x - squad.direction * fakeRules.gap * place))
}

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

describe('spacing', () => {
  it('sends a squad in spread out and keeps it that way to the end of the lane', () => {
    const world = newWorld()
    const squad = addSquad(world, three, 0, 1)
    expect(places(squad)).toEqual([50, 45, 40])
    run(world, 5)
    expect(places(squad)).toEqual([150, 145, 140])
    run(world, 10)
    expect(places(squad)).toEqual([300, 295, 290])
    expect(squad.men.every((man) => man.state === 'standing')).toBe(true)
  })

  it('stops the whole squad when the front man has an enemy in range', () => {
    const world = newWorld()
    const squad = addSquad(world, harmless, 0, 1)
    putAt(addSquad(world, harmless, 0, -1), 200)
    putAt(squad, 159)
    stepWorld(world, STEP)
    expect(squad.halted).toBe(false)
    putAt(squad, 160)
    stepWorld(world, STEP)
    expect(squad.men.map((man) => man.state)).toEqual(['fighting', 'fighting', 'fighting'])
  })

  it('lets the men behind shoot further than their weapon range', () => {
    const world = newWorld()
    const squad = addSquad(world, harmless, 0, 1)
    const lone = addSquad(world, { ...harmless, squadSize: 1 }, 0, -1)
    putAt(lone, 200)
    putAt(squad, 160)
    stepWorld(world, STEP)
    expect(squad.men.every((man) => man.target === lone.men[0])).toBe(true)
  })

  it('walks a second squad past one that is fighting, to the first free spot', () => {
    const world = newWorld()
    const first = addSquad(world, harmless, 0, 1)
    putAt(first, 162)
    putAt(addSquad(world, harmless, 0, -1), 200)
    const second = addSquad(world, harmless, 0, 1)
    putAt(second, 130)
    run(world, 5)
    expect(second.halted).toBe(true)
    const rear = second.men[2].x - first.men[0].x
    expect(rear).toBeGreaterThan(4)
    expect(rear).toBeLessThan(6)
  })

  it('waits behind when there is no free spot before the enemy', () => {
    const world = newWorld()
    const first = addSquad(world, harmless, 0, 1)
    putAt(first, 180)
    putAt(addSquad(world, harmless, 0, -1), 200)
    const second = addSquad(world, harmless, 0, 1)
    putAt(second, 100)
    run(world, 6)
    expect(second.men[0].x).toBeLessThan(first.men[2].x - 4)
  })

  it('queues a second squad behind one at the end of the lane', () => {
    const world = newWorld()
    addSquad(world, three, 0, 1)
    run(world, 3)
    const second = addSquad(world, three, 0, 1)
    run(world, 20)
    expect(second.men[0].x).toBeGreaterThan(284)
    expect(second.men[0].x).toBeLessThanOrEqual(285.5)
    expect(second.men[0].state).toBe('standing')
  })

  it('closes the gap a dead man leaves', () => {
    const world = newWorld()
    const squad = addSquad(world, three, 0, 1)
    run(world, 15)
    squad.men[0].health = 0
    run(world, 2)
    expect(places(squad)).toEqual([300, 295])
  })

  it('starts a squad behind friends who are still standing where it enters', () => {
    const world = newWorld()
    const first = addSquad(world, three, 0, 1)
    const second = addSquad(world, three, 0, 1)
    expect(second.men[0].x).toBe(first.men[2].x - 5)
  })

  it('does not fight until the whole squad is on the map', () => {
    const world = createWorld({ ...map, player: { enter: 5, stop: 300 } }, () => 0.5, fakeRules)
    const squad = addSquad(world, harmless, 0, 1)
    putAt(addSquad(world, harmless, 0, -1), 40)
    stepWorld(world, STEP)
    expect(squad.halted).toBe(false)
    run(world, 1)
    expect(squad.halted).toBe(true)
    expect(squad.men[2].x).toBeGreaterThanOrEqual(0)
  })
})

describe('targets', () => {
  /** Green squad of a size with gray men standing at the given places and lanes. */
  function facing(size: number, grays: { x: number; lane: number }[]) {
    const world = newWorld()
    const green = addSquad(world, { ...harmless, squadSize: size }, 1, 1)
    const one = { ...harmless, squadSize: 1 }
    const gray = grays.map(({ x, lane }) => {
      const squad = addSquad(world, one, lane, -1)
      putAt(squad, x)
      return squad.men[0]
    })
    putAt(green, 160)
    stepWorld(world, STEP)
    return { world, green, gray, aims: () => green.men.map((man) => gray.indexOf(man.target!)) }
  }

  it('puts at most two men on the nearest enemy, then moves to the next', () => {
    expect(facing(3, [{ x: 190, lane: 1 }, { x: 196, lane: 1 }]).aims()).toEqual([0, 0, 1])
  })

  it('picks the enemy with the fewest when all have two', () => {
    const { world, green, gray, aims } = facing(5, [{ x: 190, lane: 1 }, { x: 191, lane: 1 }])
    expect(aims().filter((aim) => aim === 0)).toHaveLength(3)
    gray[0].health = 0
    stepWorld(world, STEP)
    stepWorld(world, STEP)
    expect(green.men.every((man) => man.target === gray[1])).toBe(true)
  })

  it('keeps a target even when another comes closer', () => {
    const { world, green, gray } = facing(1, [{ x: 196, lane: 1 }, { x: 198, lane: 1 }])
    gray[1].x = 180
    stepWorld(world, STEP)
    expect(green.men[0].target).toBe(gray[0])
  })

  it('prefers his own lane, and switches to it', () => {
    const { world, green, gray } = facing(1, [{ x: 180, lane: 0 }, { x: 260, lane: 1 }])
    expect(green.men[0].target).toBe(gray[0])
    gray[1].x = 199
    stepWorld(world, STEP)
    expect(green.men[0].target).toBe(gray[1])
  })

  it('ignores an enemy who has passed in a neighboring lane', () => {
    const { green } = facing(1, [{ x: 150, lane: 0 }])
    expect(green.halted).toBe(false)
  })

  it('hits less often into a neighboring lane', () => {
    const hits = (lane: number) => {
      const world = newWorld(() => 0.5)
      const sharp = { ...testUnit, weapon: { ...testUnit.weapon, hitChance: 0.8 } }
      putAt(addSquad(world, sharp, 1, 1), 160)
      putAt(addSquad(world, { ...harmless, squadSize: 1 }, lane, -1), 190)
      let count = 0
      run(world, 1.5, () => (count += takeEvents(world).filter((event) => event.type === 'hit').length))
      return count
    }
    expect(hits(1)).toBe(1)
    expect(hits(0)).toBe(0)
  })
})
