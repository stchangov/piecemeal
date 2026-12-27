// node sims/orders/grid.ts <A or B> <fights per lane> [first seed]: single fights, plan by situation. I go right. RULES: more rules.
// net = killed - lost + 5 if his wall is mine after 60 s - 5 if mine is his. Prints the mean and its 95 percent range.
// Both sides get another rifle squad from the edge at 25 s, as in a battle. It gets no order. Who runs off the map at his edge is not lost.
// WHEN: rifles on my wall, an assault squad comes in from the edge at 0 s (in place after about 9 s). now, two, moment as in players.ts. stay: nobody gets an order.
// WHOM: both in place at 0 s and sent at once: first the one behind, then the one on the wall. A gun stays.
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { frontOf } from '../../src/game/walls.ts'
import { addSquad, stepWorld, takeEvents, type Squad } from '../../src/game/world.ts'
import { behind, hold, makeWorld, S, U } from './scene.ts'
import { isGoodMoment } from './players.ts'
const [,, version, count, from = '1'] = process.argv, N = +count
const rules = { ...(version === 'B' ? { attackNeedsOrder: false } : {}), ...(process.env.RULES ? JSON.parse(process.env.RULES) : {}) }
const places = ['gun', 'reload', 'rifles', 'rifles+1', 'few', 'attack']
const plans = (process.env.PLANS ?? 'now,two,moment,stay,RR,AA,RA,GA').split(',')
for (const place of (process.env.PLACES ?? places.join(',')).split(',')) for (const plan of plans) {
  const nets: number[] = []; let took = 0, lostAll = 0, killedAll = 0
  for (const lane of [0, 1, 2]) for (let s = +from; s < +from + N; s++) {
    const w = makeWorld(s * 7919 + 31 * lane, rules), isPair = /[A-Z]{2}/.test(plan)
    const foes = hold(w, place === 'gun' || place === 'reload' ? 'G' : place === 'few' ? 'R2' : 'R', lane, -1), comes: Squad[] = []
    if (place === 'reload') Object.assign(foes[0].crew!.gunner, { reload: 0, rounds: 0 })
    if (place === 'rifles+1' || (place === 'attack' && version !== 'B')) foes.push(behind(w, place === 'attack' ? 'A' : 'R', lane, -1))
    if (place === 'attack' && version === 'B') for (const c of 'RAR') { const q = addSquad(w, U[c], lane, -1); q.ordered = true; comes.push(q) }
    const shares = rules.sharesWalls && plan === 'GA'
    const mine = isPair ? [...hold(w, shares ? 'G3A' : plan[0], lane, 1), behind(w, shares ? 'A2' : plan[1], lane, 1)] : [...hold(w, 'R', lane, 1), addSquad(w, U.A, lane, 1)]
    const near = w.walls.filter((x) => x.lane === lane)[0], far = w.walls.filter((x) => x.lane === lane)[1]
    let lost = 0, killed = 0, more = false, last = -9, go = false
    for (let t = 0; t < 60; t += S) {
      stepWorld(w, S)
      for (const e of takeEvents(w)) if (e.type === 'died') e.soldier.direction === 1 ? lost++ : killed++
      if (!more && t >= 25) { more = true; addSquad(w, U.R, lane, 1); addSquad(w, U.R, lane, -1) }
      if (place === 'attack' && version !== 'B' && t > 5) for (const q of [...foes].reverse()) if (!q.ordered && q.men.length && t < 20 && (q !== foes[0] || foes[1].ordered || !foes[1].men.length)) orderAdvance(w, q)
      if (t < last + 1 || t < 0.5) continue
      const alive = mine.filter((q) => q.men.length > 0 && !q.crew && !q.ordered && w.squads.includes(q))
      const isThere = (q: Squad) => (q.wall === near ? q.settled : q.queued || (version === 'B' && frontOf(q) > near.x - 100 && frontOf(q) < near.x + 60))
      const can = alive.filter((q) => (!q.wall || q.wall === near) && canOrder(w, q)).sort((a, b) => Number(!!a.wall) - Number(!!b.wall))
      const waits = alive.some((q) => !q.wall && frontOf(q) < near.x)
      if (plan === 'stay') continue
      if (plan === 'two' && !go) go = alive.length < 2 || (alive.length > 1 && alive.every(isThere))
      if (plan === 'moment') go = isGoodMoment(w, lane)
      if (plan === 'now' || isPair || go) {
        // Who waits goes before the one on the wall, and he only once the other has started over it.
        const q = can.find((one) => !one.wall || plan === 'now' || !waits || version === 'B')
        if (q && orderAdvance(w, q)) last = t
      }
    }
    lostAll += lost; killedAll += killed; if (far.holder?.direction === 1) took++
    nets.push(killed - lost + (far.holder?.direction === 1 ? 5 : 0) - (near.holder?.direction === -1 ? 5 : 0))
  }
  const n = nets.length, m = nets.reduce((a, b) => a + b, 0) / n, pm = 1.96 * Math.sqrt(nets.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) / n)
  console.log(JSON.stringify({ version, place, plan, n, net: +m.toFixed(1), pm: +pm.toFixed(1), took: Math.round(took / n * 100), lost: +(lostAll / n).toFixed(1), killed: +(killedAll / n).toFixed(1) }))
}
