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

/** The arrow that shows where a picked squad would go. Sizes are screen pixels. */
export const laneArrow = {
  color: '#d6ecff',
  /** How solid the arrowhead is. The tiles behind it are fainter. */
  opacity: 0.45,
  glow: 3,
  /** How far in front of where the squad enters the arrow starts. */
  start: 20,
  /** Flat tiles leading up to the head, as many as fit. The first has the faintest share of the head's strength. */
  trail: { tiles: 3, length: 20, height: 6, gap: 8, faintest: 0.45 },
  /** Upright blocks side by side, getting shorter toward the tip. */
  head: { block: 5, heights: [22, 16, 10, 4] },
  /** Its tip stops this far before the middle of the wall the squad will take, or this far past the one it will climb over. */
  tip: { before: 24, past: 66 },
  /** Above the line soldiers stand on. */
  raise: 4,
  /** A slow, slight dimming. Depth is the share of brightness it loses. */
  pulse: { seconds: 2, depth: 0.08 },
  /** Seconds to fade out. It appears at once. */
  fade: 0.3,
  /** When the lane is full. The bar stands across the tip. */
  full: { color: '#8d9194', bar: { width: 5, height: 26, gap: 4 } },
  /** The bags of the wall the squad would head for go this much of the way to white, and the dark seams between them this share of that. */
  wallMark: { white: 0.25, seams: 0.25 },
} as const

/** Where the mouse counts as over a lane. Sizes are screen pixels. */
export const laneArea = {
  /** Lanes are centered this far above the line soldiers stand on, to cover the soldiers too. */
  rise: 14,
  /** The top lane reaches this far above the horizon, for the heads of its soldiers. */
  aboveHorizon: 14,
  /** The mouse must go this far past the border before the next lane takes over, so the arrow never flickers. */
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
 * Shown for a moment above a squad whose order heavy fire has canceled, or that refused one because of it: its arrow runs into a bar, with rounds coming at it from the other side.
 * Sizes are screen pixels, times are seconds.
 */
export const stopSign = {
  lasts: 1.8,
  fade: 0.4,
  /** The arrow is pushed back this far, in so many seconds. */
  pushed: 5,
  pushTime: 0.25,
  bar: { color: '#e8641b', width: 3, height: 16, gap: 3 },
  /** Two rounds that come in one after the other. */
  rounds: { color: '#fff8e4', tail: '#e8641b', length: 9, height: 2, from: 22, every: 0.3, apart: 6 },
} as const
