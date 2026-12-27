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

/** One leg in a moment of a slide, from his hips on the ground. Boot is its turn. */
export interface SlideLeg {
  knee: readonly [x: number, y: number]
  ankle: readonly [x: number, y: number]
  boot: number
  /** The foot stands on the ground here while his body goes past it, measured from the spot of the hit. */
  planted?: boolean
}

/** One moment of a slide. Y goes down from the ground, so heights are below 0. */
export interface SlideKey {
  at: number
  /** Height of his hips, and how far his upper body tips forward. */
  hips: number
  tip: number
  arm: { angle: number; length: number }
  /** The leg he stumbles onto, and the one behind it. */
  lead: SlideLeg
  trail: SlideLeg
}

/** His run carries him on while he falls. He goes from however he was jogging through each moment in turn. */
export interface Slide {
  /** The higher, the longer he keeps his speed. He goes this many seconds' worth of his jog in all. */
  slowing: number
  /** How high he lifts a foot that has to come forward first. */
  stepLift: number
  /** When his bent arm straightens. */
  armStraightens: Range
  keys: readonly SlideKey[]
}

/**
 * What moves when a man on one knee dies behind a wall. shift: his body goes forward. hips: they come down.
 * tip and nod: his body and his head turn forward. hand: where it reaches, seen from his body. gun: his weapon
 * goes forward, down, and turns muzzle down, whatever his body does.
 */
export type WallMove = 'shift' | 'hips' | 'tip' | 'nod' | 'handX' | 'handY' | 'gunX' | 'gunY' | 'gunTurn'

/** Like Eased. A fall gets faster and faster instead of easing. */
export type WallEased = readonly [by: number, from: number, to: number, how?: 'falls']

/** He stays down on his knee while the rest of him falls, all from the pose of a man kneeling to shoot. */
export interface WallFall {
  moves: Partial<Record<WallMove, readonly WallEased[]>>
  /** Seconds in which what he was doing when he was hit, such as reloading, gives way to that pose. */
  settle: number
  /** He ends up on the ground and not on the wall, so he throws up dust. */
  lands: boolean
}

/** A man killed lying down: he goes limp where he is. Given is where his body ends up, turned forward, and how his head and arm drop. */
export interface Limp {
  time: number
  hips: number
  tip: number
  nod: number
  arm: { angle: number; length: number }
  /** His arm as he still holds what he lay behind. */
  held: { angle: number; length: number }
}

/** A death where he falls in one piece. */
export interface Death {
  /** How much of the killing round his body shows on top of this death. 1 is all of it. */
  jolt: number
  /** The round lands on his head and takes this many blocks out of it. Else it lands on his body. */
  headBlocks?: number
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
  /** Goes forward as he tips, so he can come down on the spot instead of behind it. */
  forward: number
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
  /** Holds on to his weapon, so not for a man who works one together with others. */
  needsWeapon?: boolean
  /** Not for a man climbing a wall. */
  offWalls?: boolean
  /** Falls or goes forward, so he needs this much room up to the middle of the next wall, in screen pixels. */
  needsRoom?: number
  /** Only for a man who is jogging. Then only this, the pieces that come off and the dust are used. */
  slide?: Slide
  /** Only for a man kneeling in his place behind a wall. Then only this, the pieces that come off and the weapon and helmet he throws are used. */
  wallFall?: WallFall
  /** Only for a man who is lying down. */
  limp?: Limp
  /** Only for a man close to a blast. Then only this, the pieces that come off, the weapon and helmet he throws and the dust are used. */
  blown?: 'boots' | 'draped' | 'tossed'
}

/** What they share: the bullet lands on his body. */
const bodyHit = { jolt: 1, lieHeight: 22, forward: 0, letGoTime: 0.3 } as const

/** Room to fall forward. */
const ROOM_TO_FALL = 45

