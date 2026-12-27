import { blownLook as look } from '../data/blast.ts'
import type { UnitDef } from '../data/types.ts'
import { gripOf, HAND, LEG_LENGTH, limbsOf, STANDING, type Limbs, type LimbsLeg, type Point, type Pose } from './figure.ts'
import { NOT_LOW } from './lowering.ts'
import { ease } from './random.ts'

// Men close to a blast. Matches notice(), thrown(), draped() and tossed() in docs/animation-reference.html. Figure units.

/** How a blast throws a man: out of his boots, forward onto the bags, or away from it in any direction. */
export type Blown = 'boots' | 'draped' | 'tossed'

/** Where somebody is thrown, in screen pixels: forward or back for the way he faces, down or up the screen, and how high. */
export interface Toss {
  ahead: number
  down: number
  high: number
}

/** Somebody a blast throws away: where he stood from the middle of it, and whether there is room in front of him to land. */
export interface Tossed {
  ahead: number
  across: number
  /** Where he stood in his lane. */
  from: number
  hasRoom: boolean
}

/** Throws everybody away from the blast, and no two the same way if there are other ways left. */
export function tossesFor(men: readonly Tossed[]): Toss[] {
  const { far, least, side, high: [lowest, highest], ends } = look.tossed
  const tosses: Toss[] = []
  men.forEach(({ ahead, across, from, hasRoom }, i) => {
    const away = Math.hypot(ahead, across) || 1
    const along = Math.max(least, (far * Math.abs(ahead)) / away)
    const down = Math.min(side, Math.max(5, (far * Math.abs(across)) / away))
    const forward = ahead > 0 && hasRoom ? 1 : -1
    const below = across < 0 ? -1 : 1
    const ways = [[forward, below], [forward, -below], [-forward, below], [-forward, -below]].filter(([way]) => way < 0 || hasRoom)
    const [x, y] = ways.find(([x, y]) => !tosses.some((other) => Math.sign(other.ahead) === x && Math.sign(other.down) === y)) ?? ways[i % ways.length]
    const ground = Math.min(ends, Math.max(-ends, from + down * y))
    tosses.push({ ahead: along * x, down: ground - from, high: lowest + ((highest - lowest) * (i % 3)) / 2 })
  })
  return tosses
}

/** One foot. Straight is 1 for a straight leg and 0 for a bent knee. */
interface Leg {
  x: number
  straight: number
  lift: number
  tilt: number
}

/** A man in the numbers of the page: his hips, his body and head, his feet, and his arm from hanging down, on round behind him. */
interface Stance {
  hipX: number
  drop: number
  tip: number
  nod: number
  neck: number
  near: Leg
  far: Leg
  arm: readonly [upper: number, fore: number]
  shoulder: number
  /** How much his near hand holds his weapon, and how far his far hand has let go. */
  on: number
  letGo: number
}

const SHANK = 18.7
const HIPS = { near: 5, far: -5 }
const TOE = 11
const HEEL = -9
const ANKLE = 9
const leg = (x: number, straight = 1, lift = 0, tilt = 0): Leg => ({ x, straight, lift, tilt })
const STANDS: Stance = { hipX: 0, drop: 0, tip: 0, nod: 0, neck: 0, near: leg(9), far: leg(-8), arm: [0, 0], shoulder: -84, on: 1, letGo: 0 }

/** Part of the way from one thing to another, for all numbers in it. What only one of them has is left out before halfway, or comes in after. */
export function blend<T>(from: T, to: T, share: number): T {
  if (typeof from === 'number' && typeof to === 'number') return (from + (to - from) * share) as T
  if (Array.isArray(from) && Array.isArray(to)) return from.map((value, i) => blend(value, to[i], share)) as T
  if (typeof from === 'object' && typeof to === 'object' && from && to) {
    const keys = new Set([...Object.keys(from), ...Object.keys(to)]) as Set<keyof T>
    return Object.fromEntries([...keys].map((key) => [key, blend(from[key], to[key], share)])) as T
  }
  return share < 0.5 ? from : to
}

function legOf(foot: Leg, hip: number, { hipX, drop }: Stance): LimbsLeg {
  const pivot = foot.tilt > 0 ? TOE : HEEL
  const [cos, sin] = [Math.cos(foot.tilt), Math.sin(foot.tilt)]
  const boot = { x: hip + foot.x + pivot, y: -foot.lift, angle: foot.tilt, pivot }
  const ankle = { x: boot.x - pivot * cos + ANKLE * sin, y: boot.y - pivot * sin - ANKLE * cos }
  const top = { x: hip + hipX, y: drop - LEG_LENGTH }
  const way = { x: ankle.x - top.x, y: ankle.y - top.y }
  const length = Math.hypot(way.x, way.y) || 1
  const half = Math.max(length / 2, SHANK + (length / 2 - SHANK) * foot.straight)
  const out = Math.sqrt(Math.max(0, half ** 2 - length ** 2 / 4))
  return { hip, ankle, boot, knee: { x: top.x + way.x / 2 + (way.y / length) * out, y: top.y + way.y / 2 - (way.x / length) * out } }
}

