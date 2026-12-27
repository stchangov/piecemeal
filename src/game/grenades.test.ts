import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import type { GrenadeDef, UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { climbing } from './line.ts'
import { bestAim, stepGrenades, type Grenade } from './grenades.ts'
import { orderAdvance } from './orders.ts'
import { garrison, seeded, withoutWalls } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type GameEvent, type Squad, type World } from './world.ts'

const map = { ...testMap, enemyHolds: [] }
const real = assaultTrooper.grenade!
const exact = { ...real.aim, scatter: { along: 0, across: 0 }, wild: { ...real.aim.wild, along: 0 }, short: { ...real.aim.short, chance: 0 } }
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
    expect(away).toBeLessThanOrEqual(real.within.wall)
    expect(away).toBeGreaterThan(real.within.wall - 25)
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

  it('lies there before it goes off, and the squad waits before the next one', () => {
    const { world, squad } = attack(direction)
    until(world, () => world.grenades.length > 0)
    const [grenade] = world.grenades
    expect(grenade.bang - grenade.flight).toBeCloseTo(real.fuse)
    const start = grenade.time
    let steps = 0
    until(world, (events) => (steps++, hasBlown(events)))
    expect(steps * STEP).toBeCloseTo(grenade.bang - start, 1)
    const since = grenade.bang
    expect(squad.untilGrenade).toBeCloseTo(real.cooldown - since, 1)
    until(world, () => squad.throwing !== undefined || squad.untilGrenade === 0, 12)
    expect(squad.untilGrenade).toBe(0)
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
  expect(squad.throwing).toBeUndefined()
  expect(squad.untilGrenade).toBe(0)
})

it('is not thrown by a man who dies first, but by the next one, without a wait', () => {
  const { world, squad } = attack(1)
  until(world, () => squad.throwing !== undefined)
  const { man } = squad.throwing!
  man.health = 0
  until(world, () => squad.throwing === undefined)
  expect(squad.untilGrenade).toBe(0)
  until(world, () => world.grenades.length > 0)
  expect(world.grenades[0].thrower).not.toBe(man)
  expect(squad.untilGrenade).toBeCloseTo(real.cooldown)
})

describe('who throws', () => {
  it('is the first man who can: not shaken, not reloading and without a grenade at his feet', () => {
    const { world, squad } = attack(1, thrower(), { away: 120 })
    const [first, second, third, fourth] = squad.men
    first.shaken = 5
    second.reload = 0.01
    world.grenades.push({ def: { ...real, damage: 0 }, thrower: first, lane: 0, direction: -1, from: third, to: { x: -500, across: 0 }, short: false, time: 0, flight: 1, bang: 20, seenBy: third })
    stepGrenades(world, STEP)
    expect(squad.throwing?.man).toBe(fourth)
  })

  it('is nobody while the squad comes in or one of them climbs or has yet to set off', () => {
    for (const stops of [(squad: Squad) => (squad.entering = true), (squad: Squad) => (squad.men[3].setOff = 5)]) {
      const { world, squad } = attack(1, thrower(), { away: 120 })
      stops(squad)
      stepGrenades(world, STEP)
      expect(squad.throwing).toBeUndefined()
    }
    const { world, squad, wall } = attack(1, thrower(), { away: 120 })
    squad.men[3].x = world.walls.find((one) => one.lane === 0 && one !== wall)!.x
    expect(climbing(world, squad.men[3])).toBeDefined()
    stepGrenades(world, STEP)
    expect(squad.throwing).toBeUndefined()
  })
})

