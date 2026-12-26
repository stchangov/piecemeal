import { blastLook as look } from '../data/blast.ts'
import type { CoverDef } from '../data/types.ts'
import { ease, fixedRandom } from './random.ts'
import { rowsOf } from './walls.ts'

// A grenade going off, with the dirt it throws up and the bags it tears. Matches boom(), rip() and wall() in
// docs/animation-reference.html. A blast is one small record, and everything drawn is worked out from its age.

export interface Blast {
  x: number
  /** The line on the ground it lies on. */
  y: number
  lane: number
  groundY: number
  /** The wall whose bags it tears: its middle, and on which side of it the blast is. */
  wall?: { x: number; side: 1 | -1; row: number }
  age: number
  /** Makes every blast a little different. */
  key: number
}

/** One thing to draw, with its place in the order from the top of the screen to the bottom. */
export interface Layer {
  y: number
  draw: (ctx: CanvasRenderingContext2D) => void
}

type Ctx = CanvasRenderingContext2D
const { PI } = Math

/** In front of or behind everybody in its lane, but nobody in another one. */
const FRONT = 34
const BEHIND = -34

function box(ctx: Ctx, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function turnedBox(ctx: Ctx, color: string, x: number, y: number, angle: number, w: number, h: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  box(ctx, color, -w / 2, -h / 2, w, h)
  ctx.restore()
}

function faded(ctx: Ctx, alpha: number, draw: () => void): void {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= Math.min(1, alpha)
  draw()
  ctx.restore()
}

/** A loose piece that flies, bounces once and lies still, turned by so much in all. Rest is the height it lies at, with y going down. */
export function looseAt(time: number, x: number, y: number, vx: number, vy: number, rest: number, turn: number, gravity: number): { x: number; y: number; angle: number } {
  const lands = (-vy + Math.sqrt(vy * vy + 2 * gravity * Math.max(0, rest - y))) / gravity
  const again = 0.3 * (vy + gravity * lands)
  const hop = (2 * again) / gravity
  const angle = turn * Math.min(1, time / (lands + hop))
  if (time < lands) return { x: x + vx * time, y: y + vy * time + (gravity / 2) * time * time, angle }
  const after = Math.min(time - lands, hop)
  return { x: x + vx * lands + vx * 0.45 * after, y: rest - again * after + (gravity / 2) * after * after, angle }
}

/** Which row of a wall's bags is closest to a spot this far across the lane. */
export function rowAt(cover: CoverDef, across: number): number {
  const away = rowsOf(cover).map(({ bottom }) => Math.abs(bottom - 5 - across))
  return away.indexOf(Math.min(...away))
}

const seconds = look.stays + look.fade
export const isOver = ({ age }: Blast): boolean => age >= seconds

/** How far the whole picture is shaken now. */
export function shakeOf({ age }: Blast): { x: number; y: number } {
  const { by, dies, time } = look.shake
  if (age > time) return { x: 0, y: 0 }
  const now = by * Math.exp(-age * dies)
  return { x: now * 0.6 * Math.sin(age * 95), y: now * Math.cos(age * 75) }
}

/** How far a piece of a torn wall jumps up, this far down the lane from the blast. */
export function jumpOf({ age }: Blast, away: number): number {
  const { high, time } = look.jump
  const since = age - 0.02 - Math.abs(away) * 0.0022
  return since > 0 && since < time ? high * Math.sin((since / time) * PI) : 0
}

export function blastLayers(blast: Blast, cover: CoverDef): Layer[] {
  const { age, y, groundY } = blast
  const alpha = (seconds - age) / look.fade
  const layers: Layer[] = [{ y: groundY + BEHIND * 2, draw: (ctx) => faded(ctx, alpha, () => drawScar(ctx, blast)) }]
  if (blast.wall) for (const rip of look.rips) layers.push(...ripLayers(blast, blast.wall, rip, cover, alpha))
  if (age >= look.lasts) return layers
  const random = (n: number) => fixedRandom(n * 3.7 + blast.key * 17)
  if (age < look.kicks.time) layers.push({ y: groundY + BEHIND, draw: (ctx) => drawKicks(ctx, blast, random) })
  if (blast.wall && age < look.spray.time * 1.3) layers.push({ y: groundY + BEHIND + 1, draw: (ctx) => drawSpray(ctx, blast, blast.wall!.side, random) })
  layers.push(...lumpLayers(blast, random), ...dirtLayers(blast, random))
  if (age < look.streaks.time) layers.push({ y: groundY + FRONT + 1, draw: (ctx) => drawStreaks(ctx, blast, random) })
  if (age < look.flash.time) layers.push({ y: groundY + FRONT, draw: (ctx) => drawFlash(ctx, blast) })
  return layers.map((layer) => (layer.y > y + FRONT * 2 ? { ...layer, y: y + FRONT * 2 } : layer))
}

function drawScar(ctx: Ctx, { x, y, age }: Blast): void {
  const { wide, colors } = look.scar
  const w = wide * Math.min(1, age / 0.05)
  box(ctx, colors[0], x - w / 2, y - 2.5, w, 5)
  box(ctx, colors[1], x - w * 0.36, y - 1.5, w * 0.72, 3.5)
}

type Random = (n: number) => number

/** Somewhere from the least up to that much more. */
const some = ([least, more]: readonly [number, number], random: number): number => least + more * random

function drawStreaks(ctx: Ctx, { x, y, age }: Blast, random: Random): void {
  const { count, reach, time, colors } = look.streaks
  const { size } = look.flash
  const middle = y - size * 0.33
  const k = age / time
  for (let i = 0; i < count; i++) {
    const angle = -PI * (-0.06 + (1.12 * (i + 0.3 * random(i + 50))) / (count - 1))
    const far = reach * (0.7 + 0.45 * random(i + 60))
    const [c, s] = [Math.cos(angle), Math.sin(angle) * 0.85]
    const at = size * 0.75 + (far - size * 0.75) * (1 - (1 - k) ** 2)
    const turn = Math.atan2(s, c)
    const long = (4 + reach * 0.16) * (1 - 0.5 * k)
    turnedBox(ctx, colors[0], x + c * (at - long * 0.6), middle + s * (at - long * 0.6), turn, long, 2.4)
    turnedBox(ctx, colors[1], x + c * at, middle + s * at, turn, 3.4, 3.2)
  }
}

/** The tail follows the tip, so nothing stays in the middle. */
function drawKicks(ctx: Ctx, { x, y, age }: Blast, random: Random): void {
  const { count, reach, time, colors } = look.kicks
  const k = age / time
  for (let i = 0; i < count; i++) {
    const side = i % 3 === 1 ? -1 : 1
    const up = 0.08 + (1.2 * (i + 0.5 * random(i + 3))) / count
    const far = reach * (0.7 + 0.45 * random(i + 21))
    const tip = far * (1 - (1 - k) ** 3.6)
    const long = Math.max(1, Math.min(tip - far * 1.15 * Math.min(0.6, k * 1.5), 13 * (1 - 0.6 * k)))
    const wide = (4.4 + 2 * random(i + 15)) * (1 - ease(k, 0.55, 1))
    const angle = Math.atan2(-Math.sin(up), side * Math.cos(up))
    const at = (d: number) => [x + Math.cos(angle) * d, y - 3 + Math.sin(angle) * d * 1.1 + 13 * k * k] as const
    turnedBox(ctx, colors[i % 3 ? 0 : 1], ...at(tip - long / 2), angle, long, wide)
    turnedBox(ctx, colors[2], ...at(tip - long * 0.12), angle, long * 0.24, wide * 0.8)
  }
}

/** Small pale bits off the bags, half of them with a dark underside, or they would vanish on the ground. Most fly away from the wall. */
function drawSpray(ctx: Ctx, { x, y, age }: Blast, side: 1 | -1, random: Random): void {
  const { count, time, colors, ahead, up, gravity, lasts: seconds } = look.spray
  for (let i = 0; i < count; i++) {
    const lasts = time * some(seconds, random(i + 210))
    if (age > lasts) continue
    const size = 1.8 + 1.5 * random(i + 230)
    const spot = looseAt(age, x - 7 * side, y - 8 - 4 * random(i + 240), some(ahead, random(i + 220)) * side, -some(up, random(i + 250)), y - size / 2, 0, gravity)
    const now = size * (1 - ease(age / lasts, 0.6, 1) * 0.7)
    if (i % 2) box(ctx, colors[2], spot.x - now / 2, spot.y - now / 2 + 0.8, now, now)
    box(ctx, colors[i % 3 ? 0 : 1], spot.x - now / 2, spot.y - now / 2, now, now * 0.75)
  }
}

/** Lumps of dirt with a lit top and long splinters. They are the explosion: up high, turning, and down on both sides. */
function lumpLayers({ x, y, age, groundY }: Blast, random: Random): Layer[] {
  const { count, size, splinters, speed, colors, ahead, up, gravity, lasts: seconds } = look.lumps
  return Array.from({ length: count + splinters }, (_, i) => i).flatMap((i) => {
    const lasts = some(seconds, random(i + 160))
    if (age >= lasts) return []
    const isLump = i < count
    const w = isLump ? size * (0.75 + 0.5 * random(i + 101)) : 8 + 4 * random(i + 101)
    const h = isLump ? w * 0.72 : 3
    const right = i % 3 !== 1
    const side = (right ? 1 : -1) * some(ahead, random(i + 140)) * speed
    const ground = y + (random(i + 190) - 0.5) * 20
    return [{
      y: age < 0.6 && right ? groundY + BEHIND + 2 : ground,
      draw: (ctx: Ctx) => faded(ctx, (lasts - age) * 3, () => {
        const spot = looseAt(age, x + side * 0.05, ground - 4, side, -some(up, random(i + 120)) * speed, ground - h / 2, (i % 2 ? 1 : -1) * PI * (1 + (i % 3)), gravity)
        ctx.translate(spot.x, spot.y)
        ctx.rotate(spot.angle)
        if (isLump) {
          box(ctx, colors.dark, -w / 2, -h / 2, w, h)
          box(ctx, colors.middle[i % 2], -w / 2, -h / 2, w, h * 0.7)
          box(ctx, colors.lit, -w / 2 + 0.6, -h / 2, w - 1.2, h * 0.3)
        } else {
          box(ctx, colors.splinter[0], -w / 2, -h / 2, w, h)
          box(ctx, colors.splinter[1], -w / 2, -h / 2, w * 0.3, h)
        }
      }),
    }]
  })
}

function dirtLayers({ x, y, age, groundY, wall }: Blast, random: Random): Layer[] {
  const { dirt, cloth } = look
  return Array.from({ length: dirt.count + (wall ? cloth.count : 0) }, (_, i) => i).flatMap((i) => {
    const lasts = some(dirt.lasts, random(i + 60))
    if (age >= lasts) return []
    const isCloth = i >= dirt.count
    const w = (isCloth ? 2.2 : 2.8) + random(i) * (isCloth ? 2.4 : 3.6)
    const h = isCloth ? w * 0.62 : w
    const side = (i % 2 ? 1 : -1) * some(dirt.ahead, random(i + 40)) * dirt.speed - (isCloth ? cloth.out * (wall?.side ?? 1) : 0)
    const ground = y + (random(i + 90) - 0.4) * 14
    return [{
      y: !isCloth && age < 0.45 ? groundY + BEHIND + 1 : ground,
      draw: (ctx: Ctx) => faded(ctx, (lasts - age) * 3, () => {
        const spot = looseAt(age, x + side * 0.03, ground - 3, side, -some(dirt.up, random(i + 20)) * dirt.speed, ground - h / 2, (i % 2 ? 1 : -1) * PI * (2 + (i % 3)), dirt.gravity)
        turnedBox(ctx, isCloth ? cloth.colors[i % 4] : dirt.colors[i % 2], spot.x, spot.y, spot.angle, w, h)
      }),
    }]
  })
}

/** Around the middle: where each block sits, as shares of the size. */
const SPIKES = [[-1, -0.55], [1, -0.6], [-0.95, 0.45], [0.95, 0.4], [-0.3, -1.15], [0.45, -1.2]] as const

/** Full size on its first frame, gone in a tenth of a second. A dark edge makes it stand out on anything. */
function drawFlash(ctx: Ctx, { x, y, age }: Blast): void {
  const { size, time, rim, rimColor, outer, colors } = look.flash
  const k = age / time
  const z = size * (1 - k * k)
  const cy = y - size * 0.55
  if (age < rim) {
    box(ctx, rimColor, x - size * 1.08, cy - size * 0.36, size * 2.16, size * 0.72)
    box(ctx, rimColor, x - size * 0.42, cy - size * 1.1, size * 0.84, size * 1.5)
    box(ctx, rimColor, x - size * 0.8, cy - size * 0.74, size * 1.6, size * 1.3)
  }
  SPIKES.forEach(([a, b], i) => {
    const e = z * (i > 3 ? 0.3 : 0.38)
    const far = size * (0.72 + 0.35 * k)
    box(ctx, outer[i % 2], x + a * far - e / 2, cy + b * far - e / 2, e, e)
  })
  box(ctx, colors[0], x - z * 0.62, cy - z * 0.5, z * 1.24, z)
  box(ctx, colors[1], x - z * 0.95, cy - z * 0.22, z * 1.9, z * 0.44)
  box(ctx, colors[1], x - z * 0.27, cy - z * 0.95, z * 0.54, z * 1.7)
  box(ctx, colors[2], x - z * 0.4, cy - z * 0.38, z * 0.8, z * 0.76)
}

/** A tear is three stepped dark blocks with torn pale cloth along one edge. Out of some, sand runs down the ends of the bags onto a small pile. */
function ripLayers({ age, groundY, key }: Blast, { x: middle, side, row }: NonNullable<Blast['wall']>, [off, out, high, runs]: (typeof look.rips)[number], cover: CoverDef, alpha: number): Layer[] {
  const rows = rowsOf(cover)
  // Past the end of the wall it is on the other side of the blast instead.
  const n = rows[row + off] ? row + off : row - off
  const { bottom, order } = rows[n]
  const lean = middle - bottom * cover.slant
  const [x, y] = [lean + out * side, groundY + bottom - high]
  const i = off + 2 + out * 0.1
  const { rip, sand } = look
  const w = ease(age, 0.03, 0.16)
  const at = (color: string, ctx: Ctx, left: number, top: number, wide: number, tall: number) => box(ctx, color, side === 1 ? x + left : x - left - wide, y + top, wide, tall)
  const layers: Layer[] = [{
    y: groundY + order + 0.055 + i * 0.001,
    draw: (ctx) => faded(ctx, alpha, () => {
      at(rip.cloth, ctx, -3.8 * w, -2.6, 7.4 * w, 1.4)
      at(rip.hole, ctx, -3.5 * w, -1.6, 4.6 * w, 2)
      at(rip.hole, ctx, -1.2 * w, -0.2, 4.6 * w, 2)
      at(rip.edge, ctx, 1.2 * w, 1.6, 2.9 * w, 1.8)
    }),
  }]
  const run = Math.min(1, Math.max(0, (age - sand.from) / sand.time))
  if (!runs || run === 0) return layers
  const nth = Math.abs(off) % 3
  const from = lean + Math.max(out + 3, 8) * side
  const to = lean + (11.5 + nth * 2.3) * side
  const foot = groundY + bottom + 1.5 + nth * 1.2
  layers.push({
    y: groundY + Math.min(FRONT, order + 11.3) + i * 0.01,
    draw: (ctx) => faded(ctx, alpha, () => {
      const grown = Math.sqrt(run)
      const wide = 11 * grown
      box(ctx, sand.pile[0], to - wide / 2, foot - 1.4 * grown, wide, 2 * grown)
      box(ctx, sand.pile[1], to - wide * 0.34, foot - 3.4 * grown, wide * 0.68, 2.2 * grown)
      if (run >= 1) return
      const thin = run > 0.75 ? (1 - run) * 4 : 1
      for (let j = 0; j < 8; j++) {
        const c = (age * 2.1 + j / 8 + key * 0.13) % 1
        if (c >= age * 3) continue
        const size = (2 + 0.9 * ((j + nth) % 2)) * thin
        const down = y + 1.5 + (foot - 2 - y - 1.5) * (c * c * 0.6 + c * 0.4)
        const over = from + (to - from) * Math.min(1, Math.ceil(c * 3) / 3)
        box(ctx, sand.stream[j % 3 ? 0 : 1], over - size / 2, down - size / 2, size, size)
      }
    }),
  })
  return layers
}
