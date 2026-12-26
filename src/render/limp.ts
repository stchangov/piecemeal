import type { Limp } from '../data/deaths.ts'
import type { Limbs } from './figure.ts'
import { ease } from './random.ts'

/** A man killed lying down, so many seconds after the hit. His legs stay as they are. */
export function limpLimbs({ time: takes, hips, tip, nod, arm, held }: Limp, from: Limbs, time: number): Limbs {
  const share = ease(time, 0, takes)
  const mix = (a: number, b: number) => a + (b - a) * share
  return {
    ...from, hips: mix(from.hips, hips), tip: mix(from.tip, tip), nod: mix(from.nod, nod),
    arm: { angle: mix(held.angle, arm.angle), length: mix(held.length, arm.length) },
  }
}