describe.each([1, -1] as const)('where he aims, throwing %i', (direction) => {
  // Out of reach of their own weapons, so nobody counts as dead already.
  const shy = (unit = thrower()): UnitDef => ({ ...unit, weapon: { ...unit.weapon, range: 0 } })
  type Place = readonly [away: number, across: number]

  /** Enemies standing in the open, so far ahead of the front man. */
  function open(places: readonly Place[], { unit = shy(), holder = target } = {}) {
    const world = createWorld(withoutWalls(testMap), seeded(1), squadRules)
    const squad = addSquad(world, unit, 0, direction)
    const foes = addSquad(world, { ...holder, squadSize: places.length }, 0, -direction as Direction)
    for (const one of [squad, foes]) Object.assign(one, { entering: false, halted: true })
    squad.men.forEach((man, i) => (man.x = 400 - direction * i * squadRules.gap))
    foes.men.forEach((man, i) => Object.assign(man, { x: 400 + direction * places[i][0], across: places[i][1], speed: 0 }))
    const aim = (wait = 0, further = 0) => bestAim(world, squad, unit.grenade!, wait, further)
    const away = (wait = 0, further = 0) => {
      const found = aim(wait, further)
      return found && Math.round((found.x - 400) * direction)
    }
    return { world, squad, foes, aim, away }
  }

  it('is the man with the most others close to him', () => {
    expect(open([[50, -20], [52, -10], [65, 15], [67, 20], [69, 10]]).aim()?.caught).toBe(3)
    expect(open([[50, 0], [66, 0], [68, 0], [69, 5]]).away()).toBeGreaterThanOrEqual(66)
  })

  it('needs two men, unless it is the one at a heavy weapon', () => {
    expect(open([[60, 0]]).aim()).toBeUndefined()
    expect(open([[50, -20], [69, 20]]).aim()).toBeUndefined()
    expect(open([[60, 0], [65, 0]]).aim()).toBeDefined()
    const team = open([[60, 0], [60, 25]], { holder: harmless(machineGunner) })
    expect(team.foes.crew).toBeDefined()
    expect(team.away()).toBe(60)
    expect(team.aim()?.across).toBe(team.foes.crew!.gunner.across)
  })

  it('takes the man at a heavy weapon out of spots that are as good', () => {
    const team = open([[60, 0], [65, 5]], { holder: harmless(machineGunner) })
    const { gunner } = team.foes.crew!
    for (let i = 0; i < 20; i++) expect(team.aim()?.x).toBe(gunner.x)
  })

  it('prefers a bigger group to the man at a heavy weapon', () => {
    const { world, foes, aim } = open([[60, -25], [60, 20]], { holder: harmless(machineGunner) })
    expect(aim()?.x).toBe(foes.crew!.gunner.x)
    const others = addSquad(world, target, 0, -direction as Direction)
    Object.assign(others, { entering: false, halted: true })
    others.men.forEach((man, i) => Object.assign(man, { x: 400 + direction * (90 + i), across: 0, speed: 0 }))
    expect(aim()?.caught).toBe(5)
  })

  it.each([false, true])('is never too close, and further off only for the second look, under an order: %s', (ordered) => {
    const { least, open: stopped, ordered: sent } = real.within
    const most = ordered ? sent : stopped
    const at = (away: number) => {
      const scene = open([[away, 0], [away + 2, 0]])
      scene.squad.ordered = ordered
      return scene
    }
    expect(at(least - 3).aim()).toBeUndefined()
    expect(at(least + 1).aim()).toBeDefined()
    expect(at(most - 3).aim()).toBeDefined()
    expect(at(most + 5).aim()).toBeUndefined()
    expect(at(most + 5).aim(0, real.further)).toBeDefined()
    expect(at(most + real.further + 1).aim(0, real.further)).toBeUndefined()
  })

  it('is nobody behind his squad or in another lane', () => {
    const { foes, aim } = open([[60, 0], [62, 0]])
    for (const man of foes.men) man.lane = 1
    expect(aim()).toBeUndefined()
    for (const man of foes.men) Object.assign(man, { lane: 0, x: 400 - direction * 60 })
    expect(aim()).toBeUndefined()
  })

  it('leaves men in the open to his friends if plenty of them can shoot at those', () => {
    const enough = real.aim.doomed
    expect(assaultTrooper.squadSize).toBeGreaterThanOrEqual(2 * enough)
    expect(open([[60, 0], [62, 0]], { unit: thrower() }).aim()).toBeUndefined()
    expect(open([[60, 0], [62, 0], [64, 0]], { unit: thrower() }).aim()).toBeDefined()
  })

  it('is not where a grenade of a friend is about to land', () => {
    const { world, squad, aim } = open([[60, 0], [62, 0], [64, 0]])
    const spot = { x: 400 + direction * 62, across: 0 }
    const grenade: Grenade = { def: real, thrower: squad.men[0], lane: 0, direction, from: spot, to: spot, short: false, time: 0, flight: 1, bang: 2 }
    world.grenades.push(grenade)
    expect(aim()).toBeUndefined()
    // One that comes the other way takes nobody off his hands.
    world.grenades = [{ ...grenade, direction: -direction as Direction }]
    expect(aim()).toBeDefined()
    world.grenades = [{ ...grenade, lane: 1 }]
    expect(aim()).toBeDefined()
  })

  it('is not at men on the move who will be where one of a friend goes off, but at those who will be past it', () => {
    const { world, squad, foes, aim } = open([[130, 0], [132, 0]])
    foes.halted = false
    for (const man of foes.men) man.speed = 20
    // It goes off in a second, long before his own would.
    const at = (away: number) => {
      const spot = { x: 400 + direction * away, across: 0 }
      world.grenades = [{ def: real, thrower: squad.men[0], lane: 0, direction, from: spot, to: spot, short: false, time: 1, flight: 1, bang: 2 }]
      return aim(real.release, 100)
    }
    expect(at(131 - 20)).toBeUndefined()
    expect(at(131 - 20 - 30)).toBeDefined()
  })

  it('is ahead of men on the move, but never past where they stop', () => {
    const { foes, away, squad } = open([[130, 0], [132, 0]])
    foes.halted = false
    for (const man of foes.men) man.speed = 20
    const seconds = real.release + real.flight.least + 130 * real.flight.perPixel + real.fuse
    expect(away(real.release, 100)).toBeLessThan(132 - 20 * seconds + 3)
    expect(away(real.release, 100)).toBeGreaterThan(130 - 20 * seconds - 3)
    for (const man of foes.men) man.speed = 400
    expect(away(real.release, 100)).toBeGreaterThanOrEqual(squadRules.closest)
    foes.halted = true
    expect(away(real.release, 100)).toBeGreaterThanOrEqual(130)
    expect(squad.throwing).toBeUndefined()
  })

  it('counts nobody on the other side of a wall', () => {
    const { world, squad, defenders, wall } = attack(direction, shy(), { away: 130 })
    const caught = () => bestAim(world, squad, { ...real, within: { ...real.within, open: 0 } }, 0)?.caught
    const before = caught()!
    expect(before).toBeGreaterThanOrEqual(real.aim.least)
    const other = addSquad(world, target, 0, -direction as Direction)
    Object.assign(other, { entering: false, halted: true })
    const put = (ahead: number) => {
      for (const man of other.men) Object.assign(man, { x: wall.x + direction * ahead, across: 0, speed: 0 })
    }
    // Close to the men behind the bags, but in front of them.
    put(-1)
    expect(other.men.some((man) => defenders.men.some((one) => Math.hypot(one.x - man.x, one.across - man.across) <= real.aim.catches))).toBe(true)
    expect(caught()).toBe(before)
    put(12)
    expect(caught()).toBeGreaterThan(before)
  })
})