/** The usual one: he staggers and falls on his back. */
export const fallDeath: Death = {
  ...bodyHit,
  moves: { back: [[22, 0, 0.35]], lean: [[0.12, 0.175, 0.5]], look: [[-0.25, 0, 0.35]], spread: [[13, 0, 0.25]] },
  fallAt: 0.5, fallTime: 0.42, fallAngle: 1.5, lyingNod: 0.2,
  weaponAt: 0.45, weapon: { back: -10, up: 150, spin: -4 },
  helmetAt: 0.92, helmet: { back: 170, up: 260, spin: 12 },
}

/** "Down on one knee": he sinks holding his chest, sways, then tips over forward. */
export const kneeDeath: Death = {
  ...bodyHit,
  moves: {
    back: [[12, 0, 0.25]], lean: [[-0.1, 0.2, 0.6]], look: [[-0.35, 0.45, 0.85], [0.25, 1, 1.35], [-0.3, 1.4, 1.65]],
    spread: [[22, 0.2, 0.6]], sink: [[22.8, 0.2, 0.6]], flail: [[0.95, 0.1, 0.35]],
  },
  sways: [{ move: 'lean', by: 0.08, speed: 4.5, times: [0.2, 0.6, 2, 2.2] }],
  fallAt: 1.6, fallTime: 0.42, fallAngle: -1.49, lyingNod: 0,
  weaponAt: 0.25, weapon: { back: -40, up: 200, spin: -5 },
  helmetAt: 2.02, helmet: { back: -150, up: 200, spin: 10 },
  needsRoom: ROOM_TO_FALL,
}

/** "Spun around": the hit whips him around twice and he drops face down. */
export const spinDeath: Death = {
  ...bodyHit,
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
  ...bodyHit,
  moves: { back: [[26, 0, 0.45]], lean: [[0.1, 0.1, 0.35]], look: [[0.2, 0.15, 0.55]], spread: [[13.6, 0.05, 0.25]] },
  shots: [0.57, 0.67, 0.77, 0.87],
  fallAt: 0.37, fallTime: 0.62, fallAngle: 1.49, lyingNod: 0.2,
  weaponAt: 0.99, weapon: { back: -40, up: 120, spin: -5 },
  helmetAt: 0.99, helmet: { back: 170, up: 240, spin: 10 },
  onFeet: true,
}

/** "Leaning on his rifle": he props himself up on his weapon for a moment, then it slips and he goes with it. */
export const leanDeath: Death = {
  ...bodyHit,
  moves: {
    back: [[10, 0, 0.25]], lean: [[-0.16, 0.15, 0.55], [-0.1, 1.6, 1.75]], look: [[-0.45, 0.55, 1.05], [0.175, 1.15, 1.4], [-0.175, 1.6, 1.75]],
    spread: [[18.8, 0.15, 0.55]], sink: [[13.2, 0.15, 0.55], [7.2, 0.95, 1.55]], flail: [[0.8, 0.15, 0.55]], droop: [[0.47, 0.15, 0.55]],
  },
  sways: [{ move: 'back', by: 2, speed: 5, times: [0.15, 0.55, 1.6, 1.75] }],
  fallAt: 1.67, fallTime: 0.4, fallAngle: -1.49, lyingNod: 0,
  weaponAt: 1.65, weapon: { back: -70, up: 60, spin: 4 },
  helmetAt: 2.07, helmet: { back: -160, up: 200, spin: 10 },
  onFeet: true, needsWeapon: true, needsRoom: ROOM_TO_FALL,
}

