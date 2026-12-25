import type { Range } from './effects.ts'

// How a man dies from a small bullet, for the drawing only. The timing and distances come from
// docs/animation-reference.html. Distances are in figure units, angles in radians, and times are
// seconds after the hit.

/** How a part is thrown. Back is away from the shooter. */
export interface Throw {
  back: number
  up: number
  spin: number
}

/**
 * What can move before he falls. back: steps away from the shooter. lean and look: his body and head,
 * above 0 is back. spread: his feet apart. sink: his hips down. flail: how far his arm swings
 * forward and up from hanging down. droop: his weapon points down.
 */
export type Move = 'back' | 'lean' | 'look' | 'spread' | 'sink' | 'flail' | 'droop'

/** Moves by this much between two moments, easing in and out. Several add up. */
export type Eased = readonly [by: number, from: number, to: number]

/** A death where he falls in one piece. */
export interface Death {
  /** How hard the hit snaps him back. 1 is a full flinch. */
  flinch: number
  /** Blocks that break off, from which part, and how high up the bullet lands. */
  blocks: Range
  blocksFrom: 'torso' | 'head'
  hitHeight: Range
  moves: Partial<Record<Move, readonly Eased[]>>
  /** Moves back and forth, growing from the first moment to the second and dying out from the third to the fourth. */
  sways?: readonly { move: Move; by: number; speed: number; times: readonly [number, number, number, number] }[]
  /** Whipped around: he faces the other way every so many seconds, this often. Ends facing away. */
  turns?: { every: number; count: number }
  /** When his weapon fires as he goes down. Only a look: these shots hit nobody. */
  shots?: readonly number[]
  fallAt: number
  fallTime: number
  /** Above 0 he falls back, below 0 forward. */
  fallAngle: number
  /** Head tilt as he lies. */
  lyingNod: number
  /** Slides forward as he tips, so he can come down on the spot instead of behind it. */
  slide: number
  /** Raises the body as it turns, so it lies on the ground and not in it. */
  lieHeight: number
  weaponAt: number
  weapon: Throw
  /** The arm swings loose over this long, starting just before he drops the weapon. */
  letGoTime: number
  helmetAt: number
  helmet: Throw
  /** Instead of being thrown, his helmet hops off and rolls away, then rocks to a stop. */
  roll?: {
    hop: { time: number; along: number; up: number; turn: number }
    roll: { time: number; along: number; turn: number; slowing: number }
    rock: { by: number; speed: number; decay: number }
  }
  /** The hit pulls him up from his knee, or off a wall he is climbing. */
  straightens?: boolean
  /** Not for a man who kneels or climbs. */
  onFeet?: boolean
  /** Not for a man climbing a wall. */
  offWalls?: boolean
  /** Not for a man right behind a wall, because he falls or goes forward. */
  needsRoom?: boolean
}

/** What they share: the bullet lands in the chest and a few blocks break off. */
const chestHit = { flinch: 1, blocks: [4, 4], blocksFrom: 'torso', hitHeight: [68, 92], lieHeight: 22, slide: 0, letGoTime: 0.3 } as const

/** The usual one: he staggers and falls on his back. */
export const fallDeath: Death = {
  ...chestHit,
  moves: { back: [[22, 0, 0.35]], lean: [[0.12, 0.175, 0.5]], look: [[-0.25, 0, 0.35]], spread: [[13, 0, 0.25]] },
  fallAt: 0.5, fallTime: 0.42, fallAngle: 1.5, lyingNod: 0.2,
  weaponAt: 0.45, weapon: { back: -10, up: 150, spin: -4 },
  helmetAt: 0.92, helmet: { back: 170, up: 260, spin: 12 },
}

/** "Down on one knee": he sinks holding his chest, sways, then tips over forward. */
export const kneeDeath: Death = {
  ...chestHit,
  moves: {
    back: [[12, 0, 0.25]], lean: [[-0.1, 0.2, 0.6]], look: [[-0.35, 0.45, 0.85], [0.25, 1, 1.35], [-0.3, 1.4, 1.65]],
    spread: [[22, 0.2, 0.6]], sink: [[22.8, 0.2, 0.6]], flail: [[0.95, 0.1, 0.35]],
  },
  sways: [{ move: 'lean', by: 0.08, speed: 4.5, times: [0.2, 0.6, 2, 2.2] }],
  fallAt: 1.6, fallTime: 0.42, fallAngle: -1.49, lyingNod: 0,
  weaponAt: 0.25, weapon: { back: -40, up: 200, spin: -5 },
  helmetAt: 2.02, helmet: { back: -150, up: 200, spin: 10 },
  needsRoom: true,
}

/** "Spun around": the hit whips him around twice and he drops face down. */
export const spinDeath: Death = {
  ...chestHit,
  blocks: [6, 6],
  moves: {
    back: [[58, 0, 0.65]], lean: [[-0.12, 0.45, 0.65]], look: [[0.15, 0, 0.1], [-0.15, 0.5, 0.65]],
    spread: [[11, 0.45, 0.65]], flail: [[1.5, 0, 0.1], [-1.5, 0.5, 0.65], [2.4, 0.55, 0.85]],
  },
  sways: [{ move: 'spread', by: 18, speed: 22, times: [0, 0.1, 0.5, 0.65] }],
  turns: { every: 0.13, count: 4 },
  fallAt: 0.63, fallTime: 0.42, fallAngle: 1.49, lyingNod: 0,
  weaponAt: 0.13, weapon: { back: -240, up: 420, spin: -15 },
  helmetAt: 0.26, helmet: { back: 190, up: 520, spin: 10 },
  straightens: true,
}

