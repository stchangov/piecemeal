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

/** A gun that falls in one piece, as it does in every death but a shell or bomb right on the man. */
export const droppedGun = {
  gravity: 1100,
  /** Most guns on the ground at once. The oldest goes first. */
  limit: 60,
  /** It bounces if it lands faster than this, and keeps these shares of its speed and spin. */
  bounceAbove: 110,
  bounce: { up: 0.3, along: 0.6, spin: 0.45 },
  /** Share of its speed left after each step on the ground. */
  slide: 0.85,
  /** Share of the turn to lying flat that is left after a second. */
  settle: 0.0001,
  /** It lies on two corners at least this share of its length apart, and give or take this many units flat. */
  footing: 0.33,
  slack: 0.5,
  /** Of the ways it can lie, only those at most this much taller than the lowest. */
  lowEnough: 1.3,
  /** It is drawn on top of pieces lying this close by, so they never bury it. */
  cover: 60,
} as const

/** The empty casing every shot throws out. It bounces once. How it leaves the gun depends on the weapon. */
export const casing = {
  gravity: 1000,
  /** Most casings on screen at once. The oldest are reused first. */
  limit: 160,
  /** Seconds until it starts to fade, counted from the shot, then seconds it takes to fade. */
  stay: 2.1,
  fade: 0.5,
  bounce: { up: 0.32, along: 0.5, spin: 0.6 },
  angle: [0, 3] as Range,
  spin: [-16, 16] as Range,
  /** It comes to rest this far above or below the man's feet. */
  scatter: [-3, 3] as Range,
  colors: ['#d9a63a', '#b98a2c'],
} as const

/** How a weapon points into a neighboring lane. */
export const laneAim = {
  /** Up or down from level, in radians. About seven degrees. */
  angle: 0.12,
  /** Seconds to swing from level to the full angle. */
  time: 0.2,
} as const

/** Jogging. The legs are in the gaits of each unit and the weapon in its carry. Matches "Jogging" on the page. */
export const jogging = {
  /** Seconds to change between walking and jogging. */
  changeTime: 0.25,
  /** Share of his lean that the head makes up for, and how much longer his neck is then. */
  headUp: 0.6,
  neck: 2,
} as const

/** Halfway through braking from a jog his hips sink and he leans back this far. Matches "Jog to a stop" on the page. */
export const stopping = { sink: 5, lean: 0.13 } as const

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

/** Going over a wall with one hand on top of it. Matches "Behind a wall" on the page. */
export const climbing = {
  /** On top he stands this far down in the bags, in screen pixels. */
  sinkIn: 1.5,
  /** Setting off from behind a wall, he is up on it by the time he walks at this share of his full speed. */
  upBy: 0.8,
  /** How far his hips sink toward his legs. */
  drop: 16,
  /** Where his feet are tucked to. */
  near: { x: 17, lift: 20, tilt: -0.1 },
  far: { x: -20, lift: 8, tilt: 0.5 },
  lean: 0.3,
  /** How far the weapon swings up in his other hand. */
  weaponUp: 0.75,
  shoulder: 8,
  /** His hand rests this far past the middle of the wall and above it, in screen pixels. */
  hand: { past: 1, above: 2 },
  /** His hand is down this much sooner than he is at the top. */
  handFirst: 1.6,
  /** The arm reaches this far past the spot, and is never longer than the limit. */
  reach: 7,
  longestArm: 56,
} as const

/** Waiting behind a friend's wall: both feet down, low, with the weapon pointing at the ground. */
export const crouching = {
  drop: 21,
  /** How far each foot moves out. */
  spread: 7,
  lean: 0.34,
  /** How far below level the weapon points, and how much lower he holds it. */
  weaponDown: 0.62,
  weaponDrop: 8,
  /** Seconds to go down and to get up again. Getting up never holds him back. */
  downTime: 0.45,
  upTime: 0.3,
  /** Each man goes down a little after the one in front of him. */
  apart: 0.14,
  /** Every so often he looks up over his friends. Seconds before the first look, between looks and for one look, and how far he comes up. */
  peek: { after: 1, every: 4.5, time: 0.9, up: 0.3, look: 0.14 },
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

/** Three straight straps hanging under a gun, straight down whatever way it points. */
export const sling = {
  thick: 5,
  /** The two low corners: how far along from the back end, and what share of the full depth. */
  corners: [{ along: 0.72, down: 1 }, { along: 0.3, down: 0.9 }],
  /** How far it swings while he walks, and back with a shot. */
  sway: 3,
  kick: 2.5,
  /** How far it still hangs when he is pinned. */
  tight: 5,
  /** Once the gun lies on the ground it drops flat in this many seconds, with its middle this high. */
  slackTime: 0.25,
  lies: 3,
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
  weapon: { back: -10, up: 150, spin: -4 },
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
  weapon: { back: -20, up: 60, spin: -3 },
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
