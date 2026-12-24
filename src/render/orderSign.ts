import { orderSign, squadArea } from '../data/bar.ts'
import { lineUp } from '../data/rules.ts'
import { canOrder, readyFor } from '../game/orders.ts'
import type { CoverDef } from '../data/types.ts'
import type { Soldier, Squad, World } from '../game/world.ts'
import { addHead } from './blockArrow.ts'

const along = ({ men }: Squad): number[] => men.map((man) => man.x)

const middleOf = (squad: Squad): number => (Math.min(...along(squad)) + Math.max(...along(squad))) / 2

/** The patch of lane a click on a squad counts in. On a wall it takes in the wall too. */
function areaOf(squad: Squad, { width }: CoverDef): { from: number; to: number } {
  const wall = squad.wall && squad.settled ? [squad.wall.x - width / 2, squad.wall.x + width / 2] : []
  const from = Math.min(...along(squad).map((x) => x - squadArea.margin), ...wall)
  const to = Math.max(...along(squad).map((x) => x + squadArea.margin), ...wall)
  const more = Math.max(0, squadArea.minWidth - (to - from)) / 2
  return { from: from - more, to: to + more }
}

/** The player's squad at a point in a lane that would take an order, if any. The nearest one wins. */
export function squadAt(world: World, lane: number, x: number): Squad | undefined {
  const { squads, map } = world
  const distance = (squad: Squad) => Math.abs(middleOf(squad) - x)
  const isOn = (squad: Squad) => {
    const { from, to } = areaOf(squad, map.cover)
    return x >= from && x <= to
  }
  return squads
    .filter((squad) => squad.direction === 1 && squad.lane === lane && canOrder(world, squad) && isOn(squad))
    .sort((a, b) => distance(a) - distance(b))[0]
}

/**
 * The player's squad whose man is drawn at a point, if it would take an order. A line behind a wall
 * reaches up into the lane above, so this comes before the lane. The man in front wins.
 */
export function squadUnder(world: World, x: number, y: number): Squad | undefined {
  const feet = ({ lane, across }: Soldier) => world.map.lanes[lane].groundY + across
  const [man] = world.soldiers
    .filter((one) => one.direction === 1 && Math.abs(one.x - x) <= squadArea.margin && y <= feet(one) && y >= feet(one) - one.unit.height)
    .sort((a, b) => feet(b) - feet(a))
  return man && canOrder(world, man.squad) ? man.squad : undefined
}

/** How solid the sign above a squad is. 0 is none. */
export function signStrength(world: World, squad: Squad, hovered: boolean): number {
  if (!canOrder(world, squad)) return 0
  if (hovered) return orderSign.bright
  return readyFor(squad) === 'post' ? orderSign.dim : 0
}

/** How much further up a squad reaches in a line than in a row, so the sign stays above its top man. */
const spreadUp = ({ men }: Squad): number => Math.max(0, Math.min(...lineUp.rows) - Math.min(...men.map((man) => man.across)))

/** Draws a small arrow above each of the player's squads that can be told to advance. */
export function drawOrderSigns(ctx: CanvasRenderingContext2D, world: World, hovered?: Squad): void {
  const { squads, map } = world
  const { color, rim, raise, tile, head } = orderSign
  const start = tile.length + tile.gap
  const width = start + head.block * head.heights.length
  for (const squad of squads) {
    const strength = squad.direction === 1 ? signStrength(world, squad, squad === hovered) : 0
    if (strength === 0) continue
    ctx.save()
    ctx.translate(middleOf(squad) - width / 2, map.lanes[squad.lane].groundY - raise - spreadUp(squad))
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
