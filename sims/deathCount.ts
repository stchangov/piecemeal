// node sims/deathCount.ts <never|random|spam> <seeds from-to>: how often each death comes up in battles of 5 minutes, and whether anyone falls into a wall
import * as deaths from '../src/data/deaths.ts'
import { testMap } from '../src/data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../src/game/battle.ts'
import { STEP } from '../src/game/clock.ts'
import { canOrder, orderAdvance } from '../src/game/orders.ts'
import { seeded } from '../src/game/testMap.ts'
import { createSoldierView } from '../src/render/soldiers.ts'
const [, , mode, seeds] = process.argv, [from, to] = seeds.split('-').map(Number)
const nameOf = new Map(Object.entries(deaths).filter(([k]) => k.endsWith('Death')).map(([k, d]) => [d, k]))
const T: Record<string, number> = { all: 0, intoWall: 0 }
for (let seed = from; seed <= to; seed++) {
  const r = seeded(seed * 7919), b = createBattle(testMap, r), w = b.world, view = createSoldierView(), seen = new Set<any>()
  Math.random = seeded(seed * 31 + 7)
  for (let i = 0; i < 300 * 60; i++) {
    deploy(b, b.cards[0], mode === 'spam' ? 1 : Math.floor(r() * 3))
    if (mode === 'random') { const q = w.squads.filter((s) => s.direction === 1 && canOrder(w, s)); if (q.length && r() < STEP / 8) orderAdvance(w, q[Math.floor(r() * q.length)]) }
    stepBattle(b, STEP); view.step(w, STEP)
    for (const { soldier: m, death } of view.bodies()) {
      if (seen.has(m)) continue
      seen.add(m); T.all++
      const name = nameOf.get(death)!; T[name] = (T[name] ?? 0) + 1
      if (death.needsRoom && w.walls.some((q) => q.lane === m.lane && (q.x - m.x) * m.direction > 0 && (q.x - m.x) * m.direction < 40)) T.intoWall++
    }
  }
}
console.log(mode, seeds, JSON.stringify(T))
