import { bittenLeg } from '../data/hits.ts'
import type { ArmsLook } from '../data/types.ts'

// Arms of two halves with a bent elbow. Matches armTo(), farArm() and farHand() in docs/animation-reference.html.

interface Point {
  x: number
  y: number
}

/** How far the arm reaches back past the shoulder, and past the spot he holds. */
export const SHOULDER_INSET = 5
const FIST = 4
/** The hand of the far arm, around the front of the weapon. Measured from the spot it holds. */
const FINGERS = { x: -6, y: -6, h: 11 }

/**
 * Where the elbow goes, below and behind. Bend is how much of the bend the two lengths need shows,
 * from 0 for a straight arm to 1.
 */
export function elbowOf(shoulder: Point, hand: Point, upper: number, fore: number, bend = 1): Point {
  const along = { x: hand.x - shoulder.x, y: hand.y - shoulder.y }
  const apart = Math.hypot(along.x, along.y) || 1
  const reach = Math.max(Math.abs(fore - upper) + 0.1, apart)
  const from = (upper ** 2 - fore ** 2 + reach ** 2) / (2 * reach)
  const out = bend * Math.sqrt(Math.max(0, upper ** 2 - from ** 2))
  const x = along.x / apart
  const y = along.y / apart
  return { x: shoulder.x + x * from - y * out, y: shoulder.y + y * from + x * out }
}

/** A line of straight pieces, as thick as an arm or a leg. */
export function drawPieces(ctx: CanvasRenderingContext2D, color: string, width: number, points: readonly Point[]): void {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineJoin = 'bevel'
  ctx.beginPath()
  points.forEach(({ x, y }, index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.stroke()
}

/** A leg that has lost part of its thigh. */
export function drawBittenLeg(ctx: CanvasRenderingContext2D, color: string, wide: number, start: Point, hip: Point, knee: Point, ankle: Point): void {
  const { from, wide: left, forward } = bittenLeg
  drawPieces(ctx, color, wide, [start, hip, { x: hip.x + (knee.x - hip.x) * from, y: hip.y + (knee.y - hip.y) * from }])
  drawPieces(ctx, color, left, [{ x: hip.x + forward, y: hip.y }, { x: knee.x + forward, y: knee.y }])
  drawPieces(ctx, color, wide, [knee, ankle])
}

/** His near arm, laid out level from a shoulder at 0. Reach is how far away the spot is that he holds. */
export function drawNearArm(ctx: CanvasRenderingContext2D, color: string, { width, upper, fore }: ArmsLook, reach: number, bend: number): void {
  const shoulder = { x: 0, y: 0 }
  if (bend <= 0 || reach >= upper + fore) {
    drawPieces(ctx, color, width, [{ x: -SHOULDER_INSET, y: 0 }, { x: reach + FIST, y: 0 }])
    return
  }
  const elbow = elbowOf(shoulder, { x: reach, y: 0 }, upper, fore, bend)
  const top = Math.hypot(elbow.x, elbow.y) || 1
  const low = Math.hypot(reach - elbow.x, elbow.y) || 1
  drawPieces(ctx, color, width, [
    { x: (-SHOULDER_INSET * elbow.x) / top, y: (-SHOULDER_INSET * elbow.y) / top },
    elbow,
    { x: reach + (FIST * (reach - elbow.x)) / low, y: (-FIST * elbow.y) / low },
  ])
}

/** His far arm. Goes behind his body, which covers the shoulder. */
export function drawFarArm(ctx: CanvasRenderingContext2D, color: string, { farWidth, farShoulder, farLength }: ArmsLook, hand: Point): void {
  drawPieces(ctx, color, farWidth, [farShoulder, elbowOf(farShoulder, hand, farLength, farLength), hand])
}

/** The hand of his far arm. Goes over the weapon, so it wraps around the front. */
export function drawFarHand(ctx: CanvasRenderingContext2D, color: string, { farWidth }: ArmsLook, hand: Point, angle: number): void {
  ctx.save()
  ctx.translate(hand.x, hand.y)
  ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.fillRect(FINGERS.x, FINGERS.y, farWidth, FINGERS.h)
  ctx.restore()
}
