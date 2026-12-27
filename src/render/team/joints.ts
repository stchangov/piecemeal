import type { BodyStance, GunnerStance, HelperStance, LegSpots, Spot } from '../../data/teamLook.ts'
import type { Lowering } from '../../data/effects.ts'
import type { Limbs, LimbsLeg } from '../figure.ts'
import { ease } from '../random.ts'

// Men as joints, so any pose can go over into any other. Matches the start of the machine gun part of
// docs/animation-reference.html. X is forward and y down, from the ground where the gunner stands.

/** Where the weapon is: its spot 4, -78 sits here. Flip is -1 while it points back over his shoulder. */
export interface GunAt {
  x: number
  y: number
  turn: number
  flip: 1 | -1
  /** Turning over to its other side, from -1 to 1, and how far its legs are folded. Only on the way up or down. */
  side?: number
  fold?: number
}

export interface GunnerPose extends Omit<GunnerStance, 'gun'> {
  gun: GunAt
  /** Where his far hand is, if it is not on the weapon. */
  farAt?: Spot
  nearAt?: Spot
  /** His far hand holds nothing, so it goes out of sight once it is by his body. Under: until then it passes behind the weapon. */
  tuck?: boolean
  under?: boolean
  /** How far the cover is open, from 0 to 1, and the bolt pulled back. */
  lid: number
  pull: number
}

export const mix = (from: number, to: number, share: number): number => from + (to - from) * share
export const mixSpot = (from: Spot, to: Spot, share: number): Spot => [mix(from[0], to[0], share), mix(from[1], to[1], share)]
export const turned = (x: number, y: number, angle: number): Spot => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]
export const apart = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1])

/** The spot of the weapon that it is placed by. */
const HOLD: Spot = [4, -78]

export function onGun({ x, y, turn, flip, side = 1 }: GunAt, spot: Spot): Spot {
  const [a, b] = turned((spot[0] - HOLD[0]) * flip, (spot[1] - HOLD[1]) * side, turn)
  return [x + a, y + b]
}

/** Where the weapon has to be so that one of its spots lands somewhere. */
export function placeGun(spot: Spot, at: Spot, turn: number, flip: 1 | -1 = 1): GunAt {
  const [a, b] = turned((spot[0] - HOLD[0]) * flip, spot[1] - HOLD[1], turn)
  return { x: at[0] - a, y: at[1] - b, turn, flip }
}

/** A place in the numbers of the weapon. */
export function inGun({ x, y, turn, flip }: GunAt, at: Spot): Spot {
  const [a, b] = turned(at[0] - x, at[1] - y, -turn)
  return [a / flip + HOLD[0], b + HOLD[1]]
}

/** A spot on his upper body, given from his hip. */
export function onBody({ hip, tip }: Pick<BodyStance, 'hip' | 'tip'>, [x, y]: Spot): Spot {
  const [a, b] = turned(x, y, tip)
  return [hip[0] + a, hip[1] + b]
}

/** Where his head sits, from his hip. */
export const NECK: Spot = [0, -58]

/** Both halves of an arm, and the longest a bone of a leg gets. */
export const ARM = { upper: 26, fore: 28 } as const
export const REACH = ARM.upper + ARM.fore
export const BONE = 21

/** Where the hand gets to: no arm is ever longer than its two halves. */
export function reachFor(shoulder: Spot, hand: Spot): Spot {
  const far = apart(shoulder, hand)
  return far > REACH ? mixSpot(shoulder, hand, REACH / far) : hand
}

/**
 * Leans him forward as far as it takes for a hand to get there at its own length.
 * If nothing is enough, he leans as far as brings him closest.
 */
export function leanTo<T extends Pick<BodyStance, 'hip' | 'tip'>>(pose: T, shoulder: Spot, hand: Spot, reach: number, most = 0.8): T {
  const left = (lean: number) => apart(onBody({ hip: pose.hip, tip: pose.tip + lean }, shoulder), hand)
  if (left(0) <= reach) return pose
  let best = 0
  for (let lean = 0.05; lean <= most + 0.001; lean += 0.05) {
    if (left(lean) < left(best)) best = lean
    if (left(lean) > reach) continue
    let [low, high] = [lean - 0.05, lean]
    for (let i = 0; i < 10; i++) {
      const middle = (low + high) / 2
      if (left(middle) > reach) low = middle
      else high = middle
    }
    return { ...pose, tip: pose.tip + high }
  }
  return { ...pose, tip: pose.tip + best }
}

const mixLeg = (from: LegSpots, to: LegSpots, share: number): LegSpots => ({
  knee: mixSpot(from.knee, to.knee, share), ankle: mixSpot(from.ankle, to.ankle, share),
  boot: [mix(from.boot[0], to.boot[0], share), mix(from.boot[1], to.boot[1], share), mix(from.boot[2], to.boot[2], share)],
})

export const mixBody = (from: BodyStance, to: BodyStance, share: number): BodyStance => ({
  hip: mixSpot(from.hip, to.hip, share), tip: mix(from.tip, to.tip, share), head: mix(from.head, to.head, share),
  near: mixLeg(from.near, to.near, share), far: mixLeg(from.far, to.far, share),
})

