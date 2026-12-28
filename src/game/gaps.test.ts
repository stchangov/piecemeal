import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import type { UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { fillGaps } from './gaps.ts'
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
    ['5 come past 1, and one goes on alone', 1, 5, 5, 1],
    ['4 come past 3', 3, 4, 5, 2],
    ['3 come past 3, and one goes on alone', 3, 3, 5, 1],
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

  it.each([
    ['3 come past 1', 1, 3, 4],
    ['2 come past 3', 3, 2, 5],
    ['1 comes past 4', 4, 1, 5],
  ])('is everybody if all of them fit, and their squad is gone: %s', (_, holding, coming, held) => {
    const world = createQuiet()
    const holder = hold(world, rifleman, holding)
    const squad = cut(world, addSquad(world, assaultTrooper, 0, 1), coming)
    squad.ordered = true
    until(world, () => holder.men.length === held && onTheWay(holder).length === 0)
    expect(world.squads).toEqual([holder])
    expect(world.soldiers.every((man) => man.squad === holder)).toBe(true)
    expect(world.soldiers).toHaveLength(held)
    run(world, 2)
    expect(holder.men.every((man) => isInPlace(world, man))).toBe(true)
    expect(orderAdvance(world, holder)).toBe(true)
  })

  it('is 4 of 5 assault men if a single rifleman is left on the wall', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 1)
    const squad = addSquad(world, assaultTrooper, 0, 1)
    until(world, () => holder.men.length > 1 && onTheWay(holder).length === 0)
    expect(unitsOf(holder)).toEqual(['rifleman', ...Array(4).fill('assault-trooper')])
    expect(squad.men).toHaveLength(1)
  })

  it('is also whoever of them is still behind the wall when another man there dies', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 4)
    const squad = addSquad(world, rifleman, 0, 1)
    until(world, () => holder.men.length === 5)
    holder.men[0].health = 0
    until(world, () => holder.men.length === 5 && onTheWay(holder).length === 0)
    expect(squad.men).toHaveLength(3)
  })

  it.each([1, -1] as const)('is also whoever is still behind the wall when the front men are already climbing over, going %d', (direction) => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 5, direction)
    const { x: wallX } = holder.wall!
    const squad = addSquad(world, rifleman, 0, direction)
    const [front] = squad.men
    until(world, () => (front.x - wallX) * direction > testMap.cover.climb.from + 5)
    for (const man of holder.men.slice(0, 2)) man.health = 0
    stepWorld(world, STEP)
    until(world, () => holder.men.length === 5 && onTheWay(holder).length === 0)
    expect(squad.men).toHaveLength(3)
    expect(squad.men[0]).toBe(front)
    expect(holder.men.every((man) => isInPlace(world, man))).toBe(true)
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
    until(world, () => onTheWay(holder).length > 0)
    expect(canOrder(world, holder)).toBe(false)
    until(world, () => holder.men.length === 5 && onTheWay(holder).length === 0)
    expect(holder.wall?.x).toBe(far)
  })

  it('is nobody if either squad is a gun team and wall sharing is off', () => {
    const noSharing = { ...squadRules, infantryBesideTeam: 0 }
    const world = createQuiet(noSharing)
    const team = hold(world, machineGunner, 1)
    const passing = addSquad(world, rifleman, 0, 1)
    until(world, () => passing.wall?.x === far)
    expect([team.men.length, passing.men.length]).toEqual([1, 5])

    const other = createQuiet(noSharing)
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
    const holder = hold(world, rifleman, 1)
    const front = cut(world, addSquad(world, rifleman, 0, 1), 3)
    const back = addSquad(world, assaultTrooper, 0, 1)
    until(world, () => holder.men.length === 5 && onTheWay(holder).length === 0)
    expect([front.men.length, back.men.length]).toEqual([0, 4])
    expect(unitsOf(holder)).toEqual([...Array(4).fill('rifleman'), 'assault-trooper'])
  })
})

describe('nobody stays', () => {
  /** A squad comes past 3 men. Something is wrong until it is close to the wall. Returns how many hold it when the squad is past the spot where they would join. */
  function heldWhile(wrong: (holder: Squad, squad: Squad) => void): number {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const squad = addSquad(world, rifleman, 0, 1)
    until(world, () => squad.men[0].x > near - 80)
    for (let i = 0; i < 60; i++) {
      wrong(holder, squad)
      fillGaps(world)
      squad.men.forEach((man) => (man.x += 0.6))
    }
    return holder.men.length
  }

  it('unless something is in the way of it', () => expect(heldWhile(() => {})).toBe(5))
  it('while the squad is still coming onto the map', () => expect(heldWhile((_, squad) => (squad.entering = true))).toBe(3))
  it('while the squad fights over a wall', () => expect(heldWhile((holder, squad) => (squad.contesting = holder.wall))).toBe(3))
  it('while the men on the wall are not in place', () => expect(heldWhile((holder) => (holder.settled = false))).toBe(3))
  it.each(['holder', 'squad'] as const)('while the %s is face to face with an enemy', (who) => {
    const world = createQuiet()
    const foe = addSquad(world, rifleman, 1, -1)
    expect(heldWhile((holder, squad) => ({ holder, squad })[who].faced.add(foe))).toBe(3)
  })
})

