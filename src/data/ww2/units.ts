import type { Figure, UnitDef } from '../types.ts'
import { rifleGun } from './guns.ts'
import { beltGun, rifle } from './weapons.ts'

// Shapes and colors match UNITS and drawWalker() in docs/animation-reference.html, and the walk matches GAITS.
// The jog does too, but it is slower, because these men carry heavy gear. The step is shorter by the same share, so the legs keep the page's rhythm.
const LEATHER = '#444'
const FAR_LEATHER = '#363636'
const SKIN = '#ef9f27'

interface Uniform {
  torso: string
  /** Darker than the torso, so the arm shows in front of it, and the far arm darker still. */
  sleeve: string
  farSleeve: string
  leg: string
  /** A little darker than the near leg, so the legs read apart as they pass. */
  farLeg: string
  /** Vest and helmet. */
  gear: string
}

const GREEN: Uniform = { torso: '#639922', sleeve: '#476e18', farSleeve: '#324d11', leg: '#3b6d11', farLeg: '#30590e', gear: '#3b6d11' }
const GRAY: Uniform = { torso: '#6c737c', sleeve: '#4e5359', farSleeve: '#363a3e', leg: '#545a62', farLeg: '#454a50', gear: '#4a4f57' }

function riflemanFigure(uniform: Uniform): Figure {
  return {
    height: 147,
    farSleeve: uniform.farSleeve,
    parts: [
      { kind: 'leg', x: -13, y: -50, w: 16, h: 41, color: uniform.farLeg },
      { kind: 'boot', x: -14, y: -12, w: 20, h: 12, color: FAR_LEATHER },
      { kind: 'leg', x: -3, y: -50, w: 16, h: 41, color: uniform.leg },
      { kind: 'boot', x: -4, y: -12, w: 20, h: 12, color: LEATHER },
      { kind: 'body', x: -24, y: -104, w: 48, h: 58, color: uniform.torso },
      { kind: 'vest', x: -16, y: -94, w: 32, h: 28, color: uniform.gear },
      { kind: 'head', x: -15, y: -134, w: 30, h: 30, color: SKIN },
      { kind: 'helmet', x: -22, y: -147, w: 44, h: 17, color: uniform.gear },
      ...rifleGun,
      { kind: 'arm', x: -17, y: -93.5, w: 47, h: 11, color: uniform.sleeve },
    ],
  }
}

export const rifleman: UnitDef = {
  id: 'rifleman',
  name: 'Rifleman',
  squadSize: 5,
  cooldown: 10,
  height: 36,
  health: 100,
  weapon: rifle,
  walkSpeed: 24.5,
  jogSpeed: 30,
  kneels: true,
  gaits: {
    walk: { reach: 43.56, planted: 0.56, shift: 2, tilt: 0.55, lift: 6, lead: -2, sit: 0.6, bounce: -0.8, lean: 0 },
    jog: { reach: 30.06, planted: 0.36, shift: 4, tilt: 0.65, lift: 15, lead: -6, sit: 0.8, bounce: 1.6, lean: 0.15 },
  },
  settleTime: 0.5,
  carryAngle: 0.24,
  figure: riflemanFigure(GREEN),
}

/**
 * A gunner and a loader. No card has them yet, because their looks are not final. Until then they
 * stand in as riflemen, so the rules can be tested.
 */
export const machineGunner: UnitDef = {
  ...rifleman,
  id: 'machine-gunner',
  name: 'Machine gunner',
  squadSize: 2,
  cooldown: 30,
  weapon: beltGun,
}

export const enemyRifleman: UnitDef = {
  ...rifleman,
  id: 'enemy-rifleman',
  name: 'Enemy rifleman',
  figure: riflemanFigure(GRAY),
}
