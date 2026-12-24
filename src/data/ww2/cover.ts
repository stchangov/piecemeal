import type { CoverDef } from '../types.ts'

// Shape, places and colors match "Behind a wall" in docs/animation-reference.html.
export const sandbags: CoverDef = {
  id: 'sandbags',
  width: 13,
  length: 66,
  height: 11,
  slant: 0.16,
  // About where the front man starts to walk to his place in the line. Whoever comes second
  // on the other side is then still too far away to be face to face.
  reach: 54,
  line: [
    { across: 0, behind: 20, kneels: false },
    { across: -13.5, behind: 12, kneels: true },
    { across: 13.5, behind: 12, kneels: true },
    { across: -27, behind: 20, kneels: false },
    { across: 27, behind: 20, kneels: false },
  ],
  climb: { from: -14, to: 12 },
  // A rifle's 55 percent becomes about 22 from the front and 29 from a neighboring lane.
  hitShare: { front: 0.4, side: 0.75 },
  look: { rows: 6, split: 0.64, top: ['#ab9663', '#b9a475'], side: ['#a08a5c', '#8f7a4e'], seam: '#75633d' },
}
