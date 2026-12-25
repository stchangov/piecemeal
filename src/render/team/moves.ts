import type { BodyStance, GunnerStance, HelperStance, Spot, StanceKey, TeamLook } from '../../data/teamLook.ts'
import { ease } from '../random.ts'
import { allRound, backFrom, curve, inGun, mixBody, mixSpot, onBody, onGun, path, placeGun, reachFor, turned, type GunAt, type GunnerPose } from './joints.ts'

// Carrying the weapon, lying down with it and getting back up. Matches "Gun on the move" B, "Going prone" and
// "Getting up" in docs/animation-reference.html.

/** The turn of a weapon that lies level after it came all the way over from his shoulder. */
const LEVEL = 2 * Math.PI
const HALF = Math.PI
/** A can hangs this far below the hand that holds it. */
export const CAN_BELOW = 28

/** A can in a hand never goes into the ground. */
export const canUnder = ([x, y]: Spot): Spot => [x, Math.min(0, y + CAN_BELOW)]

/** The weapon on his shoulder. Bob is how it moves up and down with his steps. */
export function carrying(look: TeamLook, body: BodyStance, bob: number): GunnerPose {
  const { carry } = look
  const [x, y] = onBody(body, carry.shoulder)
  const gun = placeGun(carry.rests, [x, y - 4 + bob], carry.turn, -1)
  // The page gives his far hand for a man on his feet, so it goes along if he is lower or up on a wall.
  const lower = body.hip[1] + 46
  return {
    ...body, gun, nearHand: carry.nearHand, farHand: inGun(gun, [carry.farHand[0] + body.hip[0], carry.farHand[1] + bob + lower]),
    nearShoulder: [-12, -43], farShoulder: [8, -42], lid: 0, pull: 0,
  }
}

