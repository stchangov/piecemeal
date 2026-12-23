import type { FigurePart, UnitDef } from '../data/types.ts'
import type { Direction } from '../game/world.ts'
import { footAt, type Foot } from './walk.ts'

// Measurements in figure units, from drawWalker() in docs/animation-reference.html.
const LEG_LENGTH = 46
const ANKLE_HEIGHT = 9
/** From the back of the boot to the middle of the leg. */
const HEEL = 9
/** From the middle of the leg to the front of the boot. */
const TOE = 11
/** Where the feet rest when standing still, forward of each hip. */
const NEAR_STANCE = 9
const FAR_STANCE = -8
/** From the rear end of the arm to the shoulder it turns around. */
const SHOULDER_INSET = 5

/** Points that move as the weapon comes up. Each goes from its walking spot by its aim shift. */
const GRIP = { x: 4, y: -78, aimX: -8, aimY: -13 }
const ARM_REST = { x: 27, y: -68, aimY: -14 }
const SHOULDER_DROP = 4

export interface Pose {
  /** Position in the walk cycle, counted in whole cycles. */
  phase: number
  /** 0 walking with the weapon lowered, 1 standing with it level at the shoulder. */
  aim: number
}

/** Draws a figure standing at x, groundY. Figures are described facing right and flipped to face left. */
export function drawFigure(
  ctx: CanvasRenderingContext2D,
  unit: UnitDef,
  x: number,
  groundY: number,
  direction: Direction,
  pose: Pose,
): void {
  const scale = unit.height / unit.figure.height
  const near = settleFoot(footAt(pose.phase, unit.walk), NEAR_STANCE, pose.aim)
  const far = settleFoot(footAt(pose.phase + 0.5, unit.walk), FAR_STANCE, pose.aim)
  const drop = hipDrop([near, far]) * unit.walk.bob * (1 - pose.aim)

  ctx.save()
  ctx.translate(x, groundY)
  ctx.scale(scale * direction, scale)
  for (const part of unit.figure.parts) {
    const middle = part.x + part.w / 2
    ctx.save()
    ctx.fillStyle = part.color
    if (part.kind === 'leg') drawLeg(ctx, part, middle > 0 ? near : far, drop)
    else if (part.kind === 'boot') drawBoot(ctx, part, middle > 0 ? near : far)
    else {
      ctx.translate(0, drop)
      if (part.kind === 'arm') drawArm(ctx, part, pose.aim)
      else if (part.kind === 'gun') drawWeapon(ctx, part, unit.carryAngle, pose.aim)
      else ctx.fillRect(part.x, part.y, part.w, part.h)
    }
    ctx.restore()
  }
  ctx.restore()
}

/** Blends a walking foot toward its place when standing still. */
function settleFoot(foot: Foot, stance: number, aim: number): Foot {
  return { x: foot.x + (stance - foot.x) * aim, lift: foot.lift * (1 - aim), tilt: foot.tilt * (1 - aim) }
}

/** How far the hips would drop to keep a slanted leg the same length. */
function hipDrop(feet: Foot[]): number {
  const planted = feet.filter((foot) => foot.lift < 0.01)
  return Math.min(...planted.map((foot) => LEG_LENGTH - Math.sqrt(LEG_LENGTH ** 2 - foot.x ** 2)))
}

/** The boot turns on its toe while the heel is up, and on its heel while the toe is up. */
function bootPivot(foot: Foot): number {
  return foot.tilt > 0 ? TOE : -HEEL
}

function drawBoot(ctx: CanvasRenderingContext2D, part: FigurePart, foot: Foot): void {
  const pivot = bootPivot(foot)
  ctx.translate(part.x + HEEL + foot.x + pivot, -foot.lift)
  ctx.rotate(foot.tilt)
  ctx.fillRect(-HEEL - pivot, part.y, part.w, part.h)
}

/** One rectangle from the hip to the ankle, wherever the tipped boot has carried it. */
function drawLeg(ctx: CanvasRenderingContext2D, part: FigurePart, foot: Foot, drop: number): void {
  const pivot = bootPivot(foot)
  const sin = Math.sin(foot.tilt)
  const cos = Math.cos(foot.tilt)
  const hipY = -LEG_LENGTH + drop
  const ankleX = foot.x + pivot - pivot * cos + ANKLE_HEIGHT * sin
  const ankleY = -foot.lift - pivot * sin - ANKLE_HEIGHT * cos
  const top = part.y + LEG_LENGTH
  ctx.translate(part.x + part.w / 2, hipY)
  ctx.rotate(-Math.atan2(ankleX, ankleY - hipY))
  ctx.fillRect(-part.w / 2, top, part.w, Math.hypot(ankleX, ankleY - hipY) - top)
}

function drawWeapon(ctx: CanvasRenderingContext2D, part: FigurePart, carryAngle: number, aim: number): void {
  ctx.translate(GRIP.x + GRIP.aimX * aim, GRIP.y + GRIP.aimY * aim)
  ctx.rotate(carryAngle * (1 - aim))
  ctx.fillRect(part.x - GRIP.x, part.y - GRIP.y, part.w, part.h)
}

/** One rectangle from the shoulder to the weapon, holding it up from below when it is level. */
function drawArm(ctx: CanvasRenderingContext2D, part: FigurePart, aim: number): void {
  const shoulderX = part.x + SHOULDER_INSET
  const shoulderY = part.y + part.h / 2 + SHOULDER_DROP * aim
  const restY = ARM_REST.y + ARM_REST.aimY * aim
  ctx.translate(shoulderX, shoulderY)
  ctx.rotate(Math.atan2(restY - shoulderY, ARM_REST.x - shoulderX))
  ctx.fillRect(-SHOULDER_INSET, -part.h / 2, part.w, part.h)
}
