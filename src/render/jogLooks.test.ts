import { describe, expect, it } from 'vitest'
import { duckedJog } from '../data/effects.ts'
import type { UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { garrison, seeded, withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type Direction, type GameEvent, type Soldier } from '../game/world.ts'
import { gripOf, locate, muzzleOf, STANDING } from './figure.ts'
import { duckedLowering } from './lowering.ts'
import { createSoldierView } from './soldiers.ts'

/** A squad jogging through the open toward an enemy who only stands there, drawn as in the game. */
function jog(unit: UnitDef, direction: Direction = 1, away = 330) {
  const world = createWorld(withoutWalls(testMap), seeded(3))
  const squad = addSquad(world, unit, 1, direction)
  squad.entering = false
  const from = direction === 1 ? 120 : 660
  squad.men.forEach((man, i) => (man.x = from - direction * i * 14))
  const enemy = addSquad(world, { ...rifleman, health: 1e9, walkSpeed: 0, jogSpeed: 0, weapon: { ...rifleman.weapon, range: -100 } }, 1, direction === 1 ? -1 : 1)
  enemy.entering = false
  enemy.men.forEach((man, i) => (man.x = from + direction * (away + i * 14)))
  const view = createSoldierView()
  let shots: Extract<GameEvent, { type: 'shot' }>[] = []
  const run = (seconds: number, level: number, each: () => void = () => {}) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      Object.assign(squad.suppression, { level, quiet: 0 })
      stepWorld(world, STEP)
      shots = world.events.filter((event): event is Extract<GameEvent, { type: 'shot' }> => event.type === 'shot')
      view.step(world, STEP)
      each()
    }
  }
  const placeOf = (man: Soldier) => ({ x: man.x, groundY: testMap.lanes[1].groundY + man.across, direction: man.direction })
  return { world, squad, enemy, view, run, placeOf, shots: () => shots }
}

const jogging = { ...STANDING, stand: 0, jog: 1 }

it('holds the gun level and low as he fires on the jog, and leans far forward with his gun lowered as he ducks', () => {
  const hip = gripOf(assaultTrooper, { ...jogging, hip: 1 })
  const up = gripOf(assaultTrooper, { ...jogging, aim: 1 })
  expect(hip.y - up.y).toBeGreaterThan(20)
  expect(Math.abs(hip.angle)).toBeLessThan(0.08)
  for (const unit of [rifleman, assaultTrooper]) {
    const head = unit.figure.parts.find(({ kind }) => kind === 'head')!
    const headOf = (more: object) => locate(unit, { x: 0, groundY: 0, direction: 1 }, { ...jogging, ...more }, head, 0, head.y)
    const [low, usual] = [headOf({ rush: 1, low: duckedLowering(unit.gaits.jog.lean) }), headOf({})]
    expect(low.y - usual.y).toBeGreaterThan(5)
    expect(low.x - usual.x).toBeGreaterThan(5)
    expect(gripOf(unit, { ...jogging, rush: 1, low: duckedLowering(unit.gaits.jog.lean) }).angle).toBeCloseTo(0.42, 1)
  }
})

describe.each([1, -1] as const)('on the jog, facing %i', (direction) => {
  it('starts every shot at the end of the gun he holds at his hip', () => {
    const { run, squad, view, placeOf, shots } = jog(assaultTrooper, direction)
    let seen = 0
    run(3, 0, () => {
      const flown = view.bullets.all().filter(({ age }) => age === 0)
      if (shots().length !== 1 || flown.length !== 1) return
      const { soldier } = shots()[0]
      const pose = view.poseOf(soldier)
      if (pose.hip < 1) return
      expect(soldier.squad).toBe(squad)
      const muzzle = muzzleOf(assaultTrooper, placeOf(soldier), pose)
      expect(flown[0].from).toMatchObject({ x: muzzle.x, y: muzzle.y })
      expect((muzzle.x - soldier.x) * direction).toBeGreaterThan(10)
      // Below where it is when he stands, even as the recoil tips it up.
      expect(muzzle.y).toBeGreaterThan(muzzleOf(assaultTrooper, placeOf(soldier), { ...STANDING, aim: 1 }).y + 2)
      seen++
    })
    expect(seen).toBeGreaterThan(5)
  })

  it.each([['riflemen', rifleman], ['assault troops', assaultTrooper]] as const)('ducks one after another and gets up again, without a jump: %s', (_, unit) => {
    const { run, squad, view, placeOf } = jog(unit, direction, 480)
    const spots = () => squad.men.map((man) => {
      const pose = view.poseOf(man)
      const head = unit.figure.parts.find(({ kind }) => kind === 'head')!
      const place = { ...placeOf(man), x: 0 }
      return [locate(unit, place, pose, head, 0, head.y), muzzleOf(unit, place, pose)]
    })
    const rushes = () => squad.men.map((man) => view.poseOf(man).rush)
    let last = spots()
    let apart = false
    let calm = true
    const smooth = () => {
      const next = spots()
      // A shot makes the gun jump. Its end swings about 20 pixels in the quarter of a second he takes to duck.
      next.forEach((of, i) => of.forEach(({ x, y }, k) => {
        if (squad.men[i].burst === 0 && view.poseOf(squad.men[i]).sinceShot > 0.3) expect(Math.hypot(x - last[i][k].x, y - last[i][k].y)).toBeLessThan(k === 0 ? 1.2 : 3)
      }))
      const all = rushes()
      if (Math.max(...all) > 0.5 && Math.min(...all) < 0.1) apart = true
      if (Math.max(...all) > 0) calm = false
      last = next
    }
    run(1.6, 0, smooth)
    expect(calm).toBe(true)
    run(duckedJog.time + Math.max(...duckedJog.late) + 0.1, 1, smooth)
    expect(rushes()).toEqual(squad.men.map(() => 1))
    expect(squad.men.every(({ jogs }) => jogs)).toBe(true)
    expect(apart).toBe(true)
    run(1, 0, smooth)
    expect(rushes()).toEqual(squad.men.map(() => 0))
  })
})

