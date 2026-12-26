import { laneArrow } from '../data/bar.ts'
import type { MapDef } from '../data/types.ts'
import { firstWall, type Route } from '../game/walls.ts'
import type { World } from '../game/world.ts'
import { addHead } from './blockArrow.ts'

/** Where the tip goes for the player: up to the first wall, or past it if the squad would climb over. */
export function tipOf(world: World, lane: number, route?: Route): number | undefined {
  const wall = firstWall(world, lane, 1)
  if (route?.over) return route.over.x + laneArrow.tip.past
  return wall && wall.x - laneArrow.tip.before
}

/** A see-through arrow on the ground, showing where a picked squad would go. */
export function createLaneArrow() {
  /** The lane it is on, or was last on while it fades. */
  let lane = 0
  /** How visible it is, from 0 to 1. */
  let strength = 0
  /** Seconds into the pulse. It runs on whatever the mouse does. */
  let time = 0
  let full = false
  let tip: number | undefined

  /** Target is the lane to show it on, if any. It appears and switches at once, and only fades when there is none. Reach is where its tip should be. */
  function step(target: number | undefined, dt: number, isFull = false, reach?: number): void {
    time = (time + dt) % laneArrow.pulse.seconds
    if (target === undefined) strength = Math.max(0, strength - dt / laneArrow.fade)
    else {
      lane = target
      full = isFull
      tip = reach
      strength = 1
    }
  }

  /** How bright the pulse is now, from 1 down to 1 minus its depth. A full lane does not pulse. */
  function pulse(): number {
    if (full) return 1
    const { seconds, depth } = laneArrow.pulse
    return 1 - (depth * (1 - Math.cos((time / seconds) * Math.PI * 2))) / 2
  }

  function draw(ctx: CanvasRenderingContext2D, map: MapDef): void {
    if (strength > 0) drawArrow(ctx, map, map.lanes[lane].groundY - laneArrow.raise, strength * pulse(), full, tip)
  }

  return { step, draw, pulse, shown: (index: number) => (index === lane ? strength : 0) }
}

function drawArrow(ctx: CanvasRenderingContext2D, { player, width }: MapDef, y: number, strength: number, full: boolean, tip?: number): void {
  const { trail, head, start, opacity } = laneArrow
  const direction = Math.sign(player.stop - player.enter)
  const edge = direction === 1 ? 0 : width
  const room = tip === undefined ? undefined : (tip - edge) * direction - start - head.block * head.heights.length
  const tiles = room === undefined ? trail.tiles : Math.max(1, Math.floor(room / (trail.length + trail.gap)))
  ctx.save()
  // The tip is exactly where it should be, so the first tile moves a little instead.
  const first = room === undefined ? 0 : room - tiles * (trail.length + trail.gap)
  ctx.translate(edge + (start + first) * direction, y)
  ctx.scale(direction, 1)
  const color = full ? laneArrow.full.color : laneArrow.color
  ctx.fillStyle = color
  ctx.shadowColor = color
  // Shadows ignore the canvas scale, so match it here.
  ctx.shadowBlur = laneArrow.glow * Math.abs(ctx.getTransform().a)
  for (let tile = 0; tile < tiles; tile++) {
    const share = trail.faintest + (1 - trail.faintest) * (tile / tiles)
    ctx.globalAlpha = opacity * strength * share
    ctx.fillRect(tile * (trail.length + trail.gap), -trail.height / 2, trail.length, trail.height)
  }
  // One shape, so the glow of one block does not show on the next.
  const from = tiles * (trail.length + trail.gap)
  ctx.globalAlpha = opacity * strength
  ctx.beginPath()
  addHead(ctx, from, head.block, head.heights)
  if (full) {
    const { width, height, gap } = laneArrow.full.bar
    ctx.rect(from + head.heights.length * head.block + gap, -height / 2, width, height)
  }
  ctx.fill()
  ctx.restore()
}
