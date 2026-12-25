import { describe, expect, it } from 'vitest'
import { testUnit } from '../data/testUnit.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { addSquad, createWorld, stepWorld } from '../game/world.ts'
import { drawFigure, STANDING, type Pose } from './figure.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'
import { cycleLength, footAt, mixGaits } from './walk.ts'

const { gaits, height, figure } = testUnit
const { walk, jog } = gaits

describe.each([['walk', walk], ['jog', jog], ['something in between', mixGaits(walk, jog, 0.4)]] as const)('the feet in a %s', (_, gait) => {
  it('stay where they are on the ground while the body moves on', () => {
    const pixels = height / figure.height
    const onScreen = (phase: number) => phase * cycleLength(testUnit, gait) + footAt(phase, gait).x * pixels
    expect(onScreen(gait.planted * 0.9)).toBeCloseTo(onScreen(0.05))
    expect(footAt(gait.planted / 2, gait).lift).toBe(0)
  })

  it('move on without a jump, wherever they are in the cycle', () => {
    for (let phase = 0; phase < 1; phase += 0.005) {
      const [a, b] = [footAt(phase, gait), footAt(phase + 0.005, gait)]
      expect(Math.abs(a.x - b.x)).toBeLessThan(0.5)
      expect(Math.abs(a.lift - b.lift)).toBeLessThan(0.5)
      expect(Math.abs(a.tilt - b.tilt)).toBeLessThan(0.05)
    }
  })
})

it('always has a foot down in a walk, and both in the air for a moment in a jog', () => {
  const lowest = (gait: typeof walk) => Math.max(...Array.from({ length: 100 }, (_, i) => Math.min(footAt(i / 100, gait).lift, footAt(i / 100 + 0.5, gait).lift)))
  expect(lowest(walk)).toBe(0)
  expect(lowest(jog)).toBeGreaterThan(0)
})

describe('legs', () => {
  const legs = (pose: Partial<Pose>) => {
    const { ctx, lines } = testCanvas()
    drawFigure(ctx, rifleman, { x: 0, groundY: 0, direction: 1 }, { ...STANDING, ...pose }, new Set())
    return lines
  }

  it('are one straight block while he stands or crouches', () => {
    for (const pose of [{}, { aim: 1 }, { crouch: 1 }]) expect(legs(pose)).toEqual([])
  })

  it('bend at the knee while he walks or jogs, always forward', () => {
    for (const jogging of [0, 1]) {
      let bent = 0
      for (let phase = 0; phase < 1; phase += 0.05) {
        for (const { points: [, hip, knee, ankle] } of legs({ stand: 0, jog: jogging, phase })) {
          const share = (knee.y - hip.y) / (ankle.y - hip.y)
          const forward = knee.x - (hip.x + (ankle.x - hip.x) * share)
          expect(forward).toBeGreaterThan(0)
          bent = Math.max(bent, forward)
        }
      }
      expect(bent).toBeGreaterThan(1)
    }
  })

  it('bend on one knee: the near one up in front of his body, the far one on the ground', () => {
    const { ctx, rects, lines } = testCanvas()
    drawFigure(ctx, { ...rifleman, height: rifleman.figure.height }, { x: 0, groundY: 0, direction: 1 }, { ...STANDING, aim: 1, kneel: 1 }, new Set())
    const [far, near] = lines.map(({ points }) => points)
    expect(lines).toHaveLength(2)
    // The knee is the third point, the ankle the last.
    expect(far[2].y).toBeCloseTo(-8)
    expect(near[2].y).toBeLessThan(-20)
    expect(near[2].x).toBeGreaterThan(near[3].x - 5)
    expect(far[3].x).toBeLessThan(far[2].x)
    // The near boot is drawn together with its leg, after the vest and before the head.
    const at = (kind: string, last = false) => {
      const parts = rifleman.figure.parts.filter((part) => part.kind === kind)
      const { color, w } = parts[last ? parts.length - 1 : 0]
      return rects.findIndex((rect) => rect.color === color && Math.abs(rect.w - w) < 0.01)
    }
    expect(at('boot', true)).toBeGreaterThan(at('vest'))
    expect(at('boot', true)).toBeLessThan(at('head'))
  })

  it('go down on a knee and up again without a jump, and the knee never sinks into the ground', () => {
    // As long as it takes in the game: half a second.
    const steps = Array.from({ length: 31 }, (_, i) => legs({ aim: 1, kneel: (i / 30) ** 2 * (3 - (2 * i) / 30) }))
    steps.slice(2).forEach((now, i) => now.forEach(({ points }, leg) => points.slice(1).forEach((point, k) => {
      const before = steps[i + 1][leg].points[k + 1]
      expect(Math.hypot(point.x - before.x, point.y - before.y)).toBeLessThan(1.5)
      expect(point.y).toBeLessThan(-1.9)
    })))
    // Right as he starts, his legs are still as good as straight.
    for (const { points: [, hip, knee, ankle] } of legs({ aim: 1, kneel: 0.001 })) {
      expect(Math.abs(knee.x - (hip.x + ankle.x) / 2)).toBeLessThan(0.3)
    }
  })
})

