// node sims/gaps/scenes.ts <scenes> <lanes> <fights per lane>: single fights around a wall with gaps. SEED=5000 plays other fights.
//   past:R3:R   3 rifles hold their wall, a fresh rifle squad comes past from the edge, an enemy rifle squad holds the wall opposite. :off at the end fills no gaps. A is an assault squad. Won = the enemy is dead.
//   hold:R3+A2  3 rifles hold their wall with 2 assault men already in the gaps, and an enemy assault squad is sent at them off the wall opposite. Won = it is dead. FOE=R for rifles.
//   sent:R2A3   that many men sent after a second off their wall at a rifle squad on the wall opposite. FOE=G for a loaded gun.
import { squadRules } from '../../src/data/rules.ts'
import type { UnitDef } from '../../src/data/types.ts'
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../../src/data/ww2/units.ts'
import { placeOf, slotFor } from '../../src/game/line.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { addSquad, createWorld, stepWorld, type Squad, type World } from '../../src/game/world.ts'
const [,, scenes, lanes, n] = process.argv, S = 1 / 60, N = +n, SEED = +(process.env.SEED ?? 0)
const U: Record<string, UnitDef> = { R: rifleman, A: assaultTrooper, G: machineGunner }

/** Men of any classes in place on their wall. */
function hold(w: World, units: UnitDef[], lane: number, size: number): Squad {
  const q = garrison(w, units[0], lane, 1)
  units.forEach((unit, i) => { const man = q.men[i]; man.unit = unit; man.rounds = unit.weapon.firstMagazine + Math.floor(w.random() * (unit.weapon.magazine - unit.weapon.firstMagazine + 1)); man.across = placeOf(w, man).across; man.x = slotFor(w, q.wall!, man) })
  q.men = q.men.slice(0, units.length); q.size = size
  w.soldiers = w.soldiers.filter((m) => m.squad !== q || q.men.includes(m))
  return q
}
const men = (text: string): UnitDef[] => [...text.matchAll(/([RAG])(\d)/g)].flatMap(([, u, k]) => Array(+k).fill(U[u]))
for (const text of scenes.split(',')) {
  const [scene, first, passing, off] = text.split(':'), per: number[] = []
  let won = 0, left = 0, lost = 0, filled = 0, time = 0, waits = 0, longest = 0, died = 0
  for (const lane of lanes.split(',').map(Number)) {
    let here = 0
    for (let s = SEED + 1; s <= SEED + N; s++) {
      const w = createWorld({ ...testMap, enemyHolds: [] }, seeded(s * 7919 + 31 * lane), { ...squadRules, fillsGaps: off !== 'off' })
      const H = hold(w, men(first), lane, 5), foe = garrison(w, U[process.env.FOE ?? (scene === 'hold' ? 'A' : 'R')], lane, -1)
      if (foe.crew) { foe.crew.loaded = 1; foe.men[0].rounds = 50 }
      if (scene === 'past') addSquad(w, U[passing], lane, 1)
      const mine = w.soldiers.filter((m) => m.direction === 1).length, since = new Map<any, number>(), sends = scene === 'hold' ? foe : scene === 'sent' ? H : undefined
      let t = 0, sent = !sends
      const alive = (d: number) => w.soldiers.filter((m) => m.direction === d).length
      for (; t < 120 && alive(1) && alive(-1); t += S) {
        if (!sent && t > (scene === 'sent' ? 1 : 0.2) && canOrder(w, sends!)) sent = orderAdvance(w, sends!)
        stepWorld(w, S); w.events.length = 0
        for (const m of H.men) if (m.filling && !since.has(m)) { since.set(m, t); filled++ }
        for (const [m, at] of since) { if (m.filling && m.health > 0) continue; since.delete(m); if (m.health > 0) { waits += t - at; longest = Math.max(longest, t - at) } else died++ }
      }
      if (!alive(-1)) { here++; left += alive(1) }
      lost += mine - alive(1); time += t
    }
    won += here; per.push(Math.round((here / N) * 100))
  }
  const k = per.length * N, p = won / k
  console.log(`${text.padEnd(14)} won ${Math.round(p * 100)} ±${Math.round(200 * Math.sqrt(Math.max(p * (1 - p), 0.5 / k) / k))}% (${per.join('/')}) lost ${(lost / k).toFixed(1)}, left in wins ${(left / Math.max(1, won)).toFixed(1)}, ${(time / k).toFixed(0)} s` + (filled ? ` | filled ${(filled / k).toFixed(1)}, in place after ${(waits / Math.max(1, filled - died)).toFixed(1)} s, at most ${longest.toFixed(1)}, died on the way ${Math.round((died / filled) * 100)}%` : ''))
}
