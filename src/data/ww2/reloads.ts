import type { ReloadLook } from '../types.ts'

// Matches "Reloads" in docs/animation-reference.html.

/** The barrel tips up, the empty clip hops out and a new one is pushed in from the top. */
export const clipReload: ReloadLook = {
  tip: { angle: -0.8, x: 4, y: -72, doneAt: 0.16, backFrom: 0.84, backAt: 1 },
  look: 0.1,
  push: { at: 0.74, time: 0.05, depth: 3 },
  hand: [
    [0, 'hold'],
    [0.16, { on: 'weapon', x: 24, y: -78 }],
    [0.2, { on: 'weapon', x: 24, y: -78 }],
    // Down to his belt for a new clip.
    [0.36, { on: 'body', x: 4, y: -54 }],
    [0.46, { on: 'body', x: 4, y: -54 }],
    [0.66, { on: 'weapon', x: 24, y: -82 }],
    [0.74, { on: 'weapon', x: 24, y: -78 }],
    [0.84, { on: 'weapon', x: 24, y: -78 }],
    [1, 'hold'],
  ],
  fresh: { from: 0.4, until: 0.74, x: 3, y: -7, w: 12, h: 10, color: '#d9a63a' },
  empty: {
    from: 0.02, until: 0.36, x: 22, y: -84, back: 34, up: 190, gravity: 840, spin: -11,
    w: 11, h: 8, color: '#b98a2c',
  },
}
