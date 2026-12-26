import { throwLook as look, type Keys } from '../data/blast.ts'
import type { ArmsLook } from '../data/types.ts'
import { elbowOf } from './arms.ts'
import { ease } from './random.ts'

// A man who throws a grenade while his other hand keeps his weapon. Matches armThrow() in docs/animation-reference.html.

interface Point {
  x: number
  y: number
}

/** Runs through the values without stopping at each one. */
export function keyed(time: number, keys: Keys<number>): number {
  const last = keys.length - 1
  if (time <= keys[0][0]) return keys[0][1]
  if (time >= keys[last][0]) return keys[last][1]
  const i = keys.findIndex(([at]) => at > time) - 1
  const [[from, a], [to, b]] = [keys[i], keys[i + 1]]
  const long = to - from
  const k = (time - from) / long
  const slopeIn = i > 0 ? ((b - keys[i - 1][1]) / (to - keys[i - 1][0])) * long : 0
  const slopeOut = i < last - 1 ? ((keys[i + 2][1] - a) / (keys[i + 2][0] - from)) * long : 0
  return (2 * k ** 3 - 3 * k ** 2 + 1) * a + (k ** 3 - 2 * k ** 2 + k) * slopeIn + (3 * k ** 2 - 2 * k ** 3) * b + (k ** 3 - k ** 2) * slopeOut
}

/** How the throw moves his body and his weapon, so many seconds after he let go of it with one hand. */
export function throwMoves(time: number) {
  const { wind, follow } = look
  const winds = ease(time, wind.from, wind.to) * (1 - ease(time, wind.back[0], wind.back[1]))
  const follows = ease(time, follow.from, follow.to) * (1 - ease(time, follow.back[0], follow.back[1]))
  const both = (a: number, b: number) => a * winds + b * follows
  return {
    lean: keyed(time, look.lean),
    nod: follow.nod * follows,
    weapon: { x: both(wind.weapon.x, follow.weapon.x), y: both(wind.weapon.y, follow.weapon.y), angle: both(wind.weapon.angle, follow.weapon.angle) },
    shoulder: { x: look.shoulder.x + both(wind.shoulder.x, follow.shoulder.x), y: look.shoulder.y + both(wind.shoulder.y, follow.shoulder.y) },
  }
}

/** An angle from hanging straight down, on round behind him. */
const angleOf = (from: Point, to: Point): number => Math.atan2(from.x - to.x, to.y - from.y)
const along = ({ x, y }: Point, angle: number, by: number): Point => ({ x: x - Math.sin(angle) * by, y: y + Math.cos(angle) * by })

/** His throwing arm inside his upper body, and where the grenade is in his hand. Rest is where that hand holds his weapon. */
export function throwingArm(time: number, shoulder: Point, rest: Point, { upper, fore }: ArmsLook, throwTime: number) {
  const bent = elbowOf(look.shoulder, rest, upper, fore)
  const held = [angleOf(look.shoulder, bent), angleOf(bent, rest)]
  const angleAt = (part: 0 | 1) => keyed(time, [[0, held[part]], ...look.arm.map(([at, angles]) => [at, angles[part]] as const), [throwTime, held[part] + 2 * Math.PI]])
  const [a, b] = [angleAt(0), angleAt(1)]
  const elbow = along(shoulder, a, upper)
  return {
    points: [along(shoulder, a, -5), elbow, along(elbow, b, fore + 4)],
    grenade: { ...along(elbow, b, fore + look.grip), angle: b + Math.PI },
  }
}
