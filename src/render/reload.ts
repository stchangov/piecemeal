import type { HandSpot, WeaponDef } from '../data/types.ts'
import { ease } from './random.ts'

interface Point {
  x: number
  y: number
}

/** Where a reload has the weapon now. Share is how far it has left its usual place, from 0 to 1. */
export function tipAt({ reloadLook }: WeaponDef, reload: number | undefined) {
  if (!reloadLook || reload === undefined) return { share: 0, angle: 0, x: 0, y: 0, look: 0, shoulder: 0 }
  const { tip, look, shoulder = 0, shove } = reloadLook
  const share = ease(reload, 0, tip.doneAt) * (1 - ease(reload, tip.backFrom, tip.backAt))
  const shoved = shove ? shove.y * Math.max(0, 1 - Math.abs(reload - shove.at) / shove.within) : 0
  return {
    share,
    angle: tip.angle,
    x: tip.x,
    y: tip.y + shoved,
    look: look * share,
    shoulder: shoulder * share,
  }
}

/** How the slap that ends a reload moves him: wind is how far he has wound up, hit how hard it still shakes him. Both from 0 to 1. */
export function slapAt({ reloadLook }: WeaponDef, reload: number | undefined) {
  const slap = reloadLook?.slap
  if (!slap || reload === undefined) return { lean: 0, x: 0, y: 0, helmet: 0 }
  const wound = ease(reload, slap.windFrom, slap.windTo) * (1 - ease(reload, slap.at - slap.swing, slap.at))
  const hit = reload > slap.at ? Math.exp(-(reload - slap.at) * slap.decay) : 0
  return {
    lean: slap.lean * hit - slap.windLean * wound,
    x: slap.hit.x * hit + slap.wind.x * wound,
    y: slap.hit.y * hit + slap.wind.y * wound,
    helmet: slap.helmet * hit,
  }
}

/**
 * How far back the bolt of a weapon is, in figure units. Every shot throws it back, and it is home
 * again before the next one. While the weapon is empty it stays open.
 */
export function boltAt({ action, reloadLook }: WeaponDef, sinceShot: number, reload?: number): number {
  if (!action) return 0
  const open = reloadLook?.open
  if (open && reload !== undefined && reload > open.from) {
    const { from, to, shutAt, shutTime } = open
    return action.travel * ease(reload, from, to) * (1 - Math.min(1, Math.max(0, (reload - shutAt) / shutTime + 1)))
  }
  return action.travel * Math.max(0, 1 - sinceShot / action.time)
}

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

/** Whether the magazine is off the weapon: the empty one has dropped and the fresh one is not in yet. */
export const isMagazineOff = ({ reloadLook }: WeaponDef, reload: number | undefined): boolean =>
  reloadLook?.drops !== undefined && reload !== undefined && reload > reloadLook.drops.from && reload < reloadLook.fresh.until
