import { describe, expect, it } from 'vitest'
import { suppressedLook } from '../data/effects.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { orderAdvance } from '../game/orders.ts'
import { garrison, seeded, withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type Squad, type World } from '../game/world.ts'
import { createDucking, jolt, loweredBy, manLowering, NOT_LOW, stepDucking } from './lowering.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

const full = suppressedLook.man.standing

describe('how low a man keeps', () => {
  it('follows the level in the rules smoothly, down fast and up slowly', () => {
    const ducking = createDucking()
    const lows: number[] = []
    const run = (seconds: number, level: number, quiet: number) => {
      for (let i = 0; i < Math.round(seconds / STEP); i++) {
        stepDucking(ducking, { level, quiet: quiet + i * STEP, holds: false }, false, STEP)
        lows.push(loweredBy(ducking, full).hip)
      }
    }
    run(suppressedLook.sink + STEP, 1, 0)
    expect(lows.at(-1)).toBeCloseTo(full.hip)
    // He stays down a moment, even if the level already falls.
    run(suppressedLook.hold - STEP, 0, 0)
    expect(lows.at(-1)).toBeCloseTo(full.hip)
    run(suppressedLook.ease / 2, 0, suppressedLook.hold)
    expect(lows.at(-1)).toBeGreaterThan(2)
    run(suppressedLook.ease / 2 + 0.1, 0, suppressedLook.hold)
    expect(lows.at(-1)).toBe(0)
    for (let i = 1; i < lows.length; i++) expect(Math.abs(lows[i] - lows[i - 1])).toBeLessThan(1)
  })

  it('only goes as low as the level', () => {
    const ducking = createDucking()
    for (let i = 0; i < 120; i++) stepDucking(ducking, { level: 0.5, quiet: 0, holds: false }, false, STEP)
    expect(loweredBy(ducking, full).hip).toBeCloseTo(full.hip / 2)
  })

  it('flinches when a round lands close, at most once every half second', () => {
    const ducking = createDucking()
    let flinches = 0
    for (let i = 0; i < 120; i++) {
      stepDucking(ducking, { level: 1, quiet: 0, holds: false }, false, STEP)
      const before = ducking.sinceJolt
      jolt(ducking, 10)
      if (ducking.sinceJolt === 0 && before !== 0) flinches++
    }
    expect(flinches).toBe(4)
    const calm = createDucking()
    jolt(calm, suppressedLook.jolt.near + 1)
    expect(loweredBy(calm, full)).toBe(NOT_LOW)
  })

  it('uses the numbers of his stance', () => {
    const ducking = { level: 1, atWall: 0, sinceJolt: Infinity }
    expect(manLowering(ducking, 0)).toEqual(suppressedLook.man.standing)
    expect(manLowering({ ...ducking, atWall: 1 }, 0)).toEqual(suppressedLook.man.atWall)
    expect(manLowering({ ...ducking, atWall: 1 }, 1)).toEqual(suppressedLook.man.kneeling)
  })
})

/** What is on the screen after a while under so much fire. */
function headsOf(world: World, squad: Squad, level: number) {
  const view = createSoldierView()
  for (let i = 0; i < 8 / STEP; i++) {
    Object.assign(squad.suppression, { level, quiet: 0 })
    stepWorld(world, STEP)
    // Nobody fires, so nothing else moves them.
    world.events = []
    view.step(world, STEP)
  }
  const canvas = testCanvas()
  view.draw(canvas.ctx, world)
  const skin = rifleman.figure.parts.find(({ kind }) => kind === 'head')!.color
  return { heads: canvas.rects.filter(({ color }) => color === skin), rects: canvas.rects }
}

describe.each([['rifles', rifleman, 'wall'], ['rifles', rifleman, 'open'], ['gun team', machineGunner, 'wall'], ['gun team', machineGunner, 'open']] as const)('%s under heavy fire', (_, unit, where) => {
  const scene = (level: number) => {
    const world = createWorld(where === 'wall' ? testMap : withoutWalls(testMap), seeded(3))
    const squad = where === 'wall' ? garrison(world, unit, 1, 1) : addSquad(world, unit, 1, 1)
    if (where === 'open') squad.men.forEach((man, i) => (man.x = 300 - i * 14))
    const enemies = addSquad(world, { ...rifleman, health: 1e9, walkSpeed: 0, jogSpeed: 0, weapon: { ...rifleman.weapon, range: -100 } }, 1, -1)
    enemies.men.forEach((man, i) => (man.x = squad.men[0].x + 200 + i * 14))
    const { heads, rects } = headsOf(world, squad, level)
    const isOurs = ({ x }: { x: number }) => x < squad.men[0].x + 60
    const barrel = rects.find((rect) => rect.color === '#7c7c7c' && isOurs(rect))
    // From the gunner, because heavy fire may stop a team a step earlier.
    return { heads: heads.filter(isOurs), barrel: barrel && { x: barrel.x - squad.men[0].x, y: barrel.y } }
  }

  it('is drawn lower, and the gun of a team stays where it stands', () => {
    const [calm, half, low] = [scene(0), scene(0.5), scene(1)]
    expect(low.heads).toHaveLength(unit.squadSize)
    calm.heads.forEach(({ y }, i) => {
      expect(low.heads[i].y - y).toBeGreaterThan(0.5)
      expect(low.heads[i].y - y).toBeLessThan(12)
      expect(half.heads[i].y).toBeGreaterThan(y)
      expect(half.heads[i].y).toBeLessThan(low.heads[i].y)
    })
    if (unit !== machineGunner) return
    expect(low.barrel!.x).toBeCloseTo(calm.barrel!.x)
    expect(low.barrel!.y).toBeCloseTo(calm.barrel!.y)
  })
})

describe('an order that heavy fire cancels', () => {
  it.each([[1, 1], [-1, 0]] as const)('shows no sign by itself, only once the player orders again, facing %d', (direction, signs) => {
    const world = createWorld(testMap, seeded(3))
    const squad = garrison(world, rifleman, 1, direction)
    const view = createSoldierView()
    const run = (seconds: number) => {
      for (let i = 0; i < seconds / STEP; i++) {
        stepWorld(world, STEP)
        view.step(world, STEP)
      }
    }
    run(0.5)
    expect(orderAdvance(world, squad)).toBe(true)
    expect(view.stopSigns.all()).toHaveLength(0)
    Object.assign(squad.suppression, { level: 1, quiet: 0 })
    run(0.1)
    expect(squad.ordered).toBe(false)
    expect(squad.wall).toBeDefined()
    expect(view.stopSigns.all()).toHaveLength(0)
    // The men may still be on their way back. The enemy's squads never show it.
    expect(orderAdvance(world, squad)).toBe(false)
    run(0.1)
    expect(view.stopSigns.all()).toHaveLength(signs)
    run(2)
    expect(view.stopSigns.all()).toHaveLength(0)
  })
})
