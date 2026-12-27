// node sims/cover/battles.ts <never|spam|logic> <seeds from-to>: the same 5 minute battles as ../assault/plans.ts with all three cards.
// random: any squad is sent at random moments, about every 4 seconds. With BOTH=1 also the enemy's.
// Per battle: lost and killed men. lost60 and killed60 are the same in the first minute, gunGone when the enemy's first gun was dead (all summed over the battles), lostA assault troops lost.
// inside = pairs of standing squads of one side closer than 13. WHY=1 says which.
// HOLDS=1 has the enemy start with a gun in every lane.
// GUNS=3 makes every third enemy squad a machine gun team, as planned for later.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { applyOption } from '../assault/options.ts'
import { createBattle, deploy, stepBattle } from '../../src/game/battle.ts'
import { canOrder, orderAdvance, squadsToSend } from '../../src/game/orders.ts'
import { seeded } from '../../src/game/testMap.ts'
import { takeEvents, type Squad } from '../../src/game/world.ts'
import { assaultTrooper, enemyMachineGunner } from '../../src/data/ww2/units.ts'
const [,, mode, seeds] = process.argv, [from, to] = seeds.split('-').map(Number), S = 1 / 60
const { OPT = 'now' } = process.env, rules = applyOption(OPT), LEN = +(process.env.LEN ?? 300)
if (process.env.HOLDS) (testMap as any).enemyHolds = [0, 1, 2].map((lane) => ({ unit: enemyMachineGunner, lane }))
const total: any = {}, rifles = testMap.waves.pile[0]
const cards = (process.env.CARDS ?? '0,1,2').split(',').map(Number), LANE = +(process.env.LANE ?? 1)
for (let s = from; s <= to; s++) {
  const r = seeded(s * 7919), pick = seeded(s * 104729 + 5), b = createBattle(testMap, r), w = b.world, waited = new Map<any, number>()
  const o: any = { lost: 0, killed: 0, lost60: 0, killed60: 0, gunGone: 0, lostA: 0, inside: 0, sent: 0, far: 0 }
  w.rules = rules
  const seen = new Set<string>()
  const waves = testMap.waves as any, usual = rifles; let was = b.untilWave, sentIn = 0
  for (let i = 0; i < LEN * 60; i++) {
    if (process.env.GUNS) { waves.pile = [sentIn % +process.env.GUNS === +process.env.GUNS - 1 ? enemyMachineGunner : usual]; if (b.untilWave > was) sentIn++; was = b.untilWave }
    for (const c of cards) deploy(b, b.cards[c], mode === 'spam' ? LANE : b.cards[c].wait <= 0 ? Math.floor(pick() * 3) : 0)
    if (mode === 'logic') { const q = squadsToSend(w, 1)
      for (const k of waited.keys()) if (!q.includes(k)) waited.delete(k)
      for (const k of q) { const t = (waited.get(k) ?? 0) + S; waited.set(k, t); if (t >= 2 && orderAdvance(w, k)) o.sent++ } }
    if (mode === 'random') { const ready = w.squads.filter((q) => (q.direction === 1 || process.env.BOTH) && canOrder(w, q)); if (ready.length && pick() < S / 4) { orderAdvance(w, ready[Math.floor(pick() * ready.length)]); o.sent++ } }
    stepBattle(b, S)
    for (const q of w.squads) {
      if (q.direction === 1 && q.wall?.x === testMap.lanes[q.lane].walls[1]) o.far += S
    }
    for (const e of takeEvents(w)) if (e.type === 'died') { const q = e.soldier.squad; if (e.soldier.unit === assaultTrooper) o.lostA++; if (q.direction === 1) o.lost++; else o.killed++; if (i < 3600) o[q.direction === 1 ? 'lost60' : 'killed60']++; if (e.soldier.unit === enemyMachineGunner && !w.soldiers.some((m) => m.unit === enemyMachineGunner)) o.gunGone ||= i / 60 }
    if (i % 20 === 0) w.squads.forEach((q, k) => { for (const p of w.squads.slice(k + 1)) {
      if (p.lane !== q.lane || p.direction !== q.direction || !((q.halted || q.settled) && (p.halted || p.settled)) || q.entering || p.entering) continue
      if (Math.min(...q.men.flatMap((m) => p.men.map((n) => Math.abs(m.x - n.x)))) > w.rules.gap - 1) continue
      const id = q.men[0].id + ':' + p.men[0].id; if (!seen.has(id)) { seen.add(id); o.inside++; if (process.env.WHY) console.log('INSIDE', s, (i * S).toFixed(1), id, q.men.map((m) => m.x.toFixed(0)).join(','), '|', p.men.map((m) => m.x.toFixed(0)).join(','), '') } } })
  }
  for (const k in o) total[k] = (total[k] ?? 0) + o[k]
}
for (const k of ['far', 'gunGone']) total[k] = Math.round(total[k])
console.log(JSON.stringify({ OPT, mode, seeds, ...total }))