export const mixHelper = (from: HelperStance, to: HelperStance, share: number): HelperStance => ({
  ...mixBody(from, to, share), nearHand: mixSpot(from.nearHand, to.nearHand, share), farHand: mixSpot(from.farHand, to.farHand, share),
})

const HALF = Math.PI
/** The turn of a weapon counted all the way round, starting with it pointing back over his shoulder. */
export const allRound = ({ x, y, turn, flip }: GunAt): GunnerStance['gun'] => [x, y, flip < 0 ? HALF + turn : turn < HALF / 2 ? turn + 2 * HALF : turn]
export const backFrom = ([x, y, turn]: GunnerStance['gun']): GunAt => (turn < 1.5 * HALF ? { x, y, turn: turn - HALF, flip: -1 } : { x, y, turn: turn - 2 * HALF, flip: 1 })

/** How far a weapon is turned to the side it has on his shoulder: 1 there, 0 in front of him. */
const rollOf = ({ flip, side, fold = 0 }: GunAt): number => (flip < 0 ? 1 : side === undefined ? 0 : fold)

/** A weapon pointing this way, counted all the way round, and part way through turning over to its other side. */
function rolled(x: number, y: number, turn: number, roll: number): GunAt {
  if (roll >= 1) return { x, y, turn: turn - HALF, flip: -1 }
  if (roll <= 0) return { x, y, turn: turn - 2 * HALF, flip: 1 }
  return { x, y, turn: turn - 2 * HALF, flip: 1, side: -Math.cos(HALF * ease(1 - roll, 0.15, 0.8)), fold: roll }
}

/** The same, held in a hand by one of its spots. */
export function rolledGun(spot: Spot, hand: Spot, turn: number, roll: number): GunAt {
  const gun = rolled(0, 0, turn, roll)
  const [x, y] = onGun(gun, spot)
  return { ...gun, x: hand[0] - x, y: hand[1] - y }
}

/** A weapon on its way from one place to another. It turns the way it does when he takes it off his shoulder. */
export function mixGun(from: GunAt, to: GunAt, share: number): GunAt {
  if (share >= 1) return to
  const [a, b] = [allRound(from), allRound(to)]
  // Caught in the middle of turning over, it goes on from there.
  if (from.side !== undefined || to.side !== undefined) return rolled(mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share), mix(rollOf(from), rollOf(to), share))
  return backFrom([mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share)])
}

/** A gunner who goes over into another pose. */
export function mixGunner(from: GunnerPose, to: GunnerPose, share: number): GunnerPose {
  const handOf = (pose: GunnerPose, spot: Spot, at?: Spot) => at ?? onGun(pose.gun, spot)
  return {
    ...to, ...mixBody(from, to, share),
    nearShoulder: mixSpot(from.nearShoulder, to.nearShoulder, share), farShoulder: mixSpot(from.farShoulder, to.farShoulder, share),
    gun: mixGun(from.gun, to.gun, share),
    nearAt: mixSpot(handOf(from, from.nearHand, from.nearAt), handOf(to, to.nearHand, to.nearAt), share),
    farAt: mixSpot(handOf(from, from.farHand, from.farAt), handOf(to, to.farHand, to.farAt), share),
    tuck: to.tuck ?? from.tuck, lid: mix(from.lid, to.lid, share), pull: mix(from.pull, to.pull, share),
  }
}

/** The same man moved forward. */
export function movedBy<T extends HelperStance>(pose: T, x: number): T {
  const at = ([a, b]: Spot): Spot => [a + x, b]
  const leg = ({ knee, ankle, boot }: LegSpots): LegSpots => ({ knee: at(knee), ankle: at(ankle), boot: [boot[0] + x, boot[1], boot[2]] })
  return { ...pose, hip: at(pose.hip), near: leg(pose.near), far: leg(pose.far), nearHand: at(pose.nearHand), farHand: at(pose.farHand) }
}

export const movedGunner = (pose: GunnerPose, x: number): GunnerPose => {
  const at = (spot?: Spot): Spot | undefined => spot && [spot[0] + x, spot[1]]
  // His hands and shoulders go with the weapon and his body.
  const { nearHand, farHand } = pose
  return { ...movedBy(pose as GunnerPose & HelperStance, x), nearHand, farHand, gun: { ...pose.gun, x: pose.gun.x + x }, nearAt: at(pose.nearAt), farAt: at(pose.farAt) }
}

type Numbers = number | readonly Numbers[] | { readonly [key: string]: Numbers }

function along(points: readonly [Numbers, Numbers, Numbers, Numbers], share: number, slopes: readonly [number, number]): Numbers {
  const [before, from, to, after] = points
  if (typeof from === 'number') {
    const [a, c, d] = [before as number, to as number, after as number]
    const out = (c - a) * slopes[0]
    const into = (d - from) * slopes[1]
    const s2 = share * share
    const s3 = s2 * share
    return (2 * s3 - 3 * s2 + 1) * from + (s3 - 2 * s2 + share) * out + (3 * s2 - 2 * s3) * c + (s3 - s2) * into
  }
  if (Array.isArray(from)) return from.map((_, i) => along(points.map((point) => (point as Numbers[])[i]) as unknown as typeof points, share, slopes))
  const keys = Object.keys(from)
  return Object.fromEntries(keys.map((key) => [key, along(points.map((point) => (point as Record<string, Numbers>)[key]) as unknown as typeof points, share, slopes)]))
}

