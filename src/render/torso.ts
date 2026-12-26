import { hitFlash, hitMotion } from '../data/hits.ts'
import type { Figure, FigurePart } from '../data/types.ts'
import { blocksOf, type Block } from './blocks.ts'
import type { Struck } from './hits.ts'

// A man's upper body once a round has gone into it: block by block, each with its piece of what he
// wears over it. Matches draw() under "Hits" in docs/animation-reference.html.

interface Box {
  x: number
  y: number
  w: number
  h: number
  color: string
}

/** Overlaps blocks a hair, so no lines show between them. */
const SEAM = 0.5

const bodyBlocks = (figure: Figure): Block[] => blocksOf(figure).filter(({ part }) => part.kind === 'body')

/** Which blocks a round at some height takes: from his back and from his front, the closest rows first. Fills takes from the middle once those are gone. */
export function bittenBlocks(figure: Figure, missing: ReadonlySet<number>, y: number, { back, front }: { back: number; front: number }, fills: boolean): Block[] {
  const blocks = bodyBlocks(figure)
  const lefts = blocks.map(({ x }) => x)
  const [first, last] = [Math.min(...lefts), Math.max(...lefts)]
  const left = blocks.filter(({ id }) => !missing.has(id)).sort((a, b) => Math.abs(middle(a) - y) - Math.abs(middle(b) - y))
  const taken = [...left.filter(({ x }) => x === first).slice(0, back), ...left.filter(({ x }) => x === last).slice(0, front)]
  const inside = fills ? left.filter(({ x }) => x !== first && x !== last) : []
  return [...taken, ...inside.slice(0, back + front - taken.length)]
}

const middle = ({ y, h }: Block): number => y + h / 2

/** How far a row at this height is pushed back now. */
function shovedBy(y: number, high: number, low: number, tall: number, { shoves }: Struck): number {
  const by = shoves.reduce((sum, shove) => {
    const at = Math.min(low, Math.max(high, shove.y))
    return sum + shove.by * Math.exp(-(((y - at) / (tall * hitMotion.row.spread)) ** 2))
  }, 0)
  return Math.min(hitMotion.row.most, by)
}

/** How far his head goes along with the top row of his body. */
export function headPush(figure: Figure, struck: Struck | undefined): number {
  if (!struck || struck.shoves.length === 0) return 0
  const [{ h }] = bodyBlocks(figure)
  const rows = bodyBlocks(figure).map(middle)
  const top = Math.min(...rows)
  return hitMotion.row.head * struck.way * shovedBy(top, top, Math.max(...rows), h, struck)
}

/** Everything of his upper body that is left, back to front. */
export function torsoBoxes(figure: Figure, missing: ReadonlySet<number>, struck: Struck | undefined): Box[] {
  const blocks = bodyBlocks(figure)
  const worn = figure.parts.filter(({ kind }) => kind === 'vest')
  const rows = blocks.map(middle)
  const [high, low] = [Math.min(...rows), Math.max(...rows)]
  return blocks.filter(({ id }) => !missing.has(id)).flatMap((block) => {
    const { x, y, w, h, part } = block
    const back = struck ? struck.way * shovedBy(middle(block), high, low, h, struck) : 0
    const isHot = struck?.hot !== undefined && Math.abs(middle(block) - struck.hot) < hitFlash.reach
    const box = { x: x - back, y, w: w + SEAM, h: h + SEAM, color: isHot ? hitFlash.cloth : part.color }
    return [box, ...worn.flatMap((vest) => wornOver(vest, block, back, isHot))]
  })
}

function wornOver(vest: FigurePart, { x, y, w, h }: Block, back: number, isHot: boolean): Box[] {
  const [left, right] = [Math.max(x, vest.x), Math.min(x + w + SEAM, vest.x + vest.w)]
  const [top, bottom] = [Math.max(y, vest.y), Math.min(y + h + SEAM, vest.y + vest.h)]
  return right > left && bottom > top ? [{ x: left - back, y: top, w: right - left, h: bottom - top, color: isHot ? hitFlash.gear : vest.color }] : []
}
