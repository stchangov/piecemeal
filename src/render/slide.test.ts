import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { slideDeath } from '../data/deaths.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld } from '../game/world.ts'
import { limbsOf, locate } from './figure.ts'
import { slidBy } from './slide.ts'
import { withoutKillJolt } from './calmKill.ts'
import { createSoldierView } from './soldiers.ts'

withoutKillJolt()

const [harmless] = [{ ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }]
const { parts } = rifleman.figure
const boots = parts.filter(({ kind }) => kind === 'boot')
const head = parts.find(({ kind }) => kind === 'head')!
const slide = slideDeath.slide!
const SCALE = rifleman.height / rifleman.figure.height

// Where a man starts in his step is random. The same on every run, and the moments below cover the whole step.
beforeEach(() => vi.spyOn(Math, 'random').mockReturnValue(0.5))
afterEach(() => vi.restoreAllMocks())

/** A squad that jogs over open ground, one man of which is killed after so many steps. */
function killedOnTheRun(direction: 1 | -1, steps: number, hitBefore = 0) {
  const world = createWorld(withoutWalls(testMap), () => 0.5)
  const view = createSoldierView()
  const [man] = addSquad(world, harmless, 1, direction).men
  for (let i = 0; i < steps; i++) {
    if (i === steps - hitBefore) world.events.push({ type: 'hit', soldier: man, fatal: false })
    stepWorld(world, STEP)
    view.step(world, STEP)
  }
  const place = { x: man.x, groundY: testMap.lanes[1].groundY + man.across, direction }
  /** The middle of every part, and for his legs the hip, knee and ankle they are drawn through. */
  const middles = (pose: Parameters<typeof locate>[2]) => {
    const limbs = limbsOf(rifleman, pose)
    const onMap = ({ x, y }: { x: number; y: number }) => ({ x: place.x + x * SCALE * direction, y: place.groundY + y * SCALE })
    return [
      ...parts.filter(({ kind }) => !['sling', 'arm', 'leg'].includes(kind)).map((part) => locate(rifleman, place, pose, part, part.x + part.w / 2, part.y + part.h / 2)),
      ...[limbs.near, limbs.far].flatMap(({ hip, knee, ankle }) => [{ x: limbs.x + hip, y: limbs.hips }, knee, ankle].map(onMap)),
    ]
  }
  const alive = middles(view.poseOf(man))
  world.events.push({ type: 'hit', soldier: man, fatal: true }, { type: 'died', soldier: man, headshot: false })
  world.soldiers = world.soldiers.filter((one) => one !== man)
  view.step(world, 0)
  const [body] = view.bodies()
  const spots = () => middles(view.bodyPose(body))
  const boot = (index: number) => [0, boots[index].w].map((along) => locate(rifleman, place, view.bodyPose(body), boots[index], boots[index].x + along, boots[index].y + boots[index].h))
  return { man, view, body, alive, spots, boot, place, step: () => view.step(world, STEP) }
}

describe.each([1, -1] as const)('killed while jogging, moving %i', (direction) => {
  // One jogging cycle is about 45 steps.
  const moments = Array.from({ length: 45 }, (_, i) => 180 + i)

  it('slides, and starts exactly as he was running, wherever he is in his step', () => {
    for (const steps of moments) {
      const { body, alive, spots } = killedOnTheRun(direction, steps)
      expect(body.death).toBe(slideDeath)
      spots().forEach((spot, i) => expect(Math.hypot(spot.x - alive[i].x, spot.y - alive[i].y)).toBeLessThan(0.1))
    }
  })

  it('starts just as smoothly if an earlier hit still rocks him back', () => {
    for (const before of [1, 3, 8, 15]) {
      const { alive, spots } = killedOnTheRun(direction, 200, before)
      spots().forEach((spot, i) => expect(Math.hypot(spot.x - alive[i].x, spot.y - alive[i].y)).toBeLessThan(0.1))
    }
  })

  it('goes on without a jump, keeps his feet out of the ground and slides no boot while he stumbles', () => {
    for (const steps of moments) {
      const { spots, boot, step, place } = killedOnTheRun(direction, steps)
      let before = spots()
      let feet = [0, 1].map(boot)
      for (let i = 0; i < 60; i++) {
        step()
        const now = spots()
        // The fastest is his head as he pitches forward.
        now.forEach((spot, k) => expect(Math.hypot(spot.x - before[k].x, spot.y - before[k].y)).toBeLessThan(4))
        const nowFeet = [0, 1].map(boot)
        nowFeet.flat().forEach(({ y }) => expect(y).toBeLessThan(place.groundY + 0.8))
        if (i < slide.keys[0].at * 60 - 1) {
          nowFeet.forEach((corners, foot) => corners.forEach((corner, c) => {
            const old = feet[foot][c]
            const down = (y: number) => Math.abs(y - place.groundY) < 0.02
            if (down(corner.y) && down(old.y)) expect(Math.abs(corner.x - old.x)).toBeLessThan(0.15)
          }))
        }
        before = now
        feet = nowFeet
      }
    }
  })

  it('ends face down ahead of where he was hit, and drops his weapon in one piece', () => {
    const { man, view, body, step } = killedOnTheRun(direction, 200)
    for (let i = 0; i < 180; i++) step()
    const pose = view.bodyPose(body)
    const place = { x: man.x, groundY: 0, direction }
    const face = locate(rifleman, place, pose, head, 0, -119)
    expect((face.x - man.x) * direction).toBeGreaterThan(20)
    expect(face.y).toBeGreaterThan(-9)
    expect(pose.hideWeapon && pose.hideHelmet).toBe(true)
  })
})

it('starts at the speed he ran at and slows down smoothly', () => {
  expect(slidBy(slide, 100, 0.001)).toBeCloseTo(0.1, 2)
  const speeds = Array.from({ length: 60 }, (_, i) => slidBy(slide, 100, (i + 1) / 60) - slidBy(slide, 100, i / 60))
  speeds.slice(1).forEach((speed, i) => expect(speed).toBeLessThan(speeds[i]))
  expect(slidBy(slide, 100, 5)).toBeCloseTo(100 * slide.slowing)
})
