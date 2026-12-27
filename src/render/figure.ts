import { throwLook } from '../data/blast.ts'
import { climbing, crouching, duckedJog, jogging, kneeling, shot, sling, stopping, type Lowering } from '../data/effects.ts'
import { hitFlash, hitMotion, hitZones } from '../data/hits.ts'
import type { ArmsLook, FigurePart, HoldLook, PartKind, ReloadBlock, UnitDef } from '../data/types.ts'
import type { Direction } from '../game/world.ts'
import { drawBittenLeg, drawFarArm, drawFarHand, drawNearArm, drawPieces, SHOULDER_INSET } from './arms.ts'
import { blocksOf, hasBlocks } from './blocks.ts'
import { boltAt, handAt, isMagazineOff, slapAt, tipAt } from './reload.ts'
import type { Struck } from './hits.ts'
import { NOT_LOW } from './lowering.ts'
import { strapsOf } from './sling.ts'
import { ease } from './random.ts'
import { drawGrenade } from './grenadeShape.ts'
import { throwingArm, throwMoves } from './throwing.ts'
import { headPush, torsoBoxes } from './torso.ts'
import { feetAt, hipsAt, mixGaits, settleFeet, type Braking, type Foot } from './walk.ts'

// Measurements in figure units, from drawWalker() in docs/animation-reference.html.
export const LEG_LENGTH = 46
export const ANKLE_HEIGHT = 9
/** Length of a thigh or a shin, which only show while he moves or kneels. */
const SHANK = 18.7
/** How far a bent leg reaches up into the body. */
const HIP_OVERLAP = 12
/** A standing leg is bent once his hips have sunk this far under heavy fire. */
const BENDS_BY = 3
/** The corner his helmet turns around when a round hits it. */
const HAT_TURNS = { x: -8, y: -132 }
/** The same for a leg given point by point, along the thigh. */
const LIMB_OVERLAP = 4
/** From the back of the boot to the middle of the leg, and from there to the front. */
const HEEL = 9
export const TOE = 11
/** From the middle of the leg to the middle of the boot, and from there down to the sole. */
const BOOT_MIDDLE = { x: 1, y: 6 }
/** How low the middle of a bent knee can get: then it rests on the ground. */
const KNEE_DOWN = 8
const NECK_Y = -112
/** Where the head turns when he looks at what his hands do. */
const COLLAR_Y = -104
/** Points that move as the weapon comes up. Each goes from its walking spot by its aim shift. */
const GRIP = { x: 4, y: -78, aimX: -8, aimY: -13 }
const SHOULDER_DROP = 4
/** The arm reaches this far past the spot it holds, and is never drawn longer than the limit. */
export const HAND = 9
export const LONGEST_ARM = 54
/** Where his far hand goes behind his body once it has let go. */
const FAR_HANGING = { x: 6, y: -58 }
/** Let go further than this, his far hand is not drawn over the weapon any more. */
const HOLDS_ON = 0.05
/** It has let go this much sooner than he is at the top of a wall. */
const FAR_FIRST = 2
/** Angle of an arm that has let go, just short of straight down. */
const HANGING = 1.3
/** A flailing arm: its shoulder, its length, and how soon it is off the weapon. */
const FLAIL = { x: -28, y: -98, length: 43, soon: 2.5 }

export interface Point {
  x: number
  y: number
}

/** One leg, point by point. Hip is how far it is forward of his middle, and pivot which spot of the boot sits at its place. */
export interface LimbsLeg {
  hip: number
  knee: Point
  ankle: Point
  boot: Point & { angle: number; pivot: number }
}

/** His whole body point by point, in figure units from where he stands, for a fall that no walk or stance describes. */
export interface Limbs {
  x: number
  hips: number
  /** How far his upper body tips forward. */
  tip: number
  /** How far his head turns forward on top of that. */
  nod: number
  /** The angle and length of his near arm, from the shoulder on, how much lower his shoulder is while he aims, and how much its elbow bends, from 0 to 1. */
  arm: { angle: number; length: number; low?: number; bend?: number }
  /** How far his far hand has let go of his weapon, from 0 to 1. */
  farLetGo?: number
  near: LimbsLeg
  far: LimbsLeg
  /** He is on one knee, so his raised near leg is in front of his body. */
  kneels?: boolean
  /** Where he holds his weapon and how it is turned, if it no longer goes with his body. */
  weapon?: Point & { angle: number }
}

export interface Pose {
  /** Position in the walk cycle, counted in whole cycles. */
  phase: number
  /** 0 walking, 1 jogging. */
  jog: number
  /** Set while he brakes to a stop from a jog. */
  braking?: Braking
  /** 0 feet moving, 1 feet standing. */
  stand: number
  /** Where his feet are, if they are not simply where the walk has them. */
  feet?: { near: Foot; far: Foot }
  /** 0 weapon lowered, 1 level at the shoulder. */
  aim: number
  /** 1 with his weapon up at his hip instead, on the jog, and which shot of a burst his last one was. */
  hip: number
  shotOfBurst: number
  /** 1 ducked on the jog. The rest of it is in low. */
  rush: number
  /** 0 on his feet, 1 down on one knee. */
  kneel: number
  /** 0 standing up, 1 crouched low with his weapon down. */
  crouch: number
  /** How much lower he keeps under heavy fire. */
  low: Lowering
  /** How high up he is as he goes over a wall, from 0 to 1, and the spot on it where he puts his hand, in figure units. */
  climb: number
  hold: { x: number; y: number }
  /** How far through a reload he is, from 0 to 1. */
  reload?: number
  /** Seconds since he let go of his weapon with one hand to throw a grenade. */
  throwing?: number
  /** How far the weapon points below level to reach a neighboring lane, in radians. Above is negative. */
  laneAim: number
  /** Seconds since his last shot. */
  sinceShot: number
  /** Backward lean of the upper body and extra backward tilt of the head, in radians. */
  lean: number
  look: number
  /** How far the feet spread and the hips sink, in figure units. */
  spread: number
  sink: number
  /** 0 arm on the weapon, 1 hanging loose. */
  letGo: number
  /** How far his free arm swings forward and up from hanging down, and how far his weapon droops, in radians. */
  flail: number
  droop: number
  /** The whole figure moved back, raised and tipped backward, for falling. */
  back: number
  up: number
  tip: number
  /** What the rounds that hit him do to him. */
  struck?: Struck
  hideWeapon: boolean
  hideHelmet: boolean
  /** The empty clip is no longer drawn with him. */
  hideEmpty: boolean
  /** Parts he has lost. */
  without?: readonly PartKind[]
  /** Takes the place of his stance: only the way he holds his weapon still comes from the rest of the pose. */
  limbs?: Limbs
}

