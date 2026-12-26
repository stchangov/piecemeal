import type { HelperStance, LoadPlan, LoadSpot, Spot, TeamLook } from '../../data/teamLook.ts'
import { ease } from '../random.ts'
import type { Lowering } from '../../data/effects.ts'
import { apart, inGun, leanTo, lowered, mix, mixSpot, onBody, onGun, path, reachFor, turned, type GunnerPose } from './joints.ts'
import { canUnder } from './moves.ts'

// Loading a team weapon and working it. Matches load() and working() in docs/animation-reference.html.

/** An ammo can. Open is how far its lid is up, dir which way it faces. */
export interface CanAt {
  x: number
  y: number
  open: number
  dir: 1 | -1
}

export interface Loading {
  gunner: GunnerPose
  helper?: HelperStance
  can?: CanAt
  /** The end of the belt, who holds it, and how far it has settled into the weapon. */
  belt?: { end: Spot; holder: 'helper' | 'gunner' | 'feed'; seated: number }
  /** An empty can in his hand, just before he throws it. */
  empty?: { at: Spot; turn: number; open: number }
  /** Whether his next can is still where he keeps it. */
  hasFresh: boolean
  /** Seconds since he set a fresh can down, on the clock of the plan. Below 0 before that. */
  sinceDown: number
}

export const NEAR_SHOULDER: Spot = [-12, -43]
export const FAR_SHOULDER: Spot = [8, -42]
/** How far the lid of a can swings: up and back. */
export const lidTurn = (dir: number) => (dir < 0 ? 2.3 : 1.95)

/** The front edge of the lid. */
function lidTip(x: number, y: number, open: number, dir: 1 | -1): Spot {
  const [a, b] = turned(30, -4, -lidTurn(dir) * open)
  return [x + dir * (a - 16), y - 20 + b]
}

/** When he lets go of the empty can. */
const throwsAt = ({ thrown: { swing } }: TeamLook, { canOff }: LoadPlan): number => (canOff ?? Infinity) + swing

/** Every spot his hands go to, for one place and one way of loading. */
function spotsOf(look: TeamLook, where: 'open' | 'wall', helped: boolean) {
  const { gunner, helper, spare, meet, can } = look[where]
  const x = can[helped ? 'helped' : 'alone']
  const gun = { x: gunner.gun[0], y: gunner.gun[1], turn: gunner.gun[2], flip: 1 as const }
  const dir = helped ? 1 : -1
  const places: Partial<Record<LoadSpot, Spot>> = {
    grip: onGun(gun, gunner.nearHand), meet, rest: helper.nearHand, top: [x, -28], flip: lidTip(x, 0, helped ? 0.1 : 0.3, dir), mouth: [x, -20], lift: [x, -44],
    shove: [x - 30, -40], high: [x, -46], hip: [spare, -28], pack: onBody(helper, [-36, -64]), fling: [x - 34, -52],
  }
  const at = (spot: LoadSpot): Spot => places[spot] ?? onGun(gun, look.spots[spot as keyof TeamLook['spots']])
  return { x, dir: dir as 1 | -1, gun, at }
}

/** Where a thrown can leaves his hand, and when. */
export function tossOf(look: TeamLook, where: 'open' | 'wall', helped: boolean): { from: Spot; at: number } {
  const plan = look[where].again[helped ? 'helped' : 'alone']
  const { at } = spotsOf(look, where, helped)
  const time = throwsAt(look, plan)
  return { from: canUnder(path((plan.helper ?? plan.gunner).map(([t, spot]) => [t, at(spot)] as const), time)), at: time }
}

/** Both men in the middle of loading, or with the weapon ready once the plan is over. */
export function loadingAt(look: TeamLook, where: 'open' | 'wall', helped: boolean, kind: 'first' | 'again', time: number, low?: Lowering): Loading {
  const plan = look[where][kind][helped ? 'helped' : 'alone']
  const stance = look[where].gunner
  const { x, dir, gun, at } = spotsOf(look, where, helped)
  const walk = (steps: LoadPlan['gunner']) => path(steps.map(([t, spot]) => [t, at(spot)] as const), time)
  let hand = walk(plan.gunner)
  let theirs = plan.helper && walk(plan.helper)

  // The hand that flips the lid rides its front edge all the way up.
  const [opens, opened] = plan.canOpens
  const lid = ease(time, opens, opened)
  const ride = ease(time, opens - 0.25, opens) * (1 - ease(time, opened, opened + 0.25))
  if (ride > 0) {
    const edge = lidTip(x, 0, Math.min(lid, helped ? 0.12 : 0.4), dir)
    if (theirs) theirs = mixSpot(theirs, edge, ride)
    else hand = mixSpot(hand, edge, ride)
  }
  const { bolt } = plan
  let pose: GunnerPose = {
    ...stance, gun, nearHand: inGun(gun, hand), lid: ease(time, ...plan.coverOpens) * (1 - ease(time, ...plan.coverShuts)),
    pull: 26 * ease(time, bolt[0], bolt[1]) * (1 - ease(time, bolt[2], bolt[3])),
  }
  pose = where === 'open'
    ? { ...pose, nearShoulder: mixSpot(stance.nearShoulder, [0, -52], ease(apart(onBody(stance, stance.nearShoulder), hand), 42, 58)) }
    : reachingFrom(look, pose, hand, helped, plan, time)

  const held = plan.belt.findLast(([from]) => time >= from)
  const feed = onGun(gun, look.spots.feed)
  const belt = held && {
    holder: held[1], seated: held[1] === 'feed' ? ease(time, held[0], held[0] + 0.3) : 0,
    end: held[1] === 'helper' ? theirs! : held[1] === 'gunner' ? hand : feed,
  }
  // The lid settles with a small bounce once it is open.
  const bounce = time > opened && time < opened + 0.3 ? 0.05 * Math.sin((Math.PI * (time - opened)) / 0.3) : 0
  const loading: Loading = {
    gunner: pose, helper: theirs && { ...reachingOver(look[where].helper, theirs, low), nearHand: theirs },
    can: { x, y: 0, open: lid - bounce, dir }, belt, hasFresh: true, sinceDown: -1,
  }
  if (!plan.freshCan || plan.canOff === undefined) return loading
  // The empty can is lifted off and thrown. The fresh one is in the hand that brings it until it is set down.
  const [taken, down] = plan.freshCan
  const [handX, handY] = canUnder(theirs ?? hand)
  loading.hasFresh = time < taken
  loading.sinceDown = time - down
  if (time < plan.canOff) loading.can = { x, y: 0, open: 1, dir }
  else if (time < taken) loading.can = undefined
  else if (time < down) {
    const share = ease(time, down - 0.18, down)
    loading.can = { x: mix(handX, x, share), y: mix(handY, 0, share), open: 0, dir }
  }
  if (time >= plan.canOff && time < throwsAt(look, plan)) {
    const share = ease(time, plan.canOff, throwsAt(look, plan))
    loading.empty = { at: [handX, handY - 10], turn: -0.5 * share, open: 1 - 0.65 * share }
  }
  return loading
}