/** "Last shots": his finger tightens as he falls back, and his weapon fires into the sky. */
export const lastShotsDeath: Death = {
  ...chestHit,
  moves: { back: [[26, 0, 0.45]], lean: [[0.1, 0.1, 0.35]], look: [[0.2, 0.15, 0.55]], spread: [[13.6, 0.05, 0.25]] },
  shots: [0.57, 0.67, 0.77, 0.87],
  fallAt: 0.37, fallTime: 0.62, fallAngle: 1.49, lyingNod: 0.2,
  weaponAt: 0.99, weapon: { back: -40, up: 120, spin: -5 },
  helmetAt: 0.99, helmet: { back: 170, up: 240, spin: 10 },
  onFeet: true,
}

/** "Leaning on his rifle": he props himself up on his weapon for a moment, then it slips and he goes with it. */
export const leanDeath: Death = {
  ...chestHit,
  moves: {
    back: [[10, 0, 0.25]], lean: [[-0.16, 0.15, 0.55], [-0.1, 1.6, 1.75]], look: [[-0.45, 0.55, 1.05], [0.175, 1.15, 1.4], [-0.175, 1.6, 1.75]],
    spread: [[18.8, 0.15, 0.55]], sink: [[13.2, 0.15, 0.55], [7.2, 0.95, 1.55]], flail: [[0.8, 0.15, 0.55]], droop: [[0.47, 0.15, 0.55]],
  },
  sways: [{ move: 'back', by: 2, speed: 5, times: [0.15, 0.55, 1.6, 1.75] }],
  fallAt: 1.67, fallTime: 0.4, fallAngle: -1.49, lyingNod: 0,
  weaponAt: 1.65, weapon: { back: -70, up: 60, spin: 4 },
  helmetAt: 2.07, helmet: { back: -160, up: 200, spin: 10 },
  onFeet: true, needsRoom: true,
}

/** "Rolling helmet": he drops, and his helmet rolls away on its rim and rocks to a stop. */
export const rollingHelmetDeath: Death = {
  ...chestHit,
  moves: { back: [[22, 0, 0.35]], lean: [[0.12, 0.1, 0.4]], look: [[-0.2, 0.05, 0.35]], spread: [[13.6, 0.05, 0.25]] },
  fallAt: 0.4, fallTime: 0.42, fallAngle: 1.49, lyingNod: 0.2,
  weaponAt: 0.4, weapon: { back: -10, up: 150, spin: -4 },
  helmetAt: 0, helmet: { back: 0, up: 0, spin: 0 },
  roll: {
    hop: { time: 0.62, along: 75, up: 120, turn: Math.PI * 1.5 },
    roll: { time: 2.3, along: 235, turn: Math.PI * 3.5, slowing: 2.2 },
    rock: { by: 0.2, speed: 17, decay: 3.2 },
  },
  offWalls: true,
}

/** A headshot. A smaller version of the sniper's head hit: the head stays on and he drops where he stands. */
export const headshotDeath: Death = {
  flinch: 0.4, blocks: [3, 3], blocksFrom: 'head', hitHeight: [118, 130],
  moves: { look: [[0.3, 0, 0.1]], spread: [[26, 0, 0.26]], sink: [[26, 0, 0.26]] },
  fallAt: 0.16, fallTime: 0.36, fallAngle: 1.5, lyingNod: 0.2, slide: 70, lieHeight: 22,
  weaponAt: 0.08, weapon: { back: -20, up: 60, spin: -3 },
  letGoTime: 0.15,
  helmetAt: 0, helmet: { back: 150, up: 520, spin: 16 },
}

/** Which death a small bullet gives, when it is not a headshot. */
export const smallArmsDeaths = {
  /** How often each one comes up, compared with the others. */
  often: [
    { death: fallDeath, share: 4 },
    { death: kneeDeath, share: 3 },
    { death: spinDeath, share: 3 },
  ],
  /** Only when few men are dying. */
  rare: [
    { death: lastShotsDeath, share: 1.2 },
    { death: leanDeath, share: 1.2 },
    { death: rollingHelmetDeath, share: 0.7 },
  ],
  /** Few is at most this many others who were hit in the last so many seconds. */
  few: { others: 1, seconds: 2.5 },
  /** Two men this close together, in screen pixels, never get the same death right after one another. */
  near: 90,
  /** A man needs this much room up to the next wall to fall forward, in screen pixels. */
  roomToFall: 45,
} as const

/** The sparks out of the barrel in "Last shots". */
export const lastShot = { sparks: 5, speed: [120, 520] as Range, spread: [-60, 60] as Range, size: [6, 13] as Range, stay: 0.12, fade: 0.2, colors: ['#fff3c4', '#ffd56b', '#ef9f27'] } as const