/** One smooth motion through all the stances, so nothing stops on the way. */
export function curve<T>(keys: readonly (readonly [at: number, pose: T])[], time: number): T {
  const last = keys.length - 1
  if (time <= keys[0][0]) return keys[0][1]
  if (time >= keys[last][0]) return keys[last][1]
  const i = keys.findIndex(([at]) => at > time) - 1
  const [from, to] = [keys[i][0], keys[i + 1][0]]
  const slopes = [i > 0 ? (to - from) / (to - keys[i - 1][0]) : 0, i + 2 <= last ? (to - from) / (keys[i + 2][0] - from) : 0] as const
  const points = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(last, i + 2)]].map(([, pose]) => pose)
  return along(points as unknown as [Numbers, Numbers, Numbers, Numbers], (time - from) / (to - from), slopes) as T
}

/** From spot to spot, coming to rest at each. */
export function path(keys: readonly (readonly [at: number, spot: Spot])[], time: number): Spot {
  const next = keys.findIndex(([at]) => at > time)
  if (next === 0) return keys[0][1]
  if (next < 0) return keys[keys.length - 1][1]
  const [[from, a], [to, b]] = [keys[next - 1], keys[next]]
  return mixSpot(a, b, ease(time, from, to))
}

/** From the middle of a boot down to its sole, and forward to the middle of the leg. */
const BOOT = { x: 1, y: 6 }

/** How he walks, jogs, brakes, climbs or crouches, as joints. */
export function jointsOf({ x, hips, tip, nod, near, far }: Limbs): BodyStance {
  const leg = ({ knee, ankle, boot }: LimbsLeg): LegSpots => {
    const [a, b] = turned(BOOT.x - boot.pivot, -BOOT.y, boot.angle)
    return { knee: [knee.x, knee.y], ankle: [ankle.x, ankle.y], boot: [boot.x + a, boot.y + b, boot.angle] }
  }
  return { hip: [x, hips], tip, head: tip + nod, near: leg(near), far: leg(far) }
}

/** The other way round, for a man who dies in some pose. Everything is moved along by this much. */
export function limbsFrom({ hip, tip, head, near, far }: BodyStance, along = 0): Limbs {
  const leg = ({ knee, ankle, boot }: LegSpots): LimbsLeg => {
    const [a, b] = turned(0, BOOT.y, boot[2])
    return { hip: 0, knee: { x: knee[0] + along, y: knee[1] }, ankle: { x: ankle[0] + along, y: ankle[1] }, boot: { x: boot[0] + a + along, y: boot[1] + b, angle: boot[2], pivot: BOOT.x } }
  }
  return { x: hip[0] + along, hips: hip[1], tip, nod: head - tip, arm: { angle: 0, length: REACH }, near: leg(near), far: leg(far) }
}

/** A man who keeps lower. His feet and hands stay where they are. */
export const lowered = <T extends BodyStance>(pose: T, { hip, tip, nod }: Lowering): T =>
  ({ ...pose, hip: [pose.hip[0], pose.hip[1] + hip], tip: pose.tip + tip, head: pose.head + tip + nod })

/** The longest an arm on the weapon gets before his shoulder follows, and how far it can. */
const ARM_OUT = 51
const SHOULDER_GOES = 24

/** The same for a gunner. By rests is how much the weapon still rests on his shoulder and goes along, with 0 it stands by itself. */
export function loweredGunner(pose: GunnerPose, low: Lowering, rests: number, shoulder: Spot): GunnerPose {
  if (low.hip === 0 && low.tip === 0 && low.neck === 0) return pose
  const down = lowered(pose, low)
  if (rests > 0) {
    const [from, to] = [onBody(pose, shoulder), onBody(down, shoulder)]
    down.gun = { ...pose.gun, x: pose.gun.x + (to[0] - from[0]) * rests, y: pose.gun.y + (to[1] - from[1]) * rests }
  }
  // A shoulder comes forward if the hand on the weapon would get out of reach.
  const follows = (spot: Spot, hand: Spot): Spot => {
    const at = onBody(down, spot)
    const far = apart(at, hand)
    if (far <= ARM_OUT) return spot
    const share = Math.min(SHOULDER_GOES, far - ARM_OUT) / far
    const [a, b] = turned((hand[0] - at[0]) * share, (hand[1] - at[1]) * share, -down.tip)
    return [spot[0] + a, spot[1] + b]
  }
  down.nearShoulder = follows(pose.nearShoulder, pose.nearAt ?? onGun(down.gun, pose.nearHand))
  if (!pose.tuck) down.farShoulder = follows(pose.farShoulder, pose.farAt ?? onGun(down.gun, pose.farHand))
  return down
}
