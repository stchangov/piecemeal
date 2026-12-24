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
  /** Flat tiles leading up to the head. The first has the faintest share of the head's strength. */
  trail: { tiles: 3, length: 20, height: 6, gap: 8, faintest: 0.45 },
  /** Upright blocks side by side, getting shorter toward the tip. */
  head: { block: 5, heights: [22, 16, 10, 4] },
  /** Above the line soldiers stand on. */
  raise: 4,
  /** A slow, slight dimming. Depth is the share of brightness it loses. */
  pulse: { seconds: 2, depth: 0.08 },
  /** Seconds to fade out. It appears at once. */
  fade: 0.3,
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
