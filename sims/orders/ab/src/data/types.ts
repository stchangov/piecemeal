import type { GrenadeBlock } from './blast.ts'
import type { TeamLook } from './teamLook.ts'

// Shapes of the data files. Sizes are screen pixels and speeds are pixels per
// second unless a comment says otherwise.

export type PartKind = 'boot' | 'leg' | 'body' | 'vest' | 'arm' | 'head' | 'helmet' | 'gun' | 'sling' | 'pack'

/**
 * One colored rectangle of a figure, in figure units.
 * x is measured forward from the middle of the figure to the part's rear edge.
 * y is measured down from the ground to the part's top edge, so it is negative.
 * A sling is not one rectangle: it hangs under the gun from x to x + w, and h is how far down it hangs.
 */
export interface FigurePart {
  kind: PartKind
  x: number
  y: number
  w: number
  h: number
  color: string
  /** Turned around the middle of its top edge, in radians. Above 0 swings the bottom backward. Only for guns. */
  tilt?: number
  /** Slides back and forward with every shot. Only for guns. */
  bolt?: boolean
  /** Is out of the gun for part of a reload. Only for guns. */
  magazine?: boolean
}

/** How the bolt of a gun moves. Distances are in figure units. */
export interface GunAction {
  /** How far a shot throws it back, and the seconds until it is home again. */
  travel: number
  time: number
  /** The dark hole it leaves on top while it is back. X is where the bolt rests, and the hole grows backward from there. */
  opening?: { x: number; y: number; h: number; color: string }
}

/** How an empty casing leaves a gun. Distances are in figure units, speeds per second. */
export interface CasingLook {
  /** Where it comes out, on the gun. */
  x: number
  y: number
  w: number
  h: number
  /** Speeds. Below 0 is down, or back past the man. */
  up: number
  ahead: number
  /** How much those differ from shot to shot, both ways together. */
  upSpread: number
  aheadSpread: number
}

export interface Figure {
  /** Height of the figure in figure units. Drawing scales this to the unit's height. */
  height: number
  /** Color of his far arm. */
  farSleeve: string
  /**
   * Listed back to front. Parts left of the middle are the far leg and boot.
   * Boots are placed right under their hip. The arm is laid out level, with the shoulder at its
   * rear end, as long as it is when it hangs down. Drawing turns it to the weapon and bends it.
   * His far arm is no part: it is always on the weapon.
   */
  parts: FigurePart[]
}

/** How the legs move while he walks or jogs. Distances are in figure units, angles in radians. */
export interface Gait {
  /** Distance a planted foot travels from front to back under the body. */
  reach: number
  /** Share of the cycle each foot spends on the ground. Below half, there is a moment in each step when both are in the air. */
  planted: number
  /** How far behind his hips the foot strides. */
  shift: number
  /** How far the boot tips as the heel comes up. */
  tilt: number
  /** How high a foot kicks up on its way forward, and how far it trails then. Below 0 is behind him. */
  lift: number
  lead: number
  /** How much lower his hips are than when standing, and how much they rise and fall. Below 0 is highest over the planted foot. */
  sit: number
  bounce: number
  /** How far his body leans forward. */
  lean: number
}

/** How a weapon is carried at a jog. Distances are in figure units, angles in radians. */
export interface CarryLook {
  /** Tipped up below 0, down above, and how much it rocks around that. */
  angle: number
  swing: number
  /** How far below its walking height it is, and how far it sinks after each footfall. */
  low: number
  sag: number
}

/** The size of a man's two arms, in figure units. Each has two halves and an elbow. */
export interface ArmsLook {
  /** How thick the near arm is, and how long its two halves are. */
  width: number
  upper: number
  fore: number
  /** The far arm, behind his body: how thick, where its shoulder is on his body, and how long each half is. */
  farWidth: number
  farShoulder: { x: number; y: number }
  farLength: number
}

/** A weapon fired from the hip on the jog. Distances are in figure units, angles in radians. */
export interface HipLook {
  /** Where the weapon is on his body and how it points over the ground, down above 0, and how far he leans in. */
  x: number
  y: number
  angle: number
  lean: number
  /** It takes out this share of the bounce of his steps, and rocks this much with them. */
  steady: number
  rocks: number
  /** His body takes only this share of the recoil. The weapon itself jumps instead: how far it turns and moves for each shot of a burst, and how fast that is over. */
  body: number
  jumps: readonly { angle: number; y: number }[]
  decay: number
}