export const STANDING: Readonly<Pose> = {
  phase: 0, jog: 0, stand: 1, aim: 0, hip: 0, shotOfBurst: 0, rush: 0, kneel: 0, crouch: 0, low: NOT_LOW, climb: 0, hold: { x: 0, y: 0 }, laneAim: 0, sinceShot: Infinity, lean: 0, look: 0, spread: 0, sink: 0, letGo: 0, flail: 0, droop: 0,
  back: 0, up: 0, tip: 0, hideWeapon: false, hideHelmet: false, hideEmpty: false,
}

/** Where a figure stands on the map. */
export interface Place {
  x: number
  groundY: number
  direction: Direction
}

/** A position and rotation in figure units, facing right. */
interface Frame {
  x: number
  y: number
  angle: number
}

/** Moves a frame along its own axes. */
function shift(frame: Frame, x: number, y: number): Frame {
  const cos = Math.cos(frame.angle)
  const sin = Math.sin(frame.angle)
  return { x: frame.x + x * cos - y * sin, y: frame.y + x * sin + y * cos, angle: frame.angle }
}

/** Where a point is, seen from inside a frame. */
function inside(frame: Frame, point: { x: number; y: number }): { x: number; y: number } {
  const { x, y } = shift({ x: 0, y: 0, angle: -frame.angle }, point.x - frame.x, point.y - frame.y)
  return { x, y }
}

/** A frame given inside another one. */
const within = (outer: Frame, inner: Frame): Frame => turn(shift(outer, inner.x, inner.y), inner.angle)

const mix = (from: number, to: number, share: number): number => from + (to - from) * share

const turn = (frame: Frame, angle: number): Frame => ({ ...frame, angle: frame.angle + angle })

const turnAround = (frame: Frame, x: number, y: number, angle: number): Frame =>
  shift(turn(shift(frame, x, y), angle), -x, -y)

