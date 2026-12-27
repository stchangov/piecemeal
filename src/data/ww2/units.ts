import type { Figure, FigurePart, UnitDef } from '../types.ts'
import { handGrenade } from './grenade.ts'
import { machineGun, rifleGun, submachineGun as submachineGunParts } from './guns.ts'
import { beltGun, rifle, submachineGun } from './weapons.ts'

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
const BLUE: Uniform = { torso: '#378add', sleeve: '#28639f', farSleeve: '#1c456f', leg: '#185fa5', farLeg: '#144e87', gear: '#185fa5' }
const BROWN: Uniform = { torso: '#ba7517', sleeve: '#865411', farSleeve: '#5d3b0c', leg: '#633806', farLeg: '#512e05', gear: '#633806' }
// Whoever helps with a heavy weapon is a little darker, so the two read apart.
const DARK_BROWN: Uniform = { torso: '#915b12', sleeve: '#70460e', farSleeve: '#54350a', leg: '#573105', farLeg: '#472804', gear: '#573105' }
const DARK_GRAY: Uniform = { torso: '#545a61', sleeve: '#41454a', farSleeve: '#313438', leg: '#4a4f56', farLeg: '#3d4147', gear: '#41464d' }

const pack = (x: number, y: number, w: number, h: number, color: string): FigurePart => ({ kind: 'pack', x, y, w, h, color })
/** On the loader's back: the board, then his two spare cans. */
const PACK: FigurePart[] = [
  pack(-44, -106, 22, 50, '#5f5030'),
  ...[-99.5, -75.5].flatMap((y) => [pack(-48, y, 24, 17, '#4b5a2a'), pack(-45, y + 4.5, 18, 9, '#586a30'), pack(-49, y - 1.5, 26, 3, '#36431d')]),
]

function figureWith(uniform: Uniform, gun: FigurePart[], worn: FigurePart[] = []): Figure {
  return {
    height: 147,
    farSleeve: uniform.farSleeve,
    parts: [
      { kind: 'leg', x: -13, y: -50, w: 16, h: 41, color: uniform.farLeg },
      { kind: 'boot', x: -14, y: -12, w: 20, h: 12, color: FAR_LEATHER },
      { kind: 'leg', x: -3, y: -50, w: 16, h: 41, color: uniform.leg },
      { kind: 'boot', x: -4, y: -12, w: 20, h: 12, color: LEATHER },
      ...worn,
      { kind: 'body', x: -24, y: -104, w: 48, h: 58, color: uniform.torso },
      { kind: 'vest', x: -16, y: -94, w: 32, h: 28, color: uniform.gear },
      { kind: 'head', x: -15, y: -134, w: 30, h: 30, color: SKIN },
      { kind: 'helmet', x: -22, y: -147, w: 44, h: 17, color: uniform.gear },
      ...gun,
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
  figure: figureWith(GREEN, rifleGun),
}

/** Fast and deadly up close, for taking walls: they fire on the move and throw a grenade. */
export const assaultTrooper: UnitDef = {
  ...rifleman,
  id: 'assault-trooper',
  name: 'Assault',
  cooldown: 20,
  weapon: submachineGun,
  grenade: handGrenade,
  jogSpeed: 36,
  kneels: false,
  // The same rhythm as a rifleman's jog, with longer steps.
  gaits: { walk: rifleman.gaits.walk, jog: { ...rifleman.gaits.jog, reach: 36.072 } },
  figure: figureWith(BLUE, submachineGunParts),
}

/** A gunner and a loader. */
export const machineGunner: UnitDef = {
  ...rifleman,
  id: 'machine-gunner',
  name: 'Machine gunner',
  squadSize: 2,
  cooldown: 30,
  weapon: beltGun,
  figure: figureWith(BROWN, machineGun),
  helperFigure: figureWith(DARK_BROWN, machineGun, PACK),
}

export const enemyRifleman: UnitDef = {
  ...rifleman,
  id: 'enemy-rifleman',
  name: 'Enemy rifleman',
  figure: figureWith(GRAY, rifleGun),
}

export const enemyMachineGunner: UnitDef = {
  ...machineGunner,
  id: 'enemy-machine-gunner',
  name: 'Enemy machine gunner',
  figure: figureWith(GRAY, machineGun),
  helperFigure: figureWith(DARK_GRAY, machineGun, PACK),
}

/** The same numbers and the same gun as the player's, until the enemy gets its own. */
export const enemyAssaultTrooper: UnitDef = {
  ...assaultTrooper,
  id: 'enemy-assault-trooper',
  name: 'Enemy assault',
  figure: figureWith(GRAY, submachineGunParts),
}
