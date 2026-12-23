import { smallArms } from '../data/effects.ts'
import type { Figure, FigurePart } from '../data/types.ts'

/** Parts that break into blocks, by the area a bullet can hit. */
const AREAS = { torso: ['body', 'vest'], head: ['head'] } as const
export type HitArea = keyof typeof AREAS

const inArea = (part: FigurePart, area: HitArea) => (AREAS[area] as readonly string[]).includes(part.kind)

/** Whether a part can lose blocks. */
export const hasBlocks = (part: FigurePart) => inArea(part, 'torso') || inArea(part, 'head')

/** One small square of a torso or head, which can break off. */
export interface Block {
  /** Unique within its figure. */
  id: number
  part: FigurePart
  x: number
  y: number
  w: number
  h: number
}

const cache = new WeakMap<Figure, Block[]>()

/** All the blocks of a figure. Built once per figure. */
export function blocksOf(figure: Figure): Block[] {
  let blocks = cache.get(figure)
  if (!blocks) {
    blocks = figure.parts.filter(hasBlocks).flatMap(split)
    blocks.forEach((block, id) => (block.id = id))
    cache.set(figure, blocks)
  }
  return blocks
}

function split(part: FigurePart): Block[] {
  const size = smallArms.blockSize[inArea(part, 'head') ? 'head' : 'torso']
  const columns = Math.max(1, Math.round(part.w / size))
  const rows = Math.max(1, Math.round(part.h / size))
  const w = part.w / columns
  const h = part.h / rows
  return Array.from({ length: columns * rows }, (_, i) => ({
    id: 0,
    part,
    x: part.x + w * (i % columns),
    y: part.y + h * Math.floor(i / columns),
    w,
    h,
  }))
}

/** The blocks still in place in one area that are closest to a point, nearest first. */
export function nearestBlocks(
  figure: Figure,
  area: HitArea,
  missing: ReadonlySet<number>,
  x: number,
  y: number,
  count: number,
): Block[] {
  const distance = (block: Block) => Math.hypot(block.x + block.w / 2 - x, block.y + block.h / 2 - y)
  return blocksOf(figure)
    .filter((block) => inArea(block.part, area) && !missing.has(block.id))
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, count)
}
