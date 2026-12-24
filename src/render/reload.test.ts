import { expect, it } from 'vitest'
import { rifleman } from '../data/ww2/units.ts'
import { machineGun, rifleGun } from '../data/ww2/guns.ts'
import { rifle } from '../data/ww2/weapons.ts'
import { drawFigure, locate, looseEmpty, STANDING, type Pose } from './figure.ts'
import { handAt, tipAt } from './reload.ts'

const place = { x: 0, groundY: 0, direction: 1 } as const
const barrel = rifleman.figure.parts.filter((part) => part.kind === 'gun').at(-1)!
const muzzle = (pose: Partial<Pose>) =>
  locate(rifleman, place, { ...STANDING, aim: 1, ...pose }, barrel, barrel.x + barrel.w, barrel.y)

it('tips the barrel up for a reload, and brings it back level', () => {
  const level = muzzle({})
  const tipped = muzzle({ reload: 0.5 })
  expect(tipped.angle).toBeLessThan(-0.5)
  expect(tipped.y).toBeLessThan(level.y)
  expect(muzzle({ reload: 0 })).toEqual(level)
  expect(muzzle({ reload: 1 }).y).toBeCloseTo(level.y)
})

it('hands over the empty clip only while it is in the air, so it falls on if he dies', () => {
  const at = (reload?: number) => looseEmpty(rifleman, place, { ...STANDING, aim: 1, reload })
  expect([at(), at(0.01), at(0.4)]).toEqual([undefined, undefined, undefined])
  const early = at(0.05)!
  const late = at(0.3)!
  expect(early.vy).toBeLessThan(0)
  expect(late.vy).toBeGreaterThan(0)
  expect(late.x).toBeLessThan(early.x)
})

it('starts and ends with the hand where it holds the weapon', () => {
  const rest = { x: 1, y: 2 }
  const hand = (reload?: number) => handAt(rifle, reload, rest, (x, y) => ({ x, y }))
  expect(hand()).toEqual(rest)
  expect(hand(0)).toEqual(rest)
  expect(hand(0.4)).toEqual({ x: 4, y: -54 })
  expect(hand(0.9999).x).toBeCloseTo(rest.x, 1)
  expect(tipAt(rifle, undefined).share).toBe(0)
})

it('sinks the whole upper body when he kneels, with the gun still level', () => {
  const standing = muzzle({})
  const kneeling = muzzle({ kneel: 1 })
  expect(kneeling.y).toBeGreaterThan(standing.y + 4)
  expect(kneeling.angle).toBeCloseTo(0)
})

it('keeps both boots on the ground on one knee', () => {
  for (const boot of rifleman.figure.parts.filter((part) => part.kind === 'boot')) {
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) =>
      locate(rifleman, place, { ...STANDING, kneel: 1 }, boot, boot.x + boot.w * x, boot.y + boot.h * y).y)
    expect(Math.max(...corners)).toBeCloseTo(0, 1)
  }
})

it('builds every gun from blocks, with the tip of the barrel last', () => {
  for (const gun of [rifleGun, machineGun]) {
    expect(gun.filter((block) => block.bolt)).toHaveLength(1)
    const end = Math.max(...gun.map((block) => block.x + block.w))
    expect(gun.length).toBeGreaterThan(5)
    expect(gun.at(-1)!.x + gun.at(-1)!.w).toBe(end)
  }
})

it('has no fresh clip in his hand while he climbs, as he needs that hand', () => {
  const fresh = rifle.reloadLook!.fresh
  const isDrawn = (climb: number) => {
    const colors: string[] = []
    const ctx = new Proxy({} as Record<string, unknown>, {
      get: (_, name) => (name === 'fillStyle' ? undefined : () => undefined),
      set: (_, name, value) => {
        if (name === 'fillStyle') colors.push(value)
        return true
      },
    }) as unknown as CanvasRenderingContext2D
    const reload = (fresh.from + fresh.until) / 2
    drawFigure(ctx, rifleman, place, { ...STANDING, aim: 1, reload, climb }, new Set())
    return colors.includes(fresh.color)
  }
  expect(isDrawn(0)).toBe(true)
  expect(isDrawn(0.5)).toBe(false)
})

it('throws the bolt back with every shot, and has it home before the next', () => {
  const bolt = rifleGun.find((part) => part.bolt)!
  const at = (part: typeof bolt, sinceShot: number) => locate(rifleman, place, { ...STANDING, aim: 1, sinceShot }, part, part.x, part.y)
  const scale = rifleman.height / rifleman.figure.height
  // Compared with a block that stays put, as the whole gun kicks too.
  const back = (sinceShot: number) => {
    const moved = at(bolt, sinceShot)
    const fixed = at({ ...bolt, bolt: false }, sinceShot)
    return Math.hypot(moved.x - fixed.x, moved.y - fixed.y)
  }
  expect(back(0) / scale).toBeCloseTo(rifle.action!.travel, 0)
  expect(back(rifle.action!.time)).toBeCloseTo(0, 1)
  expect(rifle.action!.time).toBeLessThan(rifle.interval - rifle.intervalSpread)
})

it('turns a tilted block around the middle of its top edge', () => {
  const leg = { ...machineGun.find((part) => part.tilt! > 0)!, kind: 'gun' as const }
  const straight = { ...leg, tilt: 0 }
  const spot = (part: typeof leg, y: number) => locate(rifleman, place, { ...STANDING, aim: 1 }, part, part.x + part.w / 2, y)
  expect(spot(leg, leg.y).x).toBeCloseTo(spot(straight, leg.y).x)
  // The bottom swings back toward him.
  expect(spot(leg, leg.y + leg.h).x).toBeLessThan(spot(straight, leg.y + leg.h).x - 1)
})
