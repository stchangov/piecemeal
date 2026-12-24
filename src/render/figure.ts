import { shot, smallArms } from '../data/effects.ts'
import type { FigurePart, UnitDef } from '../data/types.ts'
import type { Direction } from '../game/world.ts'
import { blocksOf, hasBlocks } from './blocks.ts'
import { footAt, type Foot } from './walk.ts'

// Measurements in figure units, from drawWalker() in docs/animation-reference.html.
const LEG_LENGTH = 46
const ANKLE_HEIGHT = 9
/** From the back of the boot to the middle of the leg, and from there to the front. */
const HEEL = 9
const TOE = 11
/** Where the feet rest when standing still, forward of each hip. */
const NEAR_STANCE = 9
const FAR_STANCE = -8
const NECK_Y = -112
/** From the rear end of the arm to the shoulder it turns around. */
const SHOULDER_INSET = 5
/** Points that move as the weapon comes up. Each goes from its walking spot by its aim shift. */
const GRIP = { x: 4, y: -78, aimX: -8, aimY: -13 }
const ARM_REST = { x: 27, y: -68, aimY: -14 }
const SHOULDER_DROP = 4
/** Angle of an arm that has let go, just short of straight down. */
const HANGING = 1.3

export interface Pose {
  /** Position in the walk cycle, counted in whole cycles. */
  phase: number
  /** 0 feet walking, 1 feet standing. */
  stand: number
  /** 0 weapon lowered, 1 level at the shoulder. */
  aim: number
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
  /** The whole figure moved back, raised and tipped backward, for falling. */
  back: number
  up: number
  tip: number
  /** Flashes the whole figure for a moment when he is hit. */
  flash: boolean
  hideWeapon: boolean
  hideHelmet: boolean
}

