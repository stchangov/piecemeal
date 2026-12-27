// node sims/orders/attack.ts <lanes> <fights>: one attack from behind my wall on his. Who takes part and when they go is in the list. Men lost, killed, and how often his wall is mine after 45 seconds.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { squadRules } from '../../src/data/rules.ts'
import { assaultTrooper as A, enemyMachineGunner as EG, enemyRifleman as ER, machineGunner as G, rifleman as R } from '../../src/data/ww2/units.ts'
import { garrison } from '../../src/game/garrison.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { seeded } from '../../src/game/testMap.ts'
import { addSquad, createWorld, stepWorld } from '../../src/game/world.ts'
const U: any = { R, A, G }, E: any = { R: ER, G: EG }, S = 1 / 30
const lanes = process.argv[2].split(',').map(Number), n = +process.argv[3]
const cases: [string, string, string, string][] = []
for (const foe of ['R', 'G', 'RR', 'GR', 'RRR', 'GRR']) for (const mine of ['R', 'G']) for (const go of ['R', 'A', 'RA', 'RRA']) for (const when of mine === 'G' ? ['now', 'supp'] : ['now']) cases.push([mine, go, foe, when])
const [part, parts] = (process.env.PART ?? '0/1').split('/').map(Number)
cases.forEach(([mine, go, foe, when], k) => {
  if (k % parts !== part) return
  const cells = lanes.map((lane) => {
    let lost = 0, killed = 0, took = 0
    for (let s = 1; s <= n; s++) {
      const w = createWorld({ ...testMap, enemyHolds: [] }, seeded(s * 7919 + k), { ...squadRules, attackNeedsOrder: true } as any)
      const wall = garrison(w, U[mine], lane, 1); garrison(w, E[foe[0]], lane, -1)
      const mineGo = [...go].map((c) => addSquad(w, U[c], lane, 1)); [...foe.slice(1)].forEach((c) => addSquad(w, E[c], lane, -1))
      let t = 0, start = 0, m0 = 0, f0 = 0, next = 0, last = 0
      for (; !start || t < start + 45; t += S) {
        stepWorld(w, S)
        const ready = mineGo.every((q) => q.settled || q.men.length === 0) || t > 25
        const foeWall = w.walls.filter((x) => x.lane === lane)[1].holder
        if (!start && ready && t > 12 && (when === 'now' || !foeWall || foeWall.suppression.level > 0.6 || t > 40)) { start = t; m0 = w.soldiers.filter((m) => m.direction === 1).length; f0 = w.soldiers.length - m0 }
        if (start && next < mineGo.length && t > last + 0.7) { const q = mineGo[next]; if (q.men.length === 0 || (canOrder(w, q) && orderAdvance(w, q))) { next++; last = t } }
        void wall
      }
      const m1 = w.soldiers.filter((m) => m.direction === 1).length, f1 = w.soldiers.length - m1
      lost += m0 - m1; killed += f0 - f1; if (w.walls.filter((x) => x.lane === lane)[1].holder?.direction === 1) took++
    }
    return `${(lost / n).toFixed(1).padStart(5)} /${(killed / n).toFixed(1).padStart(5)} ${String(Math.round(took / n * 100)).padStart(3)}%`
  })
  console.log(`${mine} on wall, ${go.padEnd(3)} goes at ${foe.padEnd(3)} ${when.padEnd(4)}`, cells.join('   '))
})
