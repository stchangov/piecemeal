import type { Lowering, Range } from './effects.ts'
import type { FigurePart } from './types.ts'

// Shapes of the data for how a team works a heavy weapon, for the drawing only. Distances are in figure units,
// measured forward and down from where the gunner stands, so up is below 0. Angles are in radians, times in seconds.

export type Spot = readonly [x: number, y: number]

export interface ColorBox {
  x: number
  y: number
  w: number
  h: number
  color: string
}

/** A bent leg: its knee, its ankle and the middle of its boot with the boot's turn. */
export interface LegSpots {
  knee: Spot
  ankle: Spot
  boot: readonly [x: number, y: number, turn: number]
}

/** How a man holds his body. */
export interface BodyStance {
  hip: Spot
  /** How far his body leans forward, and the turn of his head. */
  tip: number
  head: number
  near: LegSpots
  far: LegSpots
}

/** The gunner. The weapon is where its spot 4, -78 sits, and its turn. Hands are spots on the weapon, shoulders spots on his body, from the hip. */
export interface GunnerStance extends BodyStance {
  gun: readonly [x: number, y: number, turn: number]
  nearHand: Spot
  farHand: Spot
  nearShoulder: Spot
  farShoulder: Spot
}

/** The helper. His hands are spots on the ground plan, not on the weapon. */
export interface HelperStance extends BodyStance {
  nearHand: Spot
  farHand: Spot
}

/** A stance somewhere on the way, so many seconds in. */
export type StanceKey<T> = readonly [at: number, stance: T]

/** A moment on his way up, given as what is different from how he was down there. Sinks is how far he has gone toward the deepest he sinks. */
export type RiseKey = readonly [at: number, change: Partial<GunnerStance> & { sinks?: number }]
/** The same for the helper. Lifts is how high his near hand is above the can he picks up. */
export type HelperRiseKey = readonly [at: number, change: Partial<HelperStance> & { lifts?: number }]

/** Spots a hand goes to while loading. All but the last few are places on the ground plan worked out from the stance. */
export type LoadSpot =
  | 'grip' | 'cover' | 'up' | 'feed' | 'press' | 'shut' | 'bolt' | 'back'
  | 'meet' | 'rest' | 'top' | 'flip' | 'mouth' | 'lift' | 'shove' | 'high' | 'hip' | 'pack' | 'fling'

/** Who holds the end of the belt. */
export type BeltHolder = 'helper' | 'gunner' | 'feed'

/** One way of loading, step by step. From and to pairs say when something moves. */
export interface LoadPlan {
  /** The length these times were laid out on. It is stretched to the time in the rules. */
  lasts: number
  gunner: readonly (readonly [at: number, spot: LoadSpot])[]
  helper?: readonly (readonly [at: number, spot: LoadSpot])[]
  coverOpens: readonly [number, number]
  coverShuts: readonly [number, number]
  /** The bolt is pulled back, then let go. */
  bolt: readonly [number, number, number, number]
  /** The lid of the ammo can flips open. */
  canOpens: readonly [number, number]
  belt: readonly (readonly [at: number, holder: BeltHolder])[]
  /** When the empty can is taken off, and when a fresh one is taken out and set down. */
  canOff?: number
  freshCan?: readonly [number, number]
  /** When he sinks down to reach the ground, and comes back up. */
  sinks?: { down: readonly [number, number]; up: readonly [number, number] }
}

/** Where things are around a weapon that is set up: lying in the open, or resting on a wall. */
export interface TeamPlace {
  gunner: GunnerStance
  helper: HelperStance
  /** Where the ammo can stands with a helper, and alone. */
  can: { helped: number; alone: number }
  /** Where a spare can stands behind a gunner who is alone. */
  spare: number
  /** Where the two hands meet to pass the belt. */
  meet: Spot
  /** Where a thrown empty can comes to rest, and by how much that differs from throw to throw. */
  toss: { helped: number; alone: number; spread: number }
  /** Loading for the first time, and again. */
  first: { helped: LoadPlan; alone: LoadPlan }
  again: { helped: LoadPlan; alone: LoadPlan }
}