/** How a weapon is held with two hands. Spots on it are in the same numbers as its blocks. */
export interface HoldLook {
  /** Where his near hand is, by the trigger, and his far hand, further forward. */
  trigger: { x: number; y: number }
  front: { x: number; y: number }
  /** How much further forward and lower the weapon sits than its usual place. */
  push: { x: number; y: number }
  /** The same while it is lowered, if that differs. */
  pushMoving?: { x: number; y: number }
  /** On the jog with his head down: where the weapon is on his body and how it points over the ground. Without it he carries it as always. */
  ducked?: { x: number; y: number; angle: number }
  /** Firing on the jog. Without it he holds it as when he stands. */
  fromHip?: HipLook
  /** His arms with the weapon up, and while it is lowered. */
  still: ArmsLook
  move: ArmsLook
}

/** A small block that shows during a reload. */
export interface ReloadBlock {
  w: number
  h: number
  color: string
}

/**
 * A spot the arm reaches for: on the weapon, turning with it, or beside the body.
 * 'hold' is where the hand rests when it is not reloading.
 */
export type HandSpot = 'hold' | { on: 'weapon' | 'body'; x: number; y: number }

/**
 * How one kind of weapon is reloaded, for the drawing only. Times run from 0 to 1 through the
 * reload. Distances are in figure units, angles in radians.
 */
export interface ReloadLook {
  /** The weapon tips to this angle and place, then comes back level. */
  tip: { angle: number; x: number; y: number; doneAt: number; backFrom: number; backAt: number }
  /** How far the head turns to follow. */
  look: number
  /** How far forward he brings his near shoulder. */
  shoulder?: number
  /** The bolt flies back as the weapon runs empty, and stays open until he shuts it. It takes this long to open and to close. Without it the bolt stays home. */
  open?: { from: number; to: number; shutAt: number; shutTime: number }
  /** The whole weapon moves this far down as he pushes the new rounds home, for this long before and after. */
  shove?: { at: number; within: number; y: number }
  /** He winds up and slaps the bolt shut. The jolt is strongest at that moment and then dies out. */
  slap?: {
    at: number
    windFrom: number
    windTo: number
    /** How long the swing takes. */
    swing: number
    decay: number
    /** How far he leans back to wind up, and forward with the hit. */
    windLean: number
    lean: number
    /** Where the weapon goes while he winds up, and with the hit. */
    wind: { x: number; y: number }
    hit: { x: number; y: number }
    /** How far his helmet hops. */
    helmet: number
    dust: {
      /** Seconds until it is gone. */
      time: number
      /** The first piece starts here on the weapon, and the others this far apart. */
      x: number
      y: number
      apart: number
      size: number
      /** Speeds per second. Each piece has its own upward speed. */
      spread: number
      up: readonly number[]
      gravity: number
      spin: number
      colors: readonly [string, string]
    }
  }
  /** Where the hand goes, in order. */
  hand: readonly (readonly [time: number, spot: HandSpot])[]
  /** The fresh rounds in his hand. x and y are from the hand to their middle. They can be held at the angle of the weapon. */
  fresh: ReloadBlock & { from: number; until: number; x: number; y: number; turned?: boolean }
  /** A magazine that comes off the weapon and is dropped, given by its middle on the weapon. The part marked as magazine is gone until the fresh one is in. */
  drops?: ReloadBlock & {
    from: number
    x: number
    y: number
    /** Speed, and how fast it turns to lie flat. */
    ahead: number
    spin: number
    /** Seconds until it starts to fade, counted from when he lets go, then seconds it takes to fade. */
    stay: number
    fade: number
  }
  /** What hops out empty. It starts on the weapon. Speeds are per second. */
  empty?: ReloadBlock & {
    from: number
    until: number
    x: number
    y: number
    back: number
    up: number
    gravity: number
    spin: number
  }
}

