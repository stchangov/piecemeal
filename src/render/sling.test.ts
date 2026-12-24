import { expect, it } from 'vitest'
import { submachineGun } from '../data/ww2/guns.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { createDroppedGuns } from './droppedGuns.ts'
import { looseStraps, STANDING } from './figure.ts'
import { strapsOf } from './sling.ts'

const part = submachineGun.find(({ kind }) => kind === 'sling')!
const gunner = {
  ...rifleman,
  figure: { ...rifleman.figure, parts: [...rifleman.figure.parts.filter(({ kind }) => kind !== 'gun'), ...submachineGun] },
}
const place = { x: 0, groundY: 0, direction: 1 } as const

/** How far a sling hangs below its two ends, straight down on the screen. */
function depth(turn: number, tight = 0): number {
  const down = ({ x, y }: { x: number; y: number }) => (x - part.x) * Math.sin(turn) + (y - part.y) * Math.cos(turn)
  const [first, ...rest] = strapsOf(part, turn, 0, tight)
  return Math.max(...rest.map(down)) - down(first)
}

it('hangs in three straps from one end of the sling to the other', () => {
  const straps = strapsOf(part, 0)
  expect(straps).toHaveLength(3)
  expect(straps[0]).toMatchObject({ x: part.x + part.w, y: part.y })
  const last = straps[2]
  expect(last.x - Math.sin(last.angle) * (last.length - 1)).toBeCloseTo(part.x)
  expect(last.y + Math.cos(last.angle) * (last.length - 1)).toBeCloseTo(part.y)
  expect(depth(0)).toBeCloseTo(part.h)
})

it('pulls tight when he is pinned', () => {
  expect(depth(0, 1)).toBeLessThan(depth(0) / 3)
})

it('comes off with the gun and drops flat on the ground', () => {
  const straps = looseStraps(gunner, place, { ...STANDING, aim: 1 })
  expect(straps).toHaveLength(3)
  const blocks = submachineGun.filter(({ kind }) => kind === 'gun').map(({ x, y, w, h, color }) => ({ x: (x + w / 2) / 4, y: (y + h / 2) / 4, angle: 0, w, h, color }))
  const guns = createDroppedGuns()
  guns.add({ pieces: [...straps, ...blocks], groundY: 0, scale: 0.25, vx: 10, vy: -150, spin: -4, stay: 6, fade: 1 })
  for (let time = 0; time < 3; time += STEP) guns.step(STEP)
  const turns: number[] = []
  const heights: number[] = []
  const ctx = {
    save() {}, restore() {}, fillRect() {},
    translate: (_: number, y: number) => heights.push(y),
    rotate: (angle: number) => turns.push(angle),
  } as unknown as CanvasRenderingContext2D
  guns.layers((_, groundY) => groundY)[0].draw(ctx)
  for (const index of [0, 1, 2]) {
    expect(Math.abs(Math.sin(turns[index]))).toBeCloseTo(1)
    expect(heights[index]).toBeCloseTo(-0.75)
  }
})