it('comes up into the usual firing pose as he stops, also while ducked', () => {
  for (const [unit, away] of [[assaultTrooper, 200], [rifleman, 380]] as const) {
    const { run, squad, view } = jog(unit, 1, away)
    run(8, 1)
    expect(squad.halted).toBe(true)
    for (const man of squad.men) expect(view.poseOf(man)).toMatchObject({ rush: 0, hip: 0, aim: 1 })
  }
})

it('gets up to throw his grenade, while the others stay down', () => {
  const world = createWorld({ ...testMap, enemyHolds: [] }, seeded(3))
  const holders = garrison(world, { ...rifleman, health: 1e9, weapon: { ...rifleman.weapon, range: -100 } }, 0, -1)
  const squad = addSquad(world, assaultTrooper, 0, 1)
  Object.assign(squad, { entering: false, ordered: true })
  squad.men.forEach((man, i) => (man.x = holders.wall!.x - 230 - i * 14))
  const view = createSoldierView()
  let seen = 0
  for (let i = 0; i < 6 / STEP; i++) {
    Object.assign(squad.suppression, { level: 1, quiet: 0 })
    stepWorld(world, STEP)
    view.step(world, STEP)
    if (squad.throwing?.released !== undefined && squad.throwing.time > duckedJog.time + 2 * STEP && squad.throwing.time < 0.9) {
      seen++
      expect(view.poseOf(squad.throwing.man).rush).toBe(0)
      expect(squad.men.filter((man) => man !== squad.throwing!.man).every((man) => view.poseOf(man).rush > 0.9)).toBe(true)
    }
  }
  expect(seen).toBeGreaterThan(10)
})

it('lies just where he would without it if he is killed while ducked or firing', () => {
  const lying = (level: number, unit: UnitDef) => {
    const { run, squad, world, view } = jog(unit, 1, unit === rifleman ? 480 : 330)
    run(2, level)
    const [man] = squad.men
    const pose = view.poseOf(man)
    man.health = 0
    world.events.push({ type: 'died', soldier: man, headshot: true })
    run(4, level)
    const body = view.bodies().find(({ soldier }) => soldier === man)!
    const torso = unit.figure.parts.find(({ kind }) => kind === 'body')!
    const { y } = locate(unit, body.place, view.bodyPose(body), torso, 0, torso.y + torso.h / 2)
    return { pose, up: body.place.groundY - y }
  }
  const [calm, ducked, firing] = [lying(0, rifleman), lying(1, rifleman), lying(0, assaultTrooper)]
  expect(ducked.pose.rush).toBe(1)
  expect(firing.pose.hip).toBeGreaterThan(0.9)
  expect(ducked.up).toBeCloseTo(calm.up)
  expect(firing.up).toBeCloseTo(calm.up)
})

it('is not shown behind a wall, and never by a gun team', () => {
  const world = createWorld(testMap, seeded(3))
  const squads = [garrison(world, assaultTrooper, 0, 1), garrison(world, rifleman, 2, 1), addSquad(world, machineGunner, 1, 1)]
  const view = createSoldierView()
  for (let i = 0; i < 4 / STEP; i++) {
    for (const { suppression } of squads) Object.assign(suppression, { level: 1, quiet: 0 })
    stepWorld(world, STEP)
    view.step(world, STEP)
    for (const man of squads.flatMap(({ men }) => men)) expect(view.poseOf(man)).toMatchObject({ rush: 0, hip: 0 })
  }
})