/** "Rolling helmet": he drops, and his helmet rolls away on its rim and rocks to a stop. */
export const rollingHelmetDeath: Death = {
  ...bodyHit,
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

/** "Killed while jogging", A: a stumbling step, then he pitches onto his face and slides. */
export const slideDeath: Death = {
  ...bodyHit,
  jolt: 0.5,
  moves: {},
  fallAt: 0.34, fallTime: 0.2, fallAngle: 0, lyingNod: 0, lieHeight: 0,
  weaponAt: 0.1, weapon: { back: -104, up: 190, spin: -1.4 },
  helmetAt: 0.46, helmet: { back: -74, up: 170, spin: -13 },
  // The edge of his helmet comes to rest up to 52 pixels ahead, and the bags start 16 before the middle of a wall.
  needsRoom: 70,
  slide: {
    slowing: 0.3, stepLift: 6, armStraightens: [0.05, 0.3],
    keys: [
      {
        at: 0.15, hips: -43, tip: -0.04, arm: { angle: 0.25, length: 50 },
        lead: { knee: [36, -24], ankle: [34, -9], boot: 0, planted: true }, trail: { knee: [-14, -25], ankle: [-30, -10], boot: 0.6 },
      },
      {
        at: 0.34, hips: -30, tip: 0.75, arm: { angle: -0.1, length: 50 },
        lead: { knee: [20, -13], ankle: [2, -9], boot: 0.3 }, trail: { knee: [4, -9], ankle: [-24, -12], boot: 1.2 },
      },
      {
        at: 0.54, hips: -24, tip: 1.52, arm: { angle: -0.72, length: 47 },
        lead: { knee: [-18, -9], ankle: [-40, -10], boot: 1.57 }, trail: { knee: [-24, -10], ankle: [-46, -11], boot: 1.57 },
      },
    ],
  },
}

/** What the three deaths behind a wall share. They use none of the other moves. */
const wallHit = { ...bodyHit, jolt: 0.5, moves: {}, fallAngle: 0, lyingNod: 0, lieHeight: 0 } as const
/** He keeps his helmet, or his weapon stays on the wall. */
const NEVER = Infinity
const NOT_THROWN: Throw = { back: 0, up: 0, spin: 0 }

/** "Behind a wall", A: the hit brings him up off his knee and he folds forward over the bags. His weapon goes over the wall. */
export const overWallDeath: Death = {
  ...wallHit,
  fallAt: 0.22, fallTime: 0.53,
  // It has come down on the far side by then.
  weaponAt: 0.95, weapon: NOT_THROWN,
  helmetAt: 0.55, helmet: { back: -200, up: 190, spin: -9 },
  wallFall: {
    settle: 0.2, lands: false,
    moves: {
      shift: [[14, 0.22, 0.75]], hips: [[-14, 0, 0.22]],
      tip: [[-0.25, 0, 0.22], [1.3, 0.22, 0.75]], nod: [[-0.3, 0, 0.22], [0.75, 0.75, 0.95]],
      handX: [[46, 0.22, 0.75]], handY: [[36, 0.22, 0.75]],
      gunX: [[154, 0.22, 0.75]], gunY: [[-30, 0.22, 0.485], [30, 0.485, 0.75], [55, 0.55, 0.95]], gunTurn: [[3.14, 0.15, 0.9]],
    },
  },
}

/** "Behind a wall", B: his legs give out and he slides down the bags. His weapon stays on top. */
export const downWallDeath: Death = {
  ...wallHit,
  fallAt: 0.25, fallTime: 0.75,
  weaponAt: NEVER, weapon: NOT_THROWN,
  helmetAt: NEVER, helmet: NOT_THROWN,
  wallFall: {
    settle: 0.2, lands: false,
    moves: {
      shift: [[6, 0.25, 1]], hips: [[10, 0.25, 1]],
      tip: [[-0.3, 0, 0.12], [0.3, 0.12, 0.35], [0.42, 0.25, 1], [0.3, 1.15, 1.45]],
      nod: [[-0.5, 0, 0.12], [0.5, 0.12, 0.35], [0.55, 0.25, 1], [0.3, 1.15, 1.45]],
      handX: [[14, 0.25, 1]], handY: [[52, 0.25, 1]],
      gunX: [[16, 0.2, 0.6]], gunY: [[-4, 0.2, 0.6]], gunTurn: [[-0.3, 0.2, 0.6]],
    },
  },
}

/** "Behind a wall", C: a hard hit knocks him back off the wall, and his weapon flies back over him. */
export const offWallDeath: Death = {
  ...wallHit,
  fallAt: 0, fallTime: 0.5,
  weaponAt: 0, weapon: { back: 185, up: 330, spin: 7.85 },
  helmetAt: 0.42, helmet: { back: 170, up: 170, spin: 10 },
  wallFall: {
    settle: 0.2, lands: true,
    moves: {
      shift: [[-10, 0, 0.5, 'falls']], hips: [[-2, 0, 0.5, 'falls']],
      tip: [[-1.56, 0, 0.5, 'falls'], [0.1, 0.5, 0.625], [-0.1, 0.625, 0.75]], nod: [[-0.5, 0, 0.15], [0.5, 0.5, 0.7]],
      handX: [[-60, 0, 0.5, 'falls']], handY: [[-30, 0, 0.5, 'falls']],
    },
  },
}

/** A headshot. A smaller version of the sniper's head hit: the head stays on and he drops where he stands. */
export const headshotDeath: Death = {
  jolt: 1, headBlocks: 3,
  moves: { look: [[0.3, 0, 0.1]], spread: [[26, 0, 0.26]], sink: [[26, 0, 0.26]] },
  fallAt: 0.16, fallTime: 0.36, fallAngle: 1.5, lyingNod: 0.2, forward: 70, lieHeight: 22,
  weaponAt: 0.08, weapon: { back: -20, up: 60, spin: -3 },
  letGoTime: 0.15,
  helmetAt: 0, helmet: { back: 150, up: 520, spin: 16 },
}

/** For whoever lies behind his weapon. His weapon stays where it is. */
export const proneDeath: Death = {
  jolt: 0.4, headBlocks: 2,
  moves: {}, limp: { time: 0.35, hips: -24, tip: 1.5, nod: 0.25, arm: { angle: -1.35, length: 47 }, held: { angle: -1.1, length: 50 } },
  fallAt: 0, fallTime: 0.35, fallAngle: 0, lyingNod: 0, forward: 0, lieHeight: 0,
  weaponAt: Infinity, weapon: { back: 0, up: 0, spin: 0 }, letGoTime: 0.1,
  helmetAt: 0.05, helmet: { back: 60, up: 160, spin: 6 },
}

/** What the three deaths by a blast share. */
const blast = { jolt: 0, lieHeight: 0, forward: 0, letGoTime: 0.1, moves: {}, fallAngle: 0, lyingNod: 0, fallAt: 0, weaponAt: 0, helmetAt: 0 } as const

/** From C in "Stronger blast". The closest man is thrown out of his boots, the next one onto the bags, and anyone else away from it, forward or back. */
export const blastDeaths = {
  boots: { ...blast, blown: 'boots', fallTime: 0.76, weapon: { back: -110, up: 515, spin: -8 }, helmet: { back: 60, up: 720, spin: 7.4 } },
  draped: { ...blast, blown: 'draped', fallTime: 0.49, weapon: { back: -161, up: 470, spin: -5.7 }, helmet: { back: 95, up: 560, spin: 4.8 } },
  back: { ...blast, blown: 'tossed', fallTime: 0.56, weapon: { back: 94, up: 400, spin: 5 }, helmet: { back: -60, up: 470, spin: -5 } },
  forward: { ...blast, blown: 'tossed', fallTime: 0.56, weapon: { back: -94, up: 400, spin: -5 }, helmet: { back: 60, up: 470, spin: 5 } },
} as const satisfies Record<string, Death>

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
  /** For a man who is jogging and has room to slide, instead of all the others. */
  jogging: [{ death: slideDeath, share: 1 }],
  /** For a man kneeling in his place behind a wall, instead of all the others. */
  behindWall: [
    { death: overWallDeath, share: 1 },
    { death: downWallDeath, share: 1 },
    { death: offWallDeath, share: 1 },
  ],
  /** Few is at most this many others who were hit in the last so many seconds. */
  few: { others: 1, seconds: 2.5 },
  /** Two men this close together, in screen pixels, never get the same death right after one another. */
  near: 90,
} as const

/** The sparks out of the barrel in "Last shots". */
export const lastShot = { sparks: 5, speed: [120, 520] as Range, spread: [-60, 60] as Range, size: [6, 13] as Range, stay: 0.12, fade: 0.2, colors: ['#fff3c4', '#ffd56b', '#ef9f27'] } as const
