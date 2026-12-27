import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import type { UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { garrison } from './garrison.ts'
import { isInPlace } from './line.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { jogOf } from './pace.ts'
import { isDucked } from './suppression.ts'
import { seeded } from './testMap.ts'
import { coverShare } from './walls.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Soldier, type Squad, type World } from './world.ts'

// These use the real walls, speeds and places, as the way into a gap depends on all of them.
const [near, far] = testMap.lanes[0].walls

const createQuiet = (rules = squadRules): World => createWorld({ ...testMap, enemyHolds: [] }, seeded(3), rules)

/** Leaves only so many men of a squad. */
function cut(world: World, squad: Squad, count: number): Squad {
  squad.men = squad.men.slice(0, count)
  world.soldiers = world.soldiers.filter((man) => man.squad !== squad || squad.men.includes(man))
  return squad
}

const hold = (world: World, unit: UnitDef, count: number, direction: Direction = 1): Squad => cut(world, garrison(world, unit, 0, direction), count)

/** Steps until something is so. Fails if that takes too long. */
function until(world: World, isSo: () => boolean, each: () => void = () => {}): number {
  let time = 0
  for (; !isSo(); time += STEP) {
    if (time > 40) throw new Error('It never happened')
    stepWorld(world, STEP)
    each()
  }
  return time
}

const run = (world: World, seconds: number, each?: () => void): void => {
  for (let time = 0; time < seconds; time += STEP) {
    stepWorld(world, STEP)
    each?.()
  }
}

const onTheWay = ({ men }: Squad): Soldier[] => men.filter((man) => man.filling)
const unitsOf = ({ men }: Squad): string[] => men.map(({ unit }) => unit.id)

describe('who stays', () => {
  it.each([
    ['5 come past 3', 3, 5, 5, 3],
    ['5 come past 4', 4, 5, 5, 4],
    ['5 come past 1, and 3 always go on', 1, 5, 3, 3],
    ['4 come past 3', 3, 4, 4, 3],
    ['3 come past 1, and nobody stays', 1, 3, 1, 3],
    ['5 come past a full squad', 5, 5, 5, 5],
  ])('%s', (_, holding, coming, held, gone) => {
    const world = createQuiet()
    const holder = hold(world, rifleman, holding)
    const squad = cut(world, addSquad(world, rifleman, 0, 1), coming)
    until(world, () => squad.wall?.x === far && squad.settled)
    expect(holder.men).toHaveLength(held)
    expect(squad.men).toHaveLength(gone)
    expect(holder.men.map(({ place }) => place).sort()).toEqual([...Array(held).keys()])
    expect(holder.men.every((man) => isInPlace(world, man) && man.squad === holder)).toBe(true)
  })

  it('is the front men, in the free places closest to the middle, and nobody on the wall moves', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const before = holder.men.map(({ x, across, place }) => ({ x, across, place }))
    const squad = addSquad(world, assaultTrooper, 0, 1)
    const [first, second] = squad.men
    until(world, () => onTheWay(holder).length > 0)
    expect(onTheWay(holder)).toEqual([first, second])
    expect([first.place, second.place]).toEqual([3, 4])
    until(world, () => onTheWay(holder).length === 0, () => {
      expect(holder.men.slice(0, 3).map(({ x, across, place }) => ({ x, across, place }))).toEqual(before)
    })
  })

  it('works for both sides', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3, -1)
    addSquad(world, rifleman, 0, -1)
    until(world, () => holder.men.length === 5 && onTheWay(holder).length === 0)
    expect(holder.wall?.x).toBe(far)
  })

  it('is nobody if either squad is a gun team', () => {
    const world = createQuiet()
    const team = hold(world, machineGunner, 1)
    const passing = addSquad(world, rifleman, 0, 1)
    until(world, () => passing.wall?.x === far)
    expect([team.men.length, passing.men.length]).toEqual([1, 5])

    const other = createQuiet()
    const holder = hold(other, rifleman, 3)
    const guns = addSquad(other, machineGunner, 0, 1)
    until(other, () => guns.wall?.x === far)
    expect([holder.men.length, guns.men.length]).toEqual([3, 2])
  })

  it('is nobody with the rule turned off', () => {
    const world = createQuiet({ ...squadRules, fillsGaps: false })
    const holder = hold(world, rifleman, 3)
    const squad = addSquad(world, rifleman, 0, 1)
    until(world, () => squad.wall?.x === far)
    expect([holder.men.length, squad.men.length]).toEqual([3, 5])
  })

  it('also counts for a squad that was sent forward, which keeps its order', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const squad = addSquad(world, rifleman, 0, 1)
    squad.ordered = true
    until(world, () => holder.men.length === 5)
    expect([squad.men.length, squad.ordered]).toEqual([3, true])
  })

  it('is taken from the front squad first when two come at once', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 2)
    const front = addSquad(world, rifleman, 0, 1)
    const back = addSquad(world, assaultTrooper, 0, 1)
    until(world, () => holder.men.length === 5 && onTheWay(holder).length === 0)
    expect([front.men.length, back.men.length]).toEqual([3, 4])
    expect(unitsOf(holder)).toEqual([...Array(4).fill('rifleman'), 'assault-trooper'])
  })
})

