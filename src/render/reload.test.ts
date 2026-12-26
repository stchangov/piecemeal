import { expect, it } from 'vitest'
import { assaultTrooper, rifleman } from '../data/ww2/units.ts'
import { machineGun, rifleGun, submachineGun } from '../data/ww2/guns.ts'
import { rifle } from '../data/ww2/weapons.ts'
import { drawFigure, locate, looseEmpty, STANDING, type Pose } from './figure.ts'
import { STEP } from '../game/clock.ts'
import { createWorld, stepWorld } from '../game/world.ts'
import { garrison } from '../game/testMap.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { boltAt, handAt, isMagazineOff, slapAt, tipAt } from './reload.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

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
  expect([at(), at(0.01), at(0.33)]).toEqual([undefined, undefined, undefined])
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
  expect(hand(0.3)).toEqual({ x: 4, y: -54 })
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
  for (const parts of [rifleGun, submachineGun, machineGun]) {
    const gun = parts.filter((part) => part.kind === 'gun')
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

it('keeps the bolt open while he is empty, until he slaps it shut', () => {
  const { travel } = rifle.action!
  const { at } = rifle.reloadLook!.slap!
  const bolt = (reload?: number) => boltAt(rifle, 1, reload)
  expect(bolt()).toBe(0)
  for (const reload of [0.05, 0.3, 0.6, at - 0.02]) expect(bolt(reload)).toBeCloseTo(travel)
  expect(bolt(at)).toBeCloseTo(0)
  expect(bolt(0.99)).toBeCloseTo(0)
  expect(slapAt(rifle, at - 0.05).lean).toBeLessThan(0)
  expect(slapAt(rifle, at + 0.001).lean).toBeGreaterThan(0.08)
  expect(slapAt(rifle, 1).lean).toBeCloseTo(0, 2)
  // His hand is on the bolt at that moment.
  const hand = handAt(rifle, at, { x: 0, y: 0 }, (x, y) => ({ x, y }))
  const handle = rifleGun.find((part) => part.bolt)!
  expect(Math.hypot(hand.x - handle.x - handle.w / 2, hand.y - handle.y - handle.h / 2)).toBeLessThan(10)
})

it('drops an empty magazine once per reload, which lands flat, and holds the new one until it is in', () => {
  const { weapon } = assaultTrooper
  const { fresh, drops } = weapon.reloadLook!
  expect([0, 0.1, 0.2, 0.5, fresh.until, 0.9].map((reload) => isMagazineOff(weapon, reload))).toEqual([false, false, true, true, false, false])
  expect(isMagazineOff(weapon, undefined)).toBe(false)
  expect(isMagazineOff(rifle, 0.3)).toBe(false)
  const world = createWorld(testMap)
  const squad = garrison(world, { ...assaultTrooper, squadSize: 1 }, 1, 1)
  const view = createSoldierView()
  squad.men[0].reload = 0
  let most = 0
  let lowest = -Infinity
  for (let time = 0; time < weapon.reloadTime + 1; time += STEP) {
    stepWorld(world, STEP)
    view.step(world, STEP)
    const canvas = testCanvas()
    view.draw(canvas.ctx, world)
    // The magazine is always drawn once on him or on its way down, and twice while he brings the new one.
    const drawn = canvas.rects.filter(({ color }) => color === drops!.color).length
    if (squad.men[0].reload !== undefined) expect(drawn).toBeGreaterThan(0)
    expect(drawn).toBeLessThan(3)
    most = Math.max(most, view.casings())
    for (const { y, h, color } of canvas.rects) if (color === drops!.color) lowest = Math.max(lowest, y + h / 2)
  }
  expect(most).toBe(1)
  expect(view.casings()).toBe(0)
  expect(lowest).toBeLessThan(testMap.lanes[1].groundY + squad.men[0].across + 2)
})

it.each([0.13, 0.139, 0.2, 0.5, 0.8])('leaves one magazine and a gun without it if he dies with his reload at %d', (reload) => {
  const { fresh, drops } = assaultTrooper.weapon.reloadLook!
  const world = createWorld(testMap, () => 0.5)
  const squad = garrison(world, { ...assaultTrooper, squadSize: 1 }, 1, 1)
  const view = createSoldierView()
  const [man] = squad.men
  const step = () => {
    stepWorld(world, STEP)
    view.step(world, STEP)
  }
  man.reload = 0
  while (man.reload! < reload) step()
  man.health = 0
  step()
  expect(world.soldiers).toHaveLength(0)
  const since = (man.reload! - drops!.from) * assaultTrooper.weapon.reloadTime
  const isOff = since > 0 && since < drops!.stay + drops!.fade
  expect(view.casings()).toBe(isOff ? 1 : 0)
  for (let time = 0; time < 1.4; time += STEP) view.step({ ...world, events: [] }, STEP)
  expect(view.casings()).toBe(0)
  const canvas = testCanvas()
  view.draw(canvas.ctx, world)
  // Only the magazine is still on his gun, if it was in it.
  expect(canvas.rects.filter(({ color }) => color === fresh.color)).toHaveLength(isMagazineOff(assaultTrooper.weapon, man.reload) ? 0 : 1)
})
