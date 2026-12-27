import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testUnit } from '../data/testUnit.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { enemyAssaultTrooper, rifleman } from '../data/ww2/units.ts'
import { type Battle, createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { fakeMap, garrison, seeded, withoutWalls } from './testMap.ts'
import { addSquad, createWorld, stepWorld, type Squad } from './world.ts'

describe('cards', () => {
  it('sends a squad to the chosen lane, then makes the card wait', () => {
    const battle = createBattle(fakeMap)
    const [card] = battle.cards
    expect(deploy(battle, card, 2)).toBe(true)
    expect(battle.world.squads).toMatchObject([{ lane: 2, direction: 1 }])
    expect(deploy(battle, card, 0)).toBe(false)
    expect(battle.world.squads).toHaveLength(1)
    for (let i = 0; i < 5.1 / STEP; i++) stepBattle(battle, STEP)
    expect(card.wait).toBe(0)
  })
})

describe('waves', () => {
  it('come on time and visit every lane before repeating one', () => {
    const battle = createBattle(fakeMap)
    const lanes = new Map<object, number>()
    const times: number[] = []
    for (let step = 1; step * STEP < 18; step++) {
      stepBattle(battle, STEP)
      for (const squad of battle.world.squads) {
        if (lanes.has(squad)) continue
        lanes.set(squad, squad.lane)
        times.push(Math.round(step * STEP))
      }
    }
    expect(times).toEqual([2, 5, 8, 11, 14, 17])
    const order = [...lanes.values()]
    expect(order.slice(0, 3).sort()).toEqual([0, 1, 2])
    expect(order.slice(3).sort()).toEqual([0, 1, 2])
  })
})

describe('the enemy of the real map', () => {
  const { pile, interval } = testMap.waves
  const kindOf = ({ crew, men }: Squad) => (crew ? 'gun' : men[0].unit.grenade ? 'assault' : 'rifles')

  it('gets as many squads as the player\'s cards bring', () => {
    const perMinute = testMap.cards.reduce((sum, { cooldown }) => sum + 60 / cooldown, 0)
    expect(60 / interval).toBeCloseTo(perMinute, 1)
    expect(pile.length).toBeCloseTo(perMinute, 0)
  })

  it('sends every squad of its pile once before any comes again, and guns only where it has none', () => {
    for (const seed of [1, 2, 3]) {
      const battle = createBattle(testMap, seeded(seed))
      const { world } = battle
      const seen = new Set<Squad>(world.squads)
      const kinds: string[] = []
      while (kinds.length < pile.length) {
        const guns = world.squads.filter(({ crew, direction }) => crew && direction === -1).map(({ lane }) => lane)
        stepBattle(battle, STEP)
        for (const squad of world.squads) {
          if (seen.has(squad)) continue
          seen.add(squad)
          kinds.push(kindOf(squad))
          if (squad.crew) expect(guns).not.toContain(squad.lane)
        }
      }
      const count = (kind: string) => kinds.filter((one) => one === kind).length
      expect(count('gun')).toBe(2)
      expect(count('assault')).toBe(3)
      expect(count('rifles')).toBe(6)
    }
  })

  it('gathers behind its wall, then all go at once with grenades among them, and another lane is next', () => {
    const quiet = { ...testMap, enemyHolds: [], waves: { ...testMap.waves, first: Infinity } }
    const battle = createBattle(quiet, seeded(2))
    const { world } = battle
    garrison(world, rifleman, 0, -1)
    garrison(world, rifleman, 0, 1)
    battle.focus = 0
    const still = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
    const run = (seconds: number) => {
      for (let i = 0; i < seconds / STEP; i++) stepBattle(battle, STEP)
    }
    world.soldiers.forEach((man) => (man.unit = still))
    const two = [addSquad(world, still, 0, -1), addSquad(world, still, 0, -1)]
    run(30)
    expect(two.map(({ settled, ordered }) => [settled, ordered])).toEqual([[true, false], [true, false]])
    const third = addSquad(world, { ...enemyAssaultTrooper, weapon: { ...enemyAssaultTrooper.weapon, hitChance: 0 } }, 0, -1)
    for (let i = 0; i < 30 / STEP && !third.ordered; i++) stepBattle(battle, STEP)
    run(2)
    expect([...two, third].map(({ ordered }) => ordered)).toEqual([true, true, true])
    expect(battle.focus).not.toBe(0)
  })
})

describe('full lanes, when new squads wait behind their friends', () => {
  const waiting = (battle: Battle) => Object.assign(battle.world, { rules: { ...squadRules, climbsPastFriends: false } })
  const walled = { ...fakeMap, lanes: fakeMap.lanes.map((lane) => ({ ...lane, walls: [60] })) }
  const still = { ...testUnit, walkSpeed: 0, jogSpeed: 0 }

  it('leave the card unspent', () => {
    const battle = createBattle(walled)
    waiting(battle)
    const [card] = battle.cards
    addSquad(battle.world, still, 1, 1)
    addSquad(battle.world, still, 1, 1)
    expect(deploy(battle, card, 1)).toBe(false)
    expect(card.wait).toBe(0)
    expect(deploy(battle, card, 0)).toBe(true)
  })

  it('send enemy squads elsewhere, and hold back only one when all are full', () => {
    const battle = createBattle({ ...walled, waves: { ...walled.waves, pile: [still] } })
    waiting(battle)
    const { world } = battle
    const count = (lane: number) => world.squads.filter((squad) => squad.lane === lane).length
    addSquad(world, still, 0, -1)
    addSquad(world, still, 0, -1)
    for (let i = 0; i < 30 / STEP; i++) stepBattle(battle, STEP)
    expect([0, 1, 2].map(count)).toEqual([2, 2, 2])
    const gone = world.squads.filter((squad) => squad.lane === 1)
    for (const squad of gone) squad.men[0].health = 0
    // Two places are free, but only one squad was waiting. The next one takes its usual time.
    for (let i = 0; i < 1 / STEP; i++) stepBattle(battle, STEP)
    expect(count(1)).toBe(1)
    for (let i = 0; i < 3 / STEP; i++) stepBattle(battle, STEP)
    expect(count(1)).toBe(2)
  })
})

describe('enemy orders', () => {
  it.each([0, 1])('come after a short wait, under so much fire: %i', (level) => {
    const battle = createBattle({ ...fakeMap, lanes: fakeMap.lanes.map((lane) => ({ ...lane, walls: [40, 80] })) }, () => 0.99)
    const squad = addSquad(battle.world, testUnit, 0, -1)
    let settledFor = 0
    for (let i = 0; i < 10 / STEP && !squad.ordered; i++) {
      Object.assign(squad.suppression, { level, quiet: 0 })
      stepBattle(battle, STEP)
      if (squad.settled) settledFor += STEP
    }
    expect(squad.ordered).toBe(true)
    expect(settledFor).toBeCloseTo(battle.world.map.waves.orderDelay, 1)
  })
})

describe('the heavy weapon the enemy starts with', () => {
  it('stands on its middle wall and never leaves it, while riflemen are sent on past it', () => {
    const battle = createBattle(testMap, seeded(4))
    const { world } = battle
    const [holder] = world.squads
    expect(world.squads).toHaveLength(1)
    expect(holder).toMatchObject({ lane: 1, direction: -1, wall: { x: testMap.lanes[1].walls[1] } })
    expect(holder.crew).toBeDefined()
    let passed = false
    for (let step = 0; step < 90 / STEP; step++) {
      stepBattle(battle, STEP)
      expect(holder.ordered).toBe(false)
      passed ||= world.squads.some((squad) => squad.lane === 1 && squad !== holder && squad.men[0].x < holder.men[0].x)
    }
    expect(passed).toBe(true)
    expect(holder.wall?.holder).toBe(holder)
    expect(holder.crew!.loaded).toBe(1)
  })

  it('is set up before the first of the player\'s squads is in its range', () => {
    const battle = createBattle(testMap, seeded(4))
    deploy(battle, battle.cards[0], 1)
    const [holder, squad] = battle.world.squads
    while (holder.crew!.loaded < 1) stepBattle(battle, STEP)
    expect(holder.men[0].x - squad.men[0].x).toBeGreaterThan(holder.men[0].unit.weapon.range)
  })
})

describe('the real data', () => {
  it('lets the last man of every squad reach whatever the front man can', () => {
    for (const { squadSize } of [...testMap.cards, ...testMap.waves.pile]) {
      expect(squadRules.extraReach).toBeGreaterThanOrEqual(squadRules.gap * (squadSize - 1))
    }
  })

  it.each([1, -1] as const)('never freezes a new squad inside a friend at the edge, moving %i', (direction) => {
    const [rifle] = testMap.cards
    const harmless = { ...rifle, weapon: { ...rifle.weapon, hitChance: 0 } }
    const lone = { ...harmless, squadSize: 1 }
    const world = createWorld(withoutWalls(testMap), () => 0.5)
    const fromEdge = (x: number) => (direction === 1 ? x : testMap.width - x)
    const enemy = addSquad(world, lone, 0, -direction as 1 | -1)
    const friend = addSquad(world, lone, 0, direction)
    enemy.men[0].x = fromEdge(115)
    friend.men[0].x = fromEdge(30)
    enemy.entering = friend.entering = false
    const fresh = addSquad(world, harmless, 0, direction)
    for (let i = 0; i < 10 / STEP; i++) stepWorld(world, STEP)
    enemy.men[0].health = 0
    for (let i = 0; i < 10 / STEP; i++) stepWorld(world, STEP)
    const apart = (a: Squad, b: Squad) => (a.men[a.men.length - 1].x - b.men[0].x) * direction
    expect(Math.max(apart(friend, fresh), apart(fresh, friend))).toBeGreaterThan(squadRules.gap - 1)
    expect(world.squads.every((squad) => squad.men[0].state === 'walking')).toBe(true)
  })
})
