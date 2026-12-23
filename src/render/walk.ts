import type { UnitDef, WalkStyle } from '../data/types.ts'

export interface Foot {
  /** Forward of the hip, in figure units. */
  x: number
  /** Above the ground, in figure units. */
  lift: number
  /** Boot angle in radians. Positive has the heel up, negative has the toe up. */
  tilt: number
}

/** Where one foot is at a point in the walk cycle. Phase counts whole cycles. */
export function footAt(phase: number, walk: WalkStyle): Foot {
  const { reach, planted, heelUpAt } = walk
  const p = phase - Math.floor(phase)
  if (p < planted) {
    const k = p / planted
    const peel = Math.max(0, (k - heelUpAt) / (1 - heelUpAt))
    return { x: reach * (0.5 - k), lift: 0, tilt: walk.footTilt * peel ** 2 }
  }
  const k = (p - planted) / (1 - planted)
  return {
    x: reach * (k * k * (3 - 2 * k) - 0.5),
    lift: walk.footLift * Math.sin(Math.PI * k),
    tilt: swingTilt(k, walk),
  }
}

/** The boot turns from heel up to toe up as it swings, then flattens as it lands. */
function swingTilt(k: number, { comeDownAt, footTilt, toeUp }: WalkStyle): number {
  if (k >= comeDownAt) return -toeUp * (1 - (k - comeDownAt) / (1 - comeDownAt))
  const turn = k / comeDownAt
  return footTilt * Math.cos((turn * Math.PI) / 2) - toeUp * turn
}

/** Screen pixels covered in one full cycle. Matches the planted foot, so feet do not slide. */
export function cycleLength({ walk, height, figure }: UnitDef): number {
  return ((walk.reach / walk.planted) * height) / figure.height
}
