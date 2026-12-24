import { orderSign, squadArea } from '../data/bar.ts'
import { canOrder, readyFor } from '../game/orders.ts'
import type { Squad, World } from '../game/world.ts'
import { addHead } from './blockArrow.ts'

const middleOf = ({ men }: Squad): number => (men[0].x + men[men.length - 1].x) / 2

/** The player's squad at a point in a lane that would take an order, if any. The nearest one wins. */
export function squadAt({ squads }: World, lane: number, x: number): Squad | undefined {
  const reach = ({ men }: Squad) =>
    Math.max(squadArea.minWidth, Math.abs(men[0].x - men[men.length - 1].x) + squadArea.margin * 2) / 2
  const distance = (squad: Squad) => Math.abs(middleOf(squad) - x)
  return squads
    .filter((squad) => squad.direction === 1 && squad.lane === lane && canOrder(squad) && distance(squad) <= reach(squad))
    .sort((a, b) => distance(a) - distance(b))[0]
}

/** How solid the sign above a squad is. 0 is none. */
export function signStrength(squad: Squad, hovered: boolean): number {
  if (!canOrder(squad)) return 0
  if (hovered) return orderSign.bright
  return readyFor(squad) === 'post' ? orderSign.dim : 0
}

/** Draws a small arrow above each of the player's squads that can be told to advance. */
export function drawOrderSigns(ctx: CanvasRenderingContext2D, { squads, map }: World, hovered?: Squad): void {
  const { color, rim, raise, tile, head } = orderSign
  const start = tile.length + tile.gap
  const width = start + head.block * head.heights.length
  for (const squad of squads) {
    const strength = squad.direction === 1 ? signStrength(squad, squad === hovered) : 0
    if (strength === 0) continue
    ctx.save()
    ctx.translate(middleOf(squad) - width / 2, map.lanes[squad.lane].groundY - raise)
    ctx.globalAlpha = strength
    // The rim is the same shape a little bigger underneath, so no lines show between the blocks.
    for (const [fill, extra] of [[rim.color, rim.width], [color, 0]] as const) {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.rect(-extra, -tile.height / 2 - extra, tile.length + extra * 2, tile.height + extra * 2)
      addHead(ctx, start, head.block, head.heights, extra)
      ctx.fill()
    }
    ctx.restore()
  }
}
