import type { Spot, TeamLook } from '../../data/teamLook.ts'
import { ease } from '../random.ts'
import { apart, mix, mixSpot } from './joints.ts'

// The ammo belt, as a band from the can up to the weapon. Matches rope() and hang() in docs/animation-reference.html at game size.

export interface BeltAt {
  /** The mouth of the can, and the leading end in a hand or in the weapon. */
  mouth: Spot
  end: Spot
  /** How it hangs: in one drape from a helper's can, up out of a can at a wall, or straight up beside the weapon. */
  hangs: 'low' | 'high' | 'up' | 'straight'
  /** How far it has settled into the weapon, from 0 to 1. */
  seated: number
  /** Rounds that have gone through the weapon. In the middle of a shot it is part of one. */
  fired: number
  sway: number
  alpha: number
}

const PIECES = 32
/** It lies this high on the ground, and the mouth of a can is this wide to each side. */
const LIES = -4
const MOUTH = 15

/** The two points that pull a drape into shape. */
function pulls({ mouth: [x, y], end: [endX, endY], hangs, seated }: BeltAt): readonly [Spot, Spot] {
  if (hangs === 'up') {
    const high = Math.max(8, (y - endY) * 0.55)
    return [[x, y - high], [endX, endY + high]]
  }
  const wide = Math.min(1, apart([x, y], [endX, endY]) / 40)
  const held: [Spot, Spot] = [[x, y - 18 * wide], [endX - 14 * wide, Math.min(LIES, endY + 14 * wide)]]
  const fed: [Spot, Spot] = hangs === 'low' ? [[x + 14, y - 24], [endX, -1]] : [[x + 8, y - 30], [endX, endY + 52]]
  return [mixSpot(held[0], fed[0], seated), mixSpot(held[1], fed[1], seated)]
}

/** Where the belt runs, from the can to its leading end, leaving out what has already been fired. */
export function beltPath({ belt }: TeamLook, at: BeltAt, rounds: number): { points: Spot[]; left: number } {
  const { mouth, end, hangs, sway } = at
  const drapes = hangs !== 'straight'
  const [a, b] = drapes ? pulls(at) : [[mouth[0], end[1] + (mouth[1] - end[1]) * 0.45] as const, end]
  const points = Array.from({ length: PIECES + 1 }, (_, i): Spot => {
    const k = i / PIECES
    const w = 1 - k
    const swing = sway * Math.sin(Math.PI * k)
    if (!drapes) return [w * w * mouth[0] + 2 * w * k * a[0] + k * k * end[0] + 0.6 * swing, w * w * mouth[1] + 2 * w * k * a[1] + k * k * end[1]]
    const along = (n: 0 | 1) => w ** 3 * mouth[n] + 3 * w * w * k * a[n] + 3 * w * k * k * b[n] + k ** 3 * end[n]
    return [along(0), Math.min(LIES, along(1) + swing)]
  })
  const left = Math.max(0, (rounds - at.fired) * belt.perRound)
  const far = lengths(points)
  const long = far[PIECES]
  if (!drapes || left >= long) return { points, left }
  // Once the last of it has left the can, its loose end drops to the ground.
  const fall = ease(long - left, 0, 22)
  return {
    left,
    points: points.map(([x, y], i) => {
      const loose = Math.min(1, (long - far[i]) / (left || 1))
      return [x, mix(y, LIES, fall * loose * loose * ease(Math.abs(x - mouth[0]), 15, 30))]
    }),
  }
}

function lengths(points: readonly Spot[]): number[] {
  let sum = 0
  return points.map((point, i) => (sum += i === 0 ? 0 : apart(points[i - 1], point)))
}

/** Rounds is how many a full belt holds. */
export function drawBelt(ctx: CanvasRenderingContext2D, look: TeamLook, at: BeltAt, rounds: number): void {
  const { points, left } = beltPath(look, at, rounds)
  const { color, wide, tracer, every, perRound } = look.belt
  const far = lengths(points)
  const long = far[far.length - 1]
  if (left < 0.5 || long < 0.5 || at.alpha <= 0) return
  const drapes = at.hangs !== 'straight'
  // Inside the can it is out of sight.
  const isInside = ([x, y]: Spot) => (!drapes || Math.abs(x - at.mouth[0]) <= MOUTH) && y > at.mouth[1] + 0.5
  ctx.save()
  ctx.globalAlpha *= at.alpha
  ctx.strokeStyle = color
  ctx.lineWidth = wide
  ctx.lineJoin = 'round'
  ctx.beginPath()
  let isDown = false
  points.forEach((point, i) => {
    const shows = far[i] >= long - left && !isInside(point)
    if (shows) isDown ? ctx.lineTo(...point) : ctx.moveTo(...point)
    isDown = shows
  })
  ctx.stroke()
  ctx.fillStyle = tracer
  for (let round = Math.ceil((at.fired - 0.5) / every) * every; round < rounds; round += every) {
    const back = (round + 0.5 - at.fired) * perRound
    if (back > long) break
    if (back < 0) continue
    const next = Math.max(1, far.findIndex((sum) => sum >= long - back))
    const [from, to] = [points[next - 1], points[next]]
    const [x, y] = mixSpot(from, to, (long - back - far[next - 1]) / (far[next] - far[next - 1] || 1))
    if (isInside([x, y])) continue
    ctx.save()
    ctx.translate(x, y)
    if (drapes) ctx.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]) + Math.PI / 2)
    ctx.fillRect(-3.5, -1.8, 7, 3.6)
    ctx.restore()
  }
  ctx.restore()
}
