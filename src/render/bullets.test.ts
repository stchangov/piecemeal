import { describe, expect, it } from 'vitest'
import { bullets as look } from '../data/effects.ts'
import { machineGunBullet, rifleBullet, tracerEvery } from '../data/ww2/guns.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { garrison, seeded, withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type GameEvent } from '../game/world.ts'
import { createBullets, landingAt, type Landing } from './bullets.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

const ground = (x: number, y: number): Landing => ({ x, y, on: 'ground', order: y })

/** The rects of the trail alone. The first round of a machine gun is a tracer. */
function flight(to: Landing, age: number, bullet = machineGunBullet, round = 0) {
  const shots = createBullets()
  shots.add(bullet, { x: 100, y: 100 }, to, round)
  shots.step(age)
  const canvas = testCanvas()
  shots.draw(canvas.ctx)
  return canvas.rects
}

/** An enemy who only stands there, shot at by one man. */
function target(where: 'open' | 'wall', direction: 1 | -1) {
  const world = createWorld(where === 'wall' ? testMap : withoutWalls(testMap), seeded(2))
  const still = { ...rifleman, walkSpeed: 0, jogSpeed: 0 }
  const squad = where === 'wall' ? garrison(world, still, 1, direction) : addSquad(world, still, 1, direction)
  if (where === 'open') squad.men.forEach((man, i) => (man.x = 480 - direction * i * 14))
  const shooter = addSquad(world, machineGunner, 1, -direction as 1 | -1).men[0]
  shooter.x = squad.men[0].x + direction * 300
  return { world, shooter, men: squad.men, wall: squad.wall }
}

describe('a bullet in the air', () => {
  const spots = [[400, 100], [400, 170], [-200, 40], [110, 300], [100, 20], [120, 100]]
  it.each(spots.flatMap(([x, y]) => [['machine gun', x, y, machineGunBullet], ['rifle', x, y, rifleBullet]] as const))('flies from the muzzle to where it lands and never past it: %s, %d, %d', (_, x, y, bullet) => {
    let last = 0
    for (let age = 0; age < 0.2; age += STEP) {
      for (const rect of flight(ground(x, y), age, bullet)) {
        expect(rect.x - rect.w / 2).toBeGreaterThanOrEqual(Math.min(x, 100) - 1.5)
        expect(rect.x + rect.w / 2).toBeLessThanOrEqual(Math.max(x, 100) + 1.5)
        expect(rect.y - rect.h / 2).toBeGreaterThanOrEqual(Math.min(y, 100) - 1.5)
        expect(rect.y + rect.h / 2).toBeLessThanOrEqual(Math.max(y, 100) + 1.5)
        last = age
      }
    }
    // Also when it lands so close that it is there in the first picture.
    expect(flight(ground(x, y), 0, bullet).length).toBeGreaterThan(0)
    // Three hundred pixels take less than a tenth of a second.
    expect(last).toBeLessThan(0.1)
  })

  it('shows a close shot even if one picture covers two steps, and keeps a short tracer orange', () => {
    for (const far of [20, 50, 90, 130]) {
      for (const age of [0, STEP]) expect(flight(ground(100 + far, 100), age, rifleBullet).length).toBeGreaterThan(0)
      expect(flight(ground(100 + far, 100), 3 * STEP, rifleBullet)).toEqual([])
    }
    for (const far of [20, 50]) expect(flight(ground(100 + far, 100), 0).map(({ color }) => color)).toEqual([machineGunBullet.tracer!.tail])
  })

  it('draws a trail for every third round of a full belt only, the tracers, which are the same ones as on the belt', () => {
    const colorsOf = (round: number) => [...new Set(flight(ground(600, 100), 0.02, machineGunBullet, round).map(({ color }) => color))]
    const { head, tail } = machineGunBullet.tracer!
    expect([0, 1, 2, 3, 4, 5, 6].map((round) => colorsOf(round).length > 0)).toEqual([true, false, false, true, false, false, true])
    expect(colorsOf(3).sort()).toEqual([head, tail].sort())
    expect(tracerEvery).toBe(3)
    expect(machineGunner.weapon.team!.look!.belt.every).toBe(machineGunBullet.tracer!.every)
    expect(rifleBullet.tracer).toBeUndefined()
  })

  it('has a trail for a rifle that is much shorter and fainter than a tracer', () => {
    const { tracer } = machineGunBullet
    expect(rifleBullet.streak!.length).toBeLessThanOrEqual(tracer!.length / 2)
    expect(rifleBullet.streak!.alpha).toBeLessThanOrEqual(tracer!.alpha / 2)
    const long = flight(ground(600, 100), 0.05, rifleBullet).reduce((sum, { w }) => sum + w, 0)
    expect(long).toBeGreaterThan(28)
    expect(long).toBeLessThan(32)
  })

  it.each([['rifle', rifleBullet, 0], ['tracer', machineGunBullet, 0], ['round without a trail', machineGunBullet, 1]] as const)('leaves dirt where it lands, but nothing on a man: %s', (_, bullet, round) => {
    for (const [on, layers] of [['ground', 1], ['bags', 1], ['man', 0]] as const) {
      const shots = createBullets()
      shots.add(bullet, { x: 0, y: 0 }, { x: 300, y: 0, on, order: 7 }, round)
      expect(shots.layers()).toHaveLength(0)
      shots.step(0.1)
      expect(shots.layers().map(({ y }) => y)).toEqual(Array(layers).fill(7))
      shots.step(look.scarTime)
      expect(shots.layers()).toHaveLength(0)
    }
  })

  it('never keeps more shots than the limit', () => {
    const shots = createBullets(5)
    for (let i = 0; i < 12; i++) shots.add(rifleBullet, { x: 0, y: 0 }, ground(300 + i, 0), 0)
    expect(shots.all().map(({ to }) => to.x).sort()).toEqual([307, 308, 309, 310, 311])
  })
})

