import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef, WeaponDef } from '../data/types.ts'
import { rifle } from '../data/ww2/weapons.ts'
import { STEP } from './clock.ts'
import { orderAdvance } from './orders.ts'
import { fakeMap, fakeRules, seeded } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Squad, type World } from './world.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 300 }, enemy: { enter: 350, stop: 100 } }
const armed = (size: number, weapon: Partial<WeaponDef> = {}): UnitDef =>
  ({ ...testUnit, squadSize: size, weapon: { ...testUnit.weapon, hitChance: 0, ...weapon } })

const newWorld = (random = () => 0.5, on = map, rules = fakeRules) => createWorld(on, random, rules)

function place(world: World, unit: UnitDef, direction: Direction, x: number, lane = 0): Squad {
  const squad = addSquad(world, unit, lane, direction)
  squad.entering = false
  squad.men.forEach((man, rank) => (man.x = x - direction * fakeRules.gap * rank))
  return squad
}

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

const knees = (squad: Squad) => squad.men.map((man) => man.kneel)

/** A squad with an enemy who stays in range. */
function facing(unit: UnitDef, random?: () => number) {
  const world = newWorld(random)
  const squad = place(world, unit, 1, 160)
  const enemy = place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 195)
  return { world, squad, enemy }
}

describe('kneeling', () => {
  it('brings down the front two in half a second, while the rest stand', () => {
    const { world, squad } = facing(armed(5))
    run(world, 0.25)
    expect(squad.men[0].kneel).toBeCloseTo(0.5, 1)
    run(world, 0.3)
    expect(knees(squad)).toEqual([1, 1, 0, 0, 0])
  })

  it('brings down the two beside the middle man on a wall', () => {
    const world = newWorld(undefined, { ...map, lanes: map.lanes.map((lane) => ({ ...lane, walls: [150] })) })
    const squad = place(world, armed(5), 1, 144)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 180)
    run(world, 2)
    expect(squad).toMatchObject({ settled: true, halted: true })
    expect(knees(squad)).toEqual([0, 1, 1, 0, 0])
  })

  it('never brings down men who do not kneel, and behind a wall they stand as far back as the others who stand', () => {
    const upright = { ...armed(5), kneels: false }
    const open = facing(upright)
    run(open.world, 1)
    expect(knees(open.squad)).toEqual([0, 0, 0, 0, 0])
    const world = newWorld(undefined, { ...map, lanes: map.lanes.map((lane) => ({ ...lane, walls: [150] })) })
    const squad = place(world, upright, 1, 144)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 180)
    run(world, 2)
    expect(squad).toMatchObject({ settled: true, halted: true })
    expect(knees(squad)).toEqual([0, 0, 0, 0, 0])
    for (const { x } of squad.men) expect(x).toBeCloseTo(145)
    expect(squad.men.map(({ across }) => Math.round(across)).sort((a, b) => a - b)).toEqual([-6, -3, 0, 3, 6])
  })

  it('brings the next man down when a front man dies', () => {
    const { world, squad } = facing(armed(4))
    run(world, 1)
    squad.men[0].health = 0
    run(world, 0.7)
    expect(knees(squad)).toEqual([1, 1, 0])
  })

  it('keeps a man who walked up on his spot until he is on his feet again, even if his squad then sets off at a jog', () => {
    const world = newWorld(undefined, map, { ...fakeRules, brakeTime: 0.4, jogFrom: 10 })
    const squad = place(world, armed(3), 1, 160)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 195)
    for (const man of squad.men) Object.assign(man, { jogs: false, speed: man.unit.walkSpeed })
    run(world, 1)
    const [front] = squad.men
    const { x } = front
    expect(front.kneel).toBe(1)
    world.squads[1].men[0].health = 0
    let jogged = false
    run(world, 2, () => {
      if (front.kneel > 0) expect(front.x).toBe(x)
      jogged ||= front.jogs
    })
    expect(jogged && front.x > x).toBe(true)
  })

  it('never happens on the move or for units who do not kneel', () => {
    const world = newWorld()
    const walking = place(world, armed(3), 1, 100)
    run(world, 1, () => expect(knees(walking)).toEqual([0, 0, 0]))
    const { world: other, squad } = facing({ ...armed(3), kneels: false })
    run(other, 2, () => expect(knees(squad)).toEqual([0, 0, 0]))
    expect(squad.halted).toBe(true)
  })

  it('ends before anyone walks on', () => {
    // The weapon comes down fast, so only the knee can hold them back.
    const { world, squad, enemy } = facing(armed(3, { raiseTime: 0.05 }))
    run(world, 1)
    const at = squad.men.map((man) => man.x)
    enemy.men[0].health = 0
    run(world, 1, () => {
      if (squad.men.some((man) => man.kneel > 0)) expect(squad.men.map((man) => man.x)).toEqual(at)
    })
    expect(squad.men[0].x).toBeGreaterThan(at[0])
  })

  it('lets a man get up to close a gap while the front man stays put, then kneel and fire again', () => {
    const world = newWorld()
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 195)
    // Held up under orders behind a friend who is face to face with the enemy.
    const first = place(world, armed(1), 1, 184)
    const second = place(world, armed(4), 1, 178)
    first.ordered = second.ordered = true
    run(world, 2)
    expect(knees(second)).toEqual([1, 1, 0, 0])
    const at = second.men[0].x
    second.men[1].health = 0
    stepWorld(world, STEP)
    const next = second.men[1]
    let stood = false
    let shots = 0
    run(world, 4, () => {
      stood ||= next.kneel === 0
      expect(second.men[0].x).toBe(at)
      for (const event of takeEvents(world)) if (event.type === 'shot' && event.soldier === next && next.kneel === 1) shots++
    })
    expect(stood).toBe(true)
    expect(at - next.x).toBeCloseTo(fakeRules.gap)
    expect(next.kneel).toBe(1)
    expect(shots).toBeGreaterThan(0)
  })

  it('makes a man hit more often, but only once he is down', () => {
    const hits = (kneels: boolean) => {
      // The roll is over the usual chance and under the kneeling one.
      const world = newWorld(() => 0.55, map, { ...fakeRules, kneelAccuracy: 1.2 })
      place(world, { ...armed(1, { hitChance: 0.5, headshotChance: 0 }), kneels }, 1, 160)
      place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0, health: 1000 }, -1, 195)
      let count = 0
      run(world, 2, () => (count += takeEvents(world).filter((event) => event.type === 'hit').length))
      return count
    }
    expect(hits(false)).toBe(0)
    expect(hits(true)).toBeGreaterThan(0)
  })

  it('does not help before he is all the way down', () => {
    const world = newWorld(() => 0.55, map, { ...fakeRules, kneelAccuracy: 1.2 })
    const squad = place(world, armed(1, { hitChance: 0.5, raiseTime: 0.05, interval: 0.1 }), 1, 160)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0, health: 1000 }, -1, 195)
    let early = 0
    let shots = 0
    while (squad.men[0].kneel < 1) {
      stepWorld(world, STEP)
      if (squad.men[0].kneel === 1) break
      for (const event of takeEvents(world)) {
        if (event.type === 'shot') shots++
        if (event.type === 'hit') early++
      }
    }
    expect(shots).toBeGreaterThan(1)
    expect(early).toBe(0)
  })

  it('takes a rifle from 55 to about 60 percent', () => {
    expect(rifle.hitChance * squadRules.kneelAccuracy).toBeCloseTo(0.6, 2)
  })
})

