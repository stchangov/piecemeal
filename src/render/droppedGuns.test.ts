import { expect, it } from 'vitest'
import { machineGun, rifleGun } from '../data/ww2/guns.ts'
import { STEP } from '../game/clock.ts'
import { createDebris } from './debris.ts'
import { createDroppedGuns, type GunDrop } from './droppedGuns.ts'

const drop = (gun = rifleGun, spin = -4): GunDrop => ({
  pieces: gun.map(({ x, y, w, h, color }) => ({ x: (x + w / 2) / 4, y: 100 + (y + h / 2) / 4, angle: 0, w, h, color })),
  groundY: 100, scale: 0.25, vx: 10, vy: -150, spin, stay: 6, fade: 1,
})

it.each([['rifle', rifleGun], ['machine gun', machineGun]] as const)('lets a %s fall in one piece and lie flat', (_, gun) => {
  for (const spin of [-4, -3, 3, 4]) {
    const guns = createDroppedGuns()
    guns.add(drop(gun, spin))
    const [dropped] = guns.all()
    const bounces: number[] = []
    let last = 0
    for (let time = 0; time < 3; time += STEP) {
      guns.step(STEP)
      if (last > 0 && dropped.vy < 0) bounces.push(time)
      last = dropped.vy
    }
    expect(guns.all()).toHaveLength(1)
    expect(dropped.pieces).toHaveLength(gun.length)
    expect(bounces.length).toBe(1)
    // It rests on the ground, lower than it is long by far, and no longer moves.
    const turned = dropped.corners.map(({ x, y }) => ({ x: x * Math.cos(dropped.angle) - y * Math.sin(dropped.angle), y: x * Math.sin(dropped.angle) + y * Math.cos(dropped.angle) }))
    const size = (of: 'x' | 'y') => Math.max(...turned.map((corner) => corner[of])) - Math.min(...turned.map((corner) => corner[of]))
    expect(size('y')).toBeLessThan(size('x') / 2)
    expect(dropped.y + Math.max(...turned.map(({ y }) => y))).toBeCloseTo(100)
    const { angle } = dropped
    guns.step(STEP)
    expect(dropped.angle).toBeCloseTo(angle, 3)
  }
})

it('fades with the body and never keeps more guns than its limit', () => {
  const guns = createDroppedGuns(3)
  for (let i = 0; i < 5; i++) guns.add(drop())
  expect(guns.all()).toHaveLength(3)
  for (let time = 0; time < 7.1; time += STEP) guns.step(STEP)
  expect(guns.all()).toHaveLength(0)
})

it('draws a fallen gun on top of the pieces around it, but not over men further down', () => {
  const debris = createDebris()
  const piece = { scale: 0.25, x: 0, y: 100, vx: 0, vy: 0, w: 10, h: 10, color: '' }
  debris.add({ ...piece, groundY: 106 })
  debris.add({ ...piece, x: 200, groundY: 109 })
  debris.add({ ...piece, groundY: 170 })
  const guns = createDroppedGuns()
  guns.add(drop())
  expect(guns.layers(debris.lowestNear).map(({ y }) => y)).toEqual([106])
})