/** Everything about a pose that several parts share. */
function solve(unit: UnitDef, pose: Pose) {
  const recoil = unit.weapon.recoil * Math.exp(-pose.sinceShot * shot.rockDecay) * (1 - kneeling.steady * pose.kneel)
  const kick = shot.kick * Math.exp(-pose.sinceShot * shot.kickDecay)
  const { braking } = pose
  const gait = mixGaits(unit.gaits.walk, unit.gaits.jog, pose.jog)
  const feet = pose.feet ?? settleFeet(feetAt(pose.phase, gait, braking), pose.stand)
  const near = tuck(feet.near, climbing.near, pose.climb)
  const far = tuck(feet.far, climbing.far, pose.climb)
  // How much he still moves, and how much of the jog still shows in his body and weapon. In the middle of braking he sinks and leans back.
  const moving = (1 - pose.stand) * (braking ? ease(braking.go, 0, 1) : 1)
  // With his weapon up, at the shoulder or the hip, it no longer goes with his steps.
  const { rush, hip } = pose
  const level = pose.aim + hip
  const jog = Math.min(pose.jog * moving, 1 - level)
  const dip = braking ? Math.sin(Math.PI * braking.go) * (1 - pose.stand) : 0
  const calmDrop = hipsAt(pose.phase, gait) * mix(1, duckedJog.bounce, rush) * moving * (1 - pose.climb) + stopping.sink * dip + mix(pose.sink, kneeling.drop, pose.kneel) + climbing.drop * pose.climb + crouching.drop * pose.crouch + pose.low.hip
  // Feet that are followed from step to step already stand apart.
  const spread = pose.spread + (pose.feet ? 0 : crouching.spread * pose.crouch)
  near.x += spread
  far.x -= spread
  near.lift *= mix(1, duckedJog.lift, rush)
  far.lift *= mix(1, duckedJog.lift, rush)
  const { struck } = pose
  const hipsBack = duckedJog.back * rush + (struck ? recoilFrom(struck, pose, near, far) : 0)
  const drop = struck ? sunkBy(struck, pose, calmDrop, hipsBack, near, far) : calmDrop
  const thrown = pose.throwing === undefined ? undefined : throwMoves(pose.throwing)
  const { carry, hold } = unit.weapon
  const { fromHip } = hold
  const runLean = gait.lean * moving - stopping.lean * dip + (fromHip ? (fromHip.lean - gait.lean) * hip : 0)
  const tilt = runLean + (thrown?.lean ?? 0)
  const give = recoil * (fromHip ? mix(1, fromHip.body, hip) : 1)
  const whole: Frame = { x: -pose.back, y: -pose.up, angle: -pose.tip }
  const slap = slapAt(unit.weapon, pose.reload)
  // A shot or a hit rocks the upper body back from the hips.
  const { limbs } = pose
  const upper = limbs ? shift({ x: limbs.x, y: limbs.hips, angle: limbs.tip + (struck?.tip ?? 0) }, 0, LEG_LENGTH) : turnAround(
    shift(whole, -4 * give - hipsBack, drop), 0, -LEG_LENGTH, -shot.rockAngle * give - pose.lean + kneeling.lean * pose.kneel + climbing.lean * pose.climb + crouching.lean * pose.crouch + slap.lean + tilt + pose.low.tip + (struck?.tip ?? 0),
  )
  const tip = tipAt(unit.weapon, pose.reload)
  const pushed = headPush(unit.figure, struck)
  const head = limbs ? shift(turnAround(shift(upper, -pushed, 0), 0, COLLAR_Y, limbs.nod + (struck?.nod ?? 0)), 0, pose.low.neck) : turnAround(
    turnAround(shift(upper, -pushed, pose.low.neck), 0, COLLAR_Y, (struck?.nod ?? 0) + pose.low.nod + tip.look - kneeling.lean * pose.kneel - crouching.lean * pose.crouch - jogging.headUp * tilt + (thrown?.nod ?? 0)), 0, NECK_Y, -pose.look,
  )
  // At a jog the weapon is held up across his chest and rocks with his steps.
  const { push, pushMoving = push, ducked } = hold
  const beat = 4 * Math.PI * (pose.phase - gait.planted / 2)
  const carried = (carry.angle + carry.swing * Math.sin(beat)) * jog + unit.carryAngle * (1 - level - jog)
  const low = (carry.low + carry.sag * Math.cos(beat - 1)) * jog
  // From the hip it takes no part in the bounce, and jumps with every shot.
  const jump = fromHip && hip > 0 ? fromHip.jumps[pose.shotOfBurst % fromHip.jumps.length] : undefined
  const jolt = jump ? Math.exp(-pose.sinceShot * fromHip!.decay) * hip : 0
  const wobble = gait.bounce * Math.cos(beat) * moving
  const atHip = fromHip && {
    x: (fromHip.x - GRIP.x - pushMoving.x) * hip,
    y: (fromHip.y - fromHip.steady * wobble - GRIP.y - pushMoving.y) * hip + (jump?.y ?? 0) * jolt,
    angle: (fromHip.angle + fromHip.rocks * Math.sin(beat / 2)) * hip + (jump?.angle ?? 0) * jolt,
  }
  // Where the weapon is held, inside the upper body.
  const grip: Frame = {
    x: mix(GRIP.x - kick + GRIP.aimX * pose.aim + (atHip?.x ?? 0), tip.x, tip.share) + slap.x + mix(pushMoving.x, push.x, pose.aim),
    y: mix(GRIP.y + GRIP.aimY * pose.aim + low + (atHip?.y ?? 0), tip.y, tip.share) + slap.y + mix(pushMoving.y, push.y, pose.aim) + crouching.weaponDrop * pose.crouch - pose.low.gun,
    angle:
      mix(carried + (atHip?.angle ?? 0) - runLean * level + pose.laneAim * pose.aim + pose.droop - 0.1 * recoil, tip.angle, tip.share) -
      kneeling.lean * pose.kneel - climbing.weaponUp * pose.climb + (crouching.weaponDown - crouching.lean) * pose.crouch - pose.low.tip + (struck?.gun ?? 0),
  }
  if (ducked && rush > 0) {
    // A reload keeps the weapon where his hands need it.
    const share = rush * (1 - tip.share)
    grip.x = mix(grip.x, ducked.x - kick, share)
    grip.y = mix(grip.y, ducked.y + duckedJog.sag * Math.cos(beat - 1), share)
    grip.angle = mix(grip.angle, ducked.angle + duckedJog.rocks * Math.sin(beat) - runLean - pose.low.tip + (struck?.gun ?? 0), share)
  }
  if (thrown) {
    grip.x += thrown.weapon.x
    grip.y += thrown.weapon.y
    grip.angle += thrown.weapon.angle
  }
  const weapon = shift(limbs?.weapon ? { ...inside(upper, limbs.weapon), angle: limbs.weapon.angle - upper.angle } : grip, -GRIP.x, -GRIP.y)
  const rest = shift(weapon, hold.trigger.x, hold.trigger.y)
  const holding = handAt(unit.weapon, pose.reload, rest, (x, y) => shift(weapon, x, y))
  // He plants his hand early on the way up.
  const planted = Math.min(1, pose.climb * climbing.handFirst)
  const onWall = pose.climb > 0 ? inside(upper, shift(whole, pose.hold.x, pose.hold.y)) : holding
  const hand = { x: mix(holding.x, onWall.x, planted), y: mix(holding.y, onWall.y, planted) }
  // The far hand lets go before he goes over a wall, and drops out of sight behind him.
  const arms = armsAt(hold, 1 - level)
  const farLetGo = limbs ? limbs.farLetGo ?? 1 : Math.min(1, pose.climb * FAR_FIRST)
  const front = shift(weapon, hold.front.x, hold.front.y)
  const farHand = { x: mix(front.x, FAR_HANGING.x, farLetGo), y: mix(front.y, FAR_HANGING.y, farLetGo) }
  const throwArm = thrown && !limbs ? throwingArm(pose.throwing!, thrown.shoulder, rest, arms, unit.grenade?.throwTime ?? 1) : undefined
  const boltBack = boltAt(unit.weapon, pose.sinceShot, pose.reload)
  return { throwArm, jog: jog + hip, level, give, arms, shoulder: tip.shoulder, farLetGo, farHand, straight: (1 - (1 - pose.stand) * (braking ? moving : 1)) * (1 - Math.min(1, pose.low.hip / BENDS_BY)) * (1 - Math.min(1, ((struck?.sink ?? 0) + Math.abs(hipsBack) + Math.max(near.lift, far.lift) * (struck ? 1 : 0)) / BENDS_BY)), slap, recoil, near, far, drop, hipsBack, whole, upper, head, weapon, hand, planted, boltBack }
}

type Solved = ReturnType<typeof solve>

/** Moves his feet for a hit, as far as he stands on them. Returns how far his hips are pushed back. */
function recoilFrom(struck: Struck, { stand, climb, kneel }: Pose, near: Foot, far: Foot): number {
  const { step, bootTurn } = hitMotion
  const steady = stand * (1 - climb)
  const planted = 1 - climb
  const hop = (share: number) => step.lift * Math.sin(Math.PI * share)
  const [stepNear, stepFar] = [struck.stepNear * steady, struck.stepFar * steady]
  const foot = struck.foot * planted
  const { way } = struck
  near.x -= way * (step.near * stepNear + foot)
  near.lift += hop(stepNear) + foot * 0.35
  near.tilt += way * foot * bootTurn
  far.x -= way * step.far * stepFar
  far.lift += hop(stepFar)
  return way * (struck.back * mix(planted, 1, kneel) + (step.back * (stepNear + stepFar)) / 2)
}

