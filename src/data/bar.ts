// Look of the unit bar. Sizes are screen pixels.
export const bar = {
  left: 12,
  gap: 8,
  card: { width: 116, height: 50 },
  /** Height of the strip at the bottom of a card that fills up as it gets ready. */
  meter: 5,
  font: '14px sans-serif',
  smallFont: '12px sans-serif',
  colors: {
    card: '#4a4d42',
    waiting: '#35372f',
    text: '#f1efe8',
    dimText: '#9a9a8c',
    meter: '#97c459',
    selected: '#ffd56b',
  },
} as const

/** Where the mouse counts as over a lane. Sizes are screen pixels. */
export const laneArea = {
  /** Lanes are centered this far above the line soldiers stand on, to cover the soldiers too. */
  rise: 14,
  /** The top lane reaches this far above the horizon, for the heads of its soldiers. */
  aboveHorizon: 14,
  /** The mouse must go this far past the border before the next lane takes over, so the marks never flicker. */
  give: 5,
} as const

/** The small arrow above a squad that can be told to advance. Sizes are screen pixels. */
export const orderSign = {
  color: '#d6ecff',
  /** Thin darker rim, so it shows against the sky too. */
  rim: { color: '#4d6b80', width: 1 },
  /** Above the line soldiers stand on. */
  raise: 53,
  tile: { length: 7, height: 4, gap: 3 },
  /** Upright blocks side by side, getting shorter toward the tip. */
  head: { block: 3, heights: [12, 8, 4] },
  dim: 0.45,
  bright: 0.95,
} as const

/** Where a click counts as on a squad. It is always the full height of the lane. Sizes are screen pixels. */
export const squadArea = {
  minWidth: 44,
  /** How far to each side of his middle a man himself can be clicked. */
  man: 6,
  /** Beyond the middle of the first and last man. */
  margin: 9,
} as const

/**
 * Shown for a moment above a squad that is clicked while heavy fire keeps it from going: its arrow, in orange, bumps into a small bar once.
 * Sizes are screen pixels, times are seconds.
 */
export const stopSign = {
  color: '#e8641b',
  /** Dark, so it shows against sandbags and faces. As wide as the arrow's own rim. */
  rim: '#7a2c08',
  lasts: 0.8,
  fade: 0.2,
  bar: { width: 2, height: 12, gap: 3 },
  /** The arrow starts this far back, is at the bar at one time, and has bounced back and rests at the other. */
  bump: { from: 4, hits: 0.12, back: 2, rests: 0.25 },
} as const
