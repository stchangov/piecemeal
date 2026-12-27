import type { Range } from './effects.ts'

// What a small bullet does to a man, for the drawing only. The numbers come from "Hits" in
// docs/animation-reference.html, the look called final. Distances are in figure units, a man is 147
// tall, x is forward and y goes down from the ground. Angles are in radians, times in seconds.

/** Where a round can land. */
export type HitZone = 'head' | 'shoulder' | 'chest' | 'belly' | 'leg'

/** How hard it lands: one strong round, one of many out of a fast weapon, or the one that kills. */
export type HitForce = 'single' | 'burst' | 'kill'

/** Which of his colors a piece has. */
export type PieceColor = 'cloth' | 'gear' | 'skin'

export interface HitPiece {
  w: number
  h: number
  color: PieceColor
  /** Speeds away from the shooter, and up. */
  back: Range
  up: Range
}

export interface HitForceLook {
  pieces: readonly HitPiece[]
  /** Tiny bits that never stay on the ground, and pale dust out of his back. */
  crumbs: { count: number; size: number; time: number }
  dust: { count: number; size: number; time: number }
  /** Size of the flat burst where the round goes in. */
  entry: number
  /** Blocks of his body that are gone for good. With turns, every other round takes one from the front instead. */
  bite: { back: number; front: number; turns?: boolean }
  /** How long the blocks around the round flash. */
  flash: number
  /** How far the row of blocks it lands in is pushed back through him. */
  shove: number
  /** How much of the body's answer below he shows. */
  strength: number
}

const piece = (w: number, h: number, color: PieceColor, back: Range, up: Range): HitPiece => ({ w, h, color, back, up })

export const hitForces: Readonly<Record<HitForce, HitForceLook>> = {
  single: {
    pieces: [piece(36, 15, 'cloth', [250, 290], [190, 230]), piece(18, 15, 'gear', [150, 210], [280, 350]), piece(14, 12, 'cloth', [330, 400], [130, 210])],
    crumbs: { count: 4, size: 7, time: 0.45 }, dust: { count: 5, size: 15, time: 0.26 },
    entry: 30, bite: { back: 3, front: 1 }, flash: 0.05, shove: 24, strength: 1,
  },
  burst: {
    pieces: [piece(20, 11, 'cloth', [170, 330], [140, 290])],
    crumbs: { count: 2, size: 6, time: 0.35 }, dust: { count: 2, size: 11, time: 0.18 },
    entry: 17, bite: { back: 1, front: 1, turns: true }, flash: 0.033, shove: 15, strength: 0.36,
  },
  kill: {
    pieces: [
      piece(48, 20, 'cloth', [250, 290], [230, 270]), piece(26, 20, 'gear', [330, 390], [300, 370]), piece(22, 17, 'cloth', [150, 200], [340, 420]),
      piece(17, 14, 'gear', [410, 470], [170, 240]), piece(14, 12, 'cloth', [90, 150], [240, 330]), piece(12, 11, 'skin', [240, 300], [380, 450]),
    ],
    crumbs: { count: 6, size: 8, time: 0.55 }, dust: { count: 8, size: 20, time: 0.34 },
    entry: 46, bite: { back: 3, front: 2 }, flash: 0.067, shove: 30, strength: 1.15,
  },
}

/**
 * How his body answers one strong round. tip: his body turns from the hips, below 0 back. nod: his head on top of that.
 * gun: his muzzle, below 0 up. back: his hips are pushed back. sink: they drop. foot: the struck leg is knocked back.
 * hat: his helmet is turned this far, and stays turned.
 */
export interface HitAnswer {
  tip: number
  nod: number
  gun: number
  back: number
  sink: number
  foot?: number
  hat?: number
}

export const hitZones: Readonly<Record<HitZone, { y: number; answer: HitAnswer }>> = {
  head: { y: -136, answer: { tip: -0.2, nod: -0.52, gun: -0.16, back: 4, sink: 2, hat: -0.42 } },
  shoulder: { y: -97, answer: { tip: -0.46, nod: 0.3, gun: -0.4, back: 8, sink: 2 } },
  chest: { y: -82, answer: { tip: -0.34, nod: 0.34, gun: -0.2, back: 13, sink: 4 } },
  belly: { y: -62, answer: { tip: 0.36, nod: 0.24, gun: 0.3, back: 17, sink: 9 } },
  leg: { y: -34, answer: { tip: 0.26, nod: 0.1, gun: 0.22, back: 2, sink: 13, foot: 25 } },
}

