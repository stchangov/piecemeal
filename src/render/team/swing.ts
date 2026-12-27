import type { Spot, TeamLook } from '../../data/teamLook.ts'
import { ease } from '../random.ts'
import { allRound, apart, curve, mix, mixSpot, onBody, onGun, rolledGun, type GunAt, type GunnerPose } from './joints.ts'

// How the weapon comes from his shoulder to the front as they set up: the stock goes down to his belt, both hands
// have it early, then it tips forward and lands softly. Matches swung() in docs/animation-reference.html, swing S2.

/** How he holds the weapon: where his near hand is, the spot of the weapon it holds, and where the muzzle points, counted all the way round. */
interface Held {
  hand: Spot
  turn: number
}

/** The swing goes on this long after the weapon has landed, until his far hand is in its place too. */
export const SWING_ENDS = 1.2

const heldOf = (gun: GunAt, hand: Spot): Held => ({ hand: onGun(gun, hand), turn: allRound(gun)[2] })

const hump = (share: number, [from, to]: readonly [number, number]): number => Math.sin(Math.PI * ease(share, from, to))

/** Along the top of the weapon, up to its carrying handle. */
const topAt = ({ low, high, between }: TeamLook['swing']['top'], x: number): Spot => [x, mix(low, high, ease(x, ...between))]

/** As far forward on the weapon as his far hand gets. */
function reachOn({ swing: { top } }: TeamLook, pose: GunnerPose): Spot {
  const shoulder = onBody(pose, pose.farShoulder)
  let x = top.front
  while (x > top.back && apart(onGun(pose.gun, topAt(top, x)), shoulder) > top.arm) x--
  return topAt(top, x)
}

const settles = (look: TeamLook, pose: GunnerPose, to: Spot, share: number): Spot => mixSpot(reachOn(look, pose), to, ease(share, 0.9, SWING_ENDS))

/** Where his far hand is on a weapon that has just landed: it comes back along the top to its place. */
export const handSettles = (look: TeamLook, pose: GunnerPose, share: number): Spot => settles(look, pose, pose.farHand, share)

/**
 * The gunner so far into the swing. Body is how he holds himself now, from how he carries the weapon, and to where it is set up.
 * Rests is where his far hand is until it comes to the weapon, if that is not hidden by his body. Upright is how much he stands
 * as he does on a calm jog: then his far shoulder stays back, or that elbow would show in front of his chest.
 */
export function swungAt(look: TeamLook, body: GunnerPose, from: GunnerPose, to: { gun: GunAt; nearHand: Spot; farHand: Spot }, share: number, upright: number, rests?: Spot): GunnerPose {
  const { way, farHand, grip, rolls, gives, elbowIn } = look.swing
  const tip = -gives.back.tip * hump(share, gives.back.at) + gives.forward.tip * hump(share, gives.forward.at)
  const pose: GunnerPose = {
    ...body, tip: body.tip + tip, head: body.head + tip * gives.head, hip: [body.hip[0], body.hip[1] + gives.sinks.by * hump(share, gives.sinks.at)],
    farShoulder: [body.farShoulder[0] - elbowIn.by * upright * ease(share, ...elbowIn.goes) * (1 - ease(share, ...elbowIn.returns)), body.farShoulder[1]],
    lid: 0, pull: 0, nearAt: undefined, farAt: undefined, tuck: undefined, under: undefined,
  }
  const shoulder = onBody(pose, pose.nearShoulder)
  const { hand, turn } = curve<Held>([
    [0, heldOf(from.gun, from.nearHand)],
    ...way.map(({ at, hand: [x, y], turn }) => [at, { hand: [shoulder[0] + x, shoulder[1] + y], turn }] as const),
    [1, heldOf(to.gun, to.nearHand)],
  ], share)
  pose.nearHand = mixSpot(from.nearHand, to.nearHand, ease(share, ...grip))
  pose.gun = rolledGun(pose.nearHand, hand, turn, 1 - ease(share, ...rolls))
  pose.farHand = settles(look, pose, to.farHand, share)
  const held = ease(share, ...farHand)
  if (held === 1) return pose
  return { ...pose, farAt: mixSpot(rests ?? onBody(pose, look.freeHand), onGun(pose.gun, pose.farHand), held), tuck: rests ? undefined : true }
}