describe('where it lands', () => {
  it.each([1, -1] as const)('is further off the further he throws in the open, thrown %i', (direction) => {
    const { wild, scatter } = real.aim
    /** The most it was off along the lane, over many throws at men so far away. */
    const off = (away: number) => {
      let most = 0
      for (let seed = 1; seed <= 60; seed++) {
        const world = createWorld(withoutWalls(testMap), seeded(seed * 7919), squadRules)
        const grenade = { ...real, within: { ...real.within, open: 500 }, aim: { ...real.aim, short: { ...real.aim.short, chance: 0 } } }
        const unit = thrower(grenade)
        const squad = addSquad(world, { ...unit, weapon: { ...unit.weapon, range: 0 } }, 0, direction)
        const foes = addSquad(world, target, 0, -direction as Direction)
        for (const one of [squad, foes]) Object.assign(one, { entering: false, halted: true })
        squad.men.forEach((man, i) => (man.x = 400 - direction * i * squadRules.gap))
        for (const man of foes.men) Object.assign(man, { x: 400 + direction * away, across: 0, speed: 0 })
        for (let i = 0; i < 1 / STEP && world.grenades.length === 0; i++) stepGrenades(world, STEP)
        most = Math.max(most, Math.abs(world.grenades[0].to.x - foes.men[0].x))
      }
      return most
    }
    const middle = (scatter.along + wild.along) / 2
    for (const [away, most] of [[wild.from, scatter.along], [(wild.from + wild.to) / 2, middle], [wild.to, wild.along], [wild.to + 40, wild.along]]) {
      expect(off(away)).toBeLessThanOrEqual(most)
      expect(off(away)).toBeGreaterThan(most * 0.8)
    }
  })

  function thrown(unit: UnitDef, throws = 80) {
    const all: Grenade[] = []
    for (let seed = 1; seed <= throws; seed++) {
      const { world } = attack(1, unit, { seed: seed * 7919, away: 151 })
      until(world, () => world.grenades.length > 0)
      all.push(world.grenades[0])
    }
    return all
  }

  it('differs from throw to throw, always behind the wall or clear in front of it', () => {
    const all = thrown(thrower({ aim: real.aim }))
    const spots = all.map(({ to }) => Math.round(to.across))
    expect(new Set(spots).size).toBeGreaterThan(15)
    expect(Math.min(...spots)).toBeLessThan(-15)
    expect(Math.max(...spots)).toBeGreaterThan(15)
    expect(Math.max(...spots.map(Math.abs))).toBeLessThanOrEqual(real.aim.edge)
    const short = all.filter((grenade) => grenade.short)
    expect(short.length).toBeGreaterThan(0)
    expect(short.length).toBeLessThan(all.length / 3)
    for (const { to, wall, short } of all) {
      const past = to.x - (wall!.x - to.across * map.cover.slant)
      if (short) expect(past).toBeLessThanOrEqual(-real.aim.short.before[0] + 0.01)
      else expect(past).toBeGreaterThanOrEqual(real.aim.closest - 0.01)
    }
  })

  it('is chosen as he lets go: it goes where they are by then', () => {
    const { world, squad, defenders } = attack(1)
    until(world, () => squad.throwing !== undefined)
    for (const man of defenders.men) man.across = 25
    until(world, () => world.grenades.length > 0)
    expect(world.grenades[0].to.across).toBeGreaterThan(23)
  })
})