describe('on the way into a gap', () => {
  it('they keep their rounds and wounds, and share the suppression of the wall', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const [first] = addSquad(world, rifleman, 0, 1).men
    Object.assign(first, { rounds: 2, health: 17 })
    until(world, () => first.filling)
    expect([first.rounds, first.health]).toEqual([2, 17])
    holder.suppression.ducks = true
    expect(isDucked(first)).toBe(true)
  })

  it('assault men fire from the hip, but throw nothing until they are there', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const squad = addSquad(world, assaultTrooper, 0, 1)
    until(world, () => onTheWay(holder).length > 0)
    const men = onTheWay(holder)
    const foe = addSquad(world, { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }, 0, -1)
    foe.entering = false
    foe.men.forEach((man, rank) => Object.assign(man, { x: near + 100 + 14 * rank, health: 1e6 }))
    let shots = 0
    takeEvents(world)
    until(world, () => men.every((man) => !man.filling), () => {
      holder.untilGrenade = squad.untilGrenade = 0
      shots += takeEvents(world).filter((event) => event.type === 'shot' && men.includes(event.soldier) && event.soldier.filling).length
      if (holder.throwing) expect(holder.throwing.man.filling).toBe(false)
    })
    expect(shots).toBeGreaterThan(0)
    until(world, () => holder.throwing !== undefined, () => (holder.untilGrenade = 0))
  })

  it('one with a grenade at his feet is not among them', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    const [first, second, third] = addSquad(world, rifleman, 0, 1).men
    until(world, () => first.x > near - 80)
    const spot = { x: first.x, across: first.across }
    world.grenades.push({ def: assaultTrooper.grenade!, thrower: first, lane: 0, direction: -1, from: spot, to: spot, short: false, time: 0, flight: 0, bang: 99, seenBy: first })
    first.x = near - 60
    second.x = first.x - 14
    third.x = second.x - 14
    fillGaps(world)
    expect(onTheWay(holder)).toEqual([second, third])
  })

  it('the line closes up if one on the wall dies meanwhile', () => {
    const world = createQuiet()
    const holder = hold(world, rifleman, 3)
    cut(world, addSquad(world, rifleman, 0, 1), 2)
    until(world, () => onTheWay(holder).length === 2)
    holder.men[0].health = 0
    until(world, () => holder.men.length === 4 && onTheWay(holder).length === 0)
    run(world, 3)
    expect(holder.men.map(({ place }) => place).sort()).toEqual([0, 1, 2, 3])
    expect(holder.men.every((man) => isInPlace(world, man))).toBe(true)
  })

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
    cut(world, addSquad(world, rifleman, 0, 1), 2)
    until(world, () => onTheWay(holder).length === 2)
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

  it('held up in the open stops as soon as one man can reach somebody, and its assault men never kneel', () => {
    const { world, holder } = createMixed(3)
    holder.men.sort((a, b) => Number(b.unit === assaultTrooper) - Number(a.unit === assaultTrooper))
    expect(orderAdvance(world, holder)).toBe(true)
    until(world, () => holder.men.every((man) => man.speed > 29.9 && man.x > near + 40))
    const tough = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
    holder.ordered = false
    const foe = addSquad(world, tough, 0, -1)
    Object.assign(foe, { entering: false, halted: true })
    // Out of reach for the assault men in front, and not for the rifles.
    const at = holder.men[0].x + 260
    foe.men.forEach((man, rank) => Object.assign(man, { x: at + 14 * rank, speed: 0, jogs: false, health: 1e6 }))
    until(world, () => holder.halted)
    expect(foe.men[0].x - holder.men[0].x).toBeGreaterThan(assaultTrooper.weapon.range)
    run(world, 4, () => {
      for (const man of holder.men) if (man.unit === assaultTrooper) expect(man.kneel).toBe(0)
    })
    expect(holder.halted).toBe(true)
  })

  it('that fires behind a slow friend does not count as standing around, and its way counts as edging forward', () => {
    const world = createQuiet()
    const still = { ...rifleman, jogSpeed: 0, walkSpeed: 0 }
    const place = (unit: UnitDef, direction: Direction, x: number): Squad => {
      const squad = addSquad(world, { ...unit, weapon: { ...unit.weapon, hitChance: 0 } }, 0, direction)
      squad.entering = false
      squad.men.forEach((man, rank) => Object.assign(man, { x: x - direction * 14 * rank, health: 1e6 }))
      return squad
    }
    place({ ...rifleman, jogSpeed: 6, walkSpeed: 6, weapon: { ...rifleman.weapon, range: 1 } }, 1, 496)
    const squad = place(rifleman, 1, 400)
    // The two in front have nobody in reach.
    for (const man of squad.men.slice(0, 2)) man.unit = assaultTrooper
    place(still, -1, 700)
    let edged = 0
    run(world, 9, () => {
      expect(squad.halted).toBe(true)
      expect(squad.stoodFor).toBe(0)
      edged = Math.max(edged, squad.edged)
    })
    expect(squad.men[0].x).toBeGreaterThan(415)
    expect(edged).toBeGreaterThan(10)
  })

  it('keeps its own number of places when others die', () => {
    const { world, holder } = createMixed(3)
    for (const man of holder.men.slice(0, 3)) man.health = 0
    stepWorld(world, STEP)
    addSquad(world, rifleman, 0, 1)
    until(world, () => holder.men.length === 5 && onTheWay(holder).length === 0)
    expect(unitsOf(holder)).toEqual(['assault-trooper', 'assault-trooper', 'rifleman', 'rifleman', 'rifleman'])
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