/** Firing a few rounds at a time, with a pause after each burst. Both are picked evenly between two numbers, pauses in seconds. */
export interface BurstDef {
  min: number
  max: number
  pauseMin: number
  pauseMax: number
  /** Each man waits up to this long before his first burst, so a squad does not fire all together. Without it that is the spread between shots. */
  startsWithin?: number
}

/** Seconds something takes with a helper, and for one man alone. */
export interface TeamTime {
  helped: number
  alone: number
}

/**
 * A heavy weapon worked by a gunner and a helper. Only the gunner fires. He lies down with it in the
 * open and rests it on the wall behind one, and it has to be loaded there before it can fire.
 */
export interface TeamWeapon {
  /** How far behind the gunner his helper kneels, behind a wall. In the open he stays as far back as when they walk. */
  helperBehind: number
  /** Seconds to lie down with it, and to get up again, also from behind a wall. */
  dropTime: number
  riseTime: number
  /** Loading it after lying down in the open, and once in place behind a wall. */
  loadInOpen: TeamTime
  loadOnWall: TeamTime
  /** The reload time of a man alone. With a helper it is the weapon's own. */
  reloadAlone: number
  /** Seconds before the helper can use the weapon after the gunner has died. */
  takeOverTime: number
  /** He does not fire down his own lane at an enemy with a friend this close to him. */
  holdFireNear: number
  /** How often shots hit the team, compared with other men: down the same lane, and from a neighboring one. */
  hitShare: {
    /** In the open, once the gunner lies down. */
    prone: { front: number; side: number }
    /** Behind a wall, on top of what the wall does. */
    onWall: { front: number; side: number }
  }
  /** How the two work it. Without this they are drawn like any other men. */
  look?: TeamLook
}

/** Heavy fire that suppresses the enemy. */
export interface SuppressDef {
  /** Rounds down the same lane it takes to suppress a squad fully, if the fire never pauses. */
  rounds: number
  /** Every squad in the target's lane with a man this close to the target is under fire. */
  area: number
  /** It does not work on a squad with a man this close to the weapon. */
  tooClose: number
  /** How much a round from a neighboring lane counts, compared with one down the same lane. */
  sideShare: number
  /** It never suppresses a squad further than this. 1 unless set. */
  most?: number
}

/**
 * What a weapon does more to men in the open: everybody not yet in his place behind his squad's wall. All of it
 * between close and near, less and less toward from and far, and nothing extra outside of those.
 */
export interface ExposedDef {
  /** How many times as often it hits them, and how much more damage a hit does. */
  hit: number
  damage: number
  from: number
  close: number
  near: number
  far: number
}

/** Firing on the move, at the nearest enemy ahead in his own lane. */
export interface MarchingDef {
  range: number
  /** How often it hits, compared with standing. */
  accuracy: number
  burst: BurstDef
  suppresses?: SuppressDef
}

/** Grenades a squad throws at enemies who stand close together, behind a wall or in the open. Times are seconds, distances pixels. They hurt no friends. */
export interface GrenadeDef {
  /** Seconds from when one leaves a hand until somebody in that squad can start the next throw. */
  cooldown: number
  /**
   * How far from the front man the man he aims at can be: in place behind a wall, in the open, or in the open for a
   * squad under an order, which saves it until it is close. Least is the closest he can be.
   */
  within: { wall: number; open: number; ordered: number; least: number }
  /** As he lets go of it he picks his target again, up to this much further away. */
  further: number
  /** From letting go of his weapon to both hands back on it, and when it leaves his hand. He keeps moving meanwhile. */
  throwTime: number
  release: number
  /** If he keeps it after all, his arm goes back this many times as fast. He can't fire until then. */
  putsBack: number
  /** How long it flies: at least this, and more for every pixel. Then it lies there for the fuse. */
  flight: { least: number; perPixel: number }
  fuse: number
  aim: {
    /** Men this close to the one he aims at count as caught. He throws if that is at least so many, or for the man at a team's weapon. */
    catches: number
    least: number
    /** In the open he keeps it if this many times as many friends can shoot at them already as there are enemies around. */
    doomed: number
    /** How far off it lands at most, along and across the lane. */
    scatter: { along: number; across: number }
    /** In the open a throw from further than from is off by more along the lane, up to this much at to and beyond. */
    wild: { from: number; to: number; along: number }
    /** It comes down at least this far behind the middle of the wall, and no further across than its ends. */
    closest: number
    edge: number
    /** How often it falls short, and how far in front of the wall it then lands. The wall protects the men behind it. */
    short: { chance: number; before: readonly [least: number, most: number] }
  }
  /** All the damage up to full away from it, then less and less until reach. */
  damage: number
  full: number
  reach: number
  /** Everybody this close is shaken, for so many seconds. */
  shakes: number
  shaken: number
  /** Its blocks: what flies, and the lever and ring it only has in his hand. */
  look: { body: readonly GrenadeBlock[]; lever: readonly GrenadeBlock[]; ring: readonly GrenadeBlock[] }
}

