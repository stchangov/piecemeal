import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { lineSpan } from './line.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { garrison } from './testMap.ts'
import { frontOf, isWaiting, routeOf } from './walls.ts'
import { addSquad, createWorld, stepWorld, type Direction, type Squad, type World } from './world.ts'

const [near, far] = testMap.lanes[0].walls
const harmless = <T extends { weapon: typeof rifleman.weapon }>(unit: T): T => ({ ...unit, weapon: { ...unit.weapon, hitChance: 0 } })
const rifles = harmless(rifleman)
const { gap } = squadRules

const createQuiet = (rules = squadRules): World => createWorld({ ...testMap, enemyHolds: [] }, () => 0.5, rules)

function run(world: World, seconds: number, check?: () => void): void {
  for (let i = 0; i < seconds / STEP; i++) {
    stepWorld(world, STEP)
    check?.()
  }
}

const rearOf = ({ men, direction }: Squad): number => Math.min(...men.map(({ x }) => x * direction))

/** Hands a side's wall to a full squad. */
function holdWall(world: World, x: number, direction: Direction, unit = rifles): Squad {
  const squad = garrison(world, unit, 0, direction)
  const wall = world.walls.find((one) => one.lane === 0 && one.x === x)!
  const by = x - squad.wall!.x
  squad.wall!.holder = undefined
  for (const man of squad.men) man.x += by
  squad.wall = wall
  wall.holder = squad
  return squad
}

