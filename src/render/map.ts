import { laneArea } from '../data/bar.ts'
import type { MapDef } from '../data/types.ts'
import { VIEW_HEIGHT, VIEW_WIDTH } from './view.ts'

/** Draws the battlefield. Call with the camera offset applied. */
export function drawMap(ctx: CanvasRenderingContext2D, map: MapDef): void {
  const { colors } = map
  ctx.fillStyle = colors.sky
  ctx.fillRect(0, 0, map.width, map.horizonY)
  ctx.fillStyle = colors.ground
  ctx.fillRect(0, map.horizonY, map.width, map.bottomY - map.horizonY)
}

/**
 * Which lane is at a height on the view, if any. Together the lanes cover the whole ground and everyone on it.
 * The current lane, if given, keeps the mouse a little past its border.
 */
export function laneAt(map: MapDef, y: number, current?: number): number | undefined {
  if (y < map.horizonY - laneArea.aboveHorizon || y >= map.bottomY) return undefined
  const distances = map.lanes.map(({ groundY }, index) => {
    // Moving a border by some pixels changes the difference between two distances by twice that.
    const give = index === current ? laneArea.give * 2 : 0
    return Math.abs(groundY - laneArea.rise - y) - give
  })
  return distances.indexOf(Math.min(...distances))
}

/** Fills the space kept for the unit bar. It stays put when the camera moves. */
export function drawBarSpace(ctx: CanvasRenderingContext2D, map: MapDef): void {
  ctx.fillStyle = map.colors.bar
  ctx.fillRect(0, map.bottomY, VIEW_WIDTH, VIEW_HEIGHT - map.bottomY)
}
