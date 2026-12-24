import type { CoverDef } from '../types.ts'

// Colors match the sandbags in docs/animation-reference.html.
export const sandbags: CoverDef = {
  id: 'sandbags',
  width: 72,
  height: 14,
  // A rifle's 55 percent becomes about 22 from the front and 29 from a neighboring lane.
  hitShare: { front: 0.4, side: 0.75 },
  look: { rows: 3, blockWidth: 12, colors: ['#a08a5c', '#8f7a4e'], seam: '#75633d' },
}