describe('on the way into a gap', () => {
  it.each([rifleman, assaultTrooper])('they jog straight there without stopping or turning, within 3 seconds (%#)', (unit) => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    addSquad(world, unit, 0, 1)
    until(world, () => onTheWay(holder).length > 0)
    const men = onTheWay(holder)
    const last = new Map(men.map((man) => [man, { x: man.x, across: man.across, side: 0 }]))
    const time = until(world, () => onTheWay(holder).length === 0, () => {
      for (const man of men) {
        const was = last.get(man)!
        const side = Math.sign(man.across - was.across)
        // Always forward, and only ever to one side. The very last bit is too short to see.
        expect(man.x).toBeGreaterThanOrEqual(was.x)
        if (man.filling) expect(man.x - was.x).toBeGreaterThan(0)
        if (side !== 0 && was.side !== 0) expect(side).toBe(was.side)
        last.set(man, { x: man.x, across: man.across, side: side || was.side })
      }
    })
    expect(time).toBeLessThan(3)
    expect(time).toBeGreaterThan(1)
  })

  it('they are in the open and duck, while the men on the wall keep their cover', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const foe = addSquad(world, rifleman, 0, -1)
    addSquad(world, rifleman, 0, 1)
    until(world, () => onTheWay(holder).length > 0)
    const [filler] = onTheWay(holder)
    holder.suppression.ducks = true
    expect(coverShare(world, foe.men[0], filler)).toBe(1)
    expect(coverShare(world, foe.men[0], holder.men[0])).toBeLessThan(0.5)
    expect([isDucked(filler), isDucked(holder.men[0])]).toEqual([true, false])
  })

  it('the men on the wall fire as often as if nobody came', () => {
    const shotsWith = (fillsGaps: boolean): number => {
      let shots = 0
      for (let seed = 1; seed <= 20; seed++) {
        const world = createWorld({ ...testMap, enemyHolds: [] }, seeded(seed * 7919), { ...squadRules, fillsGaps })
        const three = [...hold(world, rifleman, 3).men]
        hold(world, rifleman, 5, -1)
        const squad = addSquad(world, rifleman, 0, 1)
        const front = squad.men[0]
        const all = [...world.soldiers]
        const keep = () => all.forEach((man) => (man.health = 1e6))
        until(world, () => front.x > near - testMap.cover.reach, keep)
        takeEvents(world)
        run(world, 2.5, keep)
        shots += takeEvents(world).filter((event) => event.type === 'shot' && three.includes(event.soldier)).length
      }
      return shots
    }
    const without = shotsWith(false)
    expect(without).toBeGreaterThan(50)
    expect(Math.abs(shotsWith(true) - without)).toBeLessThan(without * 0.15)
  })

  it('the wall takes no order until they are in place', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const squad = addSquad(world, rifleman, 0, 1)
    expect(canOrder(world, holder)).toBe(true)
    until(world, () => onTheWay(holder).length > 0)
    until(world, () => onTheWay(holder).length === 0, () => {
      if (onTheWay(holder).length > 0) expect(orderAdvance(world, holder)).toBe(false)
    })
    until(world, () => squad.wall?.x === far)
    cut(world, squad, 0)
    world.squads = world.squads.filter((one) => one !== squad)
    world.walls.forEach((wall) => { if (wall.holder === squad) wall.holder = undefined })
    expect(orderAdvance(world, holder)).toBe(true)
  })

  it('they hold the wall alone if everybody there dies', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    addSquad(world, rifleman, 0, 1)
    until(world, () => onTheWay(holder).length > 0)
    for (const man of holder.men.slice(0, 3)) man.health = 0
    until(world, () => onTheWay(holder).length === 0)
    expect(holder.men.map(({ place }) => place).sort()).toEqual([0, 1])
    expect(world.walls.find((wall) => wall.x === near && wall.lane === 0)?.holder).toBe(holder)
  })
})

