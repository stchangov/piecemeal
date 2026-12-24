import { laneArrow } from '../data/bar.ts'
import type { BagRow, CoverDef, MapDef } from '../data/types.ts'
import { fixedRandom, shade } from './random.ts'

/** One piece of a wall. Y is its place in the order from the top of the screen to the bottom. */
export interface WallPiece {
  y: number
  draw: (ctx: CanvasRenderingContext2D) => void
}

type Box = (color: string, x: number, y: number, w: number, h: number) => void

/** One bag as a stiff block, a little tipped. X is its middle, y the ground under it, z how high it lies. */
interface Bag {
  x: number
  y: number
  z: number
  wide: number
  tilt: number
  /** Which end shows a tied corner. -1 left, 1 right, 0 neither. */
  ear: number
  /** How much darker than its neighbor. */
  dim: number
}

/** The rows of a wall across the lane, from the top of the screen down: the bottom edge of each, and its place in the drawing order. */
function rowsOf({ look }: CoverDef): { bottom: number; order: number }[] {
  const { rows, top, near, order } = look
  return Array.from({ length: rows }, (_, index) => {
    const share = index / (rows - 1)
    return { bottom: top + (near - top) * share, order: order.first + (order.last - order.first) * share }
  })
}

const pieces = new WeakMap<MapDef, WallPiece[][]>()

/** The pieces of every wall in a lane. Built once per map, as walls never change. */
export function wallPieces(map: MapDef, lane: number): WallPiece[] {
  let lanes = pieces.get(map)
  if (!lanes) {
    // Every wall on the map has its own number, which decides how it is piled.
    let seed = 0
    lanes = map.lanes.map(({ groundY, walls }) => walls.flatMap((x) => pile(map.cover, x, groundY, ++seed)))
    pieces.set(map, lanes)
  }
  return lanes[lane]
}

/** Piles one wall: rows of bags across the lane, each three high. The same seed always gives the same wall. */
export function pile(cover: CoverDef, x: number, groundY: number, seed: number): WallPiece[] {
  const { look, slant } = cover
  const list: WallPiece[] = []
  /** A bit more or less, up to half the range each way. Every number gives its own amount. */
  const vary = (key: number, range: number) => (fixedRandom(key + (seed + 1) * 211) - 0.5) * range
  rowsOf(cover).forEach(({ bottom, order }, n) => {
    const middle = x - bottom * slant
    const ground = groundY + bottom
    const side = (n + seed) % 2 ? -1 : 1
    look.layers.forEach((layer, l) => {
      const single = layer.single !== undefined && (n === look.rows - 1 || vary(n + 90, 1) <= layer.single.over)
      const spots = single ? [side * layer.single!.at] : layer.spots.map((spot) => spot + side * layer.shift)
      const wide = single ? layer.single!.wide : layer.wide
      const back = ground - l * look.stepBack
      const turn = vary(n * 7 + l, 1) > 0 ? 1 : -1
      const y = groundY + order + l * 0.02
      // A shadow behind the row, so no ground shows through.
      list.push({
        y: y - 0.001,
        draw: (ctx) => {
          ctx.fillStyle = layer.colors.under
          ctx.fillRect(middle - 7, back - layer.z - 7, 14, 6)
        },
      })
      const inTurn = turn > 0 ? spots : spots.toReversed()
      inTurn.forEach((spot, i) => {
        const key = n * 37 + l * 11 + i * 5 + 2
        const outer = single ? turn : Math.sign(spot)
        const bag: Bag = {
          x: middle + spot + vary(key, 1.6),
          y: back + vary(key + 1, 1.6),
          z: layer.z + vary(key + 2, 0.5) + i * 0.6,
          wide: wide + vary(key + 3, 2.4),
          tilt: outer * (single ? 0.035 : 0.05) + vary(key + 4, 0.1),
          ear: l === 1 || (n + i) % 2 ? 0 : outer,
          dim: i * 0.08,
        }
        list.push({ y: y + i * 0.001, draw: (ctx) => drawBag(ctx, layer, bag, look.inset) })
      })
    })
  })
  return list
}

/** All straight blocks: a dark strip under it, the cloth, and the pale top set in from the sides. */
function drawBag(ctx: CanvasRenderingContext2D, { thick, deep, colors }: BagRow, { x, y, z, wide, tilt, ear, dim }: Bag, inset: number): void {
  const box: Box = (color, left, top, w, h) => {
    ctx.fillStyle = shade(color, -dim)
    ctx.fillRect(left, top, w, h)
  }
  const up = deep * 0.62
  ctx.save()
  ctx.translate(x, y - z - thick)
  ctx.rotate(tilt)
  if (ear) box(colors.under, ear * (wide / 2 + 0.7) - 1, -deep / 2, 2, deep / 2 + thick * 0.45)
  box(colors.under, -wide / 2 + 0.8 + inset * 0.4, thick / 2, wide - 1.6 - inset * 0.8, thick / 2 + 0.3)
  box(colors.side, -wide / 2, -up, wide, up + thick * 0.67)
  box(colors.top, -wide / 2 + inset, -deep, wide - 2 * inset, deep)
  ctx.restore()
}

/** A soft tint on the wall a picked squad would head for. */
export function markWall(ctx: CanvasRenderingContext2D, { lanes, cover }: MapDef, lane: number, x: number): void {
  const { width, height, slant } = cover
  const { groundY } = lanes[lane]
  ctx.save()
  ctx.globalAlpha = laneArrow.wallMark
  ctx.fillStyle = laneArrow.color
  ctx.shadowColor = laneArrow.color
  ctx.shadowBlur = laneArrow.glow * Math.abs(ctx.getTransform().a)
  ctx.beginPath()
  // One shape over all the rows, so none shows through another.
  for (const { bottom } of rowsOf(cover)) ctx.rect(x - bottom * slant - width / 2, groundY + bottom - height, width, height)
  ctx.fill()
  ctx.restore()
}
