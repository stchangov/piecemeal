import type { GrenadeDef } from '../types.ts'

/** A Mk 2. The throw, the flight and the fuse match GRENADE in docs/animation-reference.html, and the blocks its design C. */
export const handGrenade: GrenadeDef = {
  cooldown: 10,
  within: { wall: 160, open: 130, ordered: 70, least: 45 },
  further: 40,
  throwTime: 1,
  release: 0.62,
  putsBack: 2.5,
  flight: { least: 0.55, perPixel: 0.004 },
  fuse: 0.8,
  aim: { catches: 18, least: 2, doomed: 2, scatter: { along: 18, across: 24 }, wild: { from: 70, to: 130, along: 70 }, closest: 12, edge: 27, short: { chance: 0.15, before: [18, 28] } },
  damage: 110,
  full: 16,
  reach: 45,
  shakes: 60,
  shaken: 2.2,
  look: {
    body: [
      [-9, -17.5, 18, 10, '#161a0c'], [-9, -17.5, 8.26, 8.9, '#97a257'], [1.46, -17.5, 7.54, 8.9, '#4f5a2a'],
      [-12.25, -7.5, 24.5, 15, '#161a0c'], [-12.25, -6.4, 11.64, 12.8, '#7f8a45'], [1.59, -6.4, 10.66, 12.8, '#424c22'],
      [-9.25, 7.5, 18.5, 10, '#161a0c'], [-9.25, 8.6, 8.52, 8.9, '#6c763a'], [1.47, 8.6, 7.78, 8.9, '#343c1b'],
      [-7, -22.5, 14, 5, '#ffc93a'], [-5.5, -29, 11, 6.5, '#8d8d80'],
    ],
    lever: [[-2, -31.5, 16, 3.6, '#d0d0bb'], [10.5, -31.5, 3.6, 17, '#d0d0bb'], [13.5, -16, 3.6, 20, '#d0d0bb']],
    ring: [[-9.5, -27, 4.5, 2.6, '#d8d8cc'], [-20, -31.5, 11.5, 2.7, '#d8d8cc'], [-20, -22.7, 11.5, 2.7, '#d8d8cc'], [-20, -31.5, 2.7, 11.5, '#d8d8cc'], [-11.2, -31.5, 2.7, 11.5, '#d8d8cc']],
  },
}
