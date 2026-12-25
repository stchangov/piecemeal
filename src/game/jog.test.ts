import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from './clock.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { garrison, withoutWalls } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Soldier, type World } from './world.ts'

const [rifleman] = testMap.cards
const harmless = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
const still = { ...harmless, walkSpeed: 0, jogSpeed: 0 }
const { walkSpeed, jogSpeed } = rifleman
const [near, far] = testMap.lanes[0].walls
const newWorld = (map = testMap) => createWorld(map, () => 0.5)

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

/** Follows how fast a man really moves along the lane. */
function follow(man: Soldier) {
  let last = man.x
  const speeds: number[] = []
  return { speeds, note: () => { speeds.push(Math.abs(man.x - last) / STEP); last = man.x } }
}

/** The most speed anyone may lose in one step. */
const HARDEST = (jogSpeed / squadRules.brakeTime) * STEP * 1.05

describe.each([1, -1] as const)('jogging, moving %i', (direction) => {
  const [first] = direction === 1 ? [near, far] : [far, near]

  it('comes in at a jog and brakes evenly into his place behind the wall', () => {
    const world = newWorld()
    const squad = addSquad(world, rifleman, 0, direction)
    const paths = squad.men.map(follow)
    run(world, 12, () => paths.forEach((path) => path.note()))
    expect(squad.men.every((man) => man.inLine)).toBe(true)
    expect(squad.men[0].x).toBeCloseTo(first - 20 * direction)
    for (const { speeds } of paths) {
      expect(speeds[30]).toBeCloseTo(jogSpeed)
      expect(Math.max(...speeds)).toBeLessThan(jogSpeed + 0.01)
      // Nobody ever stops short from a jog, and nobody speeds up again once he brakes.
      const stopsAt = speeds.findIndex((speed) => speed < jogSpeed - 0.01)
      speeds.slice(stopsAt).forEach((speed, index) => {
        const before = speeds[stopsAt + index - 1]
        expect(before - speed).toBeLessThan(HARDEST)
        expect(speed - before).toBeLessThan(0.01)
      })
    }
  })

  it('brakes to a stop at weapon range, and only shoots once he stands', () => {
    const world = newWorld(withoutWalls(testMap))
    const enemy = addSquad(world, still, 0, -direction as Direction)
    enemy.entering = false
    enemy.men.forEach((man, rank) => (man.x = 480 + direction * (300 + 14 * rank)))
    const squad = addSquad(world, harmless, 0, direction)
    const path = follow(squad.men[0])
    run(world, 14, () => {
      path.note()
      for (const event of takeEvents(world)) {
        if (event.type === 'shot' && event.soldier.squad === squad) expect(event.soldier.speed).toBe(0)
      }
    })
    expect(Math.abs(enemy.men[0].x - squad.men[0].x)).toBeCloseTo(rifleman.weapon.range, -0.3)
    path.speeds.slice(1).forEach((speed, index) => expect(path.speeds[index] - speed).toBeLessThan(HARDEST))
    squad.men.slice(1).forEach((man, index) => expect((squad.men[index].x - man.x) * direction).toBeCloseTo(squadRules.gap))
  })

  it('walks over a wall at the old speed, and jogs on once everybody is down and in a row again', () => {
    const world = newWorld()
    const squad = garrison(world, harmless, 0, direction)
    orderAdvance(world, squad)
    const past = (man: Soldier) => (man.x - first) * direction
    let jogged = 0
    run(world, 9, () => {
      const isCrossing = squad.men.some((man) => past(man) < 13)
      for (const man of squad.men) if (isCrossing) expect(man.speed).toBeLessThan(walkSpeed + 0.01)
      if (squad.men[0].speed > jogSpeed - 0.01) jogged++
    })
    expect(jogged * STEP).toBeGreaterThan(2)
    squad.men.slice(1).forEach((man, index) => expect((squad.men[index].x - man.x) * direction).toBeCloseTo(squadRules.gap, 0))
  })
})

it('walks when there is only a little way to go', () => {
  const world = newWorld(withoutWalls(testMap))
  const squad = addSquad(world, rifleman, 0, 1)
  squad.men.forEach((man, rank) => Object.assign(man, { x: 860 - 25 - 14 * rank, speed: 0, jogs: false }))
  const { speeds, note } = follow(squad.men[0])
  run(world, 2, note)
  expect(squad.men[0].x).toBeCloseTo(860)
  expect(Math.max(...speeds)).toBeLessThan(walkSpeed + 0.01)
})

it('lets a new squad stop short of being face to face when the enemy just got its wall first', () => {
  for (let head = 0; head < 3; head += 0.25) {
    const world = newWorld()
    const mine = addSquad(world, harmless, 0, 1)
    const enemy = addSquad(world, harmless, 0, -1)
    mine.ordered = true
    mine.entering = enemy.entering = false
    mine.men.forEach((man, rank) => (man.x = far - 90 - 14 * rank))
    enemy.men.forEach((man, rank) => (man.x = far + 91 + head + 14 * rank))
    run(world, 6)
    expect(mine.wall?.x).toBe(far)
    expect(enemy.halted).toBe(true)
    expect(mine.faced.size).toBe(0)
  }
})

it('keeps two squads who jog at each other as far apart as ever', () => {
  const world = newWorld(withoutWalls(testMap))
  const squads = [addSquad(world, harmless, 0, 1), addSquad(world, harmless, 0, -1)]
  for (const squad of squads) squad.ordered = true
  run(world, 20)
  const apart = squads[1].men[0].x - squads[0].men[0].x
  expect(apart).toBeGreaterThan(squadRules.closest - 1)
  expect(apart).toBeLessThan(squadRules.faceToFace)
})

it('always gets over the wall it was told to leave, however close friends stand on the far side', () => {
  for (let room = 100; room < 112; room += 0.5) {
    const world = newWorld()
    const squad = garrison(world, harmless, 0, 1)
    const friend = addSquad(world, still, 0, 1)
    friend.entering = false
    friend.men.forEach((man, rank) => (man.x = near + room - 14 * rank))
    // Not standing long enough to count as in the way, as in a queue that has just moved up.
    if (!canOrder(world, squad)) continue
    orderAdvance(world, squad)
    run(world, 4)
    expect(squad.men[0].x).toBeGreaterThan(near)
  }
})