/** How far down his hips are once a hit has pushed him: low enough for both legs to reach the ground at their own length. */
function sunkBy(struck: Struck, { kneel, climb }: Pose, calm: number, hipsBack: number, near: Foot, far: Foot): number {
  const drop = calm + struck.sink * (1 - climb)
  const moved = Math.min(1, (Math.abs(hipsBack) + struck.foot) / BENDS_BY) * (1 - kneel) * (1 - climb)
  if (moved <= 0) return drop
  const needed = [near, far].map((foot) => {
    const ankle = ankleOf(foot, 0)
    return ankle.y - Math.sqrt(Math.max(0, 4 * SHANK ** 2 - Math.min(LEG_LENGTH - ANKLE_HEIGHT, Math.abs(ankle.x + hipsBack)) ** 2)) + LEG_LENGTH
  })
  return drop + Math.max(0, ...needed.map((least) => least - drop)) * moved
}

/** Frame and size of one part. The part's own rectangle is drawn inside the frame. */
function framePart(part: FigurePart, pose: Pose, solved: Solved): { frame: Frame; w: number; h: number; bend?: number } {
  const { give, level, whole, upper, head, drop } = solved
  const foot = isNear(part) ? solved.near : solved.far
  let frame = upper
  let w = part.w
  const limbs = pose.limbs?.[isNear(part) ? 'near' : 'far']
  switch (part.kind) {
    case 'leg':
      return { w, ...frameLeg(part, foot, whole, drop, solved.hipsBack) }
    case 'boot': {
      const boot = limbs?.boot ?? (pose.kneel > 0 ? kneelingLeg(part, pose, solved).boot : undefined)
      frame = boot ? shift({ x: boot.x, y: boot.y, angle: boot.angle }, -(part.x + HEEL + boot.pivot), 0) : frameBoot(part, foot, whole)
      break
    }
    case 'head':
      // A little longer, so no gap shows at his neck when he leans.
      return { frame: head, w, h: part.h + jogging.neck * solved.jog }
    case 'helmet':
      frame = shift(head, -2 * give, -4 * give - solved.slap.helmet)
      if (pose.struck?.hat) frame = turnAround(frame, HAT_TURNS.x, HAT_TURNS.y, pose.struck.hat)
      break
    case 'gun':
      frame = shift(within(upper, solved.weapon), part.bolt ? -solved.boltBack : 0, 0)
      if (part.tilt) frame = turnAround(frame, part.x + part.w / 2, part.y, part.tilt)
      break
    case 'arm': {
      const free = Math.min(1, Math.abs(pose.flail) * FLAIL.soon)
      const x = mix(part.x + SHOULDER_INSET + climbing.shoulder * pose.climb + solved.shoulder, FLAIL.x, free)
      const y = part.y + part.h / 2
      if (pose.limbs) {
        const { angle, length, low = 0, bend = 0 } = pose.limbs.arm
        return { frame: shift(turn(shift(upper, x, y + low), angle), -part.x - SHOULDER_INSET, -y), w: length, h: part.h, bend }
      }
      const shoulderY = mix(y + SHOULDER_DROP * level, FLAIL.y, free)
      const reachX = solved.hand.x - x
      const reachY = solved.hand.y - shoulderY
      const angle = mix(mix(Math.atan2(reachY, reachX), HANGING, pose.letGo), Math.PI / 2 - pose.flail, free)
      const length = Math.min(LONGEST_ARM, Math.hypot(reachX, reachY) + HAND)
      const onWall = Math.min(climbing.longestArm, Math.hypot(reachX, reachY) + climbing.reach)
      w = mix(mix(mix(length, onWall, solved.planted), part.w, pose.letGo), FLAIL.length, free)
      return { frame: shift(turn(shift(upper, x, shoulderY), angle), -part.x - SHOULDER_INSET, -y), w, h: part.h, bend: (1 - pose.letGo) * (1 - free) }
    }
  }
  return { frame, w, h: part.h }
}

/** His arms while he is on the move this much, from 0 to 1. */
function armsAt({ still, move }: HoldLook, moving: number): ArmsLook {
  const at = (key: Exclude<keyof ArmsLook, 'farShoulder'>) => mix(still[key], move[key], moving)
  return {
    width: at('width'), upper: at('upper'), fore: at('fore'), farWidth: at('farWidth'), farLength: at('farLength'),
    farShoulder: { x: mix(still.farShoulder.x, move.farShoulder.x, moving), y: mix(still.farShoulder.y, move.farShoulder.y, moving) },
  }
}

/** Blends a foot toward where it is tucked as he goes over a wall. */
function tuck(foot: Foot, to: Foot, climb: number): Foot {
  return { x: mix(foot.x, to.x, climb), lift: mix(foot.lift, to.lift, climb), tilt: mix(foot.tilt, to.tilt, climb) }
}

/** The boot turns on its toe while the heel is up, and on its heel while the toe is up. */
const bootPivot = (foot: Foot): number => (foot.tilt > 0 ? TOE : -HEEL)

const isNear = (part: FigurePart): boolean => part.x + part.w / 2 > 0

function frameBoot(part: FigurePart, foot: Foot, whole: Frame): Frame {
  const pivot = bootPivot(foot)
  const x = part.x + HEEL + pivot
  return within(whole, shift(turn({ x: x + foot.x, y: -foot.lift, angle: 0 }, foot.tilt), -x, 0))
}

/** Where the ankle is of a leg with its hip this far forward, wherever the tipped boot has carried it. */
function ankleOf(foot: Foot, hipX: number): Point {
  const pivot = bootPivot(foot)
  const sin = Math.sin(foot.tilt)
  const cos = Math.cos(foot.tilt)
  return { x: hipX + foot.x + pivot - pivot * cos + ANKLE_HEIGHT * sin, y: -foot.lift - pivot * sin - ANKLE_HEIGHT * cos }
}