describe('reloading', () => {
  const clip = { magazine: 3, firstMagazine: 3, reloadTime: 2, interval: 0.4 }

  it('stops a man for the reload time after his last shot, then gives him a full magazine', () => {
    const { world } = facing(armed(1, clip))
    const shots: number[] = []
    let time = 0
    run(world, 9, () => {
      time += STEP
      for (const event of takeEvents(world)) if (event.type === 'shot' && event.soldier.direction === 1) shots.push(time)
    })
    const pauses = shots.slice(1).map((at, index) => Math.round((at - shots[index]) * 10) / 10)
    expect(pauses.slice(0, 7)).toEqual([0.4, 0.4, 2, 0.4, 0.4, 2, 0.4])
  })

  it('goes on while he walks, without holding up his squad', () => {
    const { world, squad, enemy } = facing(armed(1, clip))
    const [man] = squad.men
    while (man.reload === undefined) stepWorld(world, STEP)
    run(world, 0.4)
    enemy.men[0].health = 0
    run(world, 1)
    expect(man.state).toBe('walking')
    expect(man.reload).toBeCloseTo(0.7, 1)
    run(world, 0.7)
    expect(man.reload).toBeUndefined()
    expect(man.rounds).toBe(3)
  })

  it('does not top up a half used magazine', () => {
    const { world, squad, enemy } = facing(armed(1, clip))
    while (squad.men[0].rounds === 3) stepWorld(world, STEP)
    enemy.men[0].health = 0
    run(world, 4)
    expect(squad.men[0].rounds).toBe(2)
  })

  it('is not a reason to refuse an order', () => {
    const world = newWorld(undefined, { ...map, lanes: map.lanes.map((lane) => ({ ...lane, walls: [150] })) })
    const squad = place(world, armed(1, clip), 1, 149)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 195)
    while (squad.men[0].reload === undefined) stepWorld(world, STEP)
    expect(orderAdvance(world, squad)).toBe(true)
    run(world, 0.7)
    expect(squad.men[0].state).toBe('walking')
  })

  it('comes at different times within a squad, because the first magazines differ', () => {
    const world = newWorld(seeded(5))
    const unit = armed(1, { magazine: 8, firstMagazine: 3 })
    const first = Array.from({ length: 200 }, () => addSquad(world, unit, 0, 1).men[0].rounds)
    expect(new Set(first)).toEqual(new Set([3, 4, 5, 6, 7, 8]))
  })
})
