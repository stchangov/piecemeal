import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import type { GrenadeDef, UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { climbing } from './line.ts'
import { groupToHit, type Grenade } from './grenades.ts'
import { orderAdvance } from './orders.ts'
import { garrison, seeded } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type GameEvent, type Squad, type World } from './world.ts'

const map = { ...testMap, enemyHolds: [] }
const real = assaultTrooper.grenade!
const exact = { ...real.aim, scatter: { along: 0, across: 0 }, short: { ...real.aim.short, chance: 0 } }
/** Nobody can be shot, so only grenades do anything. */
const harmless = (unit: UnitDef): UnitDef => ({ ...unit, weapon: { ...unit.weapon, hitChance: 0, marching: undefined } })
const thrower = (grenade: Partial<GrenadeDef> = {}): UnitDef => ({ ...harmless(assaultTrooper), grenade: { ...real, aim: exact, ...grenade } })
const target = harmless(rifleman)

/** Attackers on the move this far from a wall the enemy holds. */
function attack(direction: Direction, unit = thrower(), { seed = 1, away = 200, holder = target } = {}) {
  const world = createWorld(map, seeded(seed), squadRules)
  const defenders = garrison(world, holder, 0, -direction as Direction)
  const squad = addSquad(world, unit, 0, direction)
  Object.assign(squad, { entering: false, ordered: true })
  squad.men.forEach((man, i) => (man.x = defenders.wall!.x - direction * (away + i * squadRules.gap)))
  return { world, squad, defenders, wall: defenders.wall! }
}

/** Steps until something happened, or a few seconds have gone by. */
function until(world: World, isDone: (events: GameEvent[]) => boolean, seconds = 8): GameEvent[] {
  const all: GameEvent[] = []
  for (let i = 0; i < seconds / STEP; i++) {
    stepWorld(world, STEP)
    all.push(...takeEvents(world))
    if (isDone(all)) break
  }
  return all
}
const hasBlown = (events: GameEvent[]) => events.some(({ type }) => type === 'blast')
const deadIn = (events: GameEvent[]) => events.flatMap((event) => (event.type === 'died' ? [event] : []))

describe.each([1, -1] as const)('throwing, moving %i', (direction) => {
  it('starts close enough to a wall the enemy holds, and never breaks the jog', () => {
    const { world, squad, wall } = attack(direction)
    until(world, () => squad.throwing !== undefined)
    const away = (wall.x - squad.men[0].x) * direction
    expect(away).toBeLessThanOrEqual(real.within)
    expect(away).toBeGreaterThan(real.within - 2)
    const { man } = squad.throwing!
    const from = man.x
    until(world, () => squad.throwing === undefined)
    expect((man.x - from) * direction).toBeCloseTo(assaultTrooper.jogSpeed * real.throwTime, 0)
  })

  it('is thrown under heavy fire too', () => {
    const { world, squad } = attack(direction)
    let blown = false
    for (let i = 0; i < 8 / STEP && !blown; i++) {
      Object.assign(squad.suppression, { level: 1, quiet: 0 })
      stepWorld(world, STEP)
      blown = hasBlown(takeEvents(world))
    }
    expect(blown).toBe(true)
  })

  it('is seen by the man it lands next to, who stops firing and dies of it', () => {
    const { world } = attack(direction)
    until(world, () => world.grenades.some(({ time, flight }) => time >= flight))
    const { seenBy } = world.grenades[0]
    expect(seenBy).toBeDefined()
    expect(seenBy!.shaken).toBeGreaterThan(0)
    expect(deadIn(until(world, hasBlown)).map(({ soldier }) => soldier)).toContain(seenBy)
  })

  it('lies there before it goes off, and there is only one', () => {
    const { world, squad } = attack(direction)
    until(world, () => world.grenades.length > 0)
    const [grenade] = world.grenades
    expect(grenade.bang - grenade.flight).toBeCloseTo(real.fuse)
    const start = grenade.time
    let steps = 0
    until(world, (events) => (steps++, hasBlown(events)))
    expect(steps * STEP).toBeCloseTo(grenade.bang - start, 1)
    until(world, () => false, 3)
    expect(world.grenades).toHaveLength(0)
    expect(squad.grenades).toBe(0)
  })

  it('kills the men closest to it, shakes the others and hurts no friends', () => {
    const { world, squad, defenders } = attack(direction)
    const events = until(world, hasBlown)
    const dead = deadIn(events)
    expect(dead.length).toBeGreaterThan(0)
    for (const { soldier, blast } of dead) {
      expect(soldier.direction).toBe(-direction)
      expect(blast).toBeDefined()
    }
    expect(defenders.men.length).toBeGreaterThan(0)
    for (const { shaken } of defenders.men) expect(shaken).toBe(real.shaken)
    for (const { shaken, health } of squad.men) expect([shaken, health]).toEqual([0, assaultTrooper.health])
    // Nobody shaken fires.
    const shots = until(world, () => false, real.shaken - 0.1).filter(({ type, soldier }) => type === 'shot' && soldier.direction !== direction)
    expect(shots).toHaveLength(0)
  })

  it('does nothing to men behind the wall when it falls short of it', () => {
    const { world, defenders, wall } = attack(direction, thrower({ aim: { ...exact, short: { ...real.aim.short, chance: 1 } } }))
    until(world, () => world.grenades.length > 0)
    const [{ to, short }] = world.grenades
    expect(short).toBe(true)
    expect((wall.x - to.across * map.cover.slant - to.x) * direction).toBeGreaterThan(map.cover.width / 2)
    const events = until(world, hasBlown)
    expect(hasBlown(events)).toBe(true)
    expect(defenders.men).toHaveLength(rifleman.squadSize)
    for (const { health, shaken } of defenders.men) expect([health, shaken]).toEqual([rifleman.health, 0])
  })
})