/** One rectangle from the hip to the ankle. */
function frameLeg(part: FigurePart, foot: Foot, whole: Frame, drop: number, hipsBack = 0): { frame: Frame; h: number } {
  const middle = part.x + part.w / 2
  const hipY = drop - LEG_LENGTH
  const ankle = ankleOf(foot, middle)
  const along = { x: ankle.x - middle + hipsBack, y: ankle.y - hipY }
  const frame = turn(shift(whole, middle - hipsBack, hipY), -Math.atan2(along.x, along.y))
  return { frame: shift(frame, -middle, LEG_LENGTH), h: Math.hypot(along.x, along.y) - (part.y + LEG_LENGTH) }
}

/** A leg in numbers of the whole figure, with where its thigh starts. */
type PlacedLeg = Omit<LimbsLeg, 'hip'> & { top: Point }

/**
 * A leg of a man on one knee, or on his way down or up. Part is the leg or its boot. One foot after the
 * other is lifted over to its new spot, so no boot is dragged along the ground.
 */
function kneelingLeg(part: FigurePart, { kneel }: Pick<Pose, 'kneel'>, { near, far, whole, drop, straight, hipsBack = 0 }: Pick<Solved, 'near' | 'far' | 'whole' | 'drop' | 'straight'> & { hipsBack?: number }): PlacedLeg {
  const isNearLeg = isNear(part)
  const foot = isNearLeg ? near : far
  const to = kneeling[isNearLeg ? 'near' : 'far']
  const middle = part.kind === 'boot' ? part.x + HEEL : part.x + part.w / 2
  const stepped = Math.min(1, Math.max(0, (kneel - to.step[0]) / (to.step[1] - to.step[0])))
  const share = ease(stepped, 0.15, 0.85)
  const lift = to.lift * Math.sin(Math.PI * stepped)
  // On his knee his legs stay where they are.
  const hip = { x: mix(middle - hipsBack, to.hip, kneel), y: drop - LEG_LENGTH }
  const standing = ankleOf(foot, middle)
  const ankle = { x: mix(standing.x, to.ankle.x, share), y: mix(standing.y, to.ankle.y, share) - lift }
  // The middle of the boot. A turned boot never goes into the ground.
  const pivot = bootPivot(foot)
  const from = shift({ x: middle + foot.x + pivot, y: -foot.lift, angle: foot.tilt }, BOOT_MIDDLE.x - pivot, -BOOT_MIDDLE.y)
  const angle = mix(from.angle, to.boot.angle, share)
  const lowest = -10 * Math.abs(Math.sin(angle)) - BOOT_MIDDLE.y * Math.abs(Math.cos(angle))
  const boot = { x: mix(from.x, to.boot.x, share), y: Math.min(mix(from.y, to.boot.y, share) - lift, lowest), angle }
  // The knee bends forward by as much as it takes to fit. A leg that was one straight block starts to bend within the first moment.
  const along = { x: ankle.x - hip.x, y: ankle.y - hip.y }
  const length = Math.hypot(along.x, along.y)
  const shank = mix(SHANK, length / 2, straight * (1 - Math.min(1, kneel * 8)))
  const out = Math.sqrt(Math.max(0, shank ** 2 - length ** 2 / 4))
  const knee = {
    x: hip.x + along.x / 2 + (along.y / length) * out,
    y: Math.min(hip.y + along.y / 2 - (along.x / length) * out, -KNEE_DOWN),
  }
  const place = ({ x, y }: Point): Point => {
    const spot = shift(whole, x, y)
    return { x: spot.x, y: spot.y }
  }
  const sole = shift(within(whole, boot), 0, BOOT_MIDDLE.y)
  return { top: place(hip), knee: place(knee), ankle: place(ankle), boot: { ...sole, pivot: BOOT_MIDDLE.x } }
}

/** The parts of a kneeling man, back to front. His raised front leg comes over his body, so the knee shows. */
function kneelingOrder(parts: readonly FigurePart[]): FigurePart[] {
  const isRaised = (part: FigurePart) => (part.kind === 'leg' || part.kind === 'boot') && isNear(part)
  const rest = parts.filter((part) => !isRaised(part))
  const body = rest.findLastIndex(({ kind }) => kind === 'body' || kind === 'vest') + 1
  return [...rest.slice(0, body), ...parts.filter(isRaised), ...rest.slice(body)]
}

