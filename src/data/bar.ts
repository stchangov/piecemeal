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
    lane: 'rgba(255, 213, 107, 0.35)',
  },
} as const
