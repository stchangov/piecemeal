import { flightLook, type GrenadeBlock } from '../data/blast.ts'

/** Draws some of a grenade's blocks around a spot in figure units. */
export function drawGrenade(ctx: CanvasRenderingContext2D, blocks: readonly GrenadeBlock[], x: number, y: number, angle: number, size = 1, offset = { x: 0, y: 0 }): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(flightLook.size * size, flightLook.size * size)
  for (const [left, top, w, h, color] of blocks) {
    ctx.fillStyle = color
    ctx.fillRect(left + offset.x, top + offset.y, w, h)
  }
  ctx.restore()
}
