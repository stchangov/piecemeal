import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from './clock.ts'
import { canOrder, isLaneFull, orderAdvance, readyFor, squadsToSend } from './orders.ts'
import { fakeMap, fakeRules } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Squad, type World } from './world.ts'

// In a line the middle man stands 5 behind the wall and the two beside him 4. A squad gets a wall from 10 away.
const WALLS = [150, 250]
const map: MapDef = {
  ...fakeMap, width: 400, player: { enter: 50, stop: 330 }, enemy: { enter: 350, stop: 70 },
  lanes: fakeMap.lanes.map((lane) => ({ ...lane, walls: WALLS })),
}
const three: UnitDef = { ...testUnit, squadSize: 3 }
const harmless: UnitDef = { ...three, weapon: { ...testUnit.weapon, hitChance: 0 } }

const newWorld = (random = () => 0.5, on = map) => createWorld(on, random, fakeRules)
const front = (squad: Squad) => squad.men[0].x

function place(world: World, unit: UnitDef, direction: Direction, x: number, lane = 0): Squad {
  const squad = addSquad(world, unit, lane, direction)
  squad.entering = false
  squad.men.forEach((man, rank) => (man.x = x - direction * fakeRules.gap * rank))
  return squad
}

/** A squad in place on a wall. */
function hold(world: World, unit: UnitDef, direction: Direction, wall: number, lane = 0): Squad {
  // One short of its place, so it still walks in.
  const squad = place(world, unit, direction, wall - 6 * direction, lane)
  for (let time = 0; time < 2 && !squad.men.every((man) => man.inLine); time += STEP) stepWorld(world, STEP)
  expect(squad).toMatchObject({ settled: true, wall: { x: wall, lane } })
  expect(squad.men.every((man) => man.inLine)).toBe(true)
  return squad
}

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

describe('taking a wall', () => {
  it.each([[1, 145], [-1, 255]] as const)('stops behind the first one and stays there, moving %i', (direction, x) => {
    const world = newWorld()
    const squad = addSquad(world, three, 0, direction)
    run(world, 20)
    expect(front(squad)).toBeCloseTo(x)
    expect(squad).toMatchObject({ settled: true, halted: false })
    expect(squad.men[0].state).toBe('standing')
  })

  it('walks to a free first wall without stopping for an enemy in range', () => {
    const world = newWorld()
    place(world, { ...harmless, walkSpeed: 0, jogSpeed: 0 }, -1, 160, 1)
    const squad = place(world, harmless, 1, 125)
    run(world, 0.7, () => expect(squad.halted).toBe(false))
    run(world, 1.5)
    expect(front(squad)).toBeCloseTo(145)
    expect(squad.halted).toBe(true)
  })

  it('stops for an enemy in range when the enemy has the wall', () => {
    const world = newWorld()
    hold(world, harmless, -1, 150)
    const squad = place(world, harmless, 1, 90)
    run(world, 3)
    expect(squad.halted).toBe(true)
    // The nearest man on the wall is at 154, and they reach 40.
    expect(front(squad)).toBeLessThan(115)
  })

  it('goes to whoever touches it first', () => {
    const world = newWorld()
    const late = place(world, harmless, 1, 137)
    const early = place(world, harmless, -1, 162)
    run(world, 1)
    expect(world.walls[0].holder).toBe(early)
    expect(late.wall).toBeUndefined()
  })

  it('keeps its place free from the moment it is touched, so an enemy stops short of it', () => {
    const world = newWorld()
    const squad = place(world, harmless, 1, 140)
    const enemy = place(world, harmless, -1, 168)
    enemy.ordered = true
    run(world, 3)
    expect(front(squad)).toBeCloseTo(145)
    // The men beside the middle stand at 146, and squads stay 10 apart.
    expect(front(enemy)).toBeGreaterThanOrEqual(156 - 0.001)
  })

  it('goes to nobody on an exact tie, until one side is dead', () => {
    const world = newWorld()
    const left = place(world, harmless, 1, 130)
    const right = place(world, harmless, -1, 170)
    right.ordered = true
    run(world, 5)
    expect(world.walls[0].holder).toBeUndefined()
    expect(front(left)).toBeCloseTo(140, 0)
    expect(front(right)).toBeCloseTo(160, 0)
    expect([left.halted, right.halted]).toEqual([true, true])
    expect([left, right].map((squad) => orderAdvance(world, squad))).toEqual([false, false])
    right.men[0].health = 0
    run(world, 2)
    expect(world.walls[0].holder).toBeUndefined()
    for (const man of right.men) man.health = 0
    run(world, 2)
    expect(world.walls[0].holder).toBe(left)
    run(world, 2)
    expect(canOrder(world, left)).toBe(true)
  })

  it('closes up on the wall, but never steps off it to reach someone', () => {
    const world = newWorld()
    const squad = hold(world, harmless, 1, 150)
    // Only the two men closest to the wall can reach this far.
    const enemy = place(world, { ...harmless, squadSize: 1 }, -1, 205.5)
    enemy.halted = true
    run(world, 2, () => (enemy.men[0].x = 205.5))
    expect(squad.halted).toBe(true)
    expect(squad.men.map((man) => man.target !== undefined)).toEqual([false, true, true])
    expect(squad.men.map((man) => Math.round(man.x))).toEqual([145, 146, 146])
    squad.men[0].health = enemy.men[0].health = 0
    run(world, 3)
    expect(squad.men.map((man) => Math.round(man.x)).sort()).toEqual([145, 146])
  })
})

