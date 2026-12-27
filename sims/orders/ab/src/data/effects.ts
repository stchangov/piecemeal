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
  /** Fired on the jog, it keeps this share of the man's speed. */
  keeps: 0.8,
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

/** On the jog under so much fire that he ducks: leaning far forward, head down. Matches "Ducked jog", B, on the page. Lengths are in figure units, angles in radians. */
export const duckedJog = {
  /** How far his hips sink and sit back over his feet, and how much of their bounce is left. */
  hip: 9,
  back: 9,
  bounce: 0.8,
  /** How far his body leans and his head tips over the ground, and how far his head sinks between his shoulders. */
  tip: 0.66,
  head: 0.4,
  neck: 9,
  /** How high his heels come up, compared with the usual jog. */
  lift: 13 / 15,
  /** How much his weapon sinks and rocks with his steps. */
  sag: 1,
  rocks: 0.04,
  /** Seconds to get into it and out again. */
  time: 0.26,
  /** Each man of a squad ducks this much later, so they don't all do it at once. */
  late: [0, 0.13, 0.05, 0.2, 0.1],
} as const

/** Halfway through braking from a jog his hips sink and he leans back this far. Matches "Jog to a stop" on the page. */
export const stopping = {
  sink: 5,
  lean: 0.13,
  /** When each foot comes down on the spot where he will stand, as shares of the stop, and how high it is lifted on the way. */
  firstFoot: [0, 0.55] as Range,
  secondFoot: [0.4, 1] as Range,
  lift: 6,
  /** The pose keeps up with a stop that is this much faster than a full one. */
  catchUp: 1.5,
} as const

/** How feet get back in place when he starts, stops or changes his mind in the middle of a step. Distances are in figure units. */
export const footwork = {
  /** Seconds and height of a quick step to put a foot right. */
  stepTime: 0.18,
  stepLift: 4,
  /** How far off a foot may be before he takes that step, standing and on the move. */
  offStanding: 2,
  offMoving: 10,
  /** Seconds in which a foot in the air makes up most of what it is off. */
  airTime: 0.06,
  /** Seconds to change between stepping forward, sideways and back. */
  turnTime: 0.15,
  /** He counts as standing after this many seconds without moving. */
  stillAfter: 0.05,
  /** Raised further than this on his way over a wall, his feet are off the ground. */
  lifted: 1,
  /** Moved further than this in one step, he was put somewhere else. */
  lost: 40,
} as const

/** Down on one knee to shoot. Matches the new knees under "Kneeling: old and new" on the page. */
export const kneeling = {
  /** How far the hips sink. */
  drop: 24,
  /**
   * Each leg: how far forward its hip is, the ankle, then the middle of the boot and its turn. Step is when
   * on the way down that foot goes to its spot, from 0 to 1, and lift how high. The near knee is up, the far one on the ground.
   */
  near: { hip: 8, ankle: { x: 28, y: -9 }, boot: { x: 29, y: -6, angle: 0 }, step: [0, 0.45] as Range, lift: 6 },
  far: { hip: -4, ankle: { x: -35, y: -8 }, boot: { x: -39, y: -10, angle: 1.57 }, step: [0.45, 1] as Range, lift: 5 },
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
  /** Once the gun lies on the ground it drops flat in this many seconds, with its middle this high. */
  slackTime: 0.25,
  lies: 3,
} as const

/** Size of the blocks each part breaks into. Smaller on the head, so losing a few leaves it whole. */
export const blockSize = { torso: 11, head: 7.5 } as const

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

/** Bullets in the air and where they land. Matches B under "Bullets" on the page, except the trails of each weapon. Distances are screen pixels, a man is 36 tall. */
export const bullets = {
  /** Pixels a second, so 300 pixels take 0.06 seconds. */
  speed: 5000,
  /** The front of the streak is this share of it. */
  headShare: 0.35,
  /** Most shots on screen at once. The oldest are reused first. */
  limit: 240,
  /** After so many seconds without a shot the next one starts a new burst. */
  burstGap: 0.4,
  /** Dirt or dust jumps up for this long. A dark mark stays longer. */
  puffTime: 0.38,
  scarTime: 1.1,
  dirt: ['#7a5a34', '#a8814c', '#5c4326'],
  dust: ['#fff8e4', '#7d6231', '#fff8e4'],
  /** How high above his feet a hit ends: on his feet, behind a wall, on one knee and lying down. */
  hits: { standing: 19, covered: 24, kneeling: 15, lying: 8 },
  /** A hit ends this far in front of his middle. */
  hitShort: 4,
  /** Where misses land on the ground. Short is before him, seen from the shooter, and the rest goes past him. Aside is up or down the lane. */
  misses: { shortShare: 0.65, short: [10, 18] as Range, past: [14, 26] as Range, aside: [2, 6] as Range },
  /** At a man behind a wall: this share hits the bags, from the front and from a neighboring lane, this far from the middle of the wall and this high. */
  bags: { front: 0.6, side: 0.4, out: [6, 9] as Range, high: [6, 15] as Range },
} as const

/** How much lower a man holds himself, in figure units and radians. */
export interface Lowering {
  /** How far his hips sink, and his head between his shoulders. */
  hip: number
  neck: number
  /** How far his body leans in, and how much his head tips toward his weapon on top of that. */
  tip: number
  nod: number
  /** How far his weapon is held up again, so it still clears a wall. */
  gun: number
}

/** Men under heavy fire do everything as usual, only lower. Matches "Suppressed" on the page: A for whoever works a team's weapon, B for everyone else. */
export const suppressedLook = {
  /** At full suppression: on his feet in the open, on his feet behind a wall, and on one knee. */
  man: {
    standing: { hip: 10, tip: 0.13, neck: 9, nod: 0.13, gun: 0 },
    atWall: { hip: 20, tip: 0.13, neck: 9, nod: 0.13, gun: 0 },
    kneeling: { hip: 6, tip: 0.09, neck: 10, nod: 0.13, gun: 6 },
  },
  gunner: {
    standing: { hip: 5, tip: 0.07, neck: 5, nod: 0.07, gun: 0 },
    wall: { hip: 4, tip: 0.06, neck: 6, nod: 0.07, gun: 0 },
    open: { hip: 0, tip: 0.04, neck: 6, nod: 0.06, gun: 0 },
  },
  helper: {
    standing: { hip: 10, tip: 0.13, neck: 9, nod: 0.13, gun: 0 },
    wall: { hip: 8, tip: 0.18, neck: 10, nod: 0.06, gun: 0 },
    open: { hip: 6, tip: 0.22, neck: 10, nod: 0.06, gun: 0 },
  },
  /** The look follows the rules no faster than this: seconds from 0 to 1, how long it stays after the last round, and seconds back to 0. */
  sink: 0.3,
  hold: 0.4,
  ease: 1.8,
  /** Seconds to change between standing in the open and at a wall. */
  changes: 0.3,
  /** The small flinch when a round lands within so many screen pixels: there in this time, then fading. Not again within so many seconds, and never weaker than this share. */
  jolt: { neck: 3, tip: 0.03, up: 0.05, fades: 9, apart: 0.5, near: 40, least: 0.3 },
  /** He straightens up from it as he falls, in this many seconds. */
  fallsOut: 0.3,
} as const
