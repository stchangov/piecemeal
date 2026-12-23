import type { MapDef } from '../data/types.ts'
import { VIEW_HEIGHT, VIEW_WIDTH } from './view.ts'

/** Draws the battlefield. Call with the camera offset applied. */
export function drawMap(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const { colors } = map
  ctx.fillStyle = colors.sky
  ctx.fillRect(0, 0, map.width, map.horizonY)
  ctx.fillStyle = colors.ground
  ctx.fillRect(0, map.horizonY, map.width, map.bottomY - map.horizonY)
  for (const lane of map.lanes) {
    // Soldiers stand a little inside the strip, not on its top edge.
    const top = lane.groundY - map.laneThickness / 2
    ctx.fillStyle = colors.lane
    ctx.fillRect(0, top, map.width, map.laneThickness)
    ctx.fillStyle = colors.laneEdge
    ctx.fillRect(0, top + map.laneThickness, map.width, 2)
  }
}

/** Fills the space kept for the unit bar. It stays put when the camera moves. */
export function drawBarSpace(ctx: CanvasRenderingContext2D, map: MapDef): void {
  ctx.fillStyle = map.colors.bar
  ctx.fillRect(0, map.bottomY, VIEW_WIDTH, VIEW_HEIGHT - map.bottomY)
}
