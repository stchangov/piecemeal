import { orderSign, squadArea } from '../data/bar.ts'
import { lineUp } from '../data/rules.ts'
import { canOrder, isKeptByFire, readyFor } from '../game/orders.ts'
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

/** Whether a click on a squad does something: it goes, or it shows that heavy fire keeps it. */
const answers = (world: World, squad: Squad): boolean => canOrder(world, squad) || isKeptByFire(world, squad)

/** The player's squad at a point in a lane that a click would be for, if any. One that can go comes first, then the nearest one. */
export function squadAt(world: World, lane: number, x: number): Squad | undefined {
  const { squads, map } = world
  const distance = (squad: Squad) => Math.abs(middleOf(squad) - x)
  const isOn = (squad: Squad) => {
    const { from, to } = areaOf(squad, map.cover)
    return x >= from && x <= to
  }
  return squads
    .filter((squad) => squad.direction === 1 && squad.lane === lane && answers(world, squad) && isOn(squad))
    .sort((a, b) => Number(canOrder(world, b)) - Number(canOrder(world, a)) || distance(a) - distance(b))[0]
}

/**
 * The squad a click at a point is for, if any: one it would send on, or one that would go if heavy fire did not keep it. Clicking a man always means his own squad, so
 * if that one takes no order nobody goes. A line behind a wall reaches up into the lane above, so
 * the men come before the lane.
 */
export function squadToSend(world: World, lane: number | undefined, x: number, y: number): Squad | undefined {
  const man = manAt(world, x, y)
  if (man) return answers(world, man.squad) ? man.squad : undefined
  return lane === undefined ? undefined : squadAt(world, lane, x)
}

/** The player's man drawn at a point. The one in front wins. */
function manAt(world: World, x: number, y: number): Soldier | undefined {
  const feet = ({ lane, across }: Soldier) => world.map.lanes[lane].groundY + across
  return world.soldiers
    .filter((one) => one.direction === 1 && Math.abs(one.x - x) <= squadArea.man && y <= feet(one) && y >= feet(one) - one.unit.height)
    .sort((a, b) => feet(b) - feet(a))[0]
}

/** How solid the sign above a squad is. 0 is none. */
export function signStrength(world: World, squad: Squad, hovered: boolean): number {
  if (!canOrder(world, squad)) return 0
  if (hovered) return orderSign.bright
  return readyFor(squad) === 'post' ? orderSign.dim : 0
}

/** How much further up a squad reaches in a line than in a row, so the sign stays above its top man. */
const spreadUp = ({ men }: Squad): number => Math.max(0, Math.min(...lineUp.rows) - Math.min(...men.map((man) => man.across)))

/** Where the sign above a squad starts, and how wide its arrow is. */
export function signSpot(map: MapDef, squad: Squad): { x: number; y: number; width: number } {
  const { raise, tile, head } = orderSign
  const width = tile.length + tile.gap + head.block * head.heights.length
  return { x: middleOf(squad) - width / 2, y: map.lanes[squad.lane].groundY - raise - spreadUp(squad), width }
}

/** The arrow itself, from where it starts. */
export function addArrow(ctx: CanvasRenderingContext2D, color: string = orderSign.color, rimColor: string = orderSign.rim.color): void {
  const { rim, tile, head } = orderSign
  // The rim is the same shape a little bigger underneath, so no lines show between the blocks.
  for (const [fill, extra] of [[rimColor, rim.width], [color, 0]] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    ctx.rect(-extra, -tile.height / 2 - extra, tile.length + extra * 2, tile.height + extra * 2)
    addHead(ctx, tile.length + tile.gap, head.block, head.heights, extra)
    ctx.fill()
  }
}

/** Draws a small arrow above each of the player's squads that can be told to advance, but not where another sign still shows. */
export function drawOrderSigns(ctx: CanvasRenderingContext2D, world: World, hovered: Squad | undefined, taken: readonly Squad[]): void {
  const { squads, map } = world
  for (const squad of squads) {
    const strength = squad.direction === 1 && !taken.includes(squad) ? signStrength(world, squad, squad === hovered) : 0
    if (strength === 0) continue
    const { x, y } = signSpot(map, squad)
    ctx.save()
    ctx.translate(x, y)
    ctx.globalAlpha = strength
    addArrow(ctx)
    ctx.restore()
  }
}
