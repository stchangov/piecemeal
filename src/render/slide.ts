import type { Slide, SlideLeg } from '../data/deaths.ts'
import type { Limbs, LimbsLeg, Point } from './figure.ts'
import { ease } from './random.ts'

// A man killed on the run, who falls while it still carries him on. Matches "Killed while jogging" in docs/animation-reference.html.

/** How he was moving when he was hit. */
export interface SlideStart {
  limbs: Limbs
  /** Figure units a second. */
  speed: number
  /** Whether he stumbles onto his near leg. */
  nearLeads: boolean
}

/** From the middle of a boot to its toe, and from the ankle down to its sole. */
const TOE = 11
const SOLE = 9

/** The leg that has just come down in front of him, or is about to, at a point in the walk cycle. */
export const nearLeads = (phase: number): boolean => (((phase + 0.32) % 1) + 1) % 1 < 0.5

/** How far his run has carried him. It starts at exactly his speed and dies away. */
export const slidBy = ({ slowing }: Slide, speed: number, time: number): number => speed * slowing * (1 - Math.exp(-Math.max(0, time) / slowing))

const mix = (from: number, to: number, share: number): number => from + (to - from) * share
const mixPoint = (from: Point, to: Point, share: number): Point => ({ x: mix(from.x, to.x, share), y: mix(from.y, to.y, share) })

/** Where a leg is in one of the moments of the slide, with his body this far along. */
function legAt({ knee, ankle, boot, planted }: SlideLeg, hip: number, along: number): LimbsLeg {
  const x = planted ? 0 : along
  const [cos, sin] = [Math.cos(boot), Math.sin(boot)]
  return {
    hip,
    knee: { x: x + knee[0], y: knee[1] },
    ankle: { x: x + ankle[0], y: ankle[1] },
    boot: { x: x + ankle[0] + TOE * cos - SOLE * sin, y: Math.min(0, ankle[1] + TOE * sin + SOLE * cos), angle: boot, pivot: TOE },
  }
}

/** His whole body so many seconds after the hit. */
export function slidingLimbs(slide: Slide, start: SlideStart, time: number): Limbs {
  const { limbs, speed } = start
  const along = (at: number) => slidBy(slide, speed, at)
  const moments: ({ at: number } & Limbs)[] = [{ at: 0, ...limbs }]
  for (const { at, hips, tip, arm, lead, trail } of slide.keys) {
    const [near, far] = start.nearLeads ? [lead, trail] : [trail, lead]
    moments.push({ at, x: along(at), hips, tip, arm, near: legAt(near, limbs.near.hip, along(at)), far: legAt(far, limbs.far.hip, along(at)) })
  }
  const next = Math.max(1, moments.findIndex(({ at }) => time < at))
  const index = time >= moments[moments.length - 1].at ? moments.length - 1 : next
  const [from, to] = [moments[index - 1], moments[index]]
  const share = ease(time, from.at, to.at)
  // Once he is down, everything slides on together.
  const drag = Math.max(0, along(time) - along(moments[moments.length - 1].at))
  const leg = (a: LimbsLeg, b: LimbsLeg): LimbsLeg => {
    // A foot that has to come forward first is lifted on the way.
    const step = index === 1 ? slide.stepLift * Math.min(1, Math.abs(b.ankle.x - a.ankle.x) / 10) * Math.sin(Math.PI * share) : 0
    const move = (p: Point, q: Point, lift: number): Point => {
      const spot = mixPoint(p, q, share)
      return { x: spot.x + drag, y: spot.y - lift }
    }
    return {
      hip: a.hip,
      knee: move(a.knee, b.knee, step / 2),
      ankle: move(a.ankle, b.ankle, step),
      boot: { ...move(a.boot, b.boot, step), angle: mix(a.boot.angle, b.boot.angle, share), pivot: mix(a.boot.pivot, b.boot.pivot, share) },
    }
  }
  return {
    x: along(time),
    hips: mix(from.hips, to.hips, share),
    tip: mix(from.tip, to.tip, share),
    arm: { angle: mix(from.arm.angle, to.arm.angle, share), length: mix(from.arm.length, to.arm.length, share) },
    near: leg(from.near, to.near),
    far: leg(from.far, to.far),
  }
}