describe('waiting', () => {
  it('stops behind a wall a friend holds, and takes it once it is free', () => {
    const world = newWorld()
    const first = hold(world, three, 1, 150)
    const second = addSquad(world, three, 0, 1)
    run(world, 8)
    // One gap behind the line, which starts at 145.
    expect(front(second)).toBeCloseTo(140)
    expect(second.settled).toBe(true)
    for (const man of first.men) man.health = 0
    run(world, 3)
    expect(second.wall).toBe(world.walls[0])
    expect(front(second)).toBeCloseTo(145)
  })

  it('still counts as waiting when an enemy stops it a little short of the spot', () => {
    const world = newWorld()
    hold(world, harmless, 1, 150)
    const second = place(world, harmless, 1, 115)
    place(world, { ...harmless, walkSpeed: 0, jogSpeed: 0 }, -1, 153, 1)
    run(world, 2)
    expect(second.halted).toBe(true)
    expect(front(second)).toBeLessThan(135)
    expect(readyFor(second)).toBe('post')
  })
})

describe('advancing', () => {
  it('leaves the wall and stops at the next free one', () => {
    const world = newWorld()
    const squad = hold(world, three, 1, 150)
    expect(orderAdvance(world, squad)).toBe(true)
    expect(world.walls[0].holder).toBeUndefined()
    expect(orderAdvance(world, squad)).toBe(false)
    run(world, 10)
    expect(front(squad)).toBeCloseTo(245)
    expect(squad).toMatchObject({ ordered: false, settled: true })
  })

  it('goes past friends on both walls, to the end of the lane', () => {
    const world = newWorld()
    const first = hold(world, three, 1, 150)
    const second = hold(world, three, 1, 250)
    const squad = place(world, three, 1, 130)
    run(world, 1)
    expect(orderAdvance(world, squad)).toBe(true)
    run(world, 15)
    expect(front(squad)).toBeCloseTo(330)
    expect([front(first), front(second)].map(Math.round)).toEqual([145, 245])
  })

  it('does not stop to shoot until it is as close as squads get, then fights', () => {
    const world = newWorld()
    const enemy = hold(world, harmless, -1, 250)
    const squad = hold(world, harmless, 1, 150)
    orderAdvance(world, squad)
    // It has 99 to go, from 145 to 10 short of the nearest man on the other wall.
    run(world, 4.9, () => expect(squad.halted).toBe(false))
    run(world, 2)
    expect(squad.halted).toBe(true)
    expect(front(enemy) - front(squad)).toBeGreaterThan(9)
    expect(front(enemy) - front(squad)).toBeLessThan(12.5)
    expect(canOrder(world, squad)).toBe(false)
  })

  it('carries on to the wall once the enemy on it is dead, even with others in range', () => {
    const world = newWorld()
    const enemy = hold(world, harmless, -1, 250)
    place(world, { ...harmless, walkSpeed: 0, jogSpeed: 0 }, -1, 280, 1)
    const squad = place(world, harmless, 1, 225)
    squad.ordered = true
    run(world, 2)
    expect(squad.halted).toBe(true)
    for (const man of enemy.men) man.health = 0
    run(world, 3)
    expect(squad.wall).toBe(world.walls[1])
    expect(front(squad)).toBeCloseTo(245)
  })

  it('stays in a close fight, even when dead men in front leave room to walk', () => {
    const world = newWorld()
    const enemy = hold(world, { ...harmless, squadSize: 4 }, -1, 250)
    const squad = place(world, harmless, 1, 225)
    squad.ordered = true
    run(world, 2)
    expect(squad.halted).toBe(true)
    const at = front(squad)
    enemy.men[0].health = enemy.men[1].health = 0
    run(world, 2, () => expect(squad.halted).toBe(true))
    expect(front(squad)).toBe(at)
  })

  it('takes no orders on a wall while an enemy is face to face', () => {
    const world = newWorld()
    const holder = hold(world, harmless, 1, 150)
    const enemy = place(world, harmless, -1, 175)
    enemy.ordered = true
    run(world, 2)
    expect(holder.faced.has(enemy)).toBe(true)
    expect(readyFor(holder)).toBe('post')
    expect(orderAdvance(world, holder)).toBe(false)
    expect(holder.wall).toBe(world.walls[0])
  })

  /** A squad under orders held up behind a friend who is face to face with an enemy, with no room to pass. */
  function heldUp() {
    const world = newWorld()
    hold(world, harmless, -1, 250)
    const first = place(world, harmless, 1, 234)
    const second = place(world, harmless, 1, 215)
    first.ordered = second.ordered = true
    run(world, 2)
    expect([first.halted, second.halted]).toEqual([true, true])
    return { world, first, second }
  }

  it('edges up with weapons raised when a friend in front loses his last man', () => {
    const { world, first, second } = heldUp()
    const at = front(second)
    first.men[2].health = 0
    run(world, 1, () => {
      expect(second.halted).toBe(true)
      expect(second.men[0].raised).toBe(1)
    })
    expect(front(second)).toBeCloseTo(at + 5, 0)
  })

  it('fights from behind a friend who only stands there, after a short wait', () => {
    const world = newWorld()
    const first = place(world, harmless, 1, 330)
    const second = place(world, harmless, 1, 315)
    first.ordered = second.ordered = true
    run(world, 0.1)
    // Behind the first squad, but ahead of the second.
    place(world, { ...harmless, squadSize: 1, walkSpeed: 0, jogSpeed: 0 }, -1, 318, 1)
    let shots = 0
    run(world, 3, () => (shots += takeEvents(world).filter((event) => event.type === 'shot' && event.soldier.squad === second).length))
    expect(first.halted).toBe(false)
    expect(second.halted).toBe(true)
    expect(shots).toBeGreaterThan(0)
  })

  /** A squad under orders right behind a friend who can be made to stand or walk, with an enemy in range. */
  function following() {
    const world = newWorld()
    const far: UnitDef = { ...harmless, weapon: { ...harmless.weapon, range: 150 } }
    const first = place(world, harmless, 1, 180)
    const second = place(world, far, 1, 165)
    first.ordered = second.ordered = true
    place(world, { ...harmless, walkSpeed: 0, jogSpeed: 0 }, -1, 290, 1)
    const walkSpeed = (speed: number) => first.men.forEach((man) => (man.unit = { ...man.unit, walkSpeed: speed, jogSpeed: speed }))
    walkSpeed(0)
    return { world, second, walkSpeed }
  }

  it('waits half a second behind a standing friend before it fights, and starts over if he moves', () => {
    const { world, second, walkSpeed } = following()
    const calm = (seconds: number) => run(world, seconds, () => expect(second.halted).toBe(false))
    calm(0.45)
    walkSpeed(testUnit.walkSpeed)
    calm(0.3)
    walkSpeed(0)
    calm(0.45)
    run(world, 0.2)
    expect(second.halted).toBe(true)
  })

  it('lowers its weapons and walks when the friend it fought behind walks off', () => {
    const { world, second, walkSpeed } = following()
    run(world, 2)
    expect(second.halted).toBe(true)
    walkSpeed(testUnit.walkSpeed)
    let edged = 0
    run(world, 3, () => {
      if (second.men[0].stepping) edged += testUnit.walkSpeed * STEP
    })
    expect(edged).toBeGreaterThan(0)
    expect(edged).toBeLessThan(fakeRules.moveOnRoom + 1)
    expect(second.men[0].state).toBe('walking')
  })

  it('lets a waiting squad take the wall while the first one is still leaving', () => {
    const world = newWorld()
    const first = hold(world, three, 1, 150)
    const second = place(world, three, 1, 135)
    run(world, 0.5)
    orderAdvance(world, first)
    run(world, 10)
    expect([front(first), front(second)].map(Math.round)).toEqual([245, 145])
  })

  it('takes orders at a wall, waiting or fighting in the open, but not on the move', () => {
    const world = newWorld()
    const walking = addSquad(world, three, 2, 1)
    walking.entering = false
    run(world, 1)
    expect(readyFor(walking)).toBeUndefined()
    expect(orderAdvance(world, walking)).toBe(false)
    const holder = hold(world, harmless, 1, 150)
    expect(readyFor(holder)).toBe('post')

    const other = newWorld()
    hold(other, harmless, -1, 150)
    const stopped = place(other, harmless, 1, 110)
    run(other, 1)
    expect(readyFor(stopped)).toBe('open')
  })
})

