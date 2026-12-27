// Puts squads where a single fight needs them, already in place. Used by pair.ts, grid.ts and side.ts.
// Letters: R rifles, A assault, G a gun team. "G3R" is a gun with 3 riflemen beside it, "g3R" the same with one gunner left, "R2" two riflemen left.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { squadRules } from '../../src/data/rules.ts'
import { assaultTrooper as A, machineGunner as G, rifleman as R } from '../../src/data/ww2/units.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { lineSpan, placeOf, slotFor } from '../../src/game/line.ts'
import { addSquad, createWorld, type Direction, type Squad, type World } from '../../src/game/world.ts'
export const U: any = { R, A, G, g: G }
export const S = 1 / 60
export const makeWorld = (seed: number, rules = {}): World => createWorld({ ...testMap, enemyHolds: [] }, seeded(seed), { ...squadRules, ...rules })
const trim = (w: World, q: Squad, n: number) => { const gone = q.men.splice(n); w.soldiers = w.soldiers.filter((m) => !gone.includes(m)) }
/** What holds a wall. A gun is loaded. */
export function hold(w: World, what: string, lane: number, d: Direction): Squad[] {
  const q = garrison(w, U[what[0]], lane, d)
  if (q.crew) q.crew.loaded = 1
  if (what[0] === 'g') trim(w, q, 1)
  if (/^[RA]\d$/.test(what)) trim(w, q, +what[1])
  if (what.length < 3) return [q]
  const wall = q.wall!, b = addSquad(w, U[what[2]], lane, d)
  trim(w, b, +what[1]); wall.guest = b
  Object.assign(b, { wall, entering: false, settled: true })
  b.men.forEach((m, i) => { Object.assign(m, { place: i + 1, inLine: true, speed: 0, jogs: false }); m.across = placeOf(w, m).across; m.x = slotFor(w, wall, m) * d })
  return [q, b]
}
/** A squad in its place behind those on the wall. */
export function behind(w: World, what: string, lane: number, d: Direction): Squad {
  const walls = w.walls.filter((x) => x.lane === lane && x.holder?.direction === d), wall = walls[0], on = [wall.holder!, ...(wall.guest ? [wall.guest] : [])]
  const q = addSquad(w, U[what[0]], lane, d), spot = Math.min(lineSpan(wall, d).rear, ...on.flatMap((o) => o.men).map((m) => slotFor(w, wall, m))) - w.rules.gap
  if (what[1]) trim(w, q, +what[1])
  q.entering = false
  q.men.forEach((m, i) => Object.assign(m, { x: (spot - i * w.rules.gap) * d, speed: 0, jogs: false, state: 'standing' }))
  return q
}
