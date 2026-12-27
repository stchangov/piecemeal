// Counts what grenades do: how many men each one kills, and that by how far it was thrown.
import type { Grenade } from '../../src/game/grenades.ts'
import type { Direction, GameEvent, World } from '../../src/game/world.ts'
const FROM = [0, 60, 100, 130]
export const emptyCount = () => ({ thrown: 0, died: 0, kills: [0, 0, 0, 0], short: 0, walled: 0, friends: 0, bands: FROM.map(() => ({ thrown: 0, none: 0, died: 0, two: 0 })) })
export type Count = ReturnType<typeof emptyCount>
export function countBlasts(c: Count, w: World, events: GameEvent[], side?: Direction): void {
  const by = new Map<Grenade, number>()
  for (const e of events) {
    if (e.type === 'blast' && (side === undefined || e.grenade.direction === side)) by.set(e.grenade, 0)
    if (e.type === 'died' && e.blast && by.has(e.blast)) by.set(e.blast, by.get(e.blast)! + 1)
  }
  for (const [g, k] of by) {
    const away = Math.abs(g.to.x - g.from.x), band = c.bands[FROM.findLastIndex((from) => away >= from)]
    band.thrown++; band.died += k; if (!k) band.none++; if (k > 1) band.two++
    c.thrown++; c.died += k; c.kills[Math.min(3, k)]++; if (g.short) c.short++; if (g.wall) c.walled++
    if (w.soldiers.some((m) => m.lane === g.lane && m.direction === g.direction && Math.hypot(m.x - g.to.x, m.across - g.to.across) < g.def.reach)) c.friends++
  }
}
/** Distances are to where it landed, so a wild throw can be in another row than the man it was meant for. */
export function showCount(c: Count, fights: number): string {
  const share = (x: number, of: number) => Math.round((x / (of || 1)) * 100)
  const bands = process.env.BANDS ? c.bands.map((b, i) => `\n    from ${FROM[i]}: ${b.thrown} thrown, none ${share(b.none, b.thrown)}%, two or more ${share(b.two, b.thrown)}%, ${(b.died / (b.thrown || 1)).toFixed(1)} each`).join('') : ''
  return `${(c.thrown / fights).toFixed(1)} thrown, ${(c.died / (c.thrown || 1)).toFixed(2)} kills each: 0 ${share(c.kills[0], c.thrown)}% 1 ${share(c.kills[1], c.thrown)}% 2 ${share(c.kills[2], c.thrown)}% 3+ ${share(c.kills[3], c.thrown)}% | short ${share(c.short, c.thrown)}% at a wall ${share(c.walled, c.thrown)}% friends in reach ${share(c.friends, c.thrown)}%${bands}`
}