/** When he heaves the weapon back onto his shoulder: his hand lifts, then it turns over. */
export interface Heave {
  lift: readonly [number, number]
  turn: readonly [number, number]
}

export interface SwingTime {
  before: number
  lasts: number
  lands: number
}

export interface TeamLook {
  /** Seconds the page takes to go down and to get up. The rules' own times are stretched to these. */
  dropTime: number
  riseTime: number
  /** On his shoulder on the move: the spot of the weapon that rests there, the spot on his body, and its turn. Then his hands: near on the weapon, far on it but given from where he stands. */
  carry: { rests: Spot; shoulder: Spot; turn: number; nearHand: Spot; farHand: Spot }
  /** On the move the helper holds his can in his hand, here from his hip. */
  helperCarry: { tip: number; head: number; nearHand: Spot; farHand: Spot }
  /**
   * Under heavy fire on the way they jog with their heads down like everybody else, with these differences. The gunner: his lean, his head,
   * where his near hand holds the weapon, and where the muzzle points, counted from behind him, up and over. Then where the can hand of the helper,
   * or of a gunner who is alone, and the helper's other hand are.
   */
  ducked: {
    tip: number
    head: number
    hand: Spot
    turn: number
    canHand: Spot
    otherHand: Spot
    /** How long after the gunner the helper ducks. He drops back until he is this far behind him, at so many units in a second, so the barrel stays clear of his face. From this close to a wall it is only near if they stop there, and nothing if they climb over. Where they set the weapon up he jogs on a moment longer than the gunner, until he is this far behind his own place, and only then gets down. */
    late: number
    dropsBack: { to: number; speed: number; near: number; closes: number; stops: { open: number; wall: number } }
    /** The first moments of throwing himself down from there, instead of the usual ones, and the helper's first. */
    dropping: readonly StanceKey<GunnerStance>[]
    helperDropping: readonly StanceKey<HelperStance>[]
    /** His head is back up by the time he is this far down. */
    neckBy: number
  }
  open: TeamPlace
  wall: TeamPlace
  /** The weapon comes from his shoulder to the front. Shares are of the whole swing. */
  swing: {
    /** Seconds before he starts to go down that it starts, how long it takes, and how far down he is, from 0 to 1, when it lands. */
    wall: { helped: SwingTime; alone: SwingTime }
    open: { helped: SwingTime; alone: SwingTime }
    /** The way of his near hand, from that shoulder, and of the muzzle, counted from behind him, up and over. */
    way: readonly { at: number; hand: Spot; turn: number }[]
    /** The swing goes on after the weapon has landed, until this share of it: from the first one on his far hand goes back to its place. */
    settles: readonly [from: number, to: number]
    /** Lying down in the open, dust comes up at this share of the swing, and as his chest is this far down. */
    dust: { swung: number; down: number }
    /** When his far hand comes to the weapon, when his near hand slides from the stock to the grip, and when the weapon turns over. */
    farHand: readonly [number, number]
    grip: readonly [number, number]
    rolls: readonly [number, number]
    /** Where his far hand can be on top of the weapon, from front to back: low on the cover, high on the carrying handle, and how far that arm goes. */
    top: { front: number; back: number; low: number; high: number; between: readonly [number, number]; arm: number }
    /** His body gives: back under the weight, then forward with it, and down as it lands. Head is the share of that his head goes along. */
    gives: { back: { tip: number; at: readonly [number, number] }; forward: { tip: number; at: readonly [number, number] }; head: number; sinks: { by: number; at: readonly [number, number] } }
    /** On a calm jog his far shoulder stays back this far in the middle of it. */
    elbowIn: { by: number; goes: readonly [number, number]; returns: readonly [number, number] }
  }
  /**
   * A gunner who is alone sets his can down first, to have both hands free. Like the swing it starts so many seconds before he goes
   * down. If he stops all at once, it is over when he is this far down. There his hand lets go, and stoops is how low he bends for it.
   * In the open the can goes on from there to its place in front, over the share of the swing that it skids, and is on the ground after the share that it falls.
   */
  putsDown: { before: number; lasts: number; by: number; lets: { open: Spot; wall: Spot }; stoops: Lowering; falls: number; skids: number }
  /** Lying down in the open. The turns of the weapon go from behind him, up and over. */
  dropping: readonly StanceKey<GunnerStance>[]
  helperDropping: readonly StanceKey<HelperStance>[]
  /** How long after the gunner the helper starts to go down. */
  helperLag: number
  heave: { open: { helped: Heave; alone: Heave }; wall: { helped: Heave; alone: Heave } }
  /** Getting up. The last moment is however he stands or walks then, so it is not given. */
  rising: { open: { helped: readonly RiseKey[]; alone: readonly RiseKey[] }; wall: { helped: readonly RiseKey[]; alone: readonly RiseKey[] } }
  /** The helper starts this long after the gunner. Takes is when the can comes along with his hand. */
  helperRising: { lag: number; keys: readonly HelperRiseKey[]; takes: readonly [number, number] }
  /** Throwing himself down in the open carries him this far forward. */
  slides: number
  /** The deepest he sinks beside the weapon to reach the ground. */
  sunk: BodyStance
  /** With his hips below from he has already gone some of the way down that heavy fire takes him, and over that far all of it. */
  sinksLow: { from: number; over: number }
  /** Where his far hand hides by his body, from the hip, while it holds nothing. */
  freeHand: Spot
  /** Where his far hand pushes off the ground, and off a wall, to get up. */
  pushesOff: { open: Spot; wall: Spot }
  /** Spots on the weapon. The bipod is where it rests, and where its feet are. */
  spots: Record<'cover' | 'up' | 'feed' | 'press' | 'shut' | 'bolt' | 'back', Spot>
  bipod: { hinge: Spot; feet: readonly [Spot, Spot] }
  /** The grip by the trigger, drawn with the weapon. */
  grip: FigurePart
  /** Which blocks of the weapon are its legs and what holds them. They stay down as the rest jumps. */
  legs: readonly number[]
  /** Which blocks pass behind the rest while it turns over. The first is always the cover. */
  farBlocks: readonly number[]
  /** An ammo can, standing at 0, 0 with its lid to the front. The lid is given from its hinge at the back. */
  can: { box: readonly ColorBox[]; open: readonly ColorBox[]; lid: readonly ColorBox[]; latch: { open: ColorBox; shut: ColorBox } }
  /** Seconds a thrown can lies there, then seconds it takes to fade, and how high each throw goes. Swing is how long he swings it before he lets go. Then it flies, hops once and skids, with its lid this far open. */
  thrown: { stay: number; fade: number; high: { helped: number; alone: number }; swing: number; flies: number; hops: number; skids: number; lid: number }
  /** Dust off the ground where he or a can comes down, and grit off each foot of the weapon as it hops. */
  dust: { pieces: number; size: Range; speed: Range; rise: Range; color: string; stay: number; fade: number }
  grit: { time: number; size: number; color: string }
  /** How the weapon jumps with every shot. Wall is the share of the hops left on the bags. Gives is how little the man behind it moves: his body back and up, his head further back and its turn. */
  hop: { air: number; wall: number; push: number; up: number; turn: number; decay: number; gives: { back: number; up: number; head: number; nod: number } }
  /** Seconds: to get from one picture into another that does not follow from it, for the slide as he throws himself down, to swing the weapon to another lane, and without a shot until a burst is over. */
  times: { blend: number; slide: number; level: number }
  belt: { color: string; wide: number; tracer: string; every: number; perRound: number }
  /** A hit that does not kill moves the body of a man who works the weapon by this share of what it does to others. */
  flinch: number
  /** More of the flash, for the first moment of a shot. */
  flash: { time: number; boxes: readonly ColorBox[] }
}
