// node sims/orders/why.ts <option> <seeds a-b>: what each enemy attack in a lane where the player holds a wall is made of, against the player without orders.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { createBattle, stepBattle } from '../../src/game/battle.ts'
import { seeded } from '../../src/game/testMap.ts'
import { createPlayer } from './players.ts'
import { setUp } from './options.ts'
const [a, b] = process.argv[3].split('-').map(Number), c: Record<string, number> = {}, S = 1 / 60
for (let s = a; s <= b; s++) {
  const { map, rules } = setUp(process.argv[2], testMap), bt = createBattle(map, seeded(s * 7919)), w = bt.world
  w.rules = rules
  const p = createPlayer(bt, { place: 'good', orders: 'none', cards: [0, 1, 2] }, seeded(s * 104729 + 5))
  const was = new Set<any>()
  for (let i = 0; i < 300 / S; i++) {
    const before = new Map(w.squads.map((q) => [q, q.wall ? 'wall' : q.queued ? 'waiting' : 'open']))
    p.step(S); stepBattle(bt, S); w.events = []
    for (const q of w.squads) if (q.direction === -1) { if (!q.ordered) { was.delete(q); continue } if (was.has(q)) continue; was.add(q)
      const mine = w.walls.some((x) => x.lane === q.lane && x.holder?.direction === 1)
      const h = w.walls.find((x) => x.lane === q.lane && x.x > 500)!.holder
      const k = `${mine ? 'at a wall of mine' : 'no wall of mine  '} from ${before.get(q)}, near wall ${!h ? 'empty' : h.direction === 1 ? 'mine' : h.crew ? 'his gun' : 'his men'}`; c[k] = (c[k] ?? 0) + 1 }
  }
}
for (const k of Object.keys(c).sort()) console.log(k, c[k])