describe.each([1, -1] as const)('where a shot at a man facing %d lands', (direction) => {
  it('ends on him if it hit', () => {
    for (const where of ['open', 'wall'] as const) {
      const { world, shooter, men } = target(where, direction)
      for (const man of men) {
        const { x, y, on } = landingAt(world, shooter, man, true, 0)
        const feet = testMap.lanes[1].groundY + man.across
        expect(on).toBe('man')
        expect(Math.abs(x - man.x)).toBeLessThan(6)
        expect(feet - y).toBeGreaterThan(0)
        expect(feet - y).toBeLessThan(man.unit.height)
      }
    }
  })

  it('kicks up dirt close to him in the open, first in front of him and closer with every shot', () => {
    const { world, shooter, men: [man] } = target('open', direction)
    const short = [0, 1, 2].map((shot) => (landingAt(world, shooter, man, false, shot).x - man.x) * direction)
    expect(short).toEqual([44, 26, 12].map((far) => expect.closeTo(far)))
    for (let i = 0; i < 100; i++) {
      const { x, y, on } = landingAt(world, shooter, man, false, 5)
      expect(on).toBe('ground')
      expect(Math.abs(x - man.x)).toBeGreaterThan(9)
      expect(Math.abs(x - man.x)).toBeLessThan(27)
      expect(Math.abs(y - testMap.lanes[1].groundY - man.across)).toBeLessThan(7)
    }
  })

  it('hits the side of the bags that faces the shooter, and never throws dirt out of the middle of a wall', () => {
    const { world, shooter, men, wall } = target('wall', direction)
    const { cover } = testMap
    const count = { ground: 0, bags: 0, man: 0 }
    for (let i = 0; i < 400; i++) {
      const man = men[i % men.length]
      const { x, on } = landingAt(world, shooter, man, false, i % 8)
      count[on]++
      const past = (x - (wall!.x - man.across * cover.slant)) * direction
      if (on === 'bags') expect(past).toBeGreaterThan(0)
      else expect(Math.abs(past)).toBeGreaterThanOrEqual(cover.width / 2)
    }
    expect(count.bags).toBeGreaterThan(200)
    expect(count.ground).toBeGreaterThan(50)
  })
})

it('draws one bullet for every real shot, and ends it on a man exactly if it hit him', () => {
  const world = createWorld(testMap, seeded(4))
  garrison(world, machineGunner, 1, 1)
  garrison(world, rifleman, 0, 1)
  garrison(world, rifleman, 2, -1)
  addSquad(world, rifleman, 1, -1)
  const view = createSoldierView()
  let count = 0
  for (let i = 0; i < 20 / STEP; i++) {
    stepWorld(world, STEP)
    const shots = world.events.filter((event): event is Extract<GameEvent, { type: 'shot' }> => event.type === 'shot')
    view.step(world, STEP)
    const flown = view.bullets.all().filter(({ age }) => age === 0)
    expect(flown.map(({ to }) => to.on === 'man').sort()).toEqual(shots.map(({ hit }) => hit).sort())
    count += shots.length
  }
  expect(count).toBeGreaterThan(50)
})