/** Draws a figure. Figures are described facing right and flipped to face left. */
export function drawFigure(
  ctx: CanvasRenderingContext2D,
  unit: UnitDef,
  place: Place,
  pose: Pose,
  missing: ReadonlySet<number>,
): void {
  const { parts, height } = unit.figure
  const scale = unit.height / height
  const solved = solve(unit, pose)
  const guns = parts.filter((part) => part.kind === 'gun')
  const barrelEnd = Math.max(...guns.map((part) => part.x + part.w))

  ctx.save()
  ctx.translate(place.x, place.groundY)
  ctx.scale(scale * place.direction, scale)
  const kneels = pose.limbs ? pose.limbs.kneels : pose.kneel > 0
  const magazineOff = isMagazineOff(unit.weapon, pose.reload)
  for (const part of kneels ? kneelingOrder(parts) : parts) {
    if (pose.without?.includes(part.kind)) continue
    if (part.kind === 'body') drawHolding(ctx, unit, pose, solved, 'arm')
    // The sling hangs behind the whole gun.
    if (part === guns[0] && !pose.hideWeapon) drawSling(ctx, unit, pose, solved)
    if (part.kind === 'sling' || (part.kind === 'gun' && (pose.hideWeapon || (part.magazine && magazineOff))) || (part.kind === 'helmet' && pose.hideHelmet)) continue
    if (part.kind === 'head') drawOnBelt(ctx, unit, pose, solved)
    const { frame, w, h, bend = 0 } = framePart(part, pose, solved)
    if (part.kind === 'arm') {
      drawHolding(ctx, unit, pose, solved, 'hand')
      drawFreshRounds(ctx, unit, pose, solved)
      if (drawThrowingArm(ctx, unit, pose, solved, part.color)) continue
    }
    ctx.save()
    ctx.translate(frame.x, frame.y)
    ctx.rotate(frame.angle)
    ctx.fillStyle = part.color
    const isBitten = pose.struck?.bitten === true && isNear(part)
    if (part.kind === 'leg' && pose.limbs) {
      ctx.restore()
      const { x, hips: y, [isNear(part) ? 'near' : 'far']: leg } = pose.limbs
      drawLimb(ctx, part, { top: { x: x + leg.hip, y }, ...leg }, kneels && !isNear(part) ? HIP_OVERLAP : LIMB_OVERLAP, isBitten)
      continue
    }
    if (part.kind === 'leg' && pose.kneel > 0) {
      ctx.restore()
      // The raised leg starts at the hip and soon reaches a little into the body.
      drawLimb(ctx, part, kneelingLeg(part, pose, solved), isNear(part) ? LIMB_OVERLAP * Math.min(1, 3 * pose.kneel) : HIP_OVERLAP, isBitten)
      continue
    }
    if (part.kind === 'leg' && drawBentLeg(ctx, part, h, solved.straight, frame.angle, isBitten)) {
      ctx.restore()
      continue
    }
    if (part.kind === 'arm') {
      ctx.translate(part.x + SHOULDER_INSET, part.y + part.h / 2)
      drawNearArm(ctx, part.color, solved.arms, w - HAND, bend)
      ctx.restore()
      continue
    }
    const { struck } = pose
    const isHurt = missing.size > 0 || (struck !== undefined && struck.shoves.length > 0)
    if (isHurt && part.kind === 'vest') {
      // Drawn together with the blocks under it.
      ctx.restore()
      continue
    }
    if (struck?.hot === hitZones.head.y && (part.kind === 'head' || part.kind === 'helmet')) ctx.fillStyle = part.kind === 'head' ? hitFlash.cloth : hitFlash.gear
    if (isHurt && part.kind === 'body') {
      for (const box of torsoBoxes(unit.figure, missing, struck)) {
        ctx.fillStyle = box.color
        ctx.fillRect(box.x, box.y, box.w, box.h)
      }
    } else if (missing.size > 0 && hasBlocks(part)) drawBlocks(ctx, unit, part, missing)
    else ctx.fillRect(part.x, part.y, w, h)
    if (part === guns[guns.length - 1]) {
      const opening = unit.weapon.action?.opening
      if (opening && solved.boltBack > 0) {
        ctx.fillStyle = opening.color
        ctx.fillRect(opening.x - solved.boltBack, opening.y, solved.boltBack, opening.h)
      }
      if (pose.sinceShot < shot.flashTime) {
        for (const box of shot.flash) {
          ctx.fillStyle = box.color
          ctx.fillRect(barrelEnd + box.x, box.y, box.w, box.h)
        }
      }
    }
    ctx.restore()
  }
  drawSlapDust(ctx, unit, pose, solved)
  drawEmptyRounds(ctx, unit, pose, solved)
  ctx.restore()
}

/** His far arm, or the hand of it. Once his weapon is gone it is out of sight. */
function drawHolding(ctx: CanvasRenderingContext2D, { figure }: UnitDef, pose: Pose, { upper, weapon, arms, farHand, farLetGo }: Solved, what: 'arm' | 'hand'): void {
  if (pose.hideWeapon || (what === 'hand' && farLetGo > HOLDS_ON)) return
  ctx.save()
  ctx.translate(upper.x, upper.y)
  ctx.rotate(upper.angle)
  const sleeve = figure.parts.find(({ kind }) => kind === 'arm')!.color
  const color = what === 'arm' ? figure.farSleeve : sleeve
  if (what === 'arm') drawFarArm(ctx, color, arms, farHand)
  else drawFarHand(ctx, color, arms, farHand, weapon.angle)
  ctx.restore()
}

/** The grenade he is about to take. */
function drawOnBelt(ctx: CanvasRenderingContext2D, { grenade }: UnitDef, { throwing }: Pose, { upper }: Solved): void {
  if (!grenade || throwing === undefined || throwing >= throwLook.takes) return
  const { x, y, size } = throwLook.belt
  const spot = shift(upper, x, y)
  drawGrenade(ctx, [...grenade.look.ring, ...grenade.look.body, ...grenade.look.lever], spot.x, spot.y, spot.angle, size)
}

/** His near arm as he throws, with the grenade until he lets go of it. Returns false if he does not throw. */
function drawThrowingArm(ctx: CanvasRenderingContext2D, { grenade }: UnitDef, { throwing = 0 }: Pose, { throwArm, upper, arms }: Solved, color: string): boolean {
  if (!throwArm || !grenade) return false
  ctx.save()
  ctx.translate(upper.x, upper.y)
  ctx.rotate(upper.angle)
  const { ring, body, lever } = grenade.look
  const { x, y, angle } = throwArm.grenade
  if (throwing >= throwLook.takes && throwing < grenade.release) drawGrenade(ctx, [...ring, ...body, ...lever], x, y, angle)
  drawPieces(ctx, color, arms.width, throwArm.points)
  ctx.restore()
  return true
}

/** Where a grenade leaves his hand, on the screen. */
export function handOf(unit: UnitDef, place: Place, pose: Pose): Point {
  const { upper, throwArm, hand } = solve(unit, pose)
  const { x, y } = throwArm?.grenade ?? hand
  return onScreen(unit, place, shift(upper, x, y))
}

/** How far the knee of a leg of some length sticks out forward. 0 for a straight leg. */
function kneeOf(length: number, straight: number): number {
  const half = Math.max(length / 2, mix(SHANK, length / 2, straight))
  const bend = Math.acos(Math.min(1, length / 2 / half))
  return bend <= 0.01 ? 0 : half * Math.sin(bend)
}

