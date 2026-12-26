import { hitDebris as look, hitEntry, hitForces, type HitForce, type PieceColor } from '../data/hits.ts'
import { blend, fixedRandom } from './random.ts'

// What a round knocks out of a man: a short burst where it goes in, and pieces, crumbs and dust out of his back.
// Matches debris() and burst() under "Hits" in docs/animation-reference.html. A hit is one small record, and
// everything drawn is worked out from its age.

export interface NewHit {
  force: HitForce
  /** It hit his helmet, so the biggest piece is of that. */
  onHead: boolean
  /** Where the man stands on the map, and which way he faces. */
  x: number
  groundY: number
  direction: 1 | -1
  scale: number
  /** The middle of his body where the round lands, in figure units from there. */
  at: { x: number; y: number }
  colors: Readonly<Record<PieceColor, string>>
}

interface Shown extends NewHit {
  age: number
  /** Makes every hit a little different. */
  key: number
  /** Dust, from most to least sandy. */
  dust: readonly [string, string]
}

const LASTS = look.stay + look.fade
/** By now every piece lies still. */
const SETTLED = 3

/** A fixed pool. When it is full the oldest hits are reused. */
export function createHitDebris(limit: number = look.limit) {
  const hits: Shown[] = []
  let next = 0
  let key = 0

  function add(hit: NewHit): void {
    const { cloth } = hit.colors
    hits[next] = { ...hit, age: 0, key: (key = (key + 1) % 1000), dust: [blend(cloth, look.sand, look.pale.first), blend(cloth, look.sand, look.pale.other)] }
    next = (next + 1) % limit
  }

  function step(dt: number): void {
    for (const hit of hits) hit.age += dt
  }

  const shown = () => hits.filter(({ age }) => age < LASTS)

  /** What lies on the ground goes behind the man, and what still flies in front of him. */
  const layers = () => shown().flatMap((hit) => {
    const layer = (lies: boolean) => ({ y: hit.groundY + (lies ? -0.01 : 0.01), draw: (ctx: CanvasRenderingContext2D) => drawHit(ctx, hit, lies) })
    return hit.age > SETTLED ? [layer(true)] : [layer(true), layer(false)]
  })

  /** The lowest ground on the screen, from a line down, that anything near a spot belongs to. */
  const lowestNear = (x: number, groundY: number, reach: number): number =>
    Math.max(groundY, ...shown().filter((hit) => Math.abs(hit.x - x) < reach && hit.groundY - groundY < reach).map((hit) => hit.groundY))

  return { add, step, layers, lowestNear, count: () => shown().length }
}

function drawHit(ctx: CanvasRenderingContext2D, hit: Shown, lies: boolean): void {
  ctx.save()
  ctx.translate(hit.x, hit.groundY)
  ctx.scale(hit.scale * hit.direction, hit.scale)
  drawPieces(ctx, hit, lies)
  if (!lies) {
    drawCrumbs(ctx, hit)
    drawDust(ctx, hit)
    drawEntry(ctx, hit)
  }
  ctx.restore()
}

const mix = ([from, to]: readonly [number, number], share: number): number => from + (to - from) * share

/** Something that flies and bounces, in figure units. */
interface Flight {
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  spin: number
  floor: number
}

/** Seconds until it is this far down. */
const fallTime = (vy: number, down: number): number => (-vy + Math.sqrt(vy * vy + 2 * look.gravity * Math.max(0, down))) / look.gravity

/** Where a piece is after some time, and how far it has turned. Every bounce lands it flat. */
export function flightAt(age: number, { x: x0, y: y0, vx: vx0, vy: vy0, w, h, spin, floor }: Flight): { x: number; y: number; turn: number } {
  const lying = floor - h / 2
  let [x, y, vx, vy, start, turn] = [x0, y0, vx0, vy0, 0, 0]
  for (let bounce = 0; bounce <= look.bounces; bounce++) {
    const time = fallTime(vy, lying - y)
    // Long pieces turn over once more on the first bounce.
    const flat = Math.round(turn / Math.PI) * Math.PI + (bounce === 1 && w > h * 1.7 ? Math.sign(spin) * Math.PI : 0)
    const end = bounce === 0 ? turn + spin * time : flat
    if (age < start + time) {
      const now = age - start
      const angle = turn + (end - turn) * (now / time)
      const half = (Math.abs(Math.sin(angle)) * w + Math.abs(Math.cos(angle)) * h) / 2
      return { x: x + vx * now, y: Math.min(y + vy * now + (look.gravity / 2) * now * now, floor - half), turn: angle }
    }
    x += vx * time
    y = lying
    start += time
    turn = end
    vy = -(vy + look.gravity * time) * look.bounce
    vx *= look.keep
    if (vy > -45) {
      turn = Math.round(turn / Math.PI) * Math.PI
      break
    }
  }
  return { x: x + vx * 0.1 * (1 - Math.exp(-(age - start) / 0.1)), y: lying, turn }
}

