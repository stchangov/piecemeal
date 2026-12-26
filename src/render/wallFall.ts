import type { WallFall, WallMove } from '../data/deaths.ts'
import type { UnitDef } from '../data/types.ts'
import { gripOf, HAND, LEG_LENGTH, legsOnKnee, limbsOf, LONGEST_ARM, shoulderOf, STANDING, type Limbs, type Point, type Pose } from './figure.ts'
import { ease } from './random.ts'

// A man killed on one knee behind a wall. Matches "Behind a wall deaths" in docs/animation-reference.html.

/** His arm is straight once his hand has moved this far. */
const STRAIGHT_AFTER = 20
/** His far hand lets go while his weapon moves from this far to that far. A turn by one radian counts as much as the units. */
const LETS_GO = [7, 22] as const
const TURN_COUNTS = 30

/** Everything the fall moves, in figure units and radians. Hips is their height, below 0. */
type Spots = Record<WallMove, number>

/** The pose all three deaths are described from, and how far off it he was when he was hit. */
export interface WallStart {
  from: Spots
  off: Spots
  /** How much lower his shoulder was, as he aimed. */
  low: number
}

const lower = ({ x, y }: Point, by = 0): Point => ({ x, y: y + by })

function spotsOf(unit: UnitDef, pose: Pose): Spots {
  const { x, hips, tip, nod, arm } = limbsOf(unit, pose)
  const shoulder = lower(shoulderOf(unit), arm.low)
  const grip = gripOf(unit, pose)
  const reach = arm.length - HAND
  return {
    shift: x, hips, tip, nod,
    handX: shoulder.x + reach * Math.cos(arm.angle), handY: shoulder.y + reach * Math.sin(arm.angle),
    gunX: grip.x, gunY: grip.y, gunTurn: grip.angle,
  }
}

const MOVES: readonly WallMove[] = ['shift', 'hips', 'tip', 'nod', 'handX', 'handY', 'gunX', 'gunY', 'gunTurn']
const eachMove = (value: (move: WallMove) => number) => Object.fromEntries(MOVES.map((move) => [move, value(move)])) as Spots

export function wallStartOf(unit: UnitDef, pose: Pose): WallStart {
  const from = spotsOf(unit, { ...STANDING, aim: 1, kneel: 1 })
  const now = spotsOf(unit, pose)
  return { from, off: eachMove((move) => now[move] - from[move]), low: limbsOf(unit, pose).arm.low ?? 0 }
}

/** His whole body so many seconds after the hit. */
export function wallLimbs(unit: UnitDef, { moves, settle }: WallFall, { from, off, low }: WallStart, time: number): Limbs {
  const left = 1 - ease(time, 0, settle)
  const moved = eachMove((move) => (moves[move] ?? []).reduce(
    (sum, [by, start, end, how]) => sum + by * (how === 'falls' ? Math.min(1, Math.max(0, (time - start) / (end - start))) ** 2 : ease(time, start, end)),
    0,
  ))
  const at = eachMove((move) => from[move] + off[move] * left + moved[move])
  const shoulder = lower(shoulderOf(unit), low * left)
  const reach = { x: at.handX - shoulder.x, y: at.handY - shoulder.y }
  return {
    x: at.shift, hips: at.hips, tip: at.tip, nod: at.nod,
    arm: { angle: Math.atan2(reach.y, reach.x), length: Math.min(LONGEST_ARM, Math.hypot(reach.x, reach.y) + HAND), low: low * left, bend: Math.max(0, 1 - Math.hypot(moved.handX, moved.handY) / STRAIGHT_AFTER) },
    farLetGo: ease(Math.hypot(moved.gunX, moved.gunY) + TURN_COUNTS * Math.abs(moved.gunTurn), ...LETS_GO),
    ...legsOnKnee(unit, at.shift, at.hips + LEG_LENGTH),
    kneels: true,
    weapon: { x: at.gunX, y: at.gunY, angle: at.gunTurn },
  }
}
