import type { BodyStance, GunnerStance, HelperStance, Spot, StanceKey, TeamLook } from '../../data/teamLook.ts'
import { duckedJog } from '../../data/effects.ts'
import { ease } from '../random.ts'
import { allRound, backFrom, curve, inGun, mix, mixBody, mixHelper, mixSpot, onBody, onGun, path, placeGun, reachFor, turned, type GunnerPose } from './joints.ts'

// Carrying the weapon, lying down with it and getting back up. Matches "Gun on the move" B, "Going prone" and
// "Getting up" in docs/animation-reference.html.

/** The turn of a weapon that lies level after it came all the way over from his shoulder. */
const LEVEL = 2 * Math.PI
const HALF = Math.PI
/** A can hangs this far below the hand that holds it. */
export const CAN_BELOW = 28

/** A can in a hand never goes into the ground. */
export const canUnder = ([x, y]: Spot): Spot => [x, Math.min(0, y + CAN_BELOW)]

/** How a man moves on his way: how his steps move what he carries up and down, on his shoulder and in his hand, and how much he ducks. */
export interface Moving {
  bob: number
  sag: number
  duck: number
}

/** The weapon on his shoulder. */
export function carrying(look: TeamLook, legs: BodyStance, { bob, sag, duck }: Moving): GunnerPose {
  const { carry, ducked } = look
  // He ducks like everybody else, only a little less far with that weight on him.
  const body = duck === 0 ? legs : { ...legs, tip: legs.tip + (ducked.tip - duckedJog.tip) * duck, head: legs.head + (ducked.head - duckedJog.head) * duck }
  const [x, y] = onBody(body, carry.shoulder)
  let gun = placeGun(carry.rests, [x, y - 4 + bob], carry.turn, -1)
  if (duck > 0) {
    const low: Spot = [body.hip[0] + duckedJog.back + ducked.hand[0], ducked.hand[1] + sag]
    gun = placeGun(carry.nearHand, mixSpot(onGun(gun, carry.nearHand), low, duck), mix(carry.turn, ducked.turn - HALF, duck), -1)
  }
  // The page gives his far hand for a man on his feet, so it goes along if he is lower or up on a wall.
  const lower = body.hip[1] + 46
  const farHand = mixSpot([carry.farHand[0] + body.hip[0], carry.farHand[1] + bob + lower], [ducked.canHand[0], ducked.canHand[1] + sag], duck)
  return {
    ...body, gun, nearHand: carry.nearHand, farHand: inGun(gun, farHand),
    nearShoulder: [-12, -43], farShoulder: [8, -42], lid: 0, pull: 0,
  }
}

/** The helper with his can in his hand. */
export function helperMoving({ helperCarry, ducked }: TeamLook, body: BodyStance, { sag, duck }: Moving): HelperStance {
  const hand = ([x, y]: Spot, [a, b]: Spot): Spot => mixSpot([body.hip[0] + x, body.hip[1] + 46 + y], [a, b + sag], duck)
  // On the move he leans forward a little.
  return { ...body, tip: Math.max(body.tip, helperCarry.tip), head: Math.max(body.head, helperCarry.head), nearHand: hand(helperCarry.nearHand, ducked.canHand), farHand: hand(helperCarry.farHand, ducked.otherHand) }
}

const stanceOf = (pose: GunnerPose): GunnerStance => ({
  hip: pose.hip, tip: pose.tip, head: pose.head, near: pose.near, far: pose.far, gun: allRound(pose.gun),
  nearHand: pose.nearHand, farHand: pose.farHand, nearShoulder: pose.nearShoulder, farShoulder: pose.farShoulder,
})

/** Hides his far hand by his body. Out is how far it is on its way to where it is wanted. */
function freeHand(look: TeamLook, pose: GunnerPose, out: number, to: Spot): GunnerPose {
  return { ...pose, farAt: mixSpot(onBody(pose, look.freeHand), to, out), tuck: true }
}

