import { expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import type { UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { climbing } from './line.ts'
import { garrison, seeded, withoutWalls } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Squad, type World } from './world.ts'

const map = { ...testMap, enemyHolds: [] }
const open = withoutWalls(testMap)
const marching = assaultTrooper.weapon.marching!
const attacker: UnitDef = { ...assaultTrooper, grenade: undefined }
/** Stands there and does nothing, however often he is hit. */
const dummy: UnitDef = { ...rifleman, health: 1e9, jogSpeed: 0, walkSpeed: 0, weapon: { ...rifleman.weapon, range: -1000 } }

function at(world: World, unit: UnitDef, direction: 1 | -1, x: number, lane = 0): Squad {
  const squad = addSquad(world, unit, lane, direction)
  squad.entering = false
  squad.men.forEach((man, i) => (man.x = x - i * direction * squadRules.gap))
  return squad
}

/** Every shot of a squad while it walks or jogs, and how far it was. */
function shotsOnTheMove(world: World, squad: Squad, seconds: number): number[] {
  const away: number[] = []
  for (let i = 0; i < seconds / STEP; i++) {
    stepWorld(world, STEP)
    for (const event of takeEvents(world)) {
      if (event.type !== 'shot' || event.soldier.squad !== squad || squad.halted) continue
      expect(climbing(world, event.soldier)).toBeUndefined()
      away.push(Math.abs(event.target.x - event.soldier.x))
    }
  }
  return away
}

/** Steps until something is so, or the time is up. Returns how long it took. */
function until(world: World, isDone: () => boolean, seconds: number): number {
  let time = 0
  for (; time < seconds && !isDone(); time += STEP) stepWorld(world, STEP)
  return time
}

it('fires on the jog at an enemy ahead in its lane, without slowing down', () => {
  const world = createWorld(open, seeded(1), squadRules)
  const squad = at(world, attacker, 1, 200)
  at(world, dummy, -1, 520)
  const away = shotsOnTheMove(world, squad, 4)
  expect(away.length).toBeGreaterThan(10)
  expect(Math.max(...away)).toBeLessThanOrEqual(marching.range)
  expect(squad.men[0].x).toBeCloseTo(200 + 4 * attacker.jogSpeed, -1)
})

it('does not fire on the move at a neighboring lane or at somebody too far away', () => {
  for (const [x, lane] of [[520, 1], [200 + marching.range + 250, 0]] as const) {
    const world = createWorld(open, seeded(1), squadRules)
    const squad = at(world, attacker, 1, 200)
    at(world, dummy, -1, x, lane)
    expect(shotsOnTheMove(world, squad, 3)).toHaveLength(0)
  }
})

it('covers a squad that climbs off its wall, but nobody fires on top of it', () => {
  const world = createWorld(map, seeded(2), squadRules)
  const squad = garrison(world, attacker, 0, 1)
  garrison(world, dummy, 0, -1)
  Object.assign(squad, { settled: false })
  expect(shotsOnTheMove(world, squad, 3).length).toBeGreaterThan(0)
})

it('never suppresses anybody enough to make them duck', () => {
  const world = createWorld(open, seeded(1), squadRules)
  at(world, { ...attacker, squadSize: 5, weapon: { ...attacker.weapon, range: 0, reloadTime: 0.1 } }, 1, 100)
  const target = at(world, dummy, -1, 440)
  let most = 0
  for (let i = 0; i < 6 / STEP; i++) {
    stepWorld(world, STEP)
    most = Math.max(most, target.suppression.level)
  }
  expect(most).toBeCloseTo(marching.suppresses!.most!)
  expect(most).toBeLessThan(squadRules.suppressed.duckAt)
})

it('does not keep men ducked, and holds how much they are suppressed at its own limit', () => {
  const ducked = (fires: boolean) => {
    const world = createWorld(open, seeded(1), squadRules)
    const unit = { ...attacker, weapon: { ...attacker.weapon, range: 0, reloadTime: 0.1, marching: fires ? { ...marching, accuracy: 0 } : undefined } }
    at(world, unit, 1, 100)
    const target = at(world, dummy, -1, 440)
    until(world, () => false, 1.5)
    Object.assign(target.suppression, { level: 1, quiet: 0, ducks: true })
    const seconds = until(world, () => !target.suppression.ducks, 20)
    until(world, () => false, 1)
    return { seconds, level: target.suppression.level }
  }
  const [under, without] = [ducked(true), ducked(false)]
  expect(under.seconds).toBeCloseTo(without.seconds, 1)
  expect(without.seconds).toBeLessThan(2.5)
  expect(under.level).toBeGreaterThan(without.level + 0.1)
  expect(under.level).toBeLessThanOrEqual(marching.suppresses!.most!)
})

it('stops while he is ducked on his way, but not behind his wall', () => {
  for (const [where, level] of [['open', 1], ['open', 0], ['wall', 1]] as const) {
    const world = createWorld(where === 'wall' ? map : open, seeded(1), squadRules)
    const squad = where === 'wall' ? garrison(world, attacker, 0, 1) : at(world, attacker, 1, 200)
    at(world, dummy, -1, squad.men[0].x + 300)
    let shots = 0
    for (let i = 0; i < 4 / STEP; i++) {
      Object.assign(squad.suppression, { level, quiet: 0 })
      stepWorld(world, STEP)
      shots += takeEvents(world).filter(({ type, soldier }) => type === 'shot' && soldier.squad === squad).length
    }
    if (where === 'open' && level === 1) expect(shots).toBe(0)
    else expect(shots).toBeGreaterThan(5)
  }
})

it.each([1, -1] as const)('stays stopped for every man who is not in his place yet, going %i', (direction) => {
  let late = 0
  let shots = 0
  for (let seed = 1; seed <= 6; seed++) {
    const world = createWorld(map, seeded(seed), squadRules)
    const [, right] = map.lanes[1].walls
    const [wall] = direction === 1 ? map.lanes[1].walls : [right]
    const squad = at(world, attacker, direction, wall - direction * 150, 1)
    at(world, dummy, -direction as 1 | -1, wall + direction * 250, 1)
    for (let i = 0; i < 9 / STEP; i++) {
      Object.assign(squad.suppression, { level: 1, quiet: 0 })
      stepWorld(world, STEP)
      if (squad.settled && squad.men.some(({ inLine }) => !inLine)) late++
      for (const { type, soldier } of takeEvents(world)) {
        if (type !== 'shot' || soldier.squad !== squad) continue
        expect(soldier.inLine).toBe(true)
        shots++
      }
    }
  }
  // Else this tries nothing.
  expect(late).toBeGreaterThan(20)
  expect(shots).toBeGreaterThan(20)
})

it('hits less often on the move', () => {
  let shots = 0
  let hits = 0
  for (let seed = 1; seed <= 20; seed++) {
    const world = createWorld(open, seeded(seed * 7919), squadRules)
    const squad = at(world, attacker, 1, 100)
    at(world, dummy, -1, 440)
    for (let i = 0; i < 6 / STEP; i++) {
      stepWorld(world, STEP)
      for (const event of takeEvents(world)) if (event.type === 'shot' && event.soldier.squad === squad) (shots++, (hits += Number(event.hit)))
    }
  }
  expect(shots).toBeGreaterThan(500)
  expect(hits / shots / (attacker.weapon.hitChance * marching.accuracy)).toBeCloseTo(1, 0)
})
