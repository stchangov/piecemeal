import { describe, expect, it } from 'vitest'
import { squadRules, type SquadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { formLine, landingOf } from './line.ts'
import { canOrder, isLaneFull, orderAdvance, squadsToSend } from './orders.ts'
import { lookAhead } from './spacing.ts'
import { garrison, onlyRifles } from './testMap.ts'
import { routeOf, willStop } from './walls.ts'
import { addSquad, createWorld, stepWorld, type Direction, type Squad, type World } from './world.ts'

const [rifleman] = testMap.cards
const [near, far] = testMap.lanes[0].walls
const harmless = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }

function newWorld(rules: Partial<SquadRules> = {}): World {
  return createWorld(testMap, () => 0.5, { ...squadRules, climbsPastFriends: true, attackNeedsOrder: false, limitsLanes: false, squadsPerWall: 0, ...rules })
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

  it('leaves room for friends who are still climbing down', () => {
    const world = newWorld()
    const friends = addSquad(world, harmless, 0, direction)
    friends.halted = true
    // Its front man is on top of the wall, and nobody else has started climbing.
    friends.men.forEach((man, rank) => (man.x = first - direction * squadRules.gap * 2 * rank))
    // So the other squad does not just take the wall.
    world.walls.find(({ lane, x }) => lane === 0 && x === first)!.holder = friends
    const squad = addSquad(world, harmless, 0, direction)
    squad.men.forEach((man, rank) => (man.x = first - direction * (200 + squadRules.gap * rank)))
    const ahead = lookAhead(world, squad, 100)
    if (typeof ahead === 'string') throw new Error(`No way past: ${ahead}`)
    const landed = first * direction + testMap.cover.climb.to
    const rear = ahead.passTo - squadRules.gap * (squad.men.length - 1)
    // The wall leans, so men come down a little further on or back than its middle.
    expect(Math.abs(rear - landed - squadRules.gap)).toBeLessThan(landingOf(testMap) - testMap.cover.climb.to + 1e-6)
  })

  it('keeps its free spot past friends who stand just beyond the wall while it climbs over', () => {
    const world = newWorld()
    const squad = garrison(world, harmless, 0, direction)
    const { x } = squad.wall!
    const friends = addSquad(world, { ...harmless, walkSpeed: 0, jogSpeed: 0 }, 0, direction)
    friends.entering = false
    // Too close to the wall to land in front of them.
    friends.men.forEach((man, rank) => (man.x = x + direction * (28 + squadRules.gap * (friends.men.length - 1 - rank))))
    garrison(world, { ...harmless, squadSize: 1 }, 0, -direction as Direction)
    friends.halted = true
    expect(orderAdvance(world, squad)).toBe(true)
    const isOver = () => Math.min(...squad.men.map((man) => man.x * direction)) > friends.men[0].x * direction
    let spot: number | undefined
    run(world, 25, () => {
      spot ??= squad.passingTo
      if (spot !== undefined && !isOver()) expect(squad.passingTo).toBe(spot)
    })
    expect(spot).toBeDefined()
    expect(isOver()).toBe(true)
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

  it('never stops behind the wall for an enemy in range, as long as there is room to land', () => {
    const world = newWorld()
    garrison(world, harmless, 0, direction)
    garrison(world, harmless, 0, -direction as Direction)
    const enemy = addSquad(world, { ...harmless, walkSpeed: 0, jogSpeed: 0 }, 0, -direction as Direction)
    enemy.men.forEach((man, place) => (man.x = first + direction * (170 + 14 * place)))
    enemy.entering = false
    const squad = addSquad(world, harmless, 0, direction)
    let closest = Infinity
    run(world, 40, () => {
      if ((squad.men[0].x - first) * direction < 0) closest = Math.min(closest, Math.abs(enemy.men[0].x - squad.men[0].x))
      if (squad.halted) for (const man of squad.men) expect((man.x - first) * direction).toBeGreaterThan(0)
    })
    // The enemy was well in range before it climbed.
    expect(closest).toBeLessThan(200)
    expect(squad.halted).toBe(true)
  })

  it('stops behind the wall and fights from there if there is no room to land', () => {
    const world = newWorld()
    garrison(world, harmless, 0, direction)
    const enemy = addSquad(world, { ...harmless, walkSpeed: 0, jogSpeed: 0 }, 0, -direction as Direction)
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
    return [over[0]?.x, to?.x]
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

  it('ends at no wall while both sides fight over the next one', () => {
    const world = newWorld()
    world.walls.find((wall) => wall.lane === 0 && wall.x === near)!.rivals = [addSquad(world, rifleman, 0, 1), addSquad(world, rifleman, 0, -1)]
    world.squads = []
    expect(route(world)).toEqual([undefined, undefined])
  })

  it('ends at no wall if new squads wait and the enemy has the first one', () => {
    const world = newWorld({ climbsPastFriends: false })
    garrison(world, rifleman, 0, -1)
    expect(route(world)).toEqual([undefined, near])
    const [taken] = world.squads
    taken.wall!.holder = undefined
    taken.wall = world.walls.find((wall) => wall.lane === 0 && wall.x === near)!
    taken.wall.holder = taken
    expect(route(world)).toEqual([undefined, undefined])
  })

  it('is never past the wall if new squads wait behind it', () => {
    const world = newWorld({ climbsPastFriends: false })
    garrison(world, rifleman, 0, 1)
    expect(route(world)).toEqual([undefined, near])
  })
})

describe('what the enemy sends when new squads climb past', () => {
  const still = { ...harmless, walkSpeed: 0, jogSpeed: 0 }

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

describe('winning back the first wall', () => {
  it('sends the front one of two squads held up in the open, and nobody when there is only one', () => {
    const world = newWorld()
    const enemy = garrison(world, harmless, 0, -1)
    // The player has the enemy's first wall.
    const holder = garrison(world, harmless, 0, 1)
    enemy.men.forEach((man, rank) => (man.x = 760 + 14 * rank))
    enemy.wall = undefined
    enemy.settled = false
    for (const man of enemy.men) Object.assign(man, { place: undefined, inLine: false })
    const wall = world.walls.find((other) => other.lane === 0 && other.x === far)!
    holder.wall!.holder = undefined
    holder.wall = wall
    wall.holder = holder
    holder.men.forEach((man) => (man.x += far - near))
    run(world, 0.2)
    expect(canOrder(world, enemy)).toBe(true)
    expect(squadsToSend(world, -1)).toEqual([])
    const second = addSquad(world, harmless, 0, -1)
    second.entering = false
    second.men.forEach((man, rank) => (man.x = 840 + 14 * rank))
    run(world, 0.2)
    expect(canOrder(world, second)).toBe(true)
    expect(squadsToSend(world, -1)).toEqual([enemy])
  })
})

it('lets a squad move up to its wall while a friend climbs past, if he comes down clear of its line', () => {
  const world = newWorld()
  const wall = world.walls.find((other) => other.lane === 0 && other.x === near)!
  const squad = addSquad(world, rifleman, 0, 1)
  const friend = addSquad(world, rifleman, 0, 1)
  squad.men.forEach((man, rank) => (man.x = near - 50 - 14 * rank))
  friend.men.forEach((man, rank) => (man.x = near - 30 - 14 * rank))
  squad.wall = wall
  wall.holder = squad
  formLine(squad)
  friend.passingTo = near + landingOf(testMap) + 14 * 4
  expect(lookAhead(world, squad, 1)).toBe('clear')
  friend.passingTo = near + 14 * 4 - 10
  expect(lookAhead(world, squad, 1)).toBe('wait')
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
  const battle = createBattle(onlyRifles(testMap), () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const { world } = battle
  world.rules = { ...squadRules, climbsPastFriends: true, limitsLanes: false, squadsPerWall: 0, infantryBesideTeam: 0 }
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
}, 60_000)

describe('whether a new squad can count on stopping at a free wall', () => {
  const stops = (world: World) => willStop(world, routeOf(world, 0, 1), 1)
  const { range } = rifleman.weapon
  /** An enemy squad in the open, its front man so far past a spot. */
  const enemyAt = (world: World, lane: number, x: number) => {
    const squad = addSquad(world, rifleman, lane, -1)
    squad.men.forEach((man, i) => (man.x = x + i * world.rules.gap))
  }

  it('does with nobody near, and with an enemy on the wall ahead', () => {
    const world = newWorld()
    expect(stops(world)).toBe(true)
    garrison(world, rifleman, 0, -1)
    expect(stops(world)).toBe(true)
  })

  it('does not with an enemy in the open in range of it in its own lane', () => {
    for (const [lane, away, expected] of [[0, range - 1, false], [0, range + 1, true], [1, range - 1, true]] as const) {
      const world = newWorld()
      enemyAt(world, lane, near + away)
      expect(stops(world)).toBe(expected)
    }
  })

  it('does not past friends with any enemy in range, in the next lane too', () => {
    for (const [lane, away, expected] of [[0, range - 1, false], [1, range - 1, false], [2, range - 1, true], [0, range + 1, true]] as const) {
      const world = newWorld()
      garrison(world, rifleman, 0, 1)
      enemyAt(world, lane, far + away)
      expect(stops(world)).toBe(expected)
    }
  })

  it('does not when there is no free wall', () => {
    const world = newWorld()
    garrison(world, rifleman, 0, 1)
    garrison(world, rifleman, 0, -1)
    expect(stops(world)).toBe(false)
  })
})