/** Where rounds land, each as often as it is listed. A round that kills never lands on the head, unless it is a headshot. */
export const hitPlaces = {
  standing: ['chest', 'belly', 'shoulder', 'leg', 'chest', 'head'],
  /** On one knee, or with a wall in front of him. */
  low: ['chest', 'belly', 'shoulder', 'belly', 'chest', 'head'],
  /** Only his shoulders and head are up. */
  lying: ['shoulder', 'head'],
} as const satisfies Record<string, readonly HitZone[]>

export const hitMotion = {
  /** A strong round: this much at once, held until the first moment, all of it at the second, gone at the third. */
  jolt: { first: 0.7, hold: 0.033, full: 0.075, end: 0.48 },
  /** One of many: up at once, then gone. */
  quick: { first: 0.5, full: 0.033, end: 0.26 },
  /** The struck row of blocks is held back until the first moment and home again at the second. His head goes along with this share of the top row. */
  row: { hold: 0.06, home: 0.24, spread: 0.8, most: 30, head: 0.5 },
  /** The half step back after a strong round. The front foot goes later than the back one. */
  step: { back: 15, lift: 7, starts: 0.02, out: 0.12, home: 0.5, done: 0.72, frontAfter: 0.13, far: 20, near: 12 },
  /** Every round of a burst leaves him leaning a little further back, up to so many rounds. */
  push: { tip: -0.045, back: 3.2, most: 6, in: 0.08, from: 0.35, to: 0.95 },
  /** A burst never folds him forward: that part turns into a little lean back. */
  noFold: -0.35,
  /** A kneeling man moves his weapon and hips by only this share. */
  kneeling: { gun: 0.5, sink: 0.3 },
  /** The jolt gives way to the fall. */
  falls: { from: 0.05, to: 0.3, left: 0.2 },
  /** However many rounds hit him at once. */
  most: { tip: [-0.55, 0.5] as Range, nod: [-0.6, 0.45] as Range, back: 24, sink: 22, foot: 30 },
  /** The knocked back foot tips onto its toe. */
  bootTurn: 0.027,
  /** His helmet turns this quickly, and jerks this much further. */
  hat: { time: 0.05, jerk: 0.5, burst: 0.5 },
  /** A second round on the helmet takes it off. */
  helmet: { back: 90, up: 330, spin: 11 },
  /** Seconds after which only what stays with him is left of a hit. */
  over: 1,
} as const

/** The blocks around the round flash, his clothes in the first color and his gear in the second. */
export const hitFlash = { reach: 17, cloth: '#fff8e4', gear: '#ffd56b' } as const

/** A leg that was hit has lost part of its thigh. */
export const bittenLeg = { from: 0.35, wide: 8, forward: 3 } as const

/** The burst on the side the round goes in: big, then small, then gone. */
export const hitEntry = { ahead: 14, big: 0.033, time: 0.067, small: 0.6, outer: '#ffd56b', inner: '#fff8e4' } as const

/** What flies out of his back. */
export const hitDebris = {
  gravity: 1100,
  /** Most hits whose pieces still show. The oldest are reused first. Every hit leaves 1 to 6 pieces. */
  limit: 140,
  /** Behind his middle, where they come out, and how far apart up and down. */
  behind: 34,
  apart: 22,
  spin: [5, 14] as Range,
  /** They come to rest up to this far before or behind his feet. */
  floor: 16,
  glows: 0.05,
  /** Every bounce keeps this share of the fall, and of the way they go. */
  bounces: 3,
  bounce: 0.36,
  keep: 0.35,
  /** Seconds until a piece starts to fade, and how long that takes. */
  stay: 5,
  fade: 1,
  /** Pieces this small, width times height, only lie there for a moment. */
  small: { area: 170, rest: 1.5, fade: 0.5 },
  /** Cloth dust is his own color, mixed this far into sand, and white now and then. */
  sand: '#f4eacc',
  pale: { first: 0.7, other: 0.35 },
} as const
