// node sims/orders/follow.ts <option> <seeds>: what becomes of the squad on the wall that should go along with an attack.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { createBattle, stepBattle } from '../../src/game/battle.ts'
import { isPast } from '../../src/game/orders.ts'
import { seeded } from '../../src/game/testMap.ts'
import { createPlayer } from './players.ts'
import { setUp } from './options.ts'
const [a, b] = process.argv[3].split('-').map(Number), c: Record<string, number> = {}, S = 1 / 60, delays: number[] = []
for (let s = a; s <= b; s++) {
  const { map, rules } = setUp(process.argv[2], testMap), bt = createBattle(map, seeded(s * 7919)), w = bt.world
  w.rules = rules
  const p = createPlayer(bt, { place: 'good', orders: 'none', cards: [0, 1, 2] }, seeded(s * 104729 + 5)), at = new Map<any, any>()
  for (let i = 0; i < 300 / S; i++) {
    p.step(S); stepBattle(bt, S); w.events = []
    for (const [q, f] of bt.following) if (!at.has(q)) at.set(q, { i, ...f, n: q.men.length, past: 0 })
    for (const [q, f] of at) { if (!f.past && f.leaders.some((l: any) => w.squads.includes(l) && isPast(w, l, f.wall))) f.past = i
      if (bt.following.has(q)) continue
      at.delete(q)
      const k = !w.squads.includes(q) ? 'dead' : q.ordered ? 'went' : 'leaders gone, past: ' + !!f.past + ' wall squad ' + f.n + ' -> ' + q.men.length
      if (k === 'went') delays.push((i - f.i) * S); c[k] = (c[k] ?? 0) + 1 }
  }
}
console.log(process.argv[2], c, delays.map((x) => x.toFixed(1)).join(' '))
