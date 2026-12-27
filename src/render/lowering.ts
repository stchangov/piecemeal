import { duckedJog, jogging, suppressedLook as looks, type Lowering } from '../data/effects.ts'
import type { Suppression } from '../game/suppression.ts'
import { ease } from './random.ts'

// How low men keep under heavy fire. It follows the level in the rules, only smoother.

export interface Ducking {
  /** How much of it shows, from 0 to 1, before it is eased. */
  level: number
  /** How much he stands as he does behind a wall. */
  atWall: number
  /** Seconds since a round last made him flinch. */
  sinceJolt: number
}

export const NOT_LOW: Lowering = { hip: 0, tip: 0, neck: 0, nod: 0, gun: 0 }

export const createDucking = (): Ducking => ({ level: 0, atWall: 0, sinceJolt: Infinity })

const toward = (value: number, goal: number, step: number): number => value + Math.min(step, Math.max(-step, goal - value))

export function stepDucking(ducking: Ducking, { level, quiet }: Suppression, isAtWall: boolean, dt: number): void {
  ducking.sinceJolt += dt
  ducking.atWall = toward(ducking.atWall, isAtWall ? 1 : 0, dt / looks.changes)
  if (level > ducking.level) ducking.level = toward(ducking.level, level, dt / looks.sink)
  else if (quiet > looks.hold) ducking.level = toward(ducking.level, level, dt / looks.ease)
}

/** A round has landed this close to him. */
export function jolt(ducking: Ducking, far: number): void {
  if (far <= looks.jolt.near && ducking.sinceJolt >= looks.jolt.apart) ducking.sinceJolt = 0
}

export const mixLowering = (from: Lowering, to: Lowering, share: number): Lowering => {
  const mix = (key: keyof Lowering) => from[key] + (to[key] - from[key]) * share
  return { hip: mix('hip'), tip: mix('tip'), neck: mix('neck'), nod: mix('nod'), gun: mix('gun') }
}

/** How much of his flinch shows, from 0 to 1. */
function jerkOf(sinceJolt: number, share: number): number {
  const { up, fades, least } = looks.jolt
  return sinceJolt === Infinity ? 0 : Math.min(1, sinceJolt / up) * Math.exp(-Math.max(0, sinceJolt - up) * fades) * Math.max(least, share)
}

/** How low he is now, given how low he would be at full suppression. */
export function loweredBy({ level, sinceJolt }: Ducking, full: Lowering): Lowering {
  const share = ease(level, 0, 1)
  const jerk = jerkOf(sinceJolt, share)
  if (share === 0 && jerk < 0.001) return NOT_LOW
  return jerked(mixLowering(NOT_LOW, full, share), jerk)
}

const jerked = (low: Lowering, jerk: number): Lowering => ({ ...low, neck: low.neck + looks.jolt.neck * jerk, tip: low.tip + looks.jolt.tip * jerk })

/** What ducking on the jog adds to the way this man jogs, who leans forward this far as it is. */
export const duckedLowering = (lean: number): Lowering =>
  ({ hip: duckedJog.hip, tip: duckedJog.tip - lean, neck: duckedJog.neck, nod: duckedJog.head - duckedJog.tip + jogging.headUp * lean, gun: 0 })

/** How low a man is who ducks on the jog, with his flinches. */
export const duckedNow = ({ sinceJolt }: Ducking, lean: number): Lowering => jerked(duckedLowering(lean), jerkOf(sinceJolt, 1))

/** The same for one whose body is drawn that low already: only what his head does. */
export const duckedHead = ({ sinceJolt }: Ducking): Lowering => jerked({ ...NOT_LOW, neck: duckedJog.neck }, jerkOf(sinceJolt, 1))

export const addLowering = (one: Lowering, other: Lowering): Lowering =>
  ({ hip: one.hip + other.hip, tip: one.tip + other.tip, neck: one.neck + other.neck, nod: one.nod + other.nod, gun: one.gun + other.gun })

/** For a man on his own legs, with this much of him down on one knee, or ducked on the jog with this lean. */
export function manLowering(ducking: Ducking, kneel: number, rush = 0, lean = 0): Lowering {
  const low = loweredBy(ducking, mixLowering(mixLowering(looks.man.standing, looks.man.atWall, ducking.atWall), looks.man.kneeling, kneel))
  return rush === 0 ? low : mixLowering(low, duckedNow(ducking, lean), rush)
}
