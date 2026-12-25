import { describe, expect, it } from 'vitest'
import { kneeDeath, lastShotsDeath, rollingHelmetDeath, spinDeath, type Death } from '../data/deaths.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { addSquad, createWorld } from '../game/world.ts'
import { createCasings } from './casings.ts'
import { createDebris } from './debris.ts'
import { createDroppedGuns } from './droppedGuns.ts'
import { drawFallen, rollingHelmet, stepFallen, type Fallen } from './fallen.ts'
import { STANDING } from './figure.ts'
import { testCanvas } from './testCanvas.ts'

const helmet = rifleman.figure.parts.find((part) => part.kind === 'helmet')!
const face = rifleman.figure.parts.find((part) => part.kind === 'head')!

function killed(death: Death, direction: 1 | -1) {
  const world = createWorld(testMap, () => 0.5)
  const [soldier] = addSquad(world, rifleman, 0, direction).men
  const body: Fallen = {
    soldier, death, pose: { ...STANDING, aim: 1 }, place: { x: 300, groundY: 200, direction }, missing: new Set(),
    age: 0, shots: 0, droppedWeapon: false, lostHelmet: false, landed: false,
  }
  const pieces = { debris: createDebris(), guns: createDroppedGuns(), casings: createCasings() }
  const wait = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) stepFallen(body, body.pose, pieces, 1 / 60)
  }
  const drawn = () => {
    const { ctx, rects } = testCanvas()
    drawFallen(ctx, body)
    return rects
  }
  return { body, wait, drawn, world }
}

describe.each([1, -1] as const)('dying while facing %i', (direction) => {
  /** Where his head lies, forward of where he stood. */
  const headAt = (drawn: ReturnType<typeof killed>['drawn']) => (drawn().find(({ color }) => color === face.color)!.x - 300) * direction

  it('falls forward from one knee, and back when he is spun around or shoots his last shots', () => {
    for (const [death, forward] of [[kneeDeath, true], [spinDeath, false], [lastShotsDeath, false]] as const) {
      const { wait, drawn } = killed(death, direction)
      wait(3)
      expect(headAt(drawn) > 0).toBe(forward)
    }
  })

  it('fires every last shot once', () => {
    const { body, wait } = killed(lastShotsDeath, direction)
    wait(lastShotsDeath.shots![0] - 0.05)
    expect(body.shots).toBe(0)
    wait(3)
    expect(body.shots).toBe(lastShotsDeath.shots!.length)
  })

  it('rolls the helmet away behind him without a jump, and it comes to rest on the ground', () => {
    const { body, wait } = killed(rollingHelmetDeath, direction)
    const path: { x: number; y: number }[] = []
    for (let i = 0; i < 300; i++) {
      wait(1 / 60)
      path.push(rollingHelmet(body, helmet.w, helmet.h)!)
    }
    // It is fastest as it lands, at about 4.2 pixels a step.
    path.slice(1).forEach((spot, i) => expect(Math.hypot(spot.x - path[i].x, spot.y - path[i].y)).toBeLessThan(4.5))
    const end = path.at(-1)!
    expect((end.x - 300) * direction).toBeLessThan(-40)
    expect(end.y).toBeLessThan(200)
    expect(end.y).toBeGreaterThan(190)
    expect(Math.hypot(end.x - path.at(-30)!.x, end.y - path.at(-30)!.y)).toBeLessThan(0.1)
  })
})
