import { orderSign, squadArea } from '../data/bar.ts'
import { lineUp } from '../data/rules.ts'
import { canOrder, readyFor } from '../game/orders.ts'
import type { CoverDef, MapDef } from '../data/types.ts'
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

/** The player's squad at a point in a lane that a click would be for, if any. The nearest one comes first. */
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
 * The squad a click at a point would send on, if any. Clicking a man always means his own squad, so
 * if that one takes no order nobody goes. A line behind a wall reaches up into the lane above, so
 * the men come before the lane.
 */
export function squadToSend(world: World, lane: number | undefined, x: number, y: number): Squad | undefined {
  const man = manAt(world, x, y)
  if (man) return canOrder(world, man.squad) ? man.squad : undefined
  return lane === undefined ? undefined : squadAt(world, lane, x)
}

/** The player's man drawn at a point. The one in front wins. */
function manAt(world: World, x: number, y: number): Soldier | undefined {
  const feet = ({ lane, across }: Soldier) => world.map.lanes[lane].groundY + across
  return world.soldiers
    .filter((one) => one.direction === 1 && Math.abs(one.x - x) <= squadArea.man && y <= feet(one) && y >= feet(one) - one.unit.height)
    .sort((a, b) => feet(b) - feet(a))[0]
}

/** Whether a squad stands behind its friends and does nothing until it gets an order. */
const waitsForOrder = ({ settled, wall }: Squad): boolean => settled && !wall

/** How far the sign of a waiting squad has moved forward. */
export function nudgeAt(time: number): number {
  const { by, every, time: lasts } = orderSign.nudge
  const at = time % every
  return at < lasts ? by * Math.sin((Math.PI * at) / lasts) : 0
}

/** How solid the sign above a squad is. 0 is none. */
export function signStrength(world: World, squad: Squad, hovered: boolean): number {
  if (!canOrder(world, squad)) return 0
  if (hovered) return orderSign.bright
  if (waitsForOrder(squad)) return orderSign.waiting
  return readyFor(squad) === 'post' ? orderSign.dim : 0
}

/** How much further up a squad reaches in a line than in a row, so the sign stays above its top man. */
const spreadUp = ({ men }: Squad): number => Math.max(0, Math.min(...lineUp.rows) - Math.min(...men.map((man) => man.across)))

const signWidth = orderSign.tile.length + orderSign.tile.gap + orderSign.head.block * orderSign.head.heights.length

/** Where the sign above a squad starts. */
function signSpot(map: MapDef, squad: Squad): { x: number; y: number } {
  return { x: middleOf(squad) - signWidth / 2, y: map.lanes[squad.lane].groundY - orderSign.raise - spreadUp(squad) }
}

/** The arrow itself, from where it starts. */
function addArrow(ctx: CanvasRenderingContext2D): void {
  const { color, rim, tile, head } = orderSign
  // The rim is the same shape a little bigger underneath, so no lines show between the blocks.
  for (const [fill, extra] of [[rim.color, rim.width], [color, 0]] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.rect(-extra, -tile.height / 2 - extra, tile.length + extra * 2, tile.height + extra * 2)
    addHead(ctx, tile.length + tile.gap, head.block, head.heights, extra)
    ctx.fill()
  }
}

/** Draws a small arrow above each of the player's squads that can be told to advance. Time is in seconds. */
export function drawOrderSigns(ctx: CanvasRenderingContext2D, world: World, hovered: Squad | undefined, time: number): void {
  const { squads, map } = world
  for (const squad of squads) {
    const strength = squad.direction === 1 ? signStrength(world, squad, squad === hovered) : 0
    if (strength === 0) continue
    const { x, y } = signSpot(map, squad)
    const size = squad === hovered ? orderSign.grow : 1
    ctx.save()
    ctx.translate(x + (waitsForOrder(squad) && squad !== hovered ? nudgeAt(time) : 0) - ((size - 1) * signWidth) / 2, y)
    ctx.scale(size, size)
    ctx.globalAlpha = strength
    addArrow(ctx)
    ctx.restore()
  }
}
