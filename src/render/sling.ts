import { sling as look } from '../data/effects.ts'
import type { FigurePart } from '../data/types.ts'

/** One strap: it starts at the middle of its top edge and runs down its own length, turned by the angle. */
export interface Strap {
  x: number
  y: number
  length: number
  angle: number
}

/**
 * The straps of a sling, in the same numbers as the blocks of its gun. Turn is how far the gun is
 * turned on the screen, so the sling still hangs straight down. Tight is 1 when he is pinned.
 */
export function strapsOf({ x, y, w, h }: FigurePart, turn: number, sway = 0, tight = 0): Strap[] {
  const sag = h + (look.tight - h) * tight
  const low = look.corners.map(({ along, down }) => ({
    x: x + w * along + Math.sin(turn) * sag * down + sway,
    y: y + Math.cos(turn) * sag * down,
  }))
  const points = [{ x: x + w, y }, ...low, { x, y }]
  return points.slice(1).map((to, index) => {
    const from = points[index]
    return { x: from.x, y: from.y, length: Math.hypot(to.x - from.x, to.y - from.y) + 1, angle: Math.atan2(from.x - to.x, to.y - from.y) }
  })
}
