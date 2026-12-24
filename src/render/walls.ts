import { laneArrow } from '../data/bar.ts'
import { wallBase } from '../data/rules.ts'
import type { CoverDef, MapDef } from '../data/types.ts'

/** Draws the cover of one lane. Call after its soldiers, who stand behind it. */
export function drawWalls(ctx: CanvasRenderingContext2D, { lanes, cover }: MapDef, lane: number): void {
  const { groundY, walls } = lanes[lane]
  for (const x of walls) drawWall(ctx, cover, x - cover.width / 2, groundY + wallBase)
}

function drawWall(ctx: CanvasRenderingContext2D, { width, height, look }: CoverDef, left: number, base: number): void {
  const rowHeight = height / look.rows
  for (let row = 0; row < look.rows; row++) {
    const y = base - (row + 1) * rowHeight
    let block = 0
    // Every other row starts with half a block.
    for (let x = row % 2 ? -look.blockWidth / 2 : 0; x < width; x += look.blockWidth) {
      const from = Math.max(0, x)
      const to = Math.min(width, x + look.blockWidth)
      ctx.fillStyle = look.seam
      ctx.fillRect(left + from, y, to - from, rowHeight)
      ctx.fillStyle = look.colors[(row + block++) % look.colors.length]
      ctx.fillRect(left + from, y, to - from - 0.75, rowHeight - 0.75)
    }
  }
}

/** A soft tint on the wall a picked squad would head for. */
export function markWall(ctx: CanvasRenderingContext2D, { lanes, cover }: MapDef, lane: number, x: number): void {
  ctx.save()
  ctx.globalAlpha = laneArrow.wallMark
  ctx.fillStyle = laneArrow.color
  ctx.shadowColor = laneArrow.color
  ctx.shadowBlur = laneArrow.glow * Math.abs(ctx.getTransform().a)
  ctx.fillRect(x - cover.width / 2, lanes[lane].groundY + wallBase - cover.height, cover.width, cover.height)
  ctx.restore()
}
