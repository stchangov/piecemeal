import { blastLook as look } from '../data/blast.ts'
import type { CoverDef } from '../data/types.ts'
import { ease, fixedRandom } from './random.ts'
import { rowsOf } from './walls.ts'

// A grenade going off, with the dirt it throws up and the bags it tears. Matches C of "Stronger blast" in
// docs/animation-reference.html: burst(), and boom(), rip() and wall() under it. A blast is one small record, and
// everything drawn is worked out from its age.

export interface Blast {
  x: number
  /** The line on the ground it lies on. */
  y: number
  lane: number
  groundY: number
  /** Which way most of it flies: away from a wall next to it, or on the way the grenade came. */
  way: 1 | -1
  /** How much bigger it is than on the page. */
  size: number
  /** A wall in its reach: its middle and which row of bags is closest. Torn says whether it is close enough to rip those. */
  wall?: { x: number; row: number; torn: boolean }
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

/** How far the whole picture is shaken now. Only the last blast counts, so two together don't add up. */
export function shakeOf(blasts: readonly Pick<Blast, 'age'>[]): { x: number; y: number } {
  const { by, time, often, ways } = look.shake
  const age = Math.min(...blasts.map((blast) => blast.age))
  if (!(age < time)) return { x: 0, y: 0 }
  const now = by * (1 - age / time)
  const [x, y] = ways[Math.floor(age * often) % ways.length]
  return { x: now * x, y: now * y }
}

/** Draws around the blast in the page's sizes, with x going the way most of it flies. */
function around(ctx: Ctx, { x, y, way, size }: Blast, draw: () => void): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size * way, size)
  draw()
  ctx.restore()
}

/** How far a piece of a torn wall jumps up, this far down the lane from the blast. */
export function jumpOf({ age }: Blast, away: number): number {
  const { high, time } = look.jump
  const since = age - 0.02 - Math.abs(away) * 0.0022
  return since > 0 && since < time ? high * Math.sin((since / time) * PI) : 0
}

export function blastLayers(blast: Blast, cover: CoverDef): Layer[] {
  const { age, groundY, wall } = blast
  const alpha = (seconds - age) / look.fade
  const layers: Layer[] = [{ y: groundY + BEHIND * 2, draw: (ctx) => faded(ctx, alpha, () => around(ctx, blast, () => drawScar(ctx, age))) }]
  if (wall?.torn) for (const rip of look.rips) layers.push(...ripLayers(blast, wall, rip, cover, alpha))
  if (age >= look.lasts) return layers
  const random = (n: number) => fixedRandom(n * 3.7 + blast.key * 17)
  const inside = (y: number, draw: (ctx: Ctx) => void): Layer => ({ y: groundY + y, draw: (ctx) => around(ctx, blast, () => draw(ctx)) })
  if (age < look.kicks.time) layers.push(inside(BEHIND, (ctx) => drawKicks(ctx, age, random)))
  if (wall?.torn && age < look.spray.time * 1.3) layers.push(inside(BEHIND + 1, (ctx) => drawSpray(ctx, age, random)))
  layers.push(...lumpLayers(blast, random), ...dirtLayers(blast, random), ...columnLayers(blast, random), ...crownLayers(blast, random), ...ringLayers(blast, cover, random))
  if (wall?.torn) layers.push(...throughLayers(blast, wall, cover, random))
  if (age < look.flare.time) layers.push(inside(FRONT, (ctx) => drawFlare(ctx, age)))
  // Nothing covers the men in the lane below.
  return layers.map((layer) => (layer.y > groundY + FRONT + 1 ? { ...layer, y: groundY + FRONT + 1 } : layer))
}

function drawScar(ctx: Ctx, age: number): void {
  const { wide, colors } = look.scar
  const w = wide * Math.min(1, age / 0.05)
  box(ctx, colors[0], -w / 2, -2.5, w, 5)
  box(ctx, colors[1], -w * 0.36, -1.5, w * 0.72, 3.5)
}

type Random = (n: number) => number

/** Somewhere from the least up to that much more. */
const some = ([least, more]: readonly [number, number], random: number): number => least + more * random