/** The helper with his can in his hand. */
export function helperMoving({ helperCarry }: TeamLook, body: BodyStance): HelperStance {
  const hand = ([x, y]: Spot): Spot => [body.hip[0] + x, body.hip[1] + 46 + y]
  // On the move he leans forward a little.
  return { ...body, tip: Math.max(body.tip, helperCarry.tip), head: Math.max(body.head, helperCarry.head), nearHand: hand(helperCarry.nearHand), farHand: hand(helperCarry.farHand) }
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

/** Throws himself down with the weapon, so many seconds in. */
export function droppingAt(look: TeamLook, from: GunnerPose, helped: boolean, time: number): { pose: GunnerPose; can?: Spot } {
  const start = stanceOf(from)
  const now = curve<GunnerStance>([[0, start], ...look.dropping], time)
  const left = Math.max(0, Math.min(1, (LEVEL - now.gun[2]) / (LEVEL - start.gun[2])))
  const [x, y, turn] = now.gun
  // It is on its bipod by the time of the last moment but two.
  const isTurning = left > 0 && time < look.dropping[look.dropping.length - 3][0]
  const gun: GunAt = isTurning ? { x, y, turn: turn - LEVEL, flip: 1, side: -Math.cos(HALF * ease(1 - left, 0.15, 0.8)), fold: left } : backFrom(now.gun)
  const pose: GunnerPose = { ...now, gun, lid: 0, pull: 0 }
  if (helped) {
    const out = ease(time, 0.16, 0.4)
    return { pose: out < 1 ? freeHand(look, pose, out, onGun(gun, pose.farHand)) : pose }
  }
  const hand = path([[0, onGun(from.gun, from.farHand)], ...look.setsDown], time)
  const [canX, canY] = canUnder(hand)
  return { pose: { ...pose, farAt: reachFor(onBody(pose, pose.farShoulder), hand) }, can: [canX + 5 * ease(time, 0.3, 0.66), canY] }
}

/** The helper drops to a knee a beat behind, and puts his can down. */
export function helperDroppingAt(look: TeamLook, place: 'open' | 'wall', from: HelperStance, time: number): { pose: HelperStance; can: Spot } {
  const { helperDropping: keys, helperLag } = look
  const { helper, can } = look[place]
  const down = place === 'open' ? keys : [keys[0], [keys[keys.length - 1][0], helper] as const]
  const pose = curve<HelperStance>([[0, from], ...down], time - helperLag)
  return { pose, can: mixSpot(canUnder(reachFor(onBody(pose, [-12, -43]), pose.nearHand)), [can.helped, 0], ease(time, 0.14, 0.6)) }
}
/** Seconds that takes. */
export const helperDropTime = ({ helperDropping: keys, helperLag }: TeamLook): number => keys[keys.length - 1][0] + helperLag

/** Both feet under him, half way up. */
const FEET: Pick<BodyStance, 'near' | 'far'> = {
  near: { knee: [8, -27], ankle: [7, -10], boot: [10, -7, 0] }, far: { knee: [-2, -27], ankle: [-9, -10], boot: [-7, -7, 0] },
}

/** Gathers himself, pushes up and swings the weapon back onto his shoulder, so many seconds in. To is how he stands or walks then. */
export function risingAt(look: TeamLook, place: 'open' | 'wall', helped: boolean, to: GunnerPose, time: number): { pose: GunnerPose; can?: Spot } {
  const { riseTime, dropping } = look
  const laid = look[place].gunner
  const [tucked, gathered, low] = dropping.map(([, stance]) => stance)
  const from: GunnerStance = { ...laid, gun: [laid.gun[0], laid.gun[1], laid.gun[2] + LEVEL] }
  const end = stanceOf(to)
  const sunk = (share: number): GunnerStance => ({ ...from, ...mixBody(from, look.sunk, share) })
  const [hipX] = laid.hip
  let keys: StanceKey<GunnerStance>[]
  if (place === 'open' && helped) {
    const push = { ...from, hip: [-21, -23] as const, tip: 0.98, head: 0.05, gun: [36, -42, LEVEL + 0.05] as const, near: low.near, far: low.far }
    keys = [[0, from], [0.3, { ...from, tip: 1.36, head: 0.2 }], [0.66, push], [0.93, gathered], [1.12, tucked], [riseTime, end]]
  } else if (place === 'open') {
    keys = [[0, from], [0.25, { ...from, hip: [hipX + 3, -19], tip: 1.44, head: 0.28 }], [0.55, low], [0.85, gathered], [1.08, tucked], [riseTime, end]]
  } else {
    keys = [
      [0, from], ...(helped ? [[0.28, { ...from, hip: [-3, -29], tip: 0.24, head: 0.18 }] as const] : [[0.28, sunk(0.55)] as const, [0.58, sunk(1)] as const]),
      [helped ? 0.68 : 0.84, { ...from, hip: [-3, -33], tip: 0.12, head: 0, gun: [6, -108, 5.6] }],
      [1.02, { ...tucked, hip: [-1, -37], tip: 0.2, ...FEET }], [riseTime, end],
    ]
  }
  const now = curve(keys, time)
  const { lift, turn: turns } = look.heave[place][helped ? 'helped' : 'alone']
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
  const at = time - 0.1
  const pose = curve<HelperStance>([
    [0, from], [0.28, { ...from, tip: 0.84, head: 0.2, nearHand: [canX, -27] }], [0.52, { ...from, tip: 0.74, nearHand: [canX, -30] }],
    [0.9, {
      hip: [-102, -36], tip: 0.42, head: 0, nearHand: [-68, -38], farHand: [-84, -42],
      near: { knee: [-86, -30], ankle: [-88, -10], boot: [-85, -6, 0] }, far: { knee: [-108, -18], ankle: [-124, -12], boot: [-129, -12, 1] },
    }],
    [look.riseTime - 0.1, to],
  ], at)
  const hand = reachFor(onBody(pose, [-12, -43]), pose.nearHand)
  return { pose, can: mixSpot([canX, 0], canUnder(hand), ease(at, 0.34, 0.66)) }
}
