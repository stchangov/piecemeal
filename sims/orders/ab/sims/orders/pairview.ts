// node sims/orders/pair.ts <lanes> <fights per lane> [first seed]: one attack by the pair at my wall on what stands at his, everybody already in place.
// Mine: the first letter holds the wall, the second waits behind it. The one that waits goes at once, the other a second later (GA: the gun stays, G!A: it goes too). A single letter goes alone.
// Won = every defender is dead before every man who was sent is (150 s at most). A waiting enemy squad gets no orders but takes the wall if it is free.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { squadRules } from '../../src/data/rules.ts'
import { assaultTrooper as A, enemyAssaultTrooper as EA, enemyMachineGunner as EG, enemyRifleman as ER, machineGunner as G, rifleman as R } from '../../src/data/ww2/units.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { lineSpan, slotFor } from '../../src/game/line.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { addSquad, createWorld, stepWorld, type Squad } from '../../src/game/world.ts'
const U: any = { R, A, G }, E: any = { R: ER, A: EA, G: EG }, S = 1 / 60
const [,, ls, count, from = '1'] = process.argv, lanes = ls.split(',').map(Number), N = +count
const fixed = process.env.RULES ? JSON.parse(process.env.RULES) : {}, patch = process.env.ASSAULT ? JSON.parse(process.env.ASSAULT) : undefined
void patch
for (const foe of (process.env.FOES ?? 'R,RR,G,A').split(',')) for (const mine of (process.env.MINE ?? 'AA,RA,AR,RR,GA,G!A,A,R').split(',')) {
  let won = 0, lost = 0, killed = 0; const each: number[] = []
  for (const lane of lanes) {
    let here = 0
    for (let s = +from; s < +from + N; s++) {
      const w = createWorld({ ...testMap, enemyHolds: [] }, seeded(s * 7919 + 31 * lane), { ...squadRules, ...fixed })
      const put = (units: any[], d: 1 | -1) => {
        const first = garrison(w, units[0], lane, d), all = [first]
        if (first.crew) { first.crew.loaded = 1 }
        for (const unit of units.slice(1)) {
          const q = addSquad(w, unit, lane, d), spot = Math.min(lineSpan(first.wall!, d).rear, ...first.men.map((m) => slotFor(w, first.wall!, m))) - w.rules.gap
          q.entering = false; q.men.forEach((m, i) => Object.assign(m, { x: (spot - i * w.rules.gap) * d, speed: 0, jogs: false, state: 'standing' })); all.push(q)
        }
        return all
      }
      const letters = mine.replace('!', ''), my = put([...letters].map((c) => U[c]), 1), his = put([...foe].map((c) => E[c]), -1)
      const goes = my.filter((q) => !q.crew || mine.includes('!')), sentMen = goes.flatMap((q) => q.men), foes = his.flatMap((q) => q.men)
      const todo: Squad[] = [...goes].reverse(); let last = -9, t = 0
      for (; t < 150; t += S) {
        stepWorld(w, S); w.events.length = 0
        if (todo.length && t >= last + 1 && canOrder(w, todo[0]) && orderAdvance(w, todo[0])) { todo.shift(); last = t }
        while (todo.length && todo[0].men.length === 0) todo.shift()
        if (process.env.VIEW && Math.round(t*60)%120===0) console.log(t.toFixed(0), w.squads.map((q)=>`${q.direction>0?">":"<"}${q.crew?"G":q.men[0].unit.grenade?"A":"R"}${q.men.length}@${q.men[0].x.toFixed(0)}${q.wall?"#":""}${q.ordered?"!":""}${q.settled?"s":""}${q.suppression.level.toFixed(1)}`).join(" ")); const live = (m: any) => m.health > 0
        if (!foes.some(live) || !sentMen.some(live)) break
      }
      const alive = sentMen.filter((m) => m.health > 0).length, left = foes.filter((m) => m.health > 0).length
      lost += sentMen.length - alive; killed += foes.length - left; if (left === 0) { won++; here++ }
    }
    each.push(Math.round(here / N * 100))
  }
  const n = N * lanes.length, p = won / n
  console.log(JSON.stringify({ foe, mine, n, won: +(p * 100).toFixed(1), pm: +(196 * Math.sqrt(p * (1 - p) / n)).toFixed(1), lanes: each, lost: +(lost / n).toFixed(1), killed: +(killed / n).toFixed(1) }))
}
