import { droppedGun as look, sling } from '../data/effects.ts'

// Guns that fall in one piece. Matches dropWhole() and moveWhole() in docs/animation-reference.html.

interface Point {
  x: number
  y: number
}

/** One block of a gun as it was held: its middle, size and turn. */
export interface GunPiece extends Point {
  angle: number
  w: number
  h: number
  color: string
  /** A strap: the gun never rests on it, and it drops flat once the gun is down. */
  soft?: boolean
}

/** Speeds are in figure units. */
export interface GunDrop {
  /** Sizes in figure units, places in map pixels. */
  pieces: GunPiece[]
  groundY: number
  /** Screen pixels per figure unit. */
  scale: number
  vx: number
  vy: number
  spin: number
  /** Seconds it lies there, then seconds it takes to fade. */
  stay: number
  fade: number
}

interface Gun extends Omit<GunDrop, 'pieces'>, Point {
  angle: number
  /** Blocks and their corners, measured from the middle of its weight. */
  pieces: GunPiece[]
  corners: Point[]
  /** Every turn it can lie at. */
  rests: number[]
  /** How far its straps have dropped flat, from 0 to 1. */
  slack: number
  age: number
}

/** Holds at most this many. The oldest is taken away first. */
export function createDroppedGuns(limit: number = look.limit) {
  let guns: Gun[] = []

  function add({ pieces, ...drop }: GunDrop): void {
    const sized = pieces.map((piece) => ({ ...piece, w: piece.w * drop.scale, h: piece.h * drop.scale }))
    const weight = sized.reduce((sum, { w, h }) => sum + w * h, 0)
    if (weight === 0) return
    const x = sized.reduce((sum, piece) => sum + piece.x * piece.w * piece.h, 0) / weight
    const y = sized.reduce((sum, piece) => sum + piece.y * piece.w * piece.h, 0) / weight
    const centered = sized.map((piece) => ({ ...piece, x: piece.x - x, y: piece.y - y }))
    const corners = centered.filter(({ soft }) => !soft).flatMap(cornersOf)
    guns.push({
      ...drop, x, y, angle: 0, vx: drop.vx * drop.scale, vy: drop.vy * drop.scale,
      pieces: centered, corners, rests: restsOf(corners, look.slack * drop.scale), slack: 0, age: 0,
    })
    if (guns.length > limit) guns.shift()
  }

  /** Throws a gun that lies there up again, away from a blast. */
  function fling(near: number, groundY: number, reach: number, { vx, vy, spin }: Pick<GunDrop, 'vx' | 'vy' | 'spin'>): void {
    const gun = guns.findLast((one) => one.groundY === groundY && Math.abs(one.x - near) <= reach)
    if (gun) Object.assign(gun, { vx: vx * gun.scale, vy: vy * gun.scale, spin })
  }

  function step(dt: number): void {
    for (const gun of guns) move(gun, dt)
    guns = guns.filter(({ age, stay, fade }) => age < stay + fade)
  }

  /** Every gun, with its place in the order of drawing. Over says how far down the screen the pieces lying around a spot go. */
  const layers = (over: (x: number, groundY: number, reach: number) => number) =>
    guns.map((gun) => ({
      y: over(gun.x, gun.groundY, look.cover * gun.scale),
      draw: (ctx: CanvasRenderingContext2D) => drawGun(ctx, gun),
    }))

  return { add, fling, step, layers, all: (): readonly Readonly<Gun>[] => guns }
}

const turned = ({ x, y }: Point, angle: number): Point =>
  ({ x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) })

const cornersOf = (piece: GunPiece): Point[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const { x, y } = turned({ x: (a * piece.w) / 2, y: (b * piece.h) / 2 }, piece.angle)
    return { x: x + piece.x, y: y + piece.y }
  })

/**
 * Every turn at which a gun lies still: on two corners far enough apart, with its weight between
 * them, and low, so it never stands on end.
 */
export function restsOf(corners: readonly Point[], slack: number): number[] {
  const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  const longest = Math.max(...corners.flatMap((a) => corners.map((b) => apart(a, b))))
  const rests: { angle: number; tall: number }[] = []
  corners.forEach((a, index) => {
    for (const b of corners.slice(index + 1)) {
      if (apart(a, b) < longest * look.footing) continue
      for (const side of [0, Math.PI]) {
        const angle = side - Math.atan2(b.y - a.y, b.x - a.x)
        const left = turned(a, angle)
        const right = turned(b, angle)
        if (left.x * right.x >= 0) continue
        const heights = corners.map((corner) => turned(corner, angle).y)
        if (heights.every((y) => y < left.y + slack)) rests.push({ angle, tall: left.y - Math.min(...heights) })
      }
    }
  })
  const lowest = Math.min(...rests.map(({ tall }) => tall))
  return rests.filter(({ tall }) => tall <= lowest * look.lowEnough).map(({ angle }) => angle)
}

/** The shortest turn from one angle to another. */
function between(from: number, to: number): number {
  const full = Math.PI * 2
  const off = (((to - from) % full) + full) % full
  return off > Math.PI ? off - full : off
}

/** Runs once per rules step, so the bounce matches the animation page. */
function move(gun: Gun, dt: number): void {
  gun.age += dt
  gun.vy += look.gravity * gun.scale * dt
  gun.x += gun.vx * dt
  gun.y += gun.vy * dt
  gun.angle += gun.spin * dt
  const lowest = () => Math.max(...gun.corners.map((corner) => turned(corner, gun.angle).y))
  if (gun.y + lowest() <= gun.groundY) return
  if (gun.vy > look.bounceAbove * gun.scale) {
    gun.vy *= -look.bounce.up
    gun.vx *= look.bounce.along
    gun.spin *= look.bounce.spin
  } else {
    gun.vy = 0
    gun.vx *= look.slide
    gun.spin = 0
    const [off = 0] = gun.rests.map((rest) => between(gun.angle, rest)).sort((a, b) => Math.abs(a) - Math.abs(b))
    gun.angle += off * (1 - look.settle ** dt)
    gun.slack = Math.min(1, gun.slack + dt / sling.slackTime)
  }
  gun.y = gun.groundY - lowest()
}

/** Where one of its blocks is now. */
function placeOf({ x, y, angle, slack, groundY, scale }: Gun, piece: GunPiece): Point & { angle: number } {
  const spot = turned(piece, angle)
  const at = { x: x + spot.x, y: y + spot.y, angle: angle + piece.angle }
  if (!piece.soft) return at
  const mix = (from: number, to: number) => from + (to - from) * slack
  const flat = Math.PI * Math.round(at.angle / Math.PI - 0.5) + Math.PI / 2
  const ground = groundY - sling.lies * scale
  return { x: at.x, y: mix(Math.min(at.y, ground), ground), angle: mix(at.angle, flat) }
}

function drawGun(ctx: CanvasRenderingContext2D, gun: Gun): void {
  const { pieces, age, stay, fade } = gun
  ctx.save()
  ctx.globalAlpha = Math.min(1, (stay + fade - age) / fade)
  for (const piece of pieces) {
    const { x, y, angle } = placeOf(gun, piece)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.fillStyle = piece.color
    ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h)
    ctx.restore()
  }
  ctx.restore()
}