/** Held is his arm while his hand is on the weapon. */
function limbsFrom(unit: UnitDef, stance: Stance, held: Limbs['arm']): Limbs {
  const { upper, fore } = unit.weapon.hold.still
  const free = { angle: Math.PI / 2 + (stance.arm[0] + stance.arm[1]) / 2, length: upper + fore + HAND, low: stance.shoulder + 88, bend: 0 }
  return {
    x: stance.hipX, hips: stance.drop - LEG_LENGTH, tip: stance.tip, nod: stance.nod, farLetGo: stance.letGo,
    arm: blend<Limbs['arm']>(free, { low: 4, bend: 1, ...held }, stance.on),
    near: legOf(stance.near, HIPS.near, stance), far: legOf(stance.far, HIPS.far, stance),
  }
}

/** Turns and moves a whole body around a spot this high up. */
function moved(limbs: Limbs, by: Point, angle: number, around: number): Limbs {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  const at = <P extends Point>(point: P): P =>
    ({ ...point, x: by.x + point.x * cos - (point.y + around) * sin, y: by.y - around + point.x * sin + (point.y + around) * cos })
  const hips = at({ x: limbs.x, y: limbs.hips })
  const legAt = (part: LimbsLeg, top: Point): LimbsLeg => {
    const hip = at(top)
    // The leg starts at his hips' height, so only how far it is to the side counts.
    return { hip: hip.x - hips.x, knee: at(part.knee), ankle: at(part.ankle), boot: { ...at(part.boot), angle: part.boot.angle + angle } }
  }
  return {
    ...limbs, x: hips.x, hips: hips.y, tip: limbs.tip + angle,
    near: legAt(limbs.near, { x: limbs.x + limbs.near.hip, y: limbs.hips }), far: legAt(limbs.far, { x: limbs.x + limbs.far.hip, y: limbs.hips }),
  }
}

/** The closest man so many seconds after it has landed: he sees it, lets go of his weapon and throws himself back. */
function noticing(time: number): Stance {
  const { notice } = look
  const sees = ease(time, ...notice.sees)
  const back = ease(time, ...notice.back)
  const dip = ease(time, ...notice.dips) * (1 - ease(time, ...notice.rises))
  const straight = 1 - ease(time, ...notice.bends)
  const raised = ease(time, ...notice.lifts)
  const letGo = ease(time, ...notice.letsGo)
  return {
    hipX: -22 * back, drop: 9 * dip + 7 * back, tip: 0.1 * sees - 0.64 * back, nod: 0.55 * sees - 0.1 * back, neck: 2 * sees,
    near: leg(9, straight, 7 * back, -0.35 * back), far: leg(-8, straight),
    arm: [0.4 - 2.6 * raised, -1.1 - 1.65 * raised], shoulder: -84 - 3 * back, on: 1 - letGo, letGo,
  }
}

/** His pose while it lies at his feet. Pose is how he stood. */
export function noticePose(unit: UnitDef, pose: Pose, time: number): Pose {
  const from = limbsOf(unit, pose)
  const stance = noticing(time)
  const limbs = blend<Limbs>({ ...from, kneels: undefined }, { ...limbsFrom(unit, stance, from.arm), kneels: undefined }, ease(time, 0, look.notice.starts[pose.kneel > 0 ? 'kneeling' : 'standing']))
  return { ...pose, limbs, low: { ...NOT_LOW, neck: stance.neck }, hideWeapon: pose.hideWeapon || time >= look.drops }
}

const mixed = (from: number, to: number, share: number): number => from + (to - from) * share

/** How much he is still dazed. */
const dazeAt = (time: number, lasts: number, from: number, to: number): number => ease(time, from, to) * (1 - ease(time, lasts - look.shaken.recovers, lasts))

