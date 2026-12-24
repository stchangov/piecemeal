import type { HandSpot, WeaponDef } from '../data/types.ts'
import { ease } from './random.ts'

interface Point {
  x: number
  y: number
}

/** Where a reload has the weapon now. Share is how far it has left its usual place, from 0 to 1. */
export function tipAt({ reloadLook }: WeaponDef, reload: number | undefined) {
  if (!reloadLook || reload === undefined) return { share: 0, angle: 0, x: 0, y: 0, look: 0, push: 0 }
  const { tip, push, look } = reloadLook
  const share = ease(reload, 0, tip.doneAt) * (1 - ease(reload, tip.backFrom, tip.backAt))
  return {
    share,
    angle: tip.angle,
    x: tip.x,
    y: tip.y,
    look: look * share,
    push: share * push.depth * Math.max(0, 1 - Math.abs(reload - push.at) / push.time),
  }
}

/** How far back the bolt of a weapon is, in figure units. Every shot throws it back, and it is home again before the next one. */
export const boltAt = ({ action }: WeaponDef, sinceShot: number): number =>
  action ? action.travel * Math.max(0, 1 - sinceShot / action.time) : 0

/** Where his hand is, inside the upper body. Rest is where it holds the weapon. */
export function handAt(
  { reloadLook }: WeaponDef,
  reload: number | undefined,
  rest: Point,
  onWeapon: (x: number, y: number) => Point,
): Point {
  if (!reloadLook || reload === undefined) return rest
  const { hand } = reloadLook
  const place = (spot: HandSpot): Point =>
    spot === 'hold' ? rest : spot.on === 'weapon' ? onWeapon(spot.x, spot.y) : spot
  const next = Math.max(1, hand.findIndex(([time]) => time > reload))
  const [from, start] = hand[next - 1]
  const [to, end] = hand[next]
  const share = ease(reload, from, to)
  const a = place(start)
  const b = place(end)
  return { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }
}
