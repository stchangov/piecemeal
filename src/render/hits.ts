import { hitForces, hitMotion, hitPlaces, hitZones, type HitForce, type HitZone } from '../data/hits.ts'
import type { Range } from '../data/effects.ts'
import type { Figure } from '../data/types.ts'
import { ease } from './random.ts'
import { bittenBlocks } from './torso.ts'

// How a man answers the rounds that hit him. Only a look: where he really stands never changes. Matches state()
// under "Hits" in docs/animation-reference.html. Everything is worked out from the age of each hit.

export interface Hit {
  zone: HitZone
  force: HitForce
  /** Whether he takes a half step back. */
  steps: boolean
  age: number
}

/** All that rounds have done to one man. */
export interface Wounds {
  /** The hits he still moves from. */
  hits: Hit[]
  /** Blocks he has lost. They stay lost. */
  missing: Set<number>
  /** How far older hits have turned his helmet, whether it was ever hit, and whether it is gone. */
  hat: number
  hatHit: boolean
  bare: boolean
  /** His front leg has lost a piece. */
  bitten: boolean
  /** Rounds of a burst so far. They take turns between his back and his front. */
  quick: number
}

/** What the hits do to his pose right now, in figure units and radians. Signs are as in the data. */
export interface Struck {
  tip: number
  nod: number
  gun: number
  back: number
  sink: number
  foot: number
  /** How far through the half step back each foot is, from 0 to 1. */
  stepNear: number
  stepFar: number
  hat: number
  /** Rows of his body that are pushed back, by height. */
  shoves: { y: number; by: number }[]
  /** The height that flashes, if anything does. */
  hot?: number
  bitten: boolean
  /** Which way is away from the shooter: 1 behind him, -1 in front of him once he has been spun around. */
  way: 1 | -1
}

/** How a dead man shows his hits. */
export interface FallingLook {
  /** Seconds since the killing round. */
  age: number
  /** How much of the killing round he shows. */
  strength: number
  /** How much of what earlier hits do to his body and head is still added, and whether what they do to his hips and feet is. */
  tips: number
  hips: boolean
}

export const noWounds = (): Wounds => ({ hits: [], missing: new Set(), hat: 0, hatHit: false, bare: false, bitten: false, quick: 0 })

const clamp = (value: number, [least, most]: Range): number => Math.min(most, Math.max(least, value))
const mix = (from: number, to: number, share: number): number => from + (to - from) * share

/** Where a round lands on a man who stands like this. */
export function placeOfHit(how: keyof typeof hitPlaces, random: () => number = Math.random): HitZone {
  const places = hitPlaces[how]
  return places[Math.min(places.length - 1, Math.floor(random() * places.length))]
}

/** Notes a hit and takes away what it costs him. AtWall is for a man in his place there, who does not step back. Says whether it knocks his helmet off. */
export function wound(wounds: Wounds, figure: Figure, zone: HitZone, force: HitForce, atWall = false): boolean {
  const { bite } = hitForces[force]
  const isBack = !bite.turns || wounds.quick % 2 === 0
  const takes = bite.turns ? { back: isBack ? bite.back : 0, front: isBack ? 0 : bite.front } : bite
  for (const { id } of bittenBlocks(figure, wounds.missing, hitZones[zone].y, takes, force === 'kill')) wounds.missing.add(id)
  if (force === 'burst') wounds.quick++
  if (zone === 'leg') wounds.bitten = true
  wounds.hits.push({ zone, force, steps: force === 'single' && !atWall, age: 0 })
  if (zone !== 'head') return false
  // A killing round leaves the helmet to the way he falls.
  const loses = wounds.hatHit && !wounds.bare && force !== 'kill'
  wounds.hatHit = true
  if (loses) wounds.bare = true
  return loses
}

export function stepWounds(wounds: Wounds, dt: number): void {
  if (wounds.hits.length === 0) return
  for (const hit of wounds.hits) hit.age += dt
  const isOver = ({ age }: Hit) => age >= hitMotion.over
  for (const hit of wounds.hits) if (isOver(hit)) wounds.hat += hatTurn(hit)
  wounds.hits = wounds.hits.filter((hit) => !isOver(hit))
}

