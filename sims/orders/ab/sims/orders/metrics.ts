// What the A and B trial measures on top of run.ts. The definitions are in results/DEFINITIONS.txt.
import type { Battle } from '../../src/game/battle.ts'
import { atWall, isLaneFull } from '../../src/game/orders.ts'
import type { Soldier } from '../../src/game/world.ts'
const LANES = [0, 1, 2]
export function createMetrics(battle: Battle) {
  const w = battle.world, was = new Map<Soldier, number>()
  const sum: any = {}, worst: any = {}, add = (k: string, v: number) => { sum[k] = (sum[k] ?? 0) + v; worst[k] = Math.max(worst[k] ?? 0, v) }
  let n = 0, fullLooks = 0, small = 0, all = 0, allN = 0, over = 0
  const changes: number[] = []
  const attack = LANES.map(() => ({ men: new Set<Soldier>(), last: -99 })), sizes: number[] = []
  const owner = w.walls.map((x) => x.holder?.direction ?? 0) as number[]
  const kinds: Record<string, number> = {}
  let seen = 0
  return {
    /** Twice a second. */
    look(t: number) {
      w.walls.forEach((x, k) => { const now = x.holder?.direction ?? 0; if (now) { if (owner[k] && now !== owner[k]) changes.push(t); owner[k] = now } })
      allN++; if (LANES.every((l) => isLaneFull(w, l, 1))) all++
      if (w.rules.squadsPerWall) for (const l of LANES) for (const d of [1, -1] as const) if (atWall(w, l, d).length > w.rules.squadsPerWall) over++
      if (w.rules.squadsPerWall) for (const l of LANES) if (isLaneFull(w, l, 1)) { fullLooks++; if (atWall(w, l, 1).some((q) => !q.crew && q.men.length <= 2)) small++ }
      LANES.forEach((l, k) => {
        const mine = w.walls.filter((x) => x.lane === l && x.holder?.direction === 1), a = attack[k]
        if (a.men.size && t > a.last + 10) { sizes.push(a.men.size); a.men = new Set() }
        for (const m of w.soldiers) if (m.direction === -1 && m.lane === l && !m.squad.wall && !a.men.has(m) && mine.some((x) => m.x > x.x && m.x - x.x < 120)) { a.men.add(m); a.last = t }
      })
      for (; seen < battle.trial.attacks.length; seen++) { const g = battle.trial.attacks[seen].map((q) => (q.men.filter((m) => m.unit.grenade).length * 2 >= q.men.length ? 'A' : 'R')).sort().join(''); kinds[g] = (kinds[g] ?? 0) + 1 }
      if (t > 60) {
        n++
        for (const d of [1, -1]) {
          const s = d === 1 ? 'My' : 'His', men = w.soldiers.filter((m) => m.direction === d)
          const still = men.filter((m) => !m.squad.entering && !(m.squad.wall && m.inLine) && Math.abs(m.x - (was.get(m) ?? Infinity)) < 1)
          add('idle' + s, still.filter((m) => !m.target).length); add('open' + s, still.filter((m) => m.target).length); add('men' + s, men.length)
          let crowd = 0, lane = 0
          for (const l of LANES) { const xs = men.filter((m) => m.lane === l).map((m) => m.x).sort((a, b) => a - b); lane = Math.max(lane, xs.length); let j = 0; xs.forEach((x, i) => { while (x - xs[j] > 150) j++; crowd = Math.max(crowd, i - j + 1) }) }
          add('crowd' + s, crowd); add('lane' + s, lane)
          if (d === 1) add('front', still.filter((m) => { const [a, b] = w.walls.filter((x) => x.lane === m.lane).sort((p, q) => p.x - q.x); return b.holder?.direction === -1 && m.x > a.x && m.x < b.x }).length)
        }
      }
      was.clear(); for (const m of w.soldiers) was.set(m, m.x)
    },
    end(t: number) {
      for (const a of attack) if (a.men.size) sizes.push(a.men.size)
      const o: any = { small: small / Math.max(1, fullLooks), changes: changes.filter((x) => x > 60).length, late: changes.filter((x) => x > t - 120).length, allFull: all / Math.max(1, allN), over: over / Math.max(1, allN), attacksHis: sizes.length, bigHis: sizes.filter((x) => x >= 8).length, sizeHis: sizes.reduce((a, b) => a + b, 0), maxHis: Math.max(0, ...sizes), kinds, waves: battle.wavesSent, redirected: battle.trial.redirected, heldUp: battle.trial.heldUp }
      for (const k in sum) { o[k] = sum[k] / Math.max(1, n); o['x' + k] = worst[k] }
      return o
    },
  }
}
