import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from './clock.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { isTightSpot } from './spacing.ts'
import { garrison, withoutWalls } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Soldier, type World } from './world.ts'

const [rifleman] = testMap.cards
const harmless = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
const still = { ...harmless, walkSpeed: 0, jogSpeed: 0 }
const { walkSpeed, jogSpeed } = rifleman
const [near, far] = testMap.lanes[0].walls
// Squads stay on the map at the end of the lane here, so they have to stop there.
const newWorld = (map = testMap) => createWorld(map, () => 0.5, { ...squadRules, breaksThrough: false })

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

it('falls into the pace of slower friends ahead, without speeding up and slowing down all the time', () => {
  const world = newWorld(withoutWalls(testMap))
  const slow = addSquad(world, harmless, 0, 1)
  run(world, 4)
  const fast = addSquad(world, { ...harmless, squadSize: 4, jogSpeed: jogSpeed * 1.2 }, 0, 1)
  const [front] = fast.men
  const path = follow(front)
  let stops = 0
  let changes = 0
  run(world, 20, () => {
    path.note()
    if (front.stopping) stops++
    const [before, now] = path.speeds.slice(-2)
    if (Math.abs(now - before) > 0.1) changes++
  })
  expect(Math.max(...path.speeds)).toBeGreaterThan(jogSpeed + 4)
  expect(path.speeds.at(-1)).toBeCloseTo(jogSpeed)
  expect(front.x).toBeLessThan(slow.men.at(-1)!.x - squadRules.gap + 0.5)
  expect(stops).toBe(0)
  expect(changes).toBeLessThan(40)
})

/** The most speed anyone may lose in one step. */
const HARDEST = (jogSpeed / squadRules.brakeTime) * STEP * 1.05

