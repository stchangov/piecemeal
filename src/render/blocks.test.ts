import { expect, it } from 'vitest'
import type { Figure } from '../data/types.ts'
import { blocksOf, nearestBlocks } from './blocks.ts'

const figure: Figure = {
  height: 100, farSleeve: '',
  parts: [
    { kind: 'head', x: 0, y: -90, w: 20, h: 20, color: '' },
    { kind: 'body', x: 0, y: -60, w: 44, h: 33, color: '' },
  ],
}

it('splits the torso and head, and the blocks cover them exactly', () => {
  const blocks = blocksOf(figure)
  expect(new Set(blocks.map((block) => block.id)).size).toBe(blocks.length)
  expect(blocks.reduce((area, block) => area + block.w * block.h, 0)).toBeCloseTo(44 * 33 + 20 * 20)
})

it('takes blocks only from the area that was hit, and never the same one twice', () => {
  const missing = new Set<number>()
  for (let hit = 0; hit < 20; hit++) {
    for (const block of nearestBlocks(figure, 'torso', missing, 44, -40, 2)) {
      expect(block.part.kind).toBe('body')
      expect(missing.has(block.id)).toBe(false)
      missing.add(block.id)
    }
  }
  expect(missing.size).toBe(12)
  expect(nearestBlocks(figure, 'head', missing, 10, -80, 1)).toHaveLength(1)
})