/** Kneeling, or on the move: he keeps low with his head down and his barrel lowered. */
function crouchedPose(pose: Pose, time: number, lasts: number): Pose {
  const { back, hip, tip, neck, nod, gunLow, times } = look.shaken.kneeling
  const hit = ease(time, ...times.hit) * (1 - ease(time, ...times.eases))
  const daze = dazeAt(time, lasts, ...times.dazes)
  const sway = Math.sin(time * times.sway + 1) * daze
  const wag = Math.sin(time * times.wag) * Math.exp(-time * times.calms) * daze
  const { low } = pose
  return {
    ...pose,
    back: pose.back + back * pose.kneel * ease(time, ...times.back) * (1 - ease(time, lasts - look.shaken.recovers, lasts)),
    low: {
      hip: Math.max(low.hip, hip * daze), tip: Math.max(low.tip, tip * daze) - 0.45 * hit + 0.05 * sway,
      neck: Math.max(low.neck, neck * daze) + 4 * hit, nod: Math.max(low.nod, nod * daze) + 0.2 * hit + 0.14 * wag, gun: Math.min(low.gun, -gunLow * daze),
    },
  }
}

/** Standing: knocked back two steps, bent over with a hand to his head. Then he steps up to his place again. */
function reeling(time: number, lasts: number): Stance {
  const { back, tip, nod, neck, sink, hand, times } = look.shaken.standing
  const hit = ease(time, ...times.hit) * (1 - ease(time, ...times.eases))
  const daze = dazeAt(time, lasts, ...times.dazes)
  const returns = lasts - look.shaken.recovers
  const stepped = ([out, [from, to]]: readonly [readonly [number, number], readonly [number, number]]) => ease(time, ...out) * (1 - ease(time, returns + from, returns + to))
  const far = stepped(times.far)
  const near = stepped(times.near)
  const sway = Math.sin(time * times.sway) * daze
  const wag = Math.sin(time * times.wag) * Math.exp(-time * times.calms) * daze
  const footAt = (x: number, k: number) => leg(x - back * k, 1 - Math.max(daze, Math.sin(Math.PI * k)), 8 * Math.sin(Math.PI * k))
  return {
    ...STANDS, hipX: -back * stepped(times.hips) + 3 * sway, drop: 4 * hit + sink * daze,
    tip: -0.42 * hit + tip * daze + 0.05 * sway, nod: 0.25 * hit + nod * daze + 0.16 * wag, neck: neck * daze,
    near: footAt(9, near), far: footAt(-8, far), arm: hand, shoulder: -84 - 4 * daze, on: 1 - daze,
  }
}

/** A man a blast has shaken so many seconds ago, for this long. Pose is how he would be without it. */
export function dazedPose(unit: UnitDef, pose: Pose, time: number, lasts: number): Pose {
  const low = crouchedPose(pose, time, lasts)
  const stands = pose.stand * (1 - pose.kneel) * (1 - pose.climb)
  const share = stands * ease(time, 0, 0.08) * (1 - ease(time, lasts - 0.1, lasts))
  if (share <= 0) return low
  const stance = reeling(time, lasts)
  const from = limbsOf(unit, low)
  const to = limbsFrom(unit, stance, from.arm)
  const { x, y, angle } = look.shaken.standing.grip
  const [cos, sin] = [Math.cos(to.tip), Math.sin(to.tip)]
  const grip = { x: to.x + x * cos - (y + LEG_LENGTH) * sin, y: to.hips + x * sin + (y + LEG_LENGTH) * cos, angle: angle + to.tip }
  const held = gripOf(unit, low)
  return {
    ...low, back: low.back * (1 - share),
    limbs: { ...blend<Limbs>(from, { ...to, farLetGo: from.farLetGo }, share), kneels: pose.kneel > 0.5, weapon: blend(held, grip, share * (1 - stance.on)) },
    low: { ...low.low, neck: mixed(low.low.neck, stance.neck, share) },
  }
}

const hopAfter = (time: number, lands: number, long: number, high: number): number =>
  time > lands && time < lands + long ? high * Math.sin(((time - lands) / long) * Math.PI) : 0

function bootsLimbs(unit: UnitDef, time: number): Limbs {
  const { far, high, time: flies, turns, slide } = look.boots
  const k = Math.min(1, time / flies)
  const beat = Math.sin(time * 19) * (1 - k)
  const air: Stance = { ...STANDS, nod: 0.4 * (1 - ease(k, 0.6, 1)), near: leg(4 + 16 * beat, 1, 2), far: leg(-4 - 16 * beat, 1, 2), on: 0, letGo: 1 }
  const slid = time > flies ? slide * (1 - Math.exp(-(time - flies) * 9)) : 0
  const x = -far * (1 - (1 - k) ** 1.7) - slid
  const y = -high * Math.sin(Math.PI * k) + 52 * k * k - hopAfter(time, flies, 0.18, 9)
  const limbs = moved(limbsFrom(unit, air, { angle: 0, length: 0 }), { x, y }, -2 * Math.PI * turns * (1 - (1 - k) ** 1.35), 78)
  // His near shin is gone.
  const { knee, ankle } = limbs.near
  const top = { x: limbs.x + limbs.near.hip, y: limbs.hips }
  const cut = blend(top, ankle, 0.45)
  return { ...limbs, near: { ...limbs.near, knee: blend(top, knee, 0.45), ankle: cut } }
}