it('is not thrown at a free wall or at one friends hold', () => {
  const world = createWorld(map, seeded(1), squadRules)
  garrison(world, target, 0, 1)
  const squad = addSquad(world, thrower(), 0, 1)
  until(world, () => squad.throwing !== undefined, 25)
  expect(squad.grenades).toBe(1)
})

it('is not thrown by a man who dies first, but by the next one', () => {
  const { world, squad } = attack(1)
  until(world, () => squad.throwing !== undefined)
  const { man } = squad.throwing!
  man.health = 0
  until(world, () => world.grenades.length > 0)
  expect(world.grenades[0].thrower).not.toBe(man)
  expect(squad.grenades).toBe(0)
})

describe('where he aims', () => {
  const across = (squad: Squad, ...left: number[]) => {
    squad.men = squad.men.filter(({ place }) => left.includes(place!))
    return squad
  }
  const picks = (left: number[]) => {
    const world = createWorld(map, seeded(3), squadRules)
    const squad = across(garrison(world, target, 0, -1), ...left)
    return new Set(Array.from({ length: 60 }, () => groupToHit(world, squad.wall!, real.aim).map(({ place }) => place).sort().join()))
  }

  it('is where most of the men are: at the top, in the middle or at the bottom', () => {
    // The places are 0 in the middle, 1 and 3 at the top, 2 and 4 at the bottom.
    expect(picks([0, 1, 2, 3, 4])).toEqual(new Set(['1,3', '2,4']))
    expect(picks([0, 1, 2, 3])).toEqual(new Set(['1,3']))
    expect(picks([0, 2, 4])).toEqual(new Set(['2,4']))
    expect(picks([0])).toEqual(new Set(['0']))
  })

  it('differs from throw to throw, always behind the wall or clear in front of it', () => {
    const thrown: Grenade[] = []
    for (let seed = 1; seed <= 60; seed++) {
      const { world } = attack(1, thrower({ aim: real.aim }), { seed: seed * 7919, away: 151 })
      until(world, () => world.grenades.length > 0)
      thrown.push(world.grenades[0])
    }
    const spots = thrown.map(({ to }) => Math.round(to.across))
    expect(new Set(spots).size).toBeGreaterThan(15)
    expect(Math.min(...spots)).toBeLessThan(-15)
    expect(Math.max(...spots)).toBeGreaterThan(15)
    const short = thrown.filter((grenade) => grenade.short)
    expect(short.length).toBeGreaterThan(0)
    expect(short.length).toBeLessThan(thrown.length / 4)
    for (const { to, wall, short } of thrown) {
      const past = to.x - (wall.x - to.across * map.cover.slant)
      if (short) expect(past).toBeLessThanOrEqual(-real.aim.short.before[0] + 0.01)
      else expect(past).toBeGreaterThanOrEqual(real.aim.closest - 0.01)
    }
  })
})

