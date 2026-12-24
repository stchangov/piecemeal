import type { CoverDef } from '../types.ts'

// Shape, places and colors match "Sandbag walls" and "Behind a wall" in docs/animation-reference.html.
export const sandbags: CoverDef = {
  id: 'sandbags',
  width: 32,
  height: 16,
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
  climb: { from: -17.6, to: 17.6, top: 6.6 },
  // A rifle's 55 percent becomes about 22 from the front and 29 from a neighboring lane.
  hitShare: { front: 0.4, side: 0.75 },
  look: {
    rows: 7,
    top: -20.3,
    // The page goes to 38, which would reach into the lane below.
    near: 33.5,
    order: { first: -31.5, last: 27.1 },
    // The bags at the bottom are dark and pressed flat, the ones on top pale and thick.
    layers: [
      { z: 0, thick: 4.7, deep: 6.4, wide: 16.5, spots: [-7.8, 7.8], shift: 0, colors: { top: '#b3904f', side: '#7d6231', under: '#4f3d1e' } },
      { z: 4.4, thick: 5.3, deep: 6.2, wide: 13.8, spots: [-6.6, 6.6], shift: 1.6, colors: { top: '#d3b672', side: '#9c7c40', under: '#65502a' } },
      {
        z: 9.5, thick: 6, deep: 5.8, wide: 11, spots: [-5.4, 5.6], shift: 0, single: { over: 0.2, wide: 15.5, at: 2.4 },
        colors: { top: '#eedfb4', side: '#bd9f60', under: '#7a6233' },
      },
    ],
    stepBack: 1.5,
    inset: 1.1,
  },
}