/** A leg given point by point. Overlap is how far the thigh reaches past the hip into the body. */
function drawLimb(ctx: CanvasRenderingContext2D, part: FigurePart, { top, knee, ankle }: Omit<PlacedLeg, 'boot'>, overlap: number, isBitten: boolean): void {
  const thigh = Math.hypot(top.x - knee.x, top.y - knee.y) || 1
  const start = { x: top.x + ((top.x - knee.x) / thigh) * overlap, y: top.y + ((top.y - knee.y) / thigh) * overlap }
  if (isBitten) drawBittenLeg(ctx, part.color, part.w, start, top, knee, ankle)
  else drawPieces(ctx, part.color, part.w, [start, top, knee, ankle])
}

/** Where every part of him is in a pose, point by point, so a fall can go on from there. */
export function limbsOf(unit: UnitDef, pose: Pose): Limbs {
  if (pose.limbs) return pose.limbs
  const solved = solve(unit, pose)
  const { upper, head, near, far, whole, drop, straight, hipsBack } = solved
  const { parts } = unit.figure
  const hips = shift(upper, 0, -LEG_LENGTH)
  const leg = (isNearLeg: boolean, foot: Foot): LimbsLeg => {
    const part = parts.find((one) => one.kind === 'leg' && isNear(one) === isNearLeg)!
    const boot = parts.find((one) => one.kind === 'boot' && isNear(one) === isNearLeg)!
    if (pose.kneel > 0) {
      const { top, ...rest } = kneelingLeg(part, pose, solved)
      return { hip: top.x - hips.x, ...rest }
    }
    const { frame, h } = frameLeg(part, foot, whole, drop, hipsBack)
    const length = h + part.y + LEG_LENGTH
    const middle = part.x + part.w / 2
    const at = (x: number, y: number): Point => {
      const spot = shift(frame, middle + x, y - LEG_LENGTH)
      return { x: spot.x, y: spot.y }
    }
    const pivot = bootPivot(foot)
    const sole = shift(frameBoot(boot, foot, whole), boot.x + HEEL + pivot, 0)
    return { hip: at(0, 0).x - hips.x, knee: at(kneeOf(length, straight), length / 2), ankle: at(0, length), boot: { ...sole, pivot } }
  }
  const arm = parts.find(({ kind }) => kind === 'arm')!
  const held = framePart(arm, pose, solved)
  return { x: hips.x, hips: hips.y, tip: upper.angle, nod: head.angle - upper.angle, arm: { angle: held.frame.angle - upper.angle, length: held.w, low: SHOULDER_DROP * solved.level, bend: held.bend }, farLetGo: solved.farLetGo, near: leg(true, near), far: leg(false, far) }
}

/** Both legs of a man on one knee with his hips this far down and his body at x. */
export function legsOnKnee({ figure }: UnitDef, x: number, drop: number): Pick<Limbs, 'near' | 'far'> {
  const still = { near: { x: 0, lift: 0, tilt: 0 }, far: { x: 0, lift: 0, tilt: 0 }, whole: { x: 0, y: 0, angle: 0 }, drop, straight: 0 }
  const leg = (isNearLeg: boolean): LimbsLeg => {
    const part = figure.parts.find((one) => one.kind === 'leg' && isNear(one) === isNearLeg)!
    const { top, ...rest } = kneelingLeg(part, { kneel: 1 }, still)
    return { hip: top.x - x, ...rest }
  }
  return { near: leg(true), far: leg(false) }
}

/** Where he holds his weapon and how it is turned, in figure units from where he stands. */
export function gripOf(unit: UnitDef, pose: Pose): Point & { angle: number } {
  const { upper, weapon } = solve(unit, pose)
  return within(upper, shift(weapon, GRIP.x, GRIP.y))
}

/** The shoulder his arm turns around, seen from his body. */
export function shoulderOf({ figure }: UnitDef): Point {
  const arm = figure.parts.find(({ kind }) => kind === 'arm')!
  return { x: arm.x + SHOULDER_INSET, y: arm.y + arm.h / 2 }
}

/** Thigh and shin with a knee, for a man on the move. Returns false for a straight leg, which is one block. Drawn in the frame of that block. */
function drawBentLeg(ctx: CanvasRenderingContext2D, { x, y, w, color }: FigurePart, height: number, straight: number, turned: number, isBitten: boolean): boolean {
  // From the hip to the ankle. The knee bends forward by as much as it takes to fit.
  const length = height + y + LEG_LENGTH
  const knee = kneeOf(length, straight)
  if (!knee && !isBitten) return false
  const hip = { x: x + w / 2, y: -LEG_LENGTH }
  if (isBitten) {
    const start = { x: hip.x - HIP_OVERLAP * Math.sin(turned), y: hip.y - HIP_OVERLAP * Math.cos(turned) }
    drawBittenLeg(ctx, color, w, start, hip, { x: hip.x + knee, y: hip.y + length / 2 }, { x: hip.x, y: hip.y + length })
    return true
  }
  ctx.strokeStyle = ctx.fillStyle
  ctx.lineWidth = w
  ctx.lineJoin = 'bevel'
  ctx.beginPath()
  ctx.moveTo(hip.x - HIP_OVERLAP * Math.sin(turned), hip.y - HIP_OVERLAP * Math.cos(turned))
  ctx.lineTo(hip.x, hip.y)
  ctx.lineTo(hip.x + knee, hip.y + length / 2)
  ctx.lineTo(hip.x, hip.y + length)
  ctx.stroke()
  return true
}

/** The straps of his sling, each with the frame of the middle of its top edge. */
function slingStraps({ figure }: UnitDef, { phase, stand, aim, hip }: Pose, { upper, weapon, recoil }: Solved) {
  const gun = within(upper, weapon)
  const sway = sling.sway * Math.sin(phase * Math.PI * 4) * (1 - aim) * (1 - 0.6 * hip) * (1 - stand) - sling.kick * recoil
  return figure.parts
    .filter((part) => part.kind === 'sling')
    .flatMap((part) => strapsOf(part, gun.angle, sway).map(({ x, y, angle, length }) => ({ frame: turn(shift(gun, x, y), angle), length, color: part.color })))
}

