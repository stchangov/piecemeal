import { laneArrow } from '../data/bar.ts'
import type { CoverDef, MapDef } from '../data/types.ts'

/** Thin line left between blocks. */
const SEAM = 0.4

/** One row of a wall, seen from above and a little from the near side. */
interface Row {
  /** Its middle along the lane, and its bottom edge down the screen. */
  x: number
  bottom: number
  /** Which row it is, from the top of the screen. */
  index: number
}

function rowsOf({ length, slant, look }: CoverDef, x: number, groundY: number): Row[] {
  const depth = length / look.rows
  return Array.from({ length: look.rows }, (_, index) => {
    const bottom = depth * (index + 1) - length / 2
    return { x: x - (bottom - depth / 2) * slant, bottom: groundY + bottom, index }
  })
}

/** The rows of every wall in a lane, each with its place in the order from the top of the screen to the bottom. */
export function wallRows({ lanes, cover }: MapDef, lane: number): { y: number; draw: (ctx: CanvasRenderingContext2D) => void }[] {
  const { groundY, walls } = lanes[lane]
  const depth = cover.length / cover.look.rows
  return walls.flatMap((x) =>
    rowsOf(cover, x, groundY).map((row) => ({ y: row.bottom - depth / 2, draw: (ctx) => drawRow(ctx, cover, depth, row) })),
  )
}

function drawRow(ctx: CanvasRenderingContext2D, { width, height, look }: CoverDef, depth: number, { x, bottom, index }: Row): void {
  const left = x - width / 2
  const top = bottom - height - depth
  /** Two blocks side by side. Every other row they meet in a different place. */
  const pair = (y: number, tall: number, swap: boolean, [first, second]: readonly [string, string]) => {
    const cut = width * (swap ? 1 - look.split : look.split)
    ctx.fillStyle = first
    ctx.fillRect(left, y, cut - SEAM, tall)
    ctx.fillStyle = second
    ctx.fillRect(left + cut + SEAM, y, width - cut - SEAM, tall)
  }
  const odd = index % 2 === 1
  ctx.fillStyle = look.seam
  ctx.fillRect(left, top - SEAM, width, height + depth + SEAM)
  pair(top, depth - SEAM * 1.5, odd, odd ? [look.top[1], look.top[0]] : look.top)
  // Only the near end shows its side, two blocks high.
  if (index < look.rows - 1) return
  for (const layer of [0, 1]) pair(bottom - height + (layer * height) / 2, height / 2 - 0.7, layer === 1, look.side)
}

/** A soft tint on the wall a picked squad would head for. */
export function markWall(ctx: CanvasRenderingContext2D, { lanes, cover }: MapDef, lane: number, x: number): void {
  const { width, height, length, look } = cover
  const depth = length / look.rows
  ctx.save()
  ctx.globalAlpha = laneArrow.wallMark
  ctx.fillStyle = laneArrow.color
  ctx.shadowColor = laneArrow.color
  ctx.shadowBlur = laneArrow.glow * Math.abs(ctx.getTransform().a)
  ctx.beginPath()
  const rows = rowsOf(cover, x, lanes[lane].groundY)
  for (const row of rows) {
    // The near end shows its side too.
    const tall = row.index === rows.length - 1 ? depth + height : depth
    ctx.rect(row.x - width / 2, row.bottom - height - depth, width, tall)
  }
  ctx.fill()
  ctx.restore()
}
