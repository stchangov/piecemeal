import { debris } from '../data/effects.ts'

/** Pieces that fly, bounce and come to rest. Positions are map pixels. */
interface Piece {
  alive: boolean
  groundY: number
  /** Screen pixels per figure unit. Speeds and gravity shrink with the soldier. */
  scale: number
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  w: number
  h: number
  color: string
  /** Seconds it still glows. */
  hot: number
  age: number
  stay: number
  fade: number
}

/** Sizes and speeds are in figure units. */
export interface NewPiece {
  groundY: number
  scale: number
  x: number
  y: number
  vx: number
  vy: number
  angle?: number
  spin?: number
  w: number
  h: number
  color: string
  hot?: number
  stay?: number
  fade?: number
}

/** A fixed pool. When it is full the oldest pieces are reused. */
export function createDebris(limit: number = debris.limit) {
  const pieces: Piece[] = []
  let next = 0

  function add(piece: NewPiece): void {
    const { scale } = piece
    const slot = (pieces[next] ??= {} as Piece)
    next = (next + 1) % limit
    Object.assign(slot, {
      angle: 0, spin: 0, hot: 0, stay: debris.stay, fade: debris.fade,
      ...piece,
      alive: true, age: 0,
      vx: piece.vx * scale, vy: piece.vy * scale, w: piece.w * scale, h: piece.h * scale,
    })
  }

  function step(dt: number): void {
    for (const piece of pieces) {
      if (!piece.alive) continue
      piece.age += dt
      piece.hot -= dt
      if (piece.age > piece.stay + piece.fade) piece.alive = false
      else move(piece, dt)
    }
  }

  /** Every piece there is, each with the ground it belongs to for the order of drawing. */
  const layers = () =>
    pieces.filter((piece) => piece.alive).map((piece) => ({ y: piece.groundY, draw: (ctx: CanvasRenderingContext2D) => drawPiece(ctx, piece) }))

  /** The lowest ground on the screen, from a line down, that any piece near a spot belongs to. */
  function lowestNear(x: number, groundY: number, reach: number): number {
    let lowest = groundY
    for (const piece of pieces) {
      if (piece.alive && Math.abs(piece.x - x) < reach && piece.groundY - groundY < reach) lowest = Math.max(lowest, piece.groundY)
    }
    return lowest
  }

  return { add, step, layers, lowestNear, count: () => pieces.filter((piece) => piece.alive).length }
}

function drawPiece(ctx: CanvasRenderingContext2D, piece: Piece): void {
  const [bright, warm] = debris.hotColors
  const grow = 1 + Math.max(0, piece.hot) * 4
  ctx.save()
  ctx.globalAlpha = Math.min(1, (piece.stay + piece.fade - piece.age) / piece.fade)
  ctx.translate(piece.x, piece.y)
  ctx.rotate(piece.angle)
  ctx.scale(grow, grow)
  ctx.fillStyle = piece.hot > 0.08 ? bright : piece.hot > 0 ? warm : piece.color
  ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h)
  ctx.restore()
}

/** Runs once per rules step, so the bounce matches the animation page. */
function move(piece: Piece, dt: number): void {
  piece.vy += debris.gravity * piece.scale * dt
  piece.x += piece.vx * dt
  piece.y += piece.vy * dt
  piece.angle += piece.spin * dt

  const halfHeight = (Math.abs(Math.sin(piece.angle)) * piece.w + Math.abs(Math.cos(piece.angle)) * piece.h) / 2
  if (piece.y <= piece.groundY - halfHeight) return
  piece.y = piece.groundY - halfHeight
  if (piece.vy > 80 * piece.scale) {
    piece.vy *= -0.62
    piece.vx *= 0.8
    piece.spin *= 0.8
  } else {
    piece.vy = 0
    piece.vx *= 0.85
    piece.spin = 0
    piece.angle += (flatAngle(piece) - piece.angle) * 0.16
  }
}

/** The nearest angle at which a piece lies flat on its long side. */
function flatAngle({ angle, w, h }: Piece): number {
  const half = Math.PI / 2
  if (h > w * 1.5) return Math.round(angle / Math.PI - 0.5) * Math.PI + half
  if (w > h * 1.5) return Math.round(angle / Math.PI) * Math.PI
  return Math.round(angle / half) * half
}