/** The tail follows the tip, so nothing stays in the middle. */
function drawKicks(ctx: Ctx, age: number, random: Random): void {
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
    const at = (d: number) => [Math.cos(angle) * d, -3 + Math.sin(angle) * d * 1.1 + 13 * k * k] as const
    turnedBox(ctx, colors[i % 3 ? 0 : 1], ...at(tip - long / 2), angle, long, wide)
    turnedBox(ctx, colors[2], ...at(tip - long * 0.12), angle, long * 0.24, wide * 0.8)
  }
}

/** Small pale bits off the bags, half of them with a dark underside, or they would vanish on the ground. Most fly away from the wall. */
function drawSpray(ctx: Ctx, age: number, random: Random): void {
  const { count, time, colors, ahead, up, gravity, lasts: seconds } = look.spray
  for (let i = 0; i < count; i++) {
    const lasts = time * some(seconds, random(i + 210))
    if (age > lasts) continue
    const size = 1.8 + 1.5 * random(i + 230)
    const spot = looseAt(age, -7, -8 - 4 * random(i + 240), some(ahead, random(i + 220)), -some(up, random(i + 250)), -size / 2, 0, gravity)
    const now = size * (1 - ease(age / lasts, 0.6, 1) * 0.7)
    if (i % 2) box(ctx, colors[2], spot.x - now / 2, spot.y - now / 2 + 0.8, now, now)
    box(ctx, colors[i % 3 ? 0 : 1], spot.x - now / 2, spot.y - now / 2, now, now * 0.75)
  }
}

/** Lumps of dirt with a lit top and long splinters: up high, turning, and down on both sides. */
function lumpLayers(blast: Blast, random: Random): Layer[] {
  const { age, y, size: scale, groundY } = blast
  const { count, size, splinters, speed, colors, ahead, up, gravity, lasts: seconds } = look.lumps
  return Array.from({ length: count + splinters }, (_, i) => i).flatMap((i) => {
    const lasts = some(seconds, random(i + 160))
    if (age >= lasts) return []
    const isLump = i < count
    const w = isLump ? size * (0.75 + 0.5 * random(i + 101)) : 8 + 4 * random(i + 101)
    const h = isLump ? w * 0.72 : 3
    const isAhead = i % 3 !== 1
    const side = (isAhead ? 1 : -1) * some(ahead, random(i + 140)) * speed
    const ground = (random(i + 190) - 0.5) * 20
    return [{
      y: age < 0.6 && isAhead ? groundY + BEHIND + 2 : y + ground * scale,
      draw: (ctx: Ctx) => faded(ctx, (lasts - age) * 3, () => around(ctx, blast, () => {
        const spot = looseAt(age, side * 0.05, ground - 4, side, -some(up, random(i + 120)) * speed, ground - h / 2, (i % 2 ? 1 : -1) * PI * (1 + (i % 3)), gravity)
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
      })),
    }]
  })
}

function dirtLayers(blast: Blast, random: Random): Layer[] {
  const { age, y, size, groundY, wall } = blast
  const { dirt, cloth } = look
  return Array.from({ length: dirt.count + (wall?.torn ? cloth.count : 0) }, (_, i) => i).flatMap((i) => {
    const lasts = some(dirt.lasts, random(i + 60))
    if (age >= lasts) return []
    const isCloth = i >= dirt.count
    const w = (isCloth ? 2.2 : 2.8) + random(i) * (isCloth ? 2.4 : 3.6)
    const h = isCloth ? w * 0.62 : w
    const side = (i % 2 ? 1 : -1) * some(dirt.ahead, random(i + 40)) * dirt.speed - (isCloth ? cloth.out : 0)
    const ground = (random(i + 90) - 0.4) * 14
    return [{
      y: !isCloth && age < 0.45 ? groundY + BEHIND + 1 : y + ground * size,
      draw: (ctx: Ctx) => faded(ctx, (lasts - age) * 3, () => around(ctx, blast, () => {
        const spot = looseAt(age, side * 0.03, ground - 3, side, -some(dirt.up, random(i + 20)) * dirt.speed, ground - h / 2, (i % 2 ? 1 : -1) * PI * (2 + (i % 3)), dirt.gravity)
        turnedBox(ctx, isCloth ? cloth.colors[i % 4] : dirt.colors[i % 2], spot.x, spot.y, spot.angle, w, h)
      })),
    }]
  })
}