/** The helper leans over as far as he has to. Lower under heavy fire, he has to lean less, and that is already taken off here, as he is only drawn lower later. */
function reachingOver(stance: HelperStance, hand: Spot, low?: Lowering): HelperStance {
  if (!low) return leanTo(stance, NEAR_SHOULDER, hand, 50)
  const down = lowered(stance, low)
  return { ...stance, tip: stance.tip + leanTo(down, NEAR_SHOULDER, hand, 50).tip - down.tip }
}

/** At a wall he leans or sinks down to reach things. The arm stays the same length. */
function reachingFrom(look: TeamLook, pose: GunnerPose, hand: Spot, helped: boolean, { sinks }: LoadPlan, time: number): GunnerPose {
  if (helped) return leanTo(pose, pose.nearShoulder, hand, 49)
  const share = sinks ? ease(time, ...sinks.down) * (1 - ease(time, ...sinks.up)) : 0
  const { sunk } = look
  const leg = (from: GunnerPose['near'], to: GunnerPose['near']): GunnerPose['near'] => ({
    knee: mixSpot(from.knee, to.knee, share), ankle: mixSpot(from.ankle, to.ankle, share), boot: [mix(from.boot[0], to.boot[0], share), mix(from.boot[1], to.boot[1], share), from.boot[2]],
  })
  const low: GunnerPose = { ...pose, hip: mixSpot(pose.hip, sunk.hip, share), tip: mix(pose.tip, sunk.tip, share), head: mix(pose.head, sunk.head, share), near: leg(pose.near, sunk.near), far: leg(pose.far, sunk.far) }
  // What that does not reach, he gets by pushing his shoulder forward.
  const at = onBody(low, low.nearShoulder)
  const left = apart(at, hand)
  if (left > 50) low.nearShoulder = pushed(low, low.nearShoulder, at, hand, Math.min(24, left - 50) / left)
  // Leaning down takes the other shoulder away from the weapon, so it is held back to keep that hand on.
  const front = onGun(low.gun, low.farHand)
  const other = onBody(low, low.farShoulder)
  const gap = apart(other, front)
  if (gap > 50) low.farShoulder = pushed(low, low.farShoulder, other, front, (gap - 50) / gap)
  return low
}

function pushed({ tip }: GunnerPose, shoulder: Spot, from: Spot, to: Spot, share: number): Spot {
  const [a, b] = turned((to[0] - from[0]) * share, (to[1] - from[1]) * share, -tip)
  return [shoulder[0] + a, shoulder[1] + b]
}

/** A thrown empty can: it flies, turning over, hits on a corner, hops, skids and lies where it stops. It never rights itself. */
export function tumbleAt({ flies, hops, skids, lid }: TeamLook['thrown'], from: Spot, to: number, high: number, dir: 1 | -1, time: number): { x: number; y: number; turn: number; open: number } {
  let x: number
  let turn: number
  let up = 0
  if (time < flies) {
    const k = time / flies
    x = mix(from[0], to, 0.78 * k)
    up = mix(-from[1], 0, k) + high * 4 * k * (1 - k)
    turn = mix(-0.5, -3.9, k)
  } else if (time < flies + hops) {
    const k = (time - flies) / hops
    x = mix(from[0], to, 0.78 + 0.15 * k)
    up = 11 * 4 * k * (1 - k)
    turn = mix(-3.9, -4.9, k)
  } else {
    const k = Math.min(1, (time - flies - hops) / skids)
    const eased = 1 - (1 - k) ** 2
    x = mix(from[0], to, 0.93 + 0.07 * eased)
    turn = mix(-4.9, -1.5 * Math.PI, eased)
  }
  // However it is turned, no corner of it or of its lid goes into the ground.
  const tip = lidTip(0, 10, lid, dir)
  const corners: Spot[] = [[-18, -10], [18, -10], [-18, 10], [18, 10], tip, [tip[0] * 0.6, tip[1] - 6]]
  const low = Math.max(...corners.map(([a, b]) => a * Math.sin(turn) + b * Math.cos(turn)))
  return { x, y: Math.min(-low, -10 - up), turn, open: lid }
}

export const helperReach = (pose: HelperStance): Spot => reachFor(onBody(pose, NEAR_SHOULDER), pose.nearHand)
