// Look and timing of effects shared by every setting. The numbers come from
// docs/animation-reference.html. Distances and speeds are in figure units, where a
// soldier is 147 tall, and are scaled to each unit's height when drawn.

/** A range to pick from at random. */
export type Range = readonly [min: number, max: number]

export const debris = {
  gravity: 1100,
  /** Most pieces on screen at once. The oldest are reused first. */
  limit: 400,
  /** Seconds a piece lies there, then seconds it takes to fade. */
  stay: 6,
  fade: 1,
  hotColors: ['#ffd56b', '#ef9f27'],
} as const

/** How a weapon points into a neighboring lane. */
export const laneAim = {
  /** Up or down from level, in radians. About seven degrees. */
  angle: 0.12,
  /** Seconds to swing from level to the full angle. */
  time: 0.2,
} as const

/** Down on one knee to shoot. Matches style A of "Kneeling and reloading" on the page. */
export const kneeling = {
  /** How far the hips sink. */
  drop: 24,
  /** Each leg from hip to ankle, then the middle of the boot and its turn. */
  near: { hip: { x: 9, y: -26 }, ankle: { x: 23, y: -10 }, boot: { x: 25, y: -6, angle: 0 } },
  far: { hip: { x: -4, y: -13 }, ankle: { x: -32, y: -8 }, boot: { x: -39, y: -10, angle: 1.57 } },
  /** He leans forward a little, and holds head and weapon level. */
  lean: 0.05,
  /** Share of the recoil that kneeling takes away. */
  steady: 0.45,
} as const

/** The kick and flash of one shot. */
export const shot = {
  kick: 6,
  kickDecay: 14,
  rockDecay: 7.5,
  rockAngle: 0.15,
  flashTime: 0.06,
  /** Placed from the end of the barrel. */
  flash: [
    { x: 0, y: -91, w: 14, h: 22, color: '#ef9f27' },
    { x: 8, y: -86, w: 16, h: 12, color: '#ffd56b' },
    { x: 2, y: -84, w: 12, h: 8, color: '#fff3c4' },
  ],
} as const

/** What a small bullet does to a soldier. */
export const smallArms = {
  /** Size of the blocks each area breaks into. Smaller on the head, so losing a few leaves it whole. */
  blockSize: { torso: 11, head: 7.5 },
  flashTime: 0.05,
  flashColor: '#ffe08a',
  flinchAngle: 0.3,
  /** Share of the flinch left after one second. */
  flinchDecay: 0.004,
  /** Forward of the middle, where the bullet lands. */
  hitX: 16,
  /** Below the arm and weapon, so the hole can be seen. */
  hitHeight: [48, 72] as Range,
  blocksPerHit: [1, 2] as Range,
  /** Blocks fly away from the shooter. */
  blockSpeed: [60, 300] as Range,
  blockRise: [160, 420] as Range,
  blockSpin: 14,
  blockHot: 0.1,
} as const

/** How a part is thrown. Back is away from the shooter. */
export interface Throw {
  back: number
  up: number
  spin: number
}

/** A death where he falls in one piece. Times are seconds after the hit. */
export interface Death {
  /** How hard the hit snaps him back. 1 is a full flinch. */
  flinch: number
  /** Blocks that break off, from which part, and how high up the bullet lands. */
  blocks: Range
  blocksFrom: 'torso' | 'head'
  hitHeight: Range
  /** Steps back this far. */
  stagger: number
  staggerTime: number
  /** Leans back until he falls. */
  lean: number
  /** Head tilt before he falls, then as he lies. Positive is back. */
  nod: number
  nodTime: number
  lyingNod: number
  /** His feet spread and his hips sink, as his legs give way. */
  spread: number
  sink: number
  giveWayTime: number
  fallAt: number
  fallTime: number
  fallAngle: number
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
}

/** The usual death from a small bullet. */
export const fallDeath: Death = {
  flinch: 1,
  blocks: [4, 4],
  blocksFrom: 'torso',
  hitHeight: [68, 92],
  stagger: 22,
  staggerTime: 0.35,
  lean: 0.12,
  nod: -0.25,
  nodTime: 0.35,
  lyingNod: 0.2,
  spread: 13,
  sink: 0,
  giveWayTime: 0.25,
  fallAt: 0.5,
  fallTime: 0.42,
  fallAngle: 1.5,
  slide: 0,
  lieHeight: 22,
  weaponAt: 0.45,
  weapon: { back: -30, up: 150, spin: -4 },
  letGoTime: 0.3,
  helmetAt: 0.92,
  helmet: { back: 170, up: 260, spin: 12 },
}

/** A smaller version of the sniper's head hit. The head stays on and he drops where he stands. */
export const headshotDeath: Death = {
  flinch: 0.4,
  blocks: [3, 3],
  blocksFrom: 'head',
  hitHeight: [118, 130],
  stagger: 0,
  staggerTime: 0.1,
  lean: 0,
  nod: 0.3,
  nodTime: 0.1,
  lyingNod: 0.2,
  spread: 26,
  sink: 26,
  giveWayTime: 0.26,
  fallAt: 0.16,
  fallTime: 0.36,
  fallAngle: 1.5,
  slide: 70,
  lieHeight: 22,
  weaponAt: 0.08,
  weapon: { back: -40, up: 60, spin: -3 },
  letGoTime: 0.15,
  helmetAt: 0,
  helmet: { back: 150, up: 520, spin: 16 },
}

/** A dead soldier on the ground. */
export const body = {
  /** Seconds he lies there, then seconds he takes to fade. */
  stay: 6,
  fade: 1,
  /** Dust thrown up as he lands. */
  dust: {
    color: '#a8a294',
    pieces: 10,
    size: [5, 11] as Range,
    speed: [-220, 220] as Range,
    rise: [40, 320] as Range,
    stay: 0.5,
    fade: 0.5,
  },
} as const