/** Planks that shoot straight up. The tail follows the tip, and there is ground to see between them. */
function columnLayers(blast: Blast, random: Random): Layer[] {
  const { count, high, time, wide, colors, tips } = look.column
  return Array.from({ length: count }, (_, i) => i).flatMap((i) => {
    const k = (blast.age - 0.018 * (i % 3)) / (time * (0.8 + 0.3 * random(i + 300)))
    if (k <= 0 || k >= 1) return []
    const out = ((i + 0.5) / count) * 2 - 1
    const angle = out * wide + (random(i + 320) - 0.5) * 0.1
    const far = high * (1 - 0.42 * out * out) * (0.72 + 0.28 * random(i + 340))
    const tip = far * (1 - (1 - Math.min(1, k / 0.55)) ** 2.6)
    const long = Math.max(3, tip * (1 - ease(k, 0.08, 0.62) * 0.68))
    const w = (2.8 + 2.3 * random(i + 360)) * (1 - ease(k, 0.6, 1) * 0.75)
    const falls = far * 0.62 * Math.max(0, (k - 0.4) / 0.6) ** 2
    const at = (d: number) => [2 + out * 10 + Math.sin(angle) * d + out * 8 * k, -2 - Math.cos(angle) * d + falls, angle] as const
    const lit = Math.min(long, 7)
    return [{
      y: blast.y + (i % 3 ? 0.6 : -9) * blast.size,
      draw: (ctx: Ctx) => around(ctx, blast, () => {
        turnedBox(ctx, colors[i % 3], ...at(tip - long / 2), w, long)
        turnedBox(ctx, tips[i % 2 ? 0 : 1], ...at(tip - lit * 0.42), w * 0.9, lit * 0.84)
      }),
    }]
  })
}

/** The lumps on top of the column. */
function crownLayers(blast: Blast, random: Random): Layer[] {
  const { crown: { count, ahead, high, size, lasts: seconds, gravity }, column, ring } = look
  const { age, y, size: scale } = blast
  return Array.from({ length: count }, (_, i) => i).flatMap((i) => {
    const lasts = some(seconds, random(i + 420))
    if (age >= lasts) return []
    const side = (i % 2 ? 1 : -1) * some(ahead, random(i + 380))
    const up = Math.sqrt(2 * gravity * column.high * some(high, random(i + 390)))
    const w = some(size, random(i + 400))
    const h = w * 0.75
    const ground = (random(i + 410) - 0.45) * 18
    return [{
      y: y + (age < 0.5 ? 0.7 : ground) * scale,
      draw: (ctx: Ctx) => faded(ctx, (lasts - age) * 3, () => around(ctx, blast, () => {
        const spot = looseAt(age, 0, ground - 3, side, -up, ground - h / 2, (i % 2 ? 1 : -1) * PI * (1 + (i % 2)), gravity)
        ctx.translate(spot.x, spot.y)
        ctx.rotate(spot.angle)
        box(ctx, ring.inks[i % 3], -w / 2, -h / 2, w, h)
        box(ctx, ring.lit, -w / 2, -h / 2, w, h * 0.34)
      })),
    }]
  })
}

