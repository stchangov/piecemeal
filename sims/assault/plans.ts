// CARDS=0,1 node sims/plans.ts <never|spam|logic> <seeds from-to>: battles of 5 minutes on the real map. Cards: 0 rifles, 1 assault, 2 machine gun.
// SWAP=1 puts a second rifle squad on the assault card, with the assault card's wait, to see what the unit itself adds.
// LANE=1 is the lane that spam uses. OPT as in assault.ts. ENEMY=3 makes every third enemy squad an assault squad. KIND=charge: logic, but only assault squads are ever sent off a wall.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, rifleman } from '../../src/data/ww2/units.ts'
import { applyOption } from './options.ts'
import { createBattle, deploy, stepBattle } from '../../src/game/battle.ts'
import { orderAdvance, squadsToSend } from '../../src/game/orders.ts'
import { seeded } from '../../src/game/testMap.ts'
import { takeEvents } from '../../src/game/world.ts'
const [,, mode, seeds] = process.argv, [from, to] = seeds.split('-').map(Number), S = 1 / 60
const { OPT = 'now', ENEMY } = process.env, rules = applyOption(OPT); if (process.env.SWAP) Object.assign(assaultTrooper, rifleman, { cooldown: assaultTrooper.cooldown })
const foes = { ...assaultTrooper, id: 'enemy-assault' }, waves = testMap.waves, usual = waves.pile
const cards = (process.env.CARDS ?? '0').split(',').map(Number), LANE = +(process.env.LANE ?? 1)
for (let s = from; s <= to; s++) {
  const r = seeded(s * 7919), pick = seeded(s * 104729 + 5), b = createBattle(testMap, r), w = b.world, waited = new Map<any, number>(), passed = new Set()
  const o = { mine: 0, theirs: 0, secs: 0, used: 0, sent: 0, past: 0, reach: 0, far: 0, gunAt: 300 }, lostBy: any = {}, killsBy: any = {}
  const last = new Map<any, any>(); w.rules = rules; let sentIn = 0, was = b.untilWave
  for (let i = 0; i < 300 * 60; i++) {
    for (const c of cards) { const card = b.cards[c]; if (card.wait <= 0 && deploy(b, card, mode === 'spam' ? LANE : Math.floor(pick() * 3))) { o.used++; o.secs += card.unit.cooldown } }
    if (mode === 'logic') { const q = squadsToSend(w, 1).filter((k) => process.env.KIND !== 'charge' || k.men[0].unit === assaultTrooper)
      for (const k of waited.keys()) if (!q.includes(k)) waited.delete(k)
      for (const k of q) { const t = (waited.get(k) ?? 0) + S; waited.set(k, t); if (t >= 2 && orderAdvance(w, k)) o.sent++ } }
    if (ENEMY) waves.pile = sentIn % +ENEMY === +ENEMY - 1 ? [foes] : usual
    was = b.untilWave; stepBattle(b, S); if (b.untilWave > was) sentIn++
    for (const e of takeEvents(w)) {
      if (e.type === 'shot' && e.hit) last.set(e.target, e.soldier.unit.id)
      if (e.type === 'died') {  const id = e.soldier.unit.id; if (e.soldier.direction === 1) { o.mine++; lostBy[id] = (lostBy[id] ?? 0) + 1 } else { o.theirs++; const k = last.get(e.soldier); killsBy[k] = (killsBy[k] ?? 0) + 1; if (id === 'enemy-machine-gunner' && !w.soldiers.some((m) => m.unit.id === id)) o.gunAt = Math.round(i / 60) } }
    }
    if (i % 60 === 0) for (const q of w.squads) { const x = q.men[0].x, ws = testMap.lanes[q.lane].walls
      if (q.direction === -1 && x < ws[0]) passed.add(q)
      if (q.direction === 1 && q.wall?.x === ws[1]) o.far++ // seconds of holding an enemy wall, summed over lanes
      if (q.direction === 1 && x > 780) o.reach = 1 }
  }
  o.past = passed.size
  console.log(JSON.stringify({ cards: cards.map((c) => 'RAG'[c]).join(''), mode: mode + (mode === 'spam' ? LANE : '') + (process.env.KIND ?? ''), try: OPT + (ENEMY ? ' enemy' + ENEMY : '') + (process.env.SWAP ? 'swap' : ''), s, ...o, lostBy, killsBy }))
}
