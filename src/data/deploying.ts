import type { Range } from './effects.ts'

// The marks on the ground that show where a picked squad would go. Matches "Deploying: chevrons and lane" in
// docs/animation-reference.html, the look called Soft. Sizes are screen pixels, times are seconds and
// strengths are from 0 for unseen to 1 for solid. Distances along the lane are measured from the middle of a wall.
export const deploying = {
  color: '#d6ecff',
  /** The band over the lane: how far it reaches above and below the line soldiers stand on, its strength, and how much is added up to where they stop. */
  band: { up: 32, down: 36, lane: 0.07, path: 0.063 },
  /** A chevron is flat blocks on top of each other, each starting this far forward. It lies a little below the line. */
  chevron: { rows: [0, 4, 8, 4, 0], w: 7, h: 3, wide: 15, low: 2 },
  /** The row of them. The furthest back has the faintest share of the strength, over at most so many pixels. */
  row: { every: 28, first: 16, strength: 0.369, faintest: 0.4, long: 420, shortest: 120 },
  /** The last one marks where the squad stops: how much bigger it is, and how far before the wall its tip is. */
  last: { size: 4 / 3, tip: 24, strength: 0.558, fall: 0.55 },
  /** The light that runs along them: pixels a second, seconds between two, how much brighter and bigger it makes a chevron, and how fast one lights up and dims. */
  light: { speed: 270, every: 2.1, strength: 0.279, grow: 1, rise: 0.12, fall: 0.42, wait: 0.15, longest: 760 },
  /**
   * When nobody can say where they will stop: after the last wall they climb over come a few more, each fainter, and the band
   * goes out in steps. LastRow is where the row ends before that wall.
   */
  onward: { at: [30, 58, 86], shares: [0.75, 0.45, 0.22], band: { from: 16, step: 30, shares: [0.75, 0.5, 0.25] }, lastRow: 41 },
  /** On top of the bags of a wall they climb over. No other chevron is closer to its middle than clear. */
  hop: { strength: 0.55, light: 0.3, clear: 27 },
  /** The stop is out of view to the left: chevrons at the edge that point back. */
  back: { at: [14, 32], strengths: [0.492, 0.328], within: 30 },
  /** The bags of the wall they will take go this much of the way to white, and the dark seams between them this share of that. */
  wallMark: { white: 0.18, seams: 0.25 },
  /** A full lane: a gray band, with a bar and a cross at the edge of the view, and words beside the mouse. */
  full: {
    color: '#8d9194', band: 0.2, strength: 0.85,
    bar: { at: 22, w: 5 },
    cross: { at: 42, blocks: 5, step: 5, w: 7, h: 5, up: 10 },
    tag: { text: 'Lane full', x: 16, y: 6, w: 62, h: 18, color: '#4a4f52', ink: '#f2f2ee', font: '600 12px sans-serif' },
  },
  /** Seconds to come and go. */
  fade: 0.2,
  /** After a click one quick light runs along the row in this time, dims in dims, and everything fades meanwhile. */
  click: { run: 0.3, dims: 0.45, fade: [0.4, 0.8] as Range },
} as const
