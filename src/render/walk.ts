import type { Gait, UnitDef } from '../data/types.ts'
import { stopping } from '../data/effects.ts'
import { ease } from './random.ts'

// The feet of a man who walks, jogs or brakes to a stop. Matches runFoot() and runFeet() in docs/animation-reference.html.

export interface Foot {
  /** Forward of the hip, in figure units. */
  x: number
  /** Above the ground, in figure units. */
  lift: number
  /** Boot angle in radians. Positive has the heel up, negative has the toe up. */
  tilt: number
}

/** A stop from a jog: how much of his speed is left, from 1 to 0, how far he still goes, in figure units, and which foot comes down first. */
export interface Braking {
  go: number
  left: number
  nearFirst: boolean
}

const mix = (from: number, to: number, share: number): number => from + (to - from) * share

/** Part way from one gait to another. The planted foot keeps up with the ground at every point in between. */
export function mixGaits(from: Gait, to: Gait, share: number): Gait {
  if (share <= 0) return from
  if (share >= 1) return to
  const mixed = { ...from }
  for (const key of Object.keys(from) as (keyof Gait)[]) mixed[key] = mix(from[key], to[key], share)
  return mixed
}

/** How far the toe points up as the heel lands. */
const TOE_UP = 0.15

/** Where one foot is at a point in the cycle. Phase counts whole cycles. */
export function footAt(phase: number, gait: Gait): Foot {
  const { reach, planted, shift, tilt, lift, lead } = gait
  const cycle = phase - Math.floor(phase)
  // On the ground it moves back exactly as fast as he moves forward. The heel comes down first, and comes up first.
  if (cycle < planted) {
    const k = cycle / planted
    const peel = Math.max(0, (k - 0.55) / 0.45)
    return { x: reach * (0.5 - k) - shift, lift: 0, tilt: k < 0.2 ? -TOE_UP * (1 - k / 0.2) : tilt * peel ** 2 }
  }
  // In the air it starts and ends at that same speed, so it never skids. It kicks up behind him, then comes down in front.
  const k = (cycle - planted) / (1 - planted)
  return {
    x: reach * (k * k * (3 - 2 * k) - 0.5 - ((1 - planted) / planted) * k * (1 - k) * (1 - 2 * k)) - shift + lead * Math.sin(Math.PI * k) ** 2,
    lift: lift * Math.sin(Math.PI * k ** 0.75),
    tilt: mix(tilt, -TOE_UP, ease(k, 0.15, 0.85)),
  }
}

/**
 * Where a foot is while he brakes. It comes down on the spot where he will stand, and stays there
 * while his body still slides forward. First says whether this is the foot that comes down first.
 */
export function brakingFoot(foot: Foot, stance: number, { go, left }: Braking, first: boolean): Foot {
  const down = ease(1 - go, ...(first ? stopping.firstFoot : stopping.secondFoot))
  return {
    x: mix(foot.x, stance + left, down),
    lift: mix(foot.lift, 0, down) + stopping.lift * Math.sin(Math.PI * down),
    tilt: mix(foot.tilt, 0, down),
  }
}

/** Where the feet rest when standing still, forward of each hip. */
const NEAR_STANCE = 9
const FAR_STANCE = -8
export const stanceOf = (isNear: boolean): number => (isNear ? NEAR_STANCE : FAR_STANCE)

/** Blends a walking foot toward its place when standing still. */
const settleFoot = (foot: Foot, stance: number, stand: number): Foot =>
  ({ x: mix(foot.x, stance, stand), lift: foot.lift * (1 - stand), tilt: foot.tilt * (1 - stand) })

export const settleFeet = ({ near, far }: { near: Foot; far: Foot }, stand: number) =>
  ({ near: settleFoot(near, NEAR_STANCE, stand), far: settleFoot(far, FAR_STANCE, stand) })

/**
 * Where both feet are at a point in the cycle. Ahead is how much of his way goes forward: 1 all of it,
 * 0 when he only steps sideways and -1 when he goes back.
 */
export function feetAt(phase: number, gait: Gait, braking?: Braking, ahead = 1): { near: Foot; far: Foot } {
  const at = (cycle: number, stance: number, first?: boolean) => {
    const step = footAt(cycle, gait)
    const foot = { ...step, x: step.x * ahead + stance * (1 - Math.abs(ahead)) }
    return braking ? brakingFoot(foot, stance, braking, braking.nearFirst === first) : foot
  }
  return { near: at(phase, NEAR_STANCE, true), far: at(phase + 0.5, FAR_STANCE, false) }
}

/** How far the hips are below their height when standing, at a point in the cycle. */
export const hipsAt = (phase: number, { sit, bounce, planted }: Gait): number =>
  sit + bounce * Math.cos(4 * Math.PI * (phase - planted / 2))

/** Screen pixels covered in one full cycle. Matches the planted foot, so feet do not slide. */
export function cycleLength({ height, figure }: UnitDef, { reach, planted }: Gait): number {
  return ((reach / planted) * height) / figure.height
}