describe('full lanes', () => {
  it('fit one squad for the wall and one behind it, and free up when one is past the wall', () => {
    const world = newWorld()
    expect(isLaneFull(world, 0, 1)).toBe(false)
    const first = hold(world, three, 1, 150)
    expect(isLaneFull(world, 0, 1)).toBe(false)
    addSquad(world, three, 0, 1)
    expect(isLaneFull(world, 0, 1)).toBe(true)
    expect(isLaneFull(world, 0, -1)).toBe(false)
    expect(isLaneFull(world, 1, 1)).toBe(false)
    orderAdvance(world, first)
    expect(isLaneFull(world, 0, 1)).toBe(false)
  })

  it('do not count a squad past the wall again when it loses its front man', () => {
    const world = newWorld()
    const first = hold(world, three, 1, 150)
    addSquad(world, three, 0, 1)
    orderAdvance(world, first)
    run(world, 0.1)
    first.men[0].health = 0
    stepWorld(world, STEP)
    expect(front(first)).toBeLessThan(150)
    expect(isLaneFull(world, 0, 1)).toBe(false)
  })
})

describe('what the enemy sends', () => {
  it('is the squad on the wall when the next wall is empty', () => {
    const world = newWorld()
    const squad = hold(world, harmless, -1, 250)
    expect(squadsToSend(world, -1)).toEqual([squad])
    const blocker = hold(world, harmless, 1, 150)
    expect(squadsToSend(world, -1)).toEqual([])
    expect(squadsToSend(world, 1)).toEqual([])
    expect(blocker.wall).toBeDefined()
  })

  it('is nobody while a friend is already on the way to the next wall', () => {
    const world = newWorld()
    const squad = hold(world, harmless, -1, 250)
    const ahead = place(world, harmless, -1, 220)
    ahead.ordered = true
    stepWorld(world, STEP)
    expect(canOrder(world, squad)).toBe(true)
    expect(squadsToSend(world, -1)).toEqual([])
  })

  it('is the waiting squad when there is one', () => {
    const world = newWorld()
    hold(world, harmless, -1, 250)
    const second = place(world, harmless, -1, 266)
    run(world, 0.5)
    expect(squadsToSend(world, -1)).toEqual([second])
  })

  it('is the front one when both of two in the open could go', () => {
    const world = newWorld()
    hold(world, harmless, 1, 250)
    const near = place(world, harmless, -1, 262)
    const far = place(world, harmless, -1, 278)
    run(world, 0.2)
    expect([near, far].map((squad) => canOrder(world, squad))).toEqual([true, true])
    expect(squadsToSend(world, -1)).toEqual([near])
  })

  it('is the front one of two stuck in the open', () => {
    const world = newWorld()
    hold(world, harmless, 1, 250)
    const near = place(world, harmless, -1, 285)
    run(world, 0.2)
    expect(squadsToSend(world, -1)).toEqual([])
    // It need not have anyone in range itself.
    place(world, harmless, -1, 320)
    run(world, 0.2)
    expect(squadsToSend(world, -1)).toEqual([near])
  })
})

