import type { ReloadLook } from '../types.ts'

// Matches "Reloads" in docs/animation-reference.html.

/**
 * The barrel tips up, the empty clip hops out and a new one is pushed in from the top. The bolt stays
 * open all along, until he winds up and slaps it shut.
 */
export const clipReload: ReloadLook = {
  tip: { angle: -0.8, x: 4, y: -72, doneAt: 0.16, backFrom: 0.84, backAt: 1 },
  look: 0.1,
  open: { from: 0.01, to: 0.03, shutAt: 0.755, shutTime: 0.012 },
  slap: {
    at: 0.755, windFrom: 0.57, windTo: 0.7, swing: 0.03, decay: 20,
    windLean: 0.07, lean: 0.09, wind: { x: -3, y: 3 }, hit: { x: 6, y: -7 }, helmet: 5,
    dust: {
      time: 0.3, x: 20, y: -90, apart: 4, size: 4.5,
      spread: 55, up: [70, 107, 94, 81, 118], gravity: 520, spin: 9, colors: ['#a8a294', '#e3d9b8'],
    },
  },
  hand: [
    [0, 'hold'],
    [0.1, { on: 'weapon', x: 24, y: -78 }],
    [0.13, { on: 'weapon', x: 24, y: -78 }],
    // Down to his belt for a new clip.
    [0.25, { on: 'body', x: 4, y: -54 }],
    [0.33, { on: 'body', x: 4, y: -54 }],
    [0.47, { on: 'weapon', x: 24, y: -82 }],
    [0.53, { on: 'weapon', x: 24, y: -78 }],
    [0.57, { on: 'weapon', x: 24, y: -78 }],
    // Back for the slap, then forward with the bolt.
    [0.69, { on: 'weapon', x: -3, y: -60 }],
    [0.725, { on: 'weapon', x: -5, y: -58 }],
    [0.755, { on: 'weapon', x: 36, y: -93 }],
    [0.86, { on: 'weapon', x: 36, y: -93 }],
    [1, 'hold'],
  ],
  fresh: { from: 0.3, until: 0.53, x: 3, y: -7, w: 12, h: 10, color: '#d9a63a' },
  empty: {
    from: 0.02, until: 0.32, x: 22, y: -84, back: 34, up: 190, gravity: 840, spin: -11,
    w: 11, h: 8, color: '#b98a2c',
  },
}

/** The gun tips up a little, the empty magazine drops to the ground and a new one is pushed in from below. */
export const magazineReload: ReloadLook = {
  tip: { angle: -0.35, x: -3, y: -72, doneAt: 0.16, backFrom: 0.84, backAt: 1 },
  look: 0.1,
  shoulder: 8,
  shove: { at: 0.62, within: 0.05, y: -5 },
  hand: [
    [0, 'hold'],
    // On the magazine, and down with it.
    [0.1, { on: 'weapon', x: 37, y: -60.5 }],
    [0.14, { on: 'weapon', x: 37, y: -60.5 }],
    [0.19, { on: 'weapon', x: 37, y: -53.5 }],
    // To his belt for a new one.
    [0.33, { on: 'body', x: 4, y: -54 }],
    [0.39, { on: 'body', x: 4, y: -54 }],
    [0.53, { on: 'weapon', x: 37, y: -49.5 }],
    [0.62, { on: 'weapon', x: 37, y: -60.5 }],
    [0.68, { on: 'weapon', x: 37, y: -60.5 }],
    // A tap from below.
    [0.73, { on: 'weapon', x: 37, y: -50.5 }],
    [0.76, { on: 'weapon', x: 37, y: -55.5 }],
    [0.82, { on: 'weapon', x: 37, y: -55.5 }],
    [1, 'hold'],
  ],
  fresh: { from: 0.36, until: 0.62, x: 0, y: -4, w: 8, h: 29, color: '#2f2e2b', turned: true },
  drops: { from: 0.14, x: 37, y: -64.5, w: 8, h: 29, color: '#2f2e2b', ahead: 46, spin: 5.7, stay: 0.94, fade: 0.3 },
}