it('keeps the hand on the weapon at a jog', () => {
  const { ctx, rects } = testCanvas()
  const { grip } = rifleman.weapon.carry
  drawFigure(ctx, rifleman, { x: 0, groundY: 0, direction: 1 }, { ...STANDING, stand: 0, jog: 1, phase: 0.3 }, new Set())
  // The block of the gun he holds, and the arm. It reaches a little past the spot.
  const block = figureBlock(grip.x, grip.y)
  const held = rects.find(({ color }) => color === block.color)!
  const arm = rects.at(-1)!
  const tip = 2 * Math.hypot(arm.x - shoulder.x, arm.y - shoulder.y)
  expect(Math.hypot(held.x - shoulder.x, held.y - shoulder.y)).toBeLessThan(tip + 3)
})
const figureBlock = (x: number, y: number) =>
  rifleman.figure.parts.find((part) => part.kind === 'gun' && !part.bolt && x >= part.x && x <= part.x + part.w && y >= part.y && y <= part.y + part.h)!
const shoulder = { x: -2, y: -21 }

it.each([1, -1] as const)('never slides a planted boot over the ground, from a jog to a stop, moving %i', (direction) => {
  const world = createWorld(testMap, () => 0.5)
  const view = createSoldierView()
  const [man] = addSquad(world, rifleman, 0, direction).men
  const boots = rifleman.figure.parts.filter((part) => part.kind === 'boot').map((part) => part.color)
  const paths = boots.map((): { x: number; y: number }[] => [])
  let stoodAt = 0
  for (let time = 0; time < 12; time += STEP) {
    stepWorld(world, STEP)
    view.step(world, STEP)
    const { ctx, rects } = testCanvas()
    const everyone = world.soldiers
    world.soldiers = [man]
    view.draw(ctx, world)
    world.soldiers = everyone
    boots.forEach((color, index) => paths[index].push(rects.find((rect) => rect.color === color)!))
    if (man.speed > 0) stoodAt = time
  }
  expect(stoodAt).toBeGreaterThan(5)
  const flat = testMap.lanes[0].groundY + man.across - 6 * (rifleman.height / rifleman.figure.height)
  let slid = 0
  let worst = 0
  for (const path of paths) {
    path.slice(1).forEach((boot, index) => {
      const before = path[index]
      // Flat on the ground in both steps.
      if (Math.abs(boot.y - flat) > 0.02 || Math.abs(before.y - flat) > 0.02) return
      const by = Math.abs(boot.x - before.x)
      slid += by
      worst = Math.max(worst, by)
    })
  }
  expect(worst).toBeLessThan(0.12)
  expect(slid).toBeLessThan(1.5)
})