describe('a mixed squad', () => {
  function createMixed(rifles: number, enemies: UnitDef | undefined = undefined) {
    const world = createQuiet()
    const holder = hold(world, rifleman, rifles)
    const squad = addSquad(world, assaultTrooper, 0, 1)
    until(world, () => onTheWay(holder).length > 0)
    until(world, () => onTheWay(holder).length === 0)
    cut(world, squad, 0)
    world.squads = world.squads.filter((one) => one !== squad)
    const foe = enemies && hold(world, enemies, 5, -1)
    return { world, holder, foe }
  }

  it('fires man by man: rifles as usual, and the others short bursts at enemies too far away for them', () => {
    const { world, holder, foe } = createMixed(3, rifleman)
    const marching = new Set<string>()
    for (const man of [...holder.men, ...foe!.men]) man.health = 1e6
    takeEvents(world)
    run(world, 6, () => {
      for (const event of takeEvents(world)) if (event.type === 'shot' && event.soldier.squad === holder) marching.add(event.soldier.unit.id + (event.soldier.target ? ' aimed' : ' far'))
    })
    expect([...marching].sort()).toEqual(['assault-trooper far', 'rifleman aimed'])
    expect(holder.men.every((man) => isInPlace(world, man))).toBe(true)
  })

  it('jogs as fast as its slowest man, and is as fast as the others once he is dead', () => {
    const { world, holder } = createMixed(3)
    expect(orderAdvance(world, holder)).toBe(true)
    until(world, () => holder.men.every((man) => man.speed > 29.9))
    expect(holder.men.map(jogOf)).toEqual(Array(5).fill(rifleman.jogSpeed))
    expect(Math.max(...holder.men.map(({ speed }) => speed))).toBeLessThan(rifleman.jogSpeed + 0.01)
    for (const man of holder.men) if (man.unit === rifleman) man.health = 0
    stepWorld(world, STEP)
    expect(holder.men.map(jogOf)).toEqual(Array(2).fill(assaultTrooper.jogSpeed))
  })

  it('only assault men throw, after the wait they brought along', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const squad = addSquad(world, assaultTrooper, 0, 1)
    squad.untilGrenade = 9
    until(world, () => onTheWay(holder).length > 0, () => (squad.untilGrenade = 9))
    expect(holder.untilGrenade).toBeCloseTo(9, 1)
    holder.untilGrenade = 0
    until(world, () => onTheWay(holder).length === 0)
    const foe = addSquad(world, rifleman, 0, -1)
    foe.entering = false
    foe.men.forEach((man, rank) => Object.assign(man, { x: near + 100 + 14 * rank, health: 1e6 }))
    until(world, () => holder.throwing !== undefined, () => holder.men.forEach((man) => (man.health = 1e6)))
    expect(holder.throwing!.man.unit).toBe(assaultTrooper)
  })

  it('keeps its own number of places when others die', () => {
    const { world, holder } = createMixed(3)
    for (const man of holder.men.slice(0, 3)) man.health = 0
    stepWorld(world, STEP)
    addSquad(world, rifleman, 0, 1)
    until(world, () => holder.men.length === 4 && onTheWay(holder).length === 0)
    expect(unitsOf(holder)).toEqual(['assault-trooper', 'assault-trooper', 'rifleman', 'rifleman'])
  })
})

it('men who are held up behind friends and fire over them set off for a gap at once, and the rest does not walk into them', () => {
  const world = createQuiet()
  // Nobody hits, so only those who should fall do.
  const harmless = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
  const holder = hold(world, harmless, 5)
  const blocker = addSquad(world, harmless, 0, 1)
  const waiting = addSquad(world, harmless, 0, 1)
  const foe = addSquad(world, harmless, 0, -1)
  // Two squads fight right past the wall, so nobody can climb over it.
  for (const squad of [blocker, foe]) Object.assign(squad, { entering: false, halted: true })
  foe.men.forEach((man, rank) => Object.assign(man, { x: near + 150 + 14 * rank, speed: 0, jogs: false }))
  blocker.men.forEach((man, rank) => Object.assign(man, { x: near + 85 - 14 * rank, speed: 0, jogs: false }))
  until(world, () => waiting.halted && waiting.men.every((man) => man.speed === 0 && man.raised === 1))
  for (const man of waiting.men) man.kneel = 0
  for (const man of holder.men.slice(3)) man.health = 0
  until(world, () => onTheWay(holder).length > 0)
  const standing = onTheWay(holder)
  expect(standing).toHaveLength(2)
  const before = standing.map(({ x }) => x)
  run(world, 0.1)
  standing.forEach((man, index) => expect(man.x).toBeGreaterThan(before[index]))
  until(world, () => onTheWay(holder).length === 0, () => {
    const last = Math.min(...onTheWay(holder).map(({ x }) => x))
    if (onTheWay(holder).length > 0) expect(last - waiting.men[0].x).toBeGreaterThan(13)
  })
})