it('does all its damage close by, and less and less further off', () => {
  const lost = (away: number) => {
    const world = createWorld(withoutWalls(testMap), seeded(1), squadRules)
    const squad = addSquad(world, thrower(), 0, 1)
    const foes = addSquad(world, { ...target, squadSize: 1, health: 1000 }, 0, -1)
    for (const one of [squad, foes]) Object.assign(one, { entering: false, halted: true })
    const [man] = foes.men
    Object.assign(man, { x: 600, across: 0, health: 1000 })
    const spot = { x: 600 - away, across: 0 }
    world.grenades.push({ def: real, thrower: squad.men[0], lane: 0, direction: 1, from: spot, to: spot, short: false, time: 1, flight: 0.5, bang: 1 })
    stepWorld(world, STEP)
    return { lost: 1000 - man.health, shaken: man.shaken > 0 }
  }
  expect(lost(0).lost).toBeCloseTo(real.damage)
  expect(lost(real.full).lost).toBeCloseTo(real.damage, 0)
  const half = lost((real.full + real.reach) / 2).lost / real.damage
  expect(half).toBeGreaterThan(0.45)
  expect(half).toBeLessThan(0.55)
  expect(lost(real.reach + 1)).toEqual({ lost: 0, shaken: true })
  expect(lost(real.shakes + 2)).toEqual({ lost: 0, shaken: false })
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

it('is not thrown any more by a man who gets one at his own feet first', () => {
  const { world, squad } = attack(1)
  until(world, () => squad.throwing !== undefined)
  const { man } = squad.throwing!
  world.grenades.push({ def: { ...real, damage: 0 }, thrower: man, lane: 0, direction: -1, from: man, to: { x: -500, across: 0 }, short: false, time: 1, flight: 0.5, bang: 20, seenBy: man })
  stepGrenades(world, STEP)
  expect(squad.throwing).toBeUndefined()
  expect(squad.untilGrenade).toBe(0)
  expect(world.grenades).toHaveLength(1)
})

it('keeps the man who throws from firing until his hand is back', () => {
  const armed = { ...thrower(), weapon: { ...assaultTrooper.weapon, hitChance: 0 } }
  const { world, squad } = attack(1, armed, { away: 170 })
  let shots = 0
  for (let i = 0; i < 6 / STEP; i++) {
    const before = squad.throwing?.man
    stepWorld(world, STEP)
    const shooters = takeEvents(world).flatMap((event) => (event.type === 'shot' ? [event.soldier] : []))
    if (before && squad.throwing?.man === before) expect(shooters).not.toContain(before)
    shots += shooters.length
  }
  expect(shots).toBeGreaterThan(0)
  expect(squad.untilGrenade).toBeGreaterThan(0)
})

it('looks a little further when he lets go than when he starts', () => {
  const scene = (away: number) => {
    const world = createWorld(withoutWalls(testMap), seeded(1), squadRules)
    const [squad, foes] = [addSquad(world, { ...thrower(), weapon: { ...thrower().weapon, range: 0 } }, 0, 1), addSquad(world, target, 0, -1)]
    for (const one of [squad, foes]) Object.assign(one, { entering: false, halted: true })
    squad.men.forEach((man, i) => (man.x = 300 - i * squadRules.gap))
    foes.men.forEach((man, i) => Object.assign(man, { x: 300 + away + i, across: 0, speed: 0 }))
    stepGrenades(world, STEP)
    return { world, squad, foes }
  }
  expect(scene(real.within.open + 20).squad.throwing).toBeUndefined()
  const { world, squad, foes } = scene(real.within.open - 10)
  expect(squad.throwing).toBeDefined()
  for (const man of foes.men) man.x += 30
  for (let i = 0; i < real.release / STEP + 1; i++) stepGrenades(world, STEP)
  expect(world.grenades).toHaveLength(1)
})

it('is kept if nobody worth it is left by the time he lets go of it', () => {
  const { world, squad, defenders } = attack(1)
  until(world, () => squad.throwing !== undefined)
  const { man } = squad.throwing!
  until(world, () => squad.throwing!.time > 0.5)
  for (const one of defenders.men) one.health = 0
  until(world, () => squad.throwing === undefined)
  // He can't fire while his hand is still on its way back.
  expect(man.cooldown).toBeGreaterThan(0.45 / real.putsBack)
  expect(squad.untilGrenade).toBe(0)
  until(world, () => false, 1)
  expect(squad.throwing).toBeUndefined()
  expect(world.grenades).toHaveLength(0)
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