/** One flat streak of a bullet, in screen pixels: how long, how thick and how solid it is, and its two colors. */
export interface StreakLook {
  length: number
  wide: number
  alpha: number
  head: string
  tail: string
}

/** What a weapon's bullets look like in the air and where they land. */
export interface BulletLook {
  /** Its trail. Without one only its tracers draw a trail, and the other rounds just show where they land. */
  streak?: StreakLook
  /** One round in so many, starting with the first of a full magazine, is a tracer. */
  tracer?: StreakLook & { every: number }
  /** How big the dirt is that a miss kicks up. 1 is a rifle. */
  puff: number
  /** How a man answers when it hits him: to one strong round, or to one of many. */
  force: 'single' | 'burst'
  /** The first misses of a burst land this far short of the man, one after the other, so the fire walks in. */
  walksIn?: readonly number[]
}

export interface WeaponDef {
  id: string
  range: number
  /** Damage of one hit, picked evenly between these. */
  damageMin: number
  damageMax: number
  /** Chance that a shot hits, from 0 to 1. */
  hitChance: number
  /** Chance that a hit is a headshot, which kills right away, from 0 to 1. */
  headshotChance: number
  /** Seconds between shots, longer or shorter by up to the spread. */
  interval: number
  intervalSpread: number
  /** Without it he fires single shots, all this far apart. */
  burst?: BurstDef
  /** Set for a weapon that suppresses. */
  suppresses?: SuppressDef
  /** Set for a weapon that is worse for men in the open. */
  exposed?: ExposedDef
  /** Set for a weapon that can be fired on the move. */
  marching?: MarchingDef
  /** Set for a weapon that takes a team. */
  team?: TeamWeapon
  /** Seconds to bring the weapon up level, or to lower it again. */
  raiseTime: number
  /** Shots before he has to reload, and the seconds that takes. */
  magazine: number
  reloadTime: number
  /**
   * Fewest shots in the first magazine. Each man starts with a random number from this up to a
   * full one, so a squad does not reload all at once.
   */
  firstMagazine: number
  reloadLook?: ReloadLook
  action?: GunAction
  casing?: CasingLook
  bullet?: BulletLook
  carry: CarryLook
  hold: HoldLook
  /** How hard a shot rocks the man firing. 1 is the hardest hand held kick. */
  recoil: number
}

export interface UnitDef {
  id: string
  name: string
  /** Soldiers deployed by one card. */
  squadSize: number
  /** Seconds before the same card can be used again. */
  cooldown: number
  height: number
  health: number
  weapon: WeaponDef
  grenade?: GrenadeDef
  /** For short moves and climbing. */
  walkSpeed: number
  /** For open ground: coming in, and when sent on. */
  jogSpeed: number
  /** Whether he goes down on one knee when he is in front and his squad stops to shoot. */
  kneels: boolean
  figure: Figure
  /** The helper of a team, if he looks different. He keeps his looks if he takes over the weapon. */
  helperFigure?: Figure
  gaits: { walk: Gait; jog: Gait }
  /** Seconds for the feet to settle from walking to standing, or back. */
  settleTime: number
  /** How far the weapon points below level when he walks or stands and does not aim, in radians. */
  carryAngle: number
}

/** One man's place in the line behind a wall. */
export interface LinePlace {
  /** Below the lane's line, down the screen. Negative is above it. */
  across: number
  /** Back from the middle of the wall. */
  behind: number
  kneels: boolean
}