describe('cover', () => {
  /** Whether a shot lands on a man at the second wall, when the roll for it comes out just under a share. */
  function isHit(share: number, lane: number, setUp: (target: Squad, world: World) => void = () => {}, from = 215): boolean {
    let roll = 0.99
    // Only the target's lane has walls, so the shooter does not walk off to one.
    const lanes = map.lanes.map((one, index) => ({ ...one, walls: index === 0 ? WALLS : [] }))
    const world = newWorld(() => roll, { ...map, lanes })
    const target = hold(world, { ...harmless, weapon: { ...harmless.weapon, range: -100 } }, -1, 250)
    const shooter = place(world, { ...testUnit, walkSpeed: 0, jogSpeed: 0 }, 1, from, lane)
    shooter.ordered = false
    shooter.halted = true
    setUp(target, world)
    roll = share - 0.001
    let hits = 0
    run(world, 1, () => (hits += takeEvents(world).filter(({ type }) => type === 'hit').length))
    return hits > 0
  }

  it('makes shots miss more often from the front, and a little from a neighboring lane', () => {
    // Front 0.5. From the side 0.8, on top of the usual 0.5 into another lane.
    expect(isHit(0.5, 0)).toBe(true)
    expect(isHit(0.52, 0)).toBe(false)
    expect(isHit(0.4, 1)).toBe(true)
    expect(isHit(0.42, 1)).toBe(false)
  })

  it('does nothing for a squad that does not hold the wall, or a man not in his place yet', () => {
    const away = (target: Squad, world: World) => {
      target.wall = undefined
      // Keeps the wall taken, so nobody walks off to it.
      world.walls[1].holder = { ...target }
      target.men.forEach((man) => (man.unit = { ...man.unit, walkSpeed: 0, jogSpeed: 0 }))
    }
    expect(isHit(1, 0, away)).toBe(true)
    const outside = (target: Squad) =>
      target.men.forEach((man) => {
        man.x += 30
        man.inLine = false
        man.unit = { ...man.unit, walkSpeed: 0, jogSpeed: 0 }
      })
    expect(isHit(0.99, 0, outside, 240)).toBe(true)
  })

  it('does nothing between two squads who have been face to face, but still works against others', () => {
    // The front men are 11 apart, and 12 counts as face to face.
    expect(isHit(1, 0, undefined, 243)).toBe(true)
    expect(isHit(0.42, 1, undefined, 243)).toBe(false)
  })

  it('stays off after the front man falls', () => {
    const world = newWorld()
    const target = hold(world, harmless, -1, 250)
    const shooter = place(world, harmless, 1, 242.5)
    run(world, 0.1)
    expect(target.faced.has(shooter)).toBe(true)
    target.men[1].health = target.men[2].health = 0
    shooter.men.forEach((man) => (man.unit = { ...man.unit, walkSpeed: 0, jogSpeed: 0 }))
    run(world, 0.1)
    expect(front(target) - front(shooter)).toBeGreaterThan(fakeRules.faceToFace)
    expect(target.faced.has(shooter)).toBe(true)
  })

  it('matches the chances in the spec with the real data', () => {
    const { weapon } = testMap.cards[0]
    const { front: ahead, side } = testMap.cover.hitShare
    expect(weapon.hitChance * ahead).toBeCloseTo(0.22, 2)
    expect(weapon.hitChance * squadRules.neighborAccuracy * side).toBeCloseTo(0.29, 2)
  })

  it('has room in the real data for squads that stop just short of each other', () => {
    for (const { walkSpeed, squadSize } of [...testMap.cards, ...testMap.waves.pile]) {
      expect(squadRules.faceToFace).toBeGreaterThan(squadRules.closest + walkSpeed * STEP * 2)
      expect(testMap.cover.line.length).toBeGreaterThanOrEqual(squadSize)
    }
  })
})