it('keeps the man who sees it where he is until it goes off, whatever his squad does', () => {
  for (const happens of ['a loss', 'an order'] as const) {
    // Long enough that he would have left with the others.
    const { world, squad, defenders } = attack(1, thrower({ fuse: 2.5 }))
    until(world, () => world.grenades.some(({ seenBy }) => seenBy))
    // The defenders only take an order while there is room over the wall.
    for (const attacker of squad.men) attacker.x -= 200
    const man = world.grenades[0].seenBy!
    const at = [man.x, man.across]
    if (happens === 'a loss') for (const mate of defenders.men.filter((one) => one !== man).slice(0, 2)) mate.health = 0
    else expect(orderAdvance(world, defenders)).toBe(true)
    const events = until(world, (all) => {
      if (!hasBlown(all)) expect([man.x, man.across]).toEqual(at)
      return hasBlown(all)
    })
    expect(deadIn(events).find(({ soldier }) => soldier === man)?.blast).toBeDefined()
  }
})

it('never stops a man on top of a wall, but somebody else who sees it', () => {
  const world = createWorld(map, seeded(1), squadRules)
  const defenders = garrison(world, target, 0, -1)
  const { wall } = defenders
  orderAdvance(world, defenders)
  const [first] = defenders.men
  until(world, () => (climbing(world, first)?.height ?? 0) > 0.8)
  const holder = addSquad(world, thrower(), 0, 1).men[0]
  const spot = { x: first.x, across: first.across }
  const grenade: Grenade = { def: { ...real, reach: 60 }, thrower: holder, lane: 0, direction: 1, from: spot, to: spot, wall: wall!, short: false, time: 0, flight: STEP / 2, bang: real.fuse }
  world.grenades.push(grenade)
  stepWorld(world, STEP)
  expect(climbing(world, first)).toBeDefined()
  expect(grenade.seenBy).not.toBe(first)
  const at = first.x
  until(world, () => false, 0.3)
  expect(Math.abs(first.x - at)).toBeGreaterThan(1)
})

it('is kept if nobody is left on the wall by the time he lets go of it', () => {
  const { world, squad, defenders } = attack(1)
  until(world, () => squad.throwing !== undefined)
  const { man } = squad.throwing!
  until(world, () => squad.throwing!.time > 0.5)
  for (const one of defenders.men) one.health = 0
  until(world, () => squad.throwing === undefined)
  // He can't fire while his hand is still on its way back.
  expect(man.cooldown).toBeGreaterThan(0.45 / real.putsBack)
  until(world, () => false, 1)
  expect(squad.throwing).toBeUndefined()
  expect(world.grenades).toHaveLength(0)
  expect(squad.grenades).toBe(real.count)
})

describe('against a gun team', () => {
  const gunTeam = (unit: UnitDef) => {
    const seen = attack(1, thrower(), { holder: unit })
    return { ...seen, gunner: seen.defenders.crew!.gunner, helper: seen.defenders.men[1] }
  }

  it('shakes the helper, who takes over from a gunner it kills', () => {
    const { world, defenders, gunner, helper } = gunTeam(harmless(machineGunner))
    Object.assign(helper, { health: 1e6 })
    Object.assign(gunner, { health: 1 })
    const dead = deadIn(until(world, hasBlown)).map(({ soldier }) => soldier.id)
    expect(dead).toEqual([gunner.id])
    expect(defenders.crew!.gunner.id).toBe(helper.id)
    expect(helper.shaken).toBe(real.shaken)
  })

  it.each(['reload', 'first loading'] as const)('stops the %s until the gunner has recovered', (what) => {
    const { world, defenders, gunner } = gunTeam({ ...harmless(machineGunner), health: 1e6 })
    until(world, hasBlown)
    expect(gunner.shaken).toBe(real.shaken)
    const crew = defenders.crew!
    if (what === 'reload') Object.assign(gunner, { reload: 0.5 })
    else Object.assign(crew, { loaded: 0.5 })
    const done = () => (what === 'reload' ? gunner.reload : crew.loaded)
    until(world, () => false, real.shaken - 0.1)
    expect(done()).toBe(0.5)
    until(world, () => false, 0.5)
    expect(done()).toBeGreaterThan(0.5)
  })
})
