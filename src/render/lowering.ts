import { suppressedLook as looks, type Lowering } from '../data/effects.ts'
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

/** How low he is now, given how low he would be at full suppression. */
export function loweredBy({ level, sinceJolt }: Ducking, full: Lowering): Lowering {
  const share = ease(level, 0, 1)
  const { neck, tip, up, fades, least } = looks.jolt
  const jerk = sinceJolt === Infinity ? 0 : Math.min(1, sinceJolt / up) * Math.exp(-Math.max(0, sinceJolt - up) * fades) * Math.max(least, share)
  if (share === 0 && jerk < 0.001) return NOT_LOW
  const low = mixLowering(NOT_LOW, full, share)
  return { ...low, neck: low.neck + neck * jerk, tip: low.tip + tip * jerk }
}

/** For a man on his own legs, with this much of him down on one knee. */
export const manLowering = (ducking: Ducking, kneel: number): Lowering =>
  loweredBy(ducking, mixLowering(mixLowering(looks.man.standing, looks.man.atWall, ducking.atWall), looks.man.kneeling, kneel))