describe.each([1, -1] as const)('without an order, moving %i', (direction) => {
  const [first, second] = direction === 1 ? [near, far] : [far, near]
  const foe = -direction as Direction

  it('waits behind friends if the enemy holds the next wall, crouched close behind their line', () => {
    const world = createQuiet()
    const friends = garrison(world, rifles, 0, direction)
    holdWall(world, second, foe)
    const squad = addSquad(world, rifles, 0, direction)
    run(world, 25)
    expect(squad).toMatchObject({ settled: true, ordered: false })
    expect(squad.wall).toBeUndefined()
    expect(isWaiting(world, squad)).toBe(true)
    expect(frontOf(squad)).toBeCloseTo(lineSpan(friends.wall!, direction).rear - gap)
    expect(squad.men.every(({ state }) => state === 'standing')).toBe(true)
  })

  it('climbs past friends to a free wall by itself, and waits there behind the last wall', () => {
    const world = createQuiet()
    garrison(world, rifles, 0, direction)
    const one = addSquad(world, rifles, 0, direction)
    run(world, 35)
    expect(one.wall?.x).toBe(second)
    const two = addSquad(world, rifles, 0, direction)
    run(world, 40)
    expect(two.settled).toBe(true)
    expect(two.wall).toBeUndefined()
    expect(frontOf(two)).toBeCloseTo(lineSpan(one.wall!, direction).rear - gap)
  })

  it('attacks by itself if no friends hold a wall before the enemy', () => {
    const world = createQuiet()
    holdWall(world, first, foe)
    const squad = addSquad(world, rifles, 0, direction)
    run(world, 12)
    expect(isWaiting(world, squad)).toBe(false)
    expect(squad.halted).toBe(true)
  })

  it('goes on by itself once the enemy has lost the wall', () => {
    const world = createQuiet()
    garrison(world, rifles, 0, direction)
    const enemy = holdWall(world, second, foe)
    const squad = addSquad(world, rifles, 0, direction)
    run(world, 25)
    for (const man of enemy.men) man.health = 0
    run(world, 25)
    expect(squad.wall?.x).toBe(second)
  })

  it('queues in order, one gap apart and never inside each other, and every one of them takes an order', () => {
    const world = createQuiet()
    garrison(world, rifles, 0, direction)
    holdWall(world, second, foe)
    const squads = [rifles, harmless(assaultTrooper), harmless(machineGunner)].map((unit) => addSquad(world, unit, 0, direction))
    run(world, 30)
    squads.slice(1).forEach((squad, index) => expect(rearOf(squads[index]) - frontOf(squad)).toBeCloseTo(gap))
    expect(squads.map((squad) => canOrder(world, squad))).toEqual([true, true, true])
    // The last one goes past the others, and nobody else moves.
    expect(orderAdvance(world, squads[1])).toBe(true)
    run(world, 1)
    expect(squads.map(({ ordered }) => ordered)).toEqual([false, true, false])
  })

  it.each([0, 1])('can all be sent one after another, the front one first, in lane %i', (lane) => {
    const world = createQuiet()
    garrison(world, rifles, lane, direction)
    garrison(world, rifles, lane, foe)
    const squads = [rifles, rifles, rifles].map((unit) => addSquad(world, unit, lane, direction))
    run(world, 30)
    for (const squad of squads) {
      expect(orderAdvance(world, squad)).toBe(true)
      run(world, 0.5)
    }
    let least = Infinity
    run(world, 12, () => {
      for (const squad of squads) squad.men.slice(1).forEach((man, index) => (least = Math.min(least, Math.hypot(squad.men[index].x - man.x, squad.men[index].across - man.across))))
    })
    expect(least).toBeGreaterThan(4)
  })

  it('moves up when the one in front is sent on', () => {
    const world = createQuiet()
    const friends = garrison(world, rifles, 0, direction)
    holdWall(world, second, foe)
    const [one, two] = [addSquad(world, rifles, 0, direction), addSquad(world, rifles, 0, direction)]
    run(world, 25)
    orderAdvance(world, one)
    run(world, 10)
    expect(frontOf(two)).toBeCloseTo(lineSpan(friends.wall!, direction).rear - gap)
  })

  it('takes the wall when the squad there is sent on, and stays back until they climb', () => {
    const world = createQuiet()
    const friends = garrison(world, rifles, 0, direction)
    holdWall(world, second, foe)
    const squad = addSquad(world, rifles, 0, direction)
    run(world, 25)
    expect(orderAdvance(world, friends)).toBe(true)
    run(world, STEP)
    const { wall } = squad
    expect(wall?.x).toBe(first)
    run(world, 8, () => {
      const behind = friends.men.filter(({ x }) => (x - first) * direction < testMap.cover.climb.from)
      if (behind.length > 0) expect(Math.min(...behind.map(({ x }) => x * direction)) - frontOf(squad)).toBeGreaterThan(gap / 2)
    })
    expect(squad).toMatchObject({ settled: true, wall })
  })

  it('leaves a freed wall to the squad that waits there, so one under an order goes on', () => {
    const world = createQuiet()
    const friends = garrison(world, rifles, 0, direction)
    holdWall(world, second, foe)
    const [one, two] = [addSquad(world, rifles, 0, direction), addSquad(world, rifles, 0, direction)]
    run(world, 25)
    expect(orderAdvance(world, two)).toBe(true)
    run(world, 1)
    for (const man of friends.men) man.health = 0
    run(world, 2 * STEP)
    expect(one.wall?.x).toBe(first)
    expect(two).toMatchObject({ ordered: true, wall: undefined })
  })

  it('steps back to its place if it is already among those who wait', () => {
    const world = createQuiet()
    garrison(world, rifles, 0, direction)
    holdWall(world, second, foe)
    const [one, two] = [addSquad(world, rifles, 0, direction), addSquad(world, rifles, 0, direction)]
    run(world, 25)
    for (const man of two.men) man.x += 30 * direction
    run(world, 4)
    expect(rearOf(one) - frontOf(two)).toBeCloseTo(gap, 0)
    two.men.slice(1).forEach((man, index) => expect((two.men[index].x - man.x) * direction).toBeCloseTo(gap, 0))
  })

  it('fills gaps as they clear, from the front squad, past a gun team', () => {
    const world = createQuiet()
    const friends = garrison(world, rifles, 0, direction)
    holdWall(world, second, foe)
    const gun = addSquad(world, harmless(machineGunner), 0, direction)
    const [one, two] = [addSquad(world, rifles, 0, direction), addSquad(world, rifles, 0, direction)]
    run(world, 30)
    friends.men[1].health = friends.men[3].health = 0
    run(world, 2 * STEP)
    expect([friends, gun, one, two].map(({ men }) => men.length)).toEqual([4, 2, 4, 5])
    run(world, 6)
    expect([friends, gun, one, two].map(({ men }) => men.length)).toEqual([5, 2, 3, 5])
    expect(friends.men.every(({ inLine }) => inLine)).toBe(true)
    expect(rearOf(one) - frontOf(two)).toBeCloseTo(gap)
  })

  it('knows where a new squad would end up: behind the last friends before the enemy', () => {
    const world = createQuiet()
    const friends = garrison(world, rifles, 0, direction)
    expect(routeOf(world, 0, direction)).toMatchObject({ over: [friends.wall], to: { x: second } })
    holdWall(world, second, foe)
    expect(routeOf(world, 0, direction)).toEqual({ over: [], waits: friends.wall })
  })
})