function drawPieces(ctx: CanvasRenderingContext2D, { force, onHead, at, age, key, colors }: Shown, lies: boolean): void {
  const random = (n: number) => fixedRandom(key * 17 + n * 3.7)
  hitForces[force].pieces.forEach(({ w, h, color, back, up }, i) => {
    const flight: Flight = {
      w, h, x: at.x - look.behind - w / 3, y: Math.min(at.y + (random(i) - 0.5) * look.apart, -12), vx: -mix(back, random(i + 20)), vy: -mix(up, random(i + 40)),
      spin: -mix(look.spin, random(i + 60)), floor: (random(i + 80) - 0.35) * look.floor,
    }
    const isSmall = w * h <= look.small.area
    const fades = isSmall ? fallTime(flight.vy, flight.floor - h / 2 - flight.y) + look.small.rest : look.stay
    const solid = Math.min(1, 1 - (age - fades) / (isSmall ? look.small.fade : look.fade))
    if (solid <= 0) return
    const { x, y, turn } = flightAt(age, flight)
    if ((Math.abs(y - (flight.floor - h / 2)) < 0.5 && age > 0.25) !== lies) return
    ctx.save()
    ctx.globalAlpha *= solid
    ctx.translate(x, y)
    ctx.rotate(turn)
    ctx.fillStyle = age < look.glows ? hitEntry.inner : colors[onHead && i === 0 ? 'gear' : color]
    ctx.fillRect(-w / 2, -h / 2, w, h)
    ctx.restore()
  })
}

/** Tiny bits: most of them out of his back, and now and then a white one out of the front. */
function drawCrumbs(ctx: CanvasRenderingContext2D, { force, at, age, key, colors }: Shown): void {
  const { count, size, time } = hitForces[force].crumbs
  if (age >= time) return
  const random = (n: number) => fixedRandom(key * 17 + n * 3.7)
  ctx.save()
  ctx.globalAlpha *= Math.min(1, (time - age) * 8)
  for (let i = 0; i < count; i++) {
    const isFront = i % 4 === 3
    const vx = isFront ? 90 + 110 * random(i + 100) : -(180 + 320 * random(i + 100))
    const vy = -(60 + 330 * random(i + 120))
    const wide = size * (0.8 + 0.5 * random(i + 140))
    ctx.fillStyle = isFront ? hitEntry.inner : colors[i % 2 ? 'gear' : 'cloth']
    ctx.fillRect(at.x + (isFront ? 24 : -24) + vx * age - wide / 2, Math.min(-wide, at.y + vy * age + (look.gravity / 2) * age * age - wide / 2), wide, wide)
  }
  ctx.restore()
}

/** Flat blocks that shoot out along the bullet's way, slow down and shrink. */
function drawDust(ctx: CanvasRenderingContext2D, { force, at, age, key, dust }: Shown): void {
  const { count, size, time } = hitForces[force].dust
  if (age >= time) return
  const share = age / time
  for (let i = 0; i < count; i++) {
    const far = (26 + (((i + 1) / count) * 95 * size) / 15) * (1 - (1 - share) ** 3)
    const wide = size * (1.15 - (0.5 * i) / count) * (1 - share * share * 0.75)
    ctx.fillStyle = i % 3 === 1 ? hitEntry.inner : dust[i % 3 ? 1 : 0]
    ctx.fillRect(at.x - 26 - far - wide * 0.8, at.y + (i % 2 ? 1 : -1) * far * 0.17 * (0.4 + fixedRandom(key * 17 + (i + 160) * 3.7)) - wide / 2, wide * 1.6, wide)
  }
}

/** A long bar on the bullet's way, with a square on its corner. */
function drawEntry(ctx: CanvasRenderingContext2D, { force, at, age }: Shown): void {
  if (age >= hitEntry.time) return
  const size = hitForces[force].entry * (age < hitEntry.big ? 1 : hitEntry.small)
  ctx.save()
  ctx.translate(at.x + hitEntry.ahead, at.y)
  ctx.fillStyle = hitEntry.outer
  ctx.fillRect(-size * 0.15, -size * 0.16, size * 1.35, size * 0.32)
  ctx.rotate(Math.PI / 4)
  ctx.fillRect(-size * 0.42, -size * 0.42, size * 0.84, size * 0.84)
  ctx.fillStyle = hitEntry.inner
  ctx.fillRect(-size * 0.27, -size * 0.27, size * 0.54, size * 0.54)
  ctx.restore()
}