describe.each([1, -1] as const)('jogging, moving %i', (direction) => {
  const [first] = direction === 1 ? [near, far] : [far, near]

  it('comes in at a jog and brakes evenly into his place behind the wall', () => {
    const world = newWorld()
    const squad = addSquad(world, rifleman, 0, direction)
    const paths = squad.men.map(follow)
    run(world, 15, () => paths.forEach((path) => path.note()))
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
    run(world, 18, () => {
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

/** Checks after every step that nobody loses speed faster than he can brake. A walking man may stop at once. */
function neverStopsDead(world: World, seconds: number, men: Soldier[]): void {
  const paths = men.map(follow)
  run(world, seconds, () => paths.forEach((path) => path.note()))
  paths.forEach(({ speeds }) => speeds.slice(2).forEach((speed, index) => {
    const before = speeds[index + 1]
    if (before > walkSpeed + 1) expect(before - speed).toBeLessThan(HARDEST)
  }))
}

describe.each([1, -1] as const)('nobody stops dead from a jog, moving %i', (direction) => {
  const edge = direction === 1 ? 0 : testMap.width

  it.each([90, 100, 110, 130, 200, 290])('coming in with an enemy %i pixels from the edge', (away) => {
    const world = newWorld(withoutWalls(testMap))
    const enemy = addSquad(world, still, 0, -direction as Direction)
    enemy.entering = false
    enemy.men.forEach((man, rank) => (man.x = edge + direction * (away + 14 * rank)))
    const squad = addSquad(world, harmless, 0, direction)
    neverStopsDead(world, 6, squad.men)
    // All of them are on the map by then, and they fight.
    expect(squad.halted).toBe(true)
    expect(squad.entering).toBe(false)
    expect(squad.men.every((man) => man.speed === 0 && man.x >= 0 && man.x <= testMap.width)).toBe(true)
  })

  it('called off the wall while the last men still jog to their places', () => {
    const world = newWorld()
    const squad = addSquad(world, harmless, 0, direction)
    for (let i = 0; i < 1000 && !squad.settled; i++) stepWorld(world, STEP)
    expect(squad.men.some((man) => man.speed > walkSpeed)).toBe(true)
    orderAdvance(world, squad)
    neverStopsDead(world, 3, squad.men)
  })

  it('coming up to a wall while friends still climb off it', () => {
    const wall = direction === 1 ? near : far
    for (let away = 70; away < 130; away += 3) {
      const world = newWorld()
      const friend = garrison(world, harmless, 0, direction)
      const squad = addSquad(world, harmless, 0, direction)
      squad.men.forEach((man, rank) => (man.x = wall - direction * (away + 14 * rank)))
      orderAdvance(world, friend)
      neverStopsDead(world, 4, squad.men)
    }
  })

  it('and a squad has its free spot past a friend before it is too late to brake, and keeps it', () => {
    const world = newWorld(withoutWalls(testMap))
    const friend = addSquad(world, still, 0, direction)
    friend.entering = false
    friend.halted = true
    friend.men.forEach((man, rank) => Object.assign(man, { x: 480 - direction * 14 * rank, speed: 0, jogs: false }))
    // Somebody to fight, so the friend stays where he is.
    const enemy = addSquad(world, { ...still, health: 1e6 }, 0, -direction as Direction)
    enemy.entering = false
    enemy.men.forEach((man, rank) => (man.x = 480 + direction * (270 + 14 * rank)))
    const squad = addSquad(world, harmless, 0, direction)
    squad.entering = false
    squad.men.forEach((man, rank) => (man.x = 480 - direction * (56 + 50 + 14 * rank)))
    const gap = () => (friend.men[4].x - squad.men[0].x) * direction
    for (let i = 0; i < 200 && squad.passingTo === undefined; i++) stepWorld(world, STEP)
    // Checked once a step, so it can be up to two steps late.
    expect(gap()).toBeGreaterThan(squadRules.gap + (jogSpeed * squadRules.brakeTime) / 2 - 2.5 * jogSpeed * STEP)
    const spot = squad.passingTo
    while (gap() > -10) {
      stepWorld(world, STEP)
      expect(squad.passingTo).toBe(spot)
    }
  })

  it('and squads stop behind a friend who stands in the way instead of inside him', () => {
    const world = newWorld(withoutWalls(testMap))
    const friend = addSquad(world, still, 0, direction)
    friend.entering = false
    const end = direction === 1 ? testMap.player.stop : testMap.enemy.stop
    friend.men.forEach((man, rank) => Object.assign(man, { x: end - direction * 14 * rank, speed: 0, jogs: false }))
    const squad = addSquad(world, harmless, 0, direction)
    // Straight behind him, with no room to pass him.
    squad.men.forEach((man, rank) => (man.x = end - direction * (56 + 120 + 14 * rank)))
    neverStopsDead(world, 8, squad.men)
    const gap = (friend.men[4].x - squad.men[0].x) * direction
    expect(gap).toBeGreaterThan(squadRules.gap - 1)
    expect(gap).toBeLessThan(squadRules.gap + 1)
  })
})

it('takes its places behind a wall even if a man at the back gets there first', () => {
  const world = newWorld()
  const squad = addSquad(world, harmless, 0, 1)
  run(world, 1)
  for (let i = 0; i < 1000 && !squad.wall; i++) stepWorld(world, STEP)
  const [first, second] = squad.men
  Object.assign(first, { x: near - 21, speed: 0, jogs: false })
  Object.assign(second, { x: near - 11, speed: 0, jogs: false })
  run(world, 6)
  expect(squad.men.every((man) => man.inLine)).toBe(true)
})

it('knows a free spot is tight when a friend stands close past it, so the squad has to stop right on it', () => {
  const world = newWorld(withoutWalls(testMap))
  const squad = addSquad(world, harmless, 0, 1)
  const friend = addSquad(world, still, 0, 1)
  friend.entering = false
  const rearAt = (x: number) => friend.men.forEach((man, rank) => (man.x = x + 14 * (4 - rank)))
  const room = squadRules.gap + (jogSpeed * squadRules.brakeTime) / 2
  for (const [past, tight] of [[-1, false], [0, true], [room - 1, true], [room + 1, false]] as const) {
    rearAt(400 + past)
    expect(isTightSpot(world, squad, 400)).toBe(tight)
  }
})