function drapedLimbs(unit: UnitDef, time: number, forward: number): Limbs {
  const { time: flies, up, kick } = look.draped
  const w = Math.max(0, time - 0.03)
  const k = Math.min(1, w / flies)
  const e = ease(k, 0, 1)
  const kicks = Math.sin(Math.PI * k)
  const hangs: Stance = { ...STANDS, tip: 1.3, nod: 0.3, near: leg(-4, 1, 2, 0.5), far: leg(-16, 1, 0, 0.4), arm: [-1.2, -1.35], shoulder: -88, on: 0, letGo: 1 }
  const stance = blend(STANDS, hangs, e)
  stance.near = { ...stance.near, x: stance.near.x - 26 * kicks, lift: stance.near.lift + 16 * kicks }
  stance.far = { ...stance.far, x: stance.far.x - 30 * kicks, lift: stance.far.lift + 22 * kicks }
  stance.arm = blend(stance.arm, [-2.6, -2.9], kicks * 0.8)
  return moved(limbsFrom(unit, { ...stance, on: 0 }, { angle: 0, length: 0 }), { x: forward * e, y: -up * e - kick * kicks - hopAfter(w, flies, 0.16, 6) }, 0, 0)
}

/** How much of his way through the air a tossed man has behind him. */
const tossedBy = (time: number): number => 1 - (1 - Math.min(1, time / look.tossed.time)) ** 2

/** How far down the screen a blast has thrown him by now, in screen pixels. */
export const thrownDown = ({ toss }: BlownStart, time: number): number => (toss ? toss.down * tossedBy(time) : 0)

const ON_HIS_BACK: Stance = { ...STANDS, drop: 22, tip: -1.52, nod: 0.12, near: leg(30, 0.8, 0, -1.35), far: leg(33, 0.8, 0, -1.2), arm: [-2.5, -2.9], shoulder: -88, on: 0, letGo: 1 }
const ON_HIS_FACE: Stance = { ...ON_HIS_BACK, tip: 1.5, nod: -0.12, near: leg(-34, 0.75, 0, 1.3), far: leg(-27, 0.8, 0, 1.15), arm: [-2.3, -2.75] }

/** Thrown away from the blast with his feet up. Forward or far down the screen he lands on his face, else on his back. */
function tossedLimbs(unit: UnitDef, { ahead, down, high }: Toss, time: number): Limbs {
  const { time: flies, rolls } = look.tossed
  const scale = unit.height / unit.figure.height
  const k = Math.min(1, time / flies)
  const kicks = Math.sin(Math.PI * Math.min(1, k * 1.08)) * 22
  const stance = blend(STANDS, ahead > 0 || down > rolls ? ON_HIS_FACE : ON_HIS_BACK, ease(k, 0.02, 0.9))
  stance.near = { ...stance.near, lift: stance.near.lift + kicks }
  stance.far = { ...stance.far, lift: stance.far.lift + kicks * 0.55 }
  return moved(limbsFrom(unit, { ...stance, on: 0 }, { angle: 0, length: 0 }), { x: (ahead / scale) * tossedBy(time), y: (-high / scale) * Math.sin(Math.PI * k) - hopAfter(time, flies, 0.16, 5) }, 0, 0)
}

/** How a blast got a man: which way he goes, and how he was right before. */
export interface BlownStart {
  kind: Blown
  from: Limbs
  /** How far forward he comes down on the bags. */
  forward: number
  /** Where he is thrown, if not out of his boots or onto the bags. */
  toss?: Toss
}

/** The dead man so many seconds after the blast. */
export function blownPose(unit: UnitDef, { kind, from, forward, toss }: BlownStart, time: number, hides: Pick<Pose, 'hideHelmet'>): Pose {
  const to = kind === 'boots' ? bootsLimbs(unit, time) : toss ? tossedLimbs(unit, toss, time) : drapedLimbs(unit, time, forward)
  const limbs = blend<Limbs>({ ...from, kneels: undefined, weapon: undefined }, { ...to, kneels: undefined, weapon: undefined }, ease(time, 0, 0.12))
  return { ...STANDING, ...hides, limbs, letGo: 1, hideWeapon: true, hideEmpty: true, without: kind === 'boots' ? ['boot', 'arm'] : undefined }
}
