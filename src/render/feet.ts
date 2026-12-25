import { footwork } from '../data/effects.ts'
import { ease } from './random.ts'
import type { Foot } from './walk.ts'

// Keeps boots where they are on the ground. The walk, the jog and the stop say where a foot wants to be. If
// he changes his mind halfway, that spot can jump or drift. The boot then stays where it stands, and gets
// back to where it belongs while it is in the air, or with a quick step of its own.

/** How far a drawn foot is from where the gait wants it. */
interface Planted {
  off: Foot
  shown: Foot
  /** A quick step to get back in place: how far through it is, from 0 to 1, and how far off he was. */
  step?: { done: number; from: number }
}

export interface Feet {
  /** Where he was along the lane, in figure units. */
  along: number
  near: Planted
  far: Planted
}

/** Closer to the ground than this is on it, in figure units. */
const DOWN = 0.4

const startAt = (wanted: Foot): Planted => ({ off: { x: 0, lift: 0, tilt: 0 }, shown: wanted })

export const createFeet = (along: number, near: Foot, far: Foot): Feet => ({ along, near: startAt(near), far: startAt(far) })

export interface FeetStep {
  /** Where he is along the lane, in figure units, measured the way he faces. */
  along: number
  near: Foot
  far: Foot
  /** Where the feet want to be has just jumped, because he started or stopped doing something. */
  changed: boolean
  /** Standing still, so his feet should end up in place. */
  still: boolean
  /** Off the ground as a whole, on his way over a wall. */
  lifted: boolean
}

export function stepFeet(feet: Feet, step: FeetStep, dt: number): void {
  const went = step.along - feet.along
  feet.along = step.along
  stepFoot(feet.near, step.near, feet.far, went, step, dt)
  stepFoot(feet.far, step.far, feet.near, went, step, dt)
}

function stepFoot(foot: Planted, wanted: Foot, other: Planted, went: number, { changed, still, lifted }: FeetStep, dt: number): void {
  const { off, shown } = foot
  // Put down somewhere else altogether.
  if (Math.abs(went) > footwork.lost) {
    Object.assign(foot, startAt(wanted), { step: undefined })
    return
  }
  const wasDown = shown.lift < DOWN && !lifted
  if (changed) {
    off.x = shown.x - (wasDown ? went : 0) - wanted.x
    off.lift = shown.lift - wanted.lift
    off.tilt = shown.tilt - wanted.tilt
    foot.step = foot.step && { done: 0, from: off.x }
  }
  const back = Math.exp(-dt / footwork.airTime)
  off.lift *= back
  off.tilt *= back
  let hop = 0
  if (!foot.step && wasDown && wanted.lift + off.lift < DOWN) {
    // He stands on it, so it stays where it is.
    off.x = shown.x - went - wanted.x
    const isFree = other.shown.lift < DOWN && !other.step
    if (Math.abs(off.x) > (still ? footwork.offStanding : footwork.offMoving) && (isFree || !still)) foot.step = { done: 0, from: off.x }
  } else if (!foot.step) off.x *= back
  if (foot.step) {
    foot.step.done = Math.min(1, foot.step.done + dt / footwork.stepTime)
    const { done, from } = foot.step
    off.x = from * (1 - ease(done, 0, 1))
    hop = footwork.stepLift * Math.sin(Math.PI * done)
    if (done === 1) foot.step = undefined
  }
  foot.shown = { x: wanted.x + off.x, lift: Math.max(0, wanted.lift + off.lift + hop), tilt: wanted.tilt + off.tilt }
}