export const STANDING: Readonly<Pose> = {
  phase: 0, stand: 1, aim: 0, laneAim: 0, sinceShot: Infinity, lean: 0, look: 0, spread: 0, sink: 0, letGo: 0,
  back: 0, up: 0, tip: 0, flash: false, hideWeapon: false, hideHelmet: false,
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

const turn = (frame: Frame, angle: number): Frame => ({ ...frame, angle: frame.angle + angle })

const turnAround = (frame: Frame, x: number, y: number, angle: number): Frame =>
  shift(turn(shift(frame, x, y), angle), -x, -y)

/** Everything about a pose that several parts share. */
function solve(unit: UnitDef, pose: Pose) {
  const recoil = unit.weapon.recoil * Math.exp(-pose.sinceShot * shot.rockDecay)
  const kick = shot.kick * Math.exp(-pose.sinceShot * shot.kickDecay)
  const near = settleFoot(footAt(pose.phase, unit.walk), NEAR_STANCE, pose.stand)
  const far = settleFoot(footAt(pose.phase + 0.5, unit.walk), FAR_STANCE, pose.stand)
  const drop = hipDrop([near, far]) * unit.walk.bob * (1 - pose.stand) + pose.sink
  near.x += pose.spread
  far.x -= pose.spread
  const whole: Frame = { x: -pose.back, y: -pose.up, angle: -pose.tip }
  // A shot or a hit rocks the upper body back from the hips.
  const upper = turnAround(
    shift(whole, -4 * recoil, drop), 0, -LEG_LENGTH, -shot.rockAngle * recoil - pose.lean,
  )
  return { recoil, kick, near, far, drop, whole, upper }
}

type Solved = ReturnType<typeof solve>

/** Frame and height of one part. The part's own rectangle is drawn inside the frame. */
function framePart(part: FigurePart, unit: UnitDef, pose: Pose, solved: Solved): { frame: Frame; h: number } {
  const { recoil, kick, whole, upper, drop } = solved
  const foot = part.x + part.w / 2 > 0 ? solved.near : solved.far
  let frame = upper
  let h = part.h
  switch (part.kind) {
    case 'leg':
      return frameLeg(part, foot, whole, drop)
    case 'boot':
      frame = frameBoot(part, foot, whole)
      break
    case 'head':
      frame = turnAround(upper, 0, NECK_Y, -pose.look)
      break
    case 'helmet':
      frame = shift(turnAround(upper, 0, NECK_Y, -pose.look), -2 * recoil, -4 * recoil)
      break
    case 'gun': {
      const grip = shift(upper, GRIP.x - kick + GRIP.aimX * pose.aim, GRIP.y + GRIP.aimY * pose.aim)
      frame = shift(turn(grip, unit.carryAngle * (1 - pose.aim) + pose.laneAim * pose.aim - 0.1 * recoil), -GRIP.x, -GRIP.y)
      break
    }
    case 'arm': {
      const x = part.x + SHOULDER_INSET
      const y = part.y + part.h / 2
      const shoulderY = y + SHOULDER_DROP * pose.aim
      const holding = Math.atan2(ARM_REST.y + ARM_REST.aimY * pose.aim - shoulderY, ARM_REST.x - kick - x)
      const angle = holding + (HANGING - holding) * pose.letGo
      frame = shift(turn(shift(upper, x, shoulderY), angle), -x, -y)
      break
    }
  }
  return { frame, h }
}

/** Blends a walking foot toward its place when standing still. */
function settleFoot(foot: Foot, stance: number, stand: number): Foot {
  return { x: foot.x + (stance - foot.x) * stand, lift: foot.lift * (1 - stand), tilt: foot.tilt * (1 - stand) }
}

/** How far the hips would drop to keep a slanted leg the same length. */
function hipDrop(feet: Foot[]): number {
  const planted = feet.filter((foot) => foot.lift < 0.01)
  return Math.min(...planted.map((foot) => LEG_LENGTH - Math.sqrt(LEG_LENGTH ** 2 - foot.x ** 2)))
}

/** The boot turns on its toe while the heel is up, and on its heel while the toe is up. */
const bootPivot = (foot: Foot): number => (foot.tilt > 0 ? TOE : -HEEL)

function frameBoot(part: FigurePart, foot: Foot, whole: Frame): Frame {
  const pivot = bootPivot(foot)
  const x = part.x + HEEL + pivot
  return shift(turn(shift(whole, x + foot.x, -foot.lift), foot.tilt), -x, 0)
}

/** One rectangle from the hip to the ankle, wherever the tipped boot has carried it. */
function frameLeg(part: FigurePart, foot: Foot, whole: Frame, drop: number): { frame: Frame; h: number } {
  const pivot = bootPivot(foot)
  const sin = Math.sin(foot.tilt)
  const cos = Math.cos(foot.tilt)
  const hipX = part.x + part.w / 2
  const ankleX = foot.x + pivot - pivot * cos + ANKLE_HEIGHT * sin
  const ankleY = -foot.lift - pivot * sin - ANKLE_HEIGHT * cos
  const length = ankleY - (drop - LEG_LENGTH)
  const hip = turn(shift(whole, hipX, drop - LEG_LENGTH), -Math.atan2(ankleX, length))
  return { frame: shift(hip, -hipX, LEG_LENGTH), h: Math.hypot(ankleX, length) - (part.y + LEG_LENGTH) }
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
  for (const part of parts) {
    if ((part.kind === 'gun' && pose.hideWeapon) || (part.kind === 'helmet' && pose.hideHelmet)) continue
    const { frame, h } = framePart(part, unit, pose, solved)
    ctx.save()
    ctx.translate(frame.x, frame.y)
    ctx.rotate(frame.angle)
    ctx.fillStyle = pose.flash ? smallArms.flashColor : part.color
    if (missing.size > 0 && hasBlocks(part)) drawBlocks(ctx, unit, part, missing)
    else ctx.fillRect(part.x, part.y, part.w, h)
    if (part === guns[guns.length - 1] && pose.sinceShot < shot.flashTime) {
      for (const box of shot.flash) {
        ctx.fillStyle = box.color
        ctx.fillRect(barrelEnd + box.x, box.y, box.w, box.h)
      }
    }
    ctx.restore()
  }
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
  const scale = unit.height / unit.figure.height
  const point = shift(framePart(part, unit, pose, solve(unit, pose)).frame, x, y)
  return {
    x: place.x + point.x * scale * place.direction,
    y: place.groundY + point.y * scale,
    angle: point.angle * place.direction,
  }
}