/** One layer of bags in a wall, the lowest first. Sizes are screen pixels. */
export interface BagRow {
  /** How high it lies, how thick the bags are, how much of their top shows and how wide they are. */
  z: number
  thick: number
  deep: number
  wide: number
  /** The middle of each bag along the lane. Every other row across it is shifted the other way. */
  spots: readonly number[]
  shift: number
  /** Some rows have one bag here instead: how often, from -0.5 for never to 0.5 for always, its width and how far it sits off the middle. */
  single?: { over: number; wide: number; at: number }
  colors: { top: string; side: string; under: string }
}

/** A low wall across a lane, from the top of it to the bottom, that men line up behind. Either side can use it. */
export interface CoverDef {
  id: string
  /** Along the lane, at the bottom. */
  width: number
  height: number
  /** How far it leans: the top end is further right by this much for every pixel up the screen. */
  slant: number
  /** A squad gets the wall once its front man is this close to the middle of it. */
  reach: number
  /** Places in the line, in the order they are filled. The first is the middle. */
  line: readonly LinePlace[]
  /** Climbing over starts and ends here, measured from the middle of the wall in walking direction. Within top of the middle he is all the way up. */
  climb: { from: number; to: number; top: number }
  /** How often shots still hit a man behind it, compared with one in the open. */
  hitShare: {
    /** Shots down the same lane. */
    front: number
    /** Shots from a neighboring lane, on top of hitting less often from there anyway. */
    side: number
  }
  /** Drawn as rows of bags across the lane. Down the screen is measured from the lane's line. */
  look: {
    rows: number
    /** The bottom edge of the row furthest up the screen, and of the nearest. */
    top: number
    near: number
    /** Where the first and last row come in the drawing order among the men in the line. */
    order: { first: number; last: number }
    layers: readonly BagRow[]
    /** Each layer sits this much further up the screen than the one under it. */
    stepBack: number
    /** How far the top of a bag is set in from its sides. */
    inset: number
  }
}

export interface LaneDef {
  /** Height on screen of the line soldiers stand on. */
  groundY: number
  /** Where the middle of each piece of cover is, left to right. */
  walls: number[]
}

/** When enemy squads arrive. Times are seconds. */
export interface WaveDef {
  /** The squads, dealt like cards: shuffled, and again once the pile is empty. A heavy weapon goes to a lane where its side has none, or back on the pile. */
  pile: readonly UnitDef[]
  first: number
  /** Time between squads, longer or shorter by up to the spread. */
  interval: number
  intervalSpread: number
  /** How long an enemy squad waits for an order before it gets one. */
  orderDelay: number
  /** Every so many-th squad goes to the lane of the next big attack. That is another one after each attack there. Without it all lanes get the same. */
  focus?: number
  /** Squads behind their friends go for a wall the player holds together, not one by one. */
  gathers?: {
    /** So many go once one of them has grenades, and so many even without. Heavy weapons don't count. */
    squads: number
    withoutGrenades: number
    /** TRIAL A. The squad on the wall and the one waiting behind it go together as soon as both are in place, whoever they are. */
    both?: boolean
    /** TRIAL B. The squads for a big attack are kept back out of the battle and come in together, under orders. */
    comesInTogether?: boolean
  }
}

export interface MapDef {
  id: string
  name: string
  /** May be wider than the screen. */
  width: number
  /** Where the front man of a new squad starts, which can be off the map, and where he stops at the far end. The player moves right, the enemy left. */
  player: { enter: number; stop: number }
  enemy: { enter: number; stop: number }
  /** Units on the player's bar, left to right. */
  cards: UnitDef[]
  waves: WaveDef
  /** Enemy squads already there when the battle starts, each on its side's first wall in a lane. */
  enemyHolds: { unit: UnitDef; lane: number }[]
  /** The one kind of cover on this map. */
  cover: CoverDef
  /** Top to bottom. Later lanes are drawn in front. */
  lanes: LaneDef[]
  /** Where the sky meets the ground. */
  horizonY: number
  /** Bottom of the battlefield. The unit bar goes below it. */
  bottomY: number
  colors: { sky: string; ground: string; bar: string }
}