const shareOf = (force: HitForce): number => (force === 'burst' ? hitMotion.hat.burst : 1)
const hatTurn = ({ zone, force }: Hit): number => (hitZones[zone].answer.hat ?? 0) * shareOf(force)

/** How much of the jolt he shows, from 0 to 1. */
function joltAt(force: HitForce, age: number): number {
  const { jolt, quick } = hitMotion
  if (force === 'burst') return age < quick.full ? mix(quick.first, 1, age / quick.full) : 1 - ease(age, quick.full, quick.end)
  if (age < jolt.hold) return jolt.first
  return age < jolt.full ? mix(jolt.first, 1, (age - jolt.hold) / (jolt.full - jolt.hold)) : 1 - ease(age, jolt.full, jolt.end)
}

/** How far back his foot is on the half step, from 0 to 1. */
const stepAt = (age: number): number => ease(age, hitMotion.step.starts, hitMotion.step.out) * (1 - ease(age, hitMotion.step.home, hitMotion.step.done))

/** What he shows now. Undefined for a man who shows nothing. Kneel is from 0 to 1. */
export function struckNow({ hits, hat, bitten }: Wounds, kneel: number, falling?: FallingLook): Struck | undefined {
  if (hits.length === 0 && hat === 0 && !bitten) return undefined
  const now: Struck = { tip: 0, nod: 0, gun: 0, back: 0, sink: 0, foot: 0, stepNear: 0, stepFar: 0, hat, shoves: [], bitten, way: 1 }
  const { push, step, row, kneeling, falls, most } = hitMotion
  const bursts = hits.filter(({ force }) => force === 'burst').length
  for (const { zone, force, steps, age } of hits) {
    const isEarlier = falling !== undefined && force !== 'kill'
    const tips = isEarlier ? falling.tips : 1
    const hips = isEarlier && !falling.hips ? 0 : 1
    const look = hitForces[force]
    const { y, answer } = hitZones[zone]
    const jolt = joltAt(force, age)
    const by = jolt * look.strength * (force === 'kill' ? falling?.strength ?? 1 : 1)
    if (age < look.flash) now.hot = y
    now.tip += tips * answer.tip * by * (force === 'burst' && answer.tip > 0 ? hitMotion.noFold : 1)
    now.nod += tips * answer.nod * by
    now.gun += answer.gun * by * mix(1, kneeling.gun, kneel)
    now.back += hips * answer.back * by
    now.sink += hips * answer.sink * by * mix(1, kneeling.sink, kneel)
    now.foot += hips * (answer.foot ?? 0) * by * (1 - kneel)
    now.hat += (answer.hat ?? 0) * shareOf(force) * (ease(age, 0, hitMotion.hat.time) + hitMotion.hat.jerk * jolt)
    const shoved = look.shove * (1 - ease(age, row.hold, row.home))
    if (shoved > 0) now.shoves.push({ y, by: shoved })
    if (steps && hips) {
      now.stepFar = Math.max(now.stepFar, stepAt(age) * (1 - kneel))
      now.stepNear = Math.max(now.stepNear, stepAt(age - step.frontAfter) * (1 - kneel))
    }
    if (force === 'burst') {
      const share = Math.min(1, push.most / bursts) * ease(age, 0, push.in) * (1 - ease(age, push.from, push.to))
      now.tip += tips * push.tip * share
      now.back += hips * push.back * share
    }
  }
  now.tip = clamp(now.tip, most.tip)
  now.nod = clamp(now.nod, most.nod)
  now.back = Math.min(now.back, most.back)
  now.sink = Math.min(now.sink, most.sink)
  now.foot = Math.min(now.foot, most.foot)
  if (falling) {
    const left = 1 - ease(falling.age, falls.from, falls.to)
    now.tip *= mix(falls.left, 1, left)
    now.gun *= left
  }
  return now
}