/** On the shoulder his far hand holds the can if he is alone, and nothing with a helper. */
export function carryingWith(look: TeamLook, pose: GunnerPose, helped: boolean): { pose: GunnerPose; can?: Spot } {
  if (helped) return { pose: freeHand(look, pose, 0, [0, 0]) }
  return { pose, can: canUnder(onGun(pose.gun, pose.farHand)) }
}

/** The usual moments on his way down, or those of a man who ducks, or something in between. */
function mixKeys<T extends BodyStance>(keys: readonly StanceKey<T>[], ducked: readonly StanceKey<T>[], duck: number, mixOf: (from: T, to: T, share: number) => T): StanceKey<T>[] {
  return keys.map((key, i) => (duck > 0 && ducked[i] ? [key[0], mixOf(key[1], ducked[i][1], duck)] : key))
}

/** His body as he throws himself down, so many seconds in. The weapon swings by itself. */
export function droppingAt(look: TeamLook, from: GunnerPose, time: number, duck: number): GunnerPose {
  const keys = mixKeys(look.dropping, look.ducked.dropping, duck, (one, other, share) => ({ ...one, ...mixBody(one, other, share) }))
  const now = curve<GunnerStance>([[0, stanceOf(from)], ...keys], time)
  return { ...now, gun: backFrom(now.gun), lid: 0, pull: 0 }
}

/** His body as he kneels down at the wall, share of the way. */
export function kneelingAt(look: TeamLook, from: GunnerPose, share: number, duck: number): GunnerPose {
  const { pose } = risingAt(look, 'wall', true, from, (1 - share) * look.riseTime)
  if (duck === 0) return pose
  // Ducked he does not straighten up on the way down.
  const { hip, tip, head } = mixBody(from, look.wall.gunner, ease(share, 0, 1))
  return { ...pose, hip: mixSpot(pose.hip, hip, duck), tip: mix(pose.tip, tip, duck), head: mix(pose.head, head, duck) }
}

/** The helper drops to a knee a beat behind, and puts his can down. */
export function helperDroppingAt(look: TeamLook, place: 'open' | 'wall', from: HelperStance, time: number, duck: number): { pose: HelperStance; can: Spot } {
  const { helperLag } = look
  const keys = mixKeys(look.helperDropping, look.ducked.helperDropping, duck, mixHelper)
  const { helper, can } = look[place]
  const down = place === 'open' ? keys : [keys[0], [keys[keys.length - 1][0], helper] as const]
  const pose = curve<HelperStance>([[0, from], ...down], time - helperLag)
  return { pose, can: mixSpot(canUnder(reachFor(onBody(pose, [-12, -43]), pose.nearHand)), [can.helped, 0], ease(time, 0.14, 0.6)) }
}
/** Seconds that takes. */
export const helperDropTime = ({ helperDropping: keys, helperLag }: TeamLook): number => keys[keys.length - 1][0] + helperLag

