import type { UnitDef } from '../types.ts'

// Shapes and colors match UNITS and drawWalker() in docs/animation-reference.html.
const GREEN = '#639922'
// A little darker than the torso, so the arm shows in front of it.
const SLEEVE = '#527f1c'
const DARK_GREEN = '#3b6d11'
const LEATHER = '#444'
// The far leg is a little darker so the legs read apart as they pass.
const FAR_GREEN = '#30590e'
const FAR_LEATHER = '#363636'
const SKIN = '#ef9f27'

export const rifleman: UnitDef = {
  id: 'rifleman',
  name: 'Rifleman',
  squadSize: 5,
  height: 36,
  walkSpeed: 24.5,
  walk: {
    reach: 42,
    planted: 0.54,
    heelUpAt: 0.72,
    comeDownAt: 0.75,
    footLift: 6,
    footTilt: 0.42,
    toeUp: 0.16,
    bob: 0.35,
    settleTime: 0.5,
  },
  carryAngle: 0.24,
  figure: {
    height: 147,
    parts: [
      { kind: 'leg', x: -13, y: -50, w: 16, h: 41, color: FAR_GREEN },
      { kind: 'boot', x: -14, y: -12, w: 20, h: 12, color: FAR_LEATHER },
      { kind: 'leg', x: -3, y: -50, w: 16, h: 41, color: DARK_GREEN },
      { kind: 'boot', x: -4, y: -12, w: 20, h: 12, color: LEATHER },
      { kind: 'body', x: -24, y: -104, w: 48, h: 58, color: GREEN },
      { kind: 'vest', x: -16, y: -94, w: 32, h: 28, color: DARK_GREEN },
      { kind: 'head', x: -15, y: -134, w: 30, h: 30, color: SKIN },
      { kind: 'helmet', x: -22, y: -147, w: 44, h: 17, color: DARK_GREEN },
      { kind: 'gun', x: 2, y: -84, w: 78, h: 9, color: '#854f0b' },
      { kind: 'gun', x: 78, y: -83, w: 22, h: 4, color: '#878787' },
      { kind: 'arm', x: -17, y: -94.5, w: 47, h: 13, color: SLEEVE },
    ],
  },
}