/** Low blocks that run out along the ground. They pile up at the bags instead of going through. */
function ringLayers(blast: Blast, cover: CoverDef, random: Random): Layer[] {
  const { count, reach, time, flat, rests, dust, sand, inks, lit } = look.ring
  const { x, y, age, way, size, groundY, wall } = blast
  return Array.from({ length: count }, (_, i) => i).flatMap((i) => {
    const angle = ((i + 0.6 * random(i + 500)) / count) * 2 * PI
    const [c, s] = [Math.cos(angle), Math.sin(angle) * flat]
    const far = look.reach * some(reach, random(i + 540))
    const lasts = time * (0.8 + 0.3 * random(i + 580))
    const k = Math.min(1, age / lasts)
    const isRunning = age < lasts
    const out = 6 + (far - 6) * (1 - (1 - k) ** 2.7)
    const down = s * out
    let ahead = c * out
    let up = (3 + 4 * random(i + 620)) * Math.sin(PI * k)
    const across = y - groundY + down * size
    const past = wall ? (x + ahead * size * way - (wall.x - across * cover.slant)) * way : Infinity
    const isStopped = past < look.through.stops && across < cover.look.near + 1 && across > cover.look.top - 7
    if (isStopped) {
      const over = (look.through.stops - past) / size
      up += over * 0.5 * (1 - k)
      ahead += over
    }
    // Some of the dirt lies there for a while.
    if (!isRunning && (i % 3 !== 1 || isStopped || age >= lasts + rests)) return []
    const big = (4.6 + 3 * random(i + 660)) * (1 - 0.55 * ease(k, 0.45, 1))
    const high = big * (isRunning ? 0.95 - 0.25 * k : 1)
    const [dark, top] = i % 3 === 0 ? sand : [isRunning ? inks[i % 3] : inks[1], lit]
    return [{
      y: y + down * size + (isStopped ? 10 : 0),
      draw: (ctx: Ctx) => faded(ctx, isRunning ? 1 : (lasts + rests - age) * 2, () => around(ctx, blast, () => {
        if (isRunning && !isStopped) {
          const back = Math.min(out * 0.42, 13) * (1 - ease(k, 0.55, 1))
          const [bx, by] = [ahead - c * back * 0.55, down - s * back * 0.55]
          box(ctx, dust, bx - (3 + Math.abs(c) * back) * 0.6, by - 2.4 * (1 - k), 6 + Math.abs(c) * back * 1.2, 2.8 * (1 - k * 0.6))
        }
        box(ctx, dark, ahead - big / 2, down - up - high, big, high)
        box(ctx, top, ahead - big / 2, down - up - high, big, high * 0.42)
      })),
    }]
  })
}

/** What gets through the gaps: sand out of the other side of the bags, only next to the blast. */
function throughLayers({ y, age, way, size, groundY }: Blast, wall: NonNullable<Blast['wall']>, cover: CoverDef, random: Random): Layer[] {
  const { count, from, far, time, colors } = look.through
  return Array.from({ length: count }, (_, i) => i).flatMap((i) => {
    const k = (age - 0.02) / some(time, random(i + 710))
    if (k <= 0 || k >= 1) return []
    const across = Math.min(cover.look.near + 3.5, Math.max(cover.look.top, y - groundY + (18 - 26 * random(i + 700)) * size))
    const x = wall.x - across * cover.slant - (from + far * size * (1 - (1 - k) ** 2)) * way
    const big = (4.4 - 2 * random(i + 720)) * (1 - 0.7 * k) * size
    const top = groundY + across - 8 * random(i + 730) * (1 - k) * size - big
    return [{
      y: groundY + across + 12,
      draw: (ctx: Ctx) => {
        box(ctx, colors[0], x - big / 2, top + 0.9, big, big)
        box(ctx, colors[1], x - big / 2, top, big, big * 0.8)
      },
    }]
  })
}

/** Around the middle: where each block sits, as shares of the size. */
const SPIKES = [[-1.1, -0.42], [1.1, -0.5], [-0.95, 0.42], [1, 0.36], [-0.42, -1.12], [0.5, -1.02]] as const
/** The flame: color, left, top, wide and high. */
const FLAME = [[0, -0.95, -0.7, 1.9, 1.28], [1, -1.34, -0.1, 1.5, 0.42], [1, 0, -0.46, 1.3, 0.44], [1, -0.62, -1.02, 0.56, 1.2], [1, 0.12, -1.24, 0.5, 1.3], [1, -0.72, -0.56, 1.44, 1.1], [2, -0.56, -0.4, 1.12, 0.8]] as const

/** Straight blocks, full size on its first two frames and then gone. */
function drawFlare(ctx: Ctx, age: number): void {
  const { size, time, steps, outer, colors } = look.flare
  const z = size * steps.find(([until]) => age < time * until)![1]
  const middle = -z * 0.5
  SPIKES.forEach(([a, b], i) => {
    const e = z * (i > 3 ? 0.34 : 0.4)
    box(ctx, outer[i % 2], a * z - e / 2, middle + b * z - e / 2, e, e)
  })
  for (const [color, left, top, wide, high] of FLAME) box(ctx, colors[color], z * left, middle + z * top, z * wide, z * high)
}

/** A tear is three stepped dark blocks with torn pale cloth along one edge. Out of some, sand runs down the ends of the bags onto a small pile. */
function ripLayers({ age, groundY, key, way: side }: Blast, { x: middle, row }: NonNullable<Blast['wall']>, [off, out, high, runs]: (typeof look.rips)[number], cover: CoverDef, alpha: number): Layer[] {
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