function drawSling(ctx: CanvasRenderingContext2D, unit: UnitDef, pose: Pose, solved: Solved): void {
  for (const { frame, length, color } of slingStraps(unit, pose, solved)) {
    ctx.save()
    ctx.translate(frame.x, frame.y)
    ctx.rotate(frame.angle)
    ctx.fillStyle = color
    ctx.fillRect(-sling.thick / 2, 0, sling.thick, length)
    ctx.restore()
  }
}

/** The straps as loose pieces, for when he lets go of his gun. */
export const looseStraps = (unit: UnitDef, place: Place, pose: Pose) =>
  slingStraps(unit, pose, solve(unit, pose)).map(({ frame, length, color }) =>
    ({ ...onScreen(unit, place, shift(frame, 0, length / 2)), w: sling.thick, h: length, color, soft: true }))

/** The new rounds in his hand, until they are in the weapon. Gone if he has let go, or needs the hand to climb a wall. */
function drawFreshRounds(ctx: CanvasRenderingContext2D, { weapon }: UnitDef, { reload, letGo, climb }: Pose, { upper, weapon: held, hand }: Solved): void {
  const fresh = weapon.reloadLook?.fresh
  if (!fresh || reload === undefined || letGo > 0 || climb > 0 || reload <= fresh.from || reload >= fresh.until) return
  drawLoose(ctx, within(upper, shift({ ...hand, angle: fresh.turned ? held.angle : 0 }, fresh.x, fresh.y)), fresh)
}

/** A puff of dust off the weapon as he slaps it shut. */
function drawSlapDust(ctx: CanvasRenderingContext2D, { weapon }: UnitDef, { reload, letGo }: Pose, { upper, weapon: held }: Solved): void {
  const slap = weapon.reloadLook?.slap
  if (!slap || reload === undefined || letGo > 0) return
  const { dust } = slap
  const time = (reload - slap.at) * weapon.reloadTime
  if (time <= 0 || time >= dust.time) return
  ctx.save()
  ctx.globalAlpha *= 1 - time / dust.time
  dust.up.forEach((up, index) => {
    const start = shift(held, dust.x + index * dust.apart, dust.y)
    const spot = {
      x: start.x + (index - 1) * dust.spread * time,
      y: start.y - up * time + (dust.gravity * time * time) / 2,
      angle: index + time * dust.spin,
    }
    drawLoose(ctx, within(upper, spot), { w: dust.size, h: dust.size, color: dust.colors[index % 2] })
  })
  ctx.restore()
}

/** The empty clip or magazine on its way out. */
function drawEmptyRounds(ctx: CanvasRenderingContext2D, unit: UnitDef, pose: Pose, solved: Solved): void {
  const flight = pose.hideEmpty ? undefined : emptyFlight(unit, pose, solved)
  if (flight) drawLoose(ctx, flight.frame, flight.empty)
}

/** Where the empty clip or magazine is in the air, if it is out, and how fast it moves up. */
function emptyFlight({ weapon }: UnitDef, { reload }: Pose, solved: Solved) {
  const empty = weapon.reloadLook?.empty
  if (!empty || reload === undefined || reload <= empty.from || reload >= empty.until) return undefined
  const time = (reload - empty.from) * weapon.reloadTime
  const start = shift(solved.weapon, empty.x, empty.y)
  const spot = {
    x: start.x - empty.back * time,
    y: start.y - empty.up * time + (empty.gravity * time * time) / 2,
    angle: empty.spin * time,
  }
  return { empty, frame: within(solved.upper, spot), rise: empty.up - empty.gravity * time }
}

/** The empty clip or magazine as a loose piece, for when he dies while it is in the air. */
export function looseEmpty(unit: UnitDef, place: Place, pose: Pose) {
  const flight = emptyFlight(unit, pose, solve(unit, pose))
  if (!flight) return undefined
  const { empty, frame, rise } = flight
  return {
    ...onScreen(unit, place, frame),
    vx: -empty.back * place.direction,
    vy: -rise,
    spin: empty.spin * place.direction,
    w: empty.w,
    h: empty.h,
    color: empty.color,
  }
}

function drawLoose(ctx: CanvasRenderingContext2D, { x, y, angle }: Frame, { w, h, color }: ReloadBlock): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.restore()
}

/** Overlaps blocks a hair, so no lines show between them. */
const SEAM = 0.6

function drawBlocks(ctx: CanvasRenderingContext2D, unit: UnitDef, part: FigurePart, missing: ReadonlySet<number>): void {
  for (const block of blocksOf(unit.figure)) {
    if (block.part !== part || missing.has(block.id)) continue
    ctx.fillRect(block.x - SEAM / 2, block.y - SEAM / 2, block.w + SEAM, block.h + SEAM)
  }
}

/** Screen position and angle of a point on a part, for pieces that break off. */
export function locate(
  unit: UnitDef,
  place: Place,
  pose: Pose,
  part: FigurePart,
  x: number,
  y: number,
): { x: number; y: number; angle: number } {
  return onScreen(unit, place, shift(framePart(part, pose, solve(unit, pose)).frame, x, y))
}

/** The end of his barrel on the screen. */
export function muzzleOf(unit: UnitDef, place: Place, pose: Pose): Point {
  const barrel = unit.figure.parts.filter(({ kind }) => kind === 'gun').at(-1)!
  return onWeapon(unit, place, pose, barrel.x + barrel.w, barrel.y + barrel.h / 2)
}

/** Where a point on the weapon is on the screen. Given in the same numbers as the blocks of the gun. */
export const onWeapon = (unit: UnitDef, place: Place, pose: Pose, x: number, y: number) => {
  const { upper, weapon } = solve(unit, pose)
  return onScreen(unit, place, within(upper, shift(weapon, x, y)))
}

function onScreen(unit: UnitDef, place: Place, point: Frame): { x: number; y: number; angle: number } {
  const scale = unit.height / unit.figure.height
  return {
    x: place.x + point.x * scale * place.direction,
    y: place.groundY + point.y * scale,
    angle: point.angle * place.direction,
  }
}