/** Gathers himself, pushes up and swings the weapon back onto his shoulder, so many seconds in. To is how he stands or walks then. */
export function risingAt(look: TeamLook, place: 'open' | 'wall', helped: boolean, to: GunnerPose, time: number): { pose: GunnerPose; can?: Spot } {
  const { riseTime } = look
  const laid = look[place].gunner
  const who = helped ? 'helped' : 'alone'
  const from: GunnerStance = { ...laid, gun: [laid.gun[0], laid.gun[1], laid.gun[2] + LEVEL] }
  const keys: StanceKey<GunnerStance>[] = [
    [0, from],
    ...look.rising[place][who].map(([at, { sinks = 0, ...change }]) => [at, { ...from, ...mixBody(from, look.sunk, sinks), ...change }] as const),
    [riseTime, stanceOf(to)],
  ]
  const now = curve(keys, time)
  const { lift, turn: turns } = look.heave[place][who]
  // The weight pulls him down as he lifts it, and again as it lands on his shoulder.
  const settles = Math.sin(HALF * ease(time, turns[1] - 0.09, riseTime))
  const sag = 1.6 * Math.sin(HALF * ease(time, lift[0] - 0.16, lift[0] + 0.26)) + 3.2 * settles
  let pose: GunnerPose = { ...now, hip: [now.hip[0], now.hip[1] + sag], gun: backFrom(now.gun), lid: 0, pull: 0 }
  if (time < riseTime) pose = heaved(look, pose, to, laid, time, { lift, turns, settles })

  if (helped) {
    const plant = look.pushesOff[place]
    const [down, back] = [ease(time, 0.04, 0.3), ease(time, 0.76, 1)]
    const [x, y] = mixSpot(mixSpot(onGun(pose.gun, pose.farHand), plant, down), onBody(pose, look.freeHand), back)
    return { pose: { ...pose, farAt: [x, y - 5 * Math.sin(HALF * back)], tuck: back > 0, under: back > 0 } }
  }
  // Alone, he picks his can up on the way.
  const can: Spot = [look[place].can.alone, 0]
  const grab: Spot = [can[0] - 5, -23]
  const start = onGun(backFrom(from.gun), laid.farHand)
  const hand = reachFor(onBody(pose, pose.farShoulder), path([[0, start], [0.22, start], [0.54, grab], [0.64, grab], [riseTime, onGun(to.gun, to.farHand)]], time))
  return { pose: time > 0.22 ? { ...pose, farAt: hand } : pose, can: mixSpot(can, canUnder(hand), ease(time, 0.6, 0.9)) }
}

/** His near hand leads: it takes hold behind the grip and brings the weapon up in front of his chest, while the muzzle tips up and back past his shoulder. */
function heaved(look: TeamLook, pose: GunnerPose, to: GunnerPose, laid: GunnerStance, time: number, { lift, turns, settles }: { lift: readonly [number, number]; turns: readonly [number, number]; settles: number }): GunnerPose {
  const { nearHand } = look.carry
  const turnAt = (at: number) => ease(Math.max(0, Math.min(1, (at - turns[0]) / (turns[1] - turns[0]))) ** 1.15, 0, 1)
  const turn = turnAt(time)
  const grip = mixSpot(laid.nearHand, nearHand, ease(time, lift[0], lift[0] + 0.4))
  const start = onGun({ x: laid.gun[0], y: laid.gun[1], turn: laid.gun[2], flip: 1 }, laid.nearHand)
  const end = onGun(to.gun, nearHand)
  const shoulder = onBody(pose, pose.nearShoulder)
  const endShoulder = onBody(to, to.nearShoulder)
  const up: Spot = [shoulder[0] + end[0] - endShoulder[0], shoulder[1] + end[1] - endShoulder[1] + 13 * Math.sin(HALF * turn)]
  const hand = mixSpot(start, up, ease(time, ...lift))
  const angle = (to.gun.turn - HALF) * turn - 0.07 * settles
  const side = Math.cos(HALF * ease(turn, 0.25, 0.85))
  const [a, b] = turned(grip[0] - 4, (grip[1] + 78) * side, angle)
  return { ...pose, nearHand: grip, gun: { x: hand[0] - a, y: hand[1] - b, turn: angle, flip: 1, ...(turn > 0 && { side, fold: turnAt(time - 0.03) }) } }
}

/** The helper leans down for his can first, then comes up with it. To is how he stands or walks then. */
export function helperRisingAt(look: TeamLook, place: 'open' | 'wall', to: HelperStance, time: number): { pose: HelperStance; can: Spot } {
  const from = look[place].helper
  const canX = look[place].can.helped
  const { lag, keys, takes } = look.helperRising
  const at = time - lag
  const pose = curve<HelperStance>([
    [0, from],
    ...keys.map(([when, { lifts, ...change }]) => [when, { ...from, ...(lifts !== undefined && { nearHand: [canX, -lifts] as const }), ...change }] as const),
    [look.riseTime - lag, to],
  ], at)
  const hand = reachFor(onBody(pose, [-12, -43]), pose.nearHand)
  return { pose, can: mixSpot([canX, 0], canUnder(hand), ease(at, ...takes)) }
}
