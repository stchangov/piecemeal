import { describe, expect, it } from 'vitest'
import { enemyRifleman, rifleman } from '../data/ww2/units.ts'
import { elbowOf } from './arms.ts'
import { drawFigure, onWeapon, STANDING, type Pose } from './figure.ts'
import { testCanvas } from './testCanvas.ts'

const { hold } = rifleman.weapon
const sleeve = rifleman.figure.parts.find(({ kind }) => kind === 'arm')!.color
const { farSleeve } = rifleman.figure
const scale = rifleman.height / rifleman.figure.height
const place = { x: 0, groundY: 0, direction: 1 } as const

function drawn(change: Partial<Pose>, direction: 1 | -1 = 1) {
  const pose = { ...STANDING, ...change }
  const { ctx, lines, rects } = testCanvas()
  drawFigure(ctx, rifleman, { ...place, direction }, pose, new Set())
  const line = (color: string) => lines.find((one) => one.color === color)?.points
  const on = ({ x, y }: { x: number; y: number }) => onWeapon(rifleman, { ...place, direction }, pose, x, y)
  return { near: line(sleeve), far: line(farSleeve), fingers: rects.filter(({ color }) => color === sleeve), trigger: on(hold.trigger), front: on(hold.front) }
}
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) / scale

describe('holding a rifle with two hands', () => {
  const poses: [string, Partial<Pose>][] = [
    ['standing', {}], ['walking', { stand: 0, phase: 0.2 }], ['jogging', { stand: 0, jog: 1, phase: 0.3 }],
    ['bringing it up', { aim: 0.5 }], ['aiming', { aim: 1 }], ['firing', { aim: 1, sinceShot: 0 }],
    ['kneeling', { aim: 1, kneel: 1 }], ['into another lane', { aim: 1, laneAim: 0.12 }], ['crouching', { crouch: 1 }],
  ]
  it.each(poses)('keeps a hand by the trigger and one under the front: %s', (_, pose) => {
    for (const direction of [1, -1] as const) {
      const { near, far, fingers, trigger, front } = drawn(pose, direction)
      // The arm ends 4 units past the spot he holds.
      expect(apart(near!.at(-1)!, trigger)).toBeLessThan(4.1)
      expect(apart(far!.at(-1)!, front)).toBeLessThan(0.1)
      expect(fingers).toHaveLength(1)
      // Both elbows are bent, and below the line from the shoulder to the hand.
      expect(near).toHaveLength(3)
      for (const [a, elbow, b] of [near!, far!]) expect(elbow.y).toBeGreaterThan(Math.min(a.y, b.y))
    }
  })

  it('keeps the front hand on it in a reload, while the other works', () => {
    const { near, far, trigger, front } = drawn({ aim: 1, reload: 0.3 })
    expect(apart(far!.at(-1)!, front)).toBeLessThan(0.1)
    expect(apart(near!.at(-1)!, trigger)).toBeGreaterThan(15)
  })

  it('lets go with the far hand to climb, and shows no far arm once the rifle is gone', () => {
    expect(drawn({ climb: 1, hold: { x: 20, y: -40 } }).fingers).toEqual([])
    const { far, fingers } = drawn({ hideWeapon: true, letGo: 1 })
    expect([far, fingers]).toEqual([undefined, []])
  })
})

it('makes the elbow fit both halves of an arm, and straightens it as he lets go', () => {
  const [shoulder, hand] = [{ x: 0, y: 0 }, { x: 24, y: 7 }]
  const elbow = elbowOf(shoulder, hand, 18, 21)
  expect(Math.hypot(elbow.x, elbow.y)).toBeCloseTo(18)
  expect(Math.hypot(hand.x - elbow.x, hand.y - elbow.y)).toBeCloseTo(21)
  const straight = elbowOf(shoulder, hand, 18, 21, 0)
  expect(straight.y / straight.x).toBeCloseTo(7 / 24)
})

it('gives each side its own sleeves, the far one darker', () => {
  const light = (color: string) => [1, 3, 5].reduce((sum, at) => sum + parseInt(color.slice(at, at + 2), 16), 0)
  for (const { figure } of [rifleman, enemyRifleman]) {
    expect(light(figure.farSleeve)).toBeLessThan(light(figure.parts.find(({ kind }) => kind === 'arm')!.color))
  }
})
