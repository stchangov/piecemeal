import type { Range } from './effects.ts'

// The marks on the ground that show where a picked squad would go. Matches "Light lanes: 1" in
// docs/animation-reference.html. Sizes are screen pixels, times are seconds and strengths are from
// 0 for unseen to 1 for solid.
export const deploying = {
  color: '#d6ecff',
  /** Dotted lines on both borders of the lane, this far above and below the line soldiers stand on. */
  dots: { up: 32, down: 36, first: 4, every: 16, w: 8, h: 2, strength: 0.55 },
  /** The row in the middle. A chevron is flat blocks on top of each other, each starting this far forward. It lies a little below the line. */
  chevron: { rows: [0, 4, 8, 4, 0], w: 7, h: 3, wide: 15, low: 2, first: 16, every: 28, strength: 0.26 },
  /** The light that runs along all of them: pixels a second, seconds between two, how much stronger and bigger it makes a chevron, and how fast one lights up and dims. */
  light: { speed: 270, every: 2.1, strength: 0.2, grow: 1, rise: 0.12, fall: 0.42, wait: 0.15 },
  /** Past the wall where the squad stops everything has this share of its strength. If nobody can say where it stops, that comes slowly, from one spot to another past the last wall it climbs over. */
  past: { share: 0.6, slowly: [20, 120] as Range },
  /** Seconds to come and go, and when it goes after a click. */
  fade: 0.2,
  click: [0.4, 0.8] as Range,
} as const
export const fullLaneMark = {
  x: 22,
  below: 15,
  color: '#f1d6ad',
  font: '600 12px system-ui, sans-serif',
} as const
