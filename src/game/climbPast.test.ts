import { describe, expect, it } from 'vitest'
import { squadRules, type SquadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { landingOf } from './line.ts'
import { canOrder, isLaneFull, orderAdvance, squadsToSend } from './orders.ts'
import { garrison } from './testMap.ts'
import { routeOf } from './walls.ts'
import { addSquad, createWorld, stepWorld, type Direction, type Squad, type World } from './world.ts'

const [rifleman] = testMap.cards
const [near, far] = testMap.lanes[0].walls
const harmless = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }

function newWorld(rules: Partial<SquadRules> = {}): World {
  return createWorld(testMap, () => 0.5, { ...squadRules, climbsPastFriends: true, limitsLanes: false, ...rules })
}

function run(world: World, seconds: number, check?: () => void): void {
  for (let i = 0; i < seconds / STEP; i++) {
    stepWorld(world, STEP)
    check?.()
  }
}

const wallsOf = (direction: Direction) => (direction === 1 ? [near, far] : [far, near])

describe.each([1, -1] as const)('climbing past friends, moving %i', (direction) => {
  const [first, second] = wallsOf(direction)

  it('takes the first wall if it is free, and else goes over to the next one', () => {
    const world = newWorld()
    const one = addSquad(world, rifleman, 0, direction)
    run(world, 12)
    const two = addSquad(world, rifleman, 0, direction)
    let stood = 0
    run(world, 35, () => (stood += two.men[0].state === 'standing' && !two.settled ? STEP : 0))
    expect(one.wall?.x).toBe(first)
    expect(two.wall?.x).toBe(second)
    expect(two).toMatchObject({ settled: true, ordered: false })
    // It never stopped on the way.
    expect(stood).toBeLessThan(0.1)
  })

  it('stops for an enemy once it is over, not behind the wall', () => {
    const world = newWorld()
    garrison(world, harmless, 0, direction)
    garrison(world, harmless, 0, -direction as Direction)
    const squad = addSquad(world, harmless, 0, direction)
    run(world, 40)
    expect(squad.halted).toBe(true)
    const over = squad.men.map((man) => (man.x - first) * direction)
    expect(Math.min(...over)).toBeGreaterThanOrEqual(landingOf(testMap) - 5)
    expect(Math.max(...over)).toBeLessThan(150)
  })

  it('stops behind the wall and fights from there if there is no room to land', () => {
    const world = newWorld()
    garrison(world, harmless, 0, direction)
    const enemy = addSquad(world, { ...harmless, walkSpeed: 0 }, 0, -direction as Direction)
    enemy.men.forEach((man, place) => (man.x = first + direction * (70 + 14 * place)))
    enemy.entering = false
    const squad = addSquad(world, harmless, 0, direction)
    run(world, 20)
    expect(squad.halted).toBe(true)
    for (const man of squad.men) expect((man.x - first) * direction).toBeLessThan(0)
  })
})

describe('where a new squad would go', () => {
  const route = (world: World) => {
    const { over, to } = routeOf(world, 0, 1)
    return [over?.x, to?.x]
  }

  it('is the first wall, or past it to the next free one', () => {
    const world = newWorld()
    expect(route(world)).toEqual([undefined, near])
    garrison(world, rifleman, 0, 1)
    expect(route(world)).toEqual([near, far])
    const enemy = garrison(world, rifleman, 0, -1)
    expect(route(world)).toEqual([near, undefined])
    enemy.direction = 1
    expect(route(world)).toEqual([near, undefined])
  })

  it('counts friends who get there first', () => {
    const world = newWorld()
    const one = addSquad(world, rifleman, 0, 1)
    expect(route(world)).toEqual([near, far])
    run(world, 12)
    expect(one.wall?.x).toBe(near)
    expect(route(world)).toEqual([near, far])
    orderAdvance(world, one)
    // He is on his way to the far wall, so the near one is free.
    expect(route(world)).toEqual([undefined, near])
  })

  it('is never past the wall if new squads wait behind it', () => {
    const world = newWorld({ climbsPastFriends: false })
    garrison(world, rifleman, 0, 1)
    expect(route(world)).toEqual([undefined, near])
  })
})

describe('what the enemy sends when new squads climb past', () => {
  const still = { ...harmless, walkSpeed: 0 }

  /** Puts a squad in the open, front man at x. */
  function place(world: World, unit: typeof rifleman, direction: Direction, x: number): Squad {
    const squad = addSquad(world, unit, 0, direction)
    squad.entering = false
    squad.men.forEach((man, rank) => (man.x = x - direction * squadRules.gap * rank))
    return squad
  }

  /** The enemy on both its walls, with a squad fighting in the open past them. */
  function holdBoth() {
    const world = newWorld()
    const first = garrison(world, harmless, 0, -1)
    const second = garrison(world, harmless, 0, -1)
    const next = world.walls.find((wall) => wall.lane === 0 && wall.x === near)!
    second.men.forEach((man) => (man.x -= far - near))
    second.wall = next
    next.holder = second
    world.walls.find((wall) => wall.lane === 0 && wall.x === far)!.holder = first
    place(world, still, 1, 60)
    const open = place(world, harmless, -1, 200)
    run(world, 0.2)
    return { world, first, open }
  }

  it('leaves its first wall held while friends hold the next one too', () => {
    const { world, first, open } = holdBoth()
    place(world, still, -1, 850)
    run(world, 0.2)
    expect([first, open].map((squad) => canOrder(world, squad))).toEqual([true, true])
    expect(squadsToSend(world, -1)).toEqual([])
  })
})

describe('the lane limit', () => {
  const fill = (world: World): Squad[] => [garrison(world, rifleman, 0, 1), addSquad(world, rifleman, 0, 1)]

  it('is off unless it is turned on', () => {
    const world = newWorld()
    fill(world)
    addSquad(world, rifleman, 0, 1)
    expect(isLaneFull(world, 0, 1)).toBe(false)
  })

  it('leaves out squads sent forward, until they hold a wall again', () => {
    const world = newWorld({ limitsLanes: true })
    const [holder] = fill(world)
    expect(isLaneFull(world, 0, 1)).toBe(true)
    expect(isLaneFull(world, 1, 1)).toBe(false)
    expect(isLaneFull(world, 0, -1)).toBe(false)
    expect(orderAdvance(world, holder)).toBe(true)
    expect(isLaneFull(world, 0, 1)).toBe(false)
    run(world, 25)
    expect(holder.wall?.x).toBe(far)
    expect(isLaneFull(world, 0, 1)).toBe(true)
  })
})

it('never puts squads inside each other, even when many are sent into one lane', () => {
  let seed = 7
  const battle = createBattle(testMap, () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const { world } = battle
  world.rules = { ...squadRules, climbsPastFriends: true, limitsLanes: false }
  for (let step = 0; step < 150 / STEP; step++) {
    if (step % 180 === 0) {
      battle.cards[0].wait = 0
      expect(deploy(battle, battle.cards[0], 1)).toBe(true)
    }
    stepBattle(battle, STEP)
    if (step % 20 > 0) continue
    const standing = world.squads.filter((squad) => squad.halted || squad.settled)
    standing.forEach((squad, index) => {
      for (const other of standing.slice(index + 1)) {
        if (other.lane !== squad.lane || other.direction !== squad.direction) continue
        const closest = Math.min(...squad.men.flatMap((a) => other.men.map((b) => Math.abs(a.x - b.x))))
        if (closest <= squadRules.gap - 1) throw new Error(`squads inside each other after ${step * STEP} s`)
      }
    })
  }
})
