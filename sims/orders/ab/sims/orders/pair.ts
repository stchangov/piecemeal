// node sims/orders/pair.ts <lanes> <fights per lane and direction> [first seed]: one attack on a wall, everybody already in place.
// MINE (comma list): the first part holds the wall, after + waits behind it. "R+A": the one that waits goes at once, the other a second later. A gun stays ("G+A"), "G!+A" goes too. "A@": it goes when the gun on the wall opposite starts to reload.
// FOES: what holds the wall, and after + what waits behind it. See scene.ts. RULES: rules laid over the real ones.
// Won = every defender is dead before every man who was sent is (150 s at most).
import { orderAdvance, canOrder } from '../../src/game/orders.ts'
import { stepWorld, type Direction, type Soldier } from '../../src/game/world.ts'
import { behind, hold, makeWorld, S } from './scene.ts'
const [,, ls, count, from = '1'] = process.argv, lanes = ls.split(',').map(Number), N = +count, rules = process.env.RULES ? JSON.parse(process.env.RULES) : {}
const live = (m: Soldier) => m.health > 0
for (const foe of (process.env.FOES ?? 'R,R+R,G,A').split(',')) for (const mine of (process.env.MINE ?? 'A+A,R+A,A+R,R+R,G+A,G!+A,A,R').split(',')) {
  let won = 0, lost = 0, killed = 0; const each: number[] = []
  for (const lane of lanes) {
    let here = 0
    for (const d of (process.env.WAYS ?? '1,-1').split(',').map(Number) as Direction[]) for (let s = +from; s < +from + N; s++) {
      const w = makeWorld(s * 7919 + 31 * lane, rules), put = (what: string, d: Direction) => { const [on, back] = what.split('+'), a = hold(w, on, lane, d); return back ? [...a, behind(w, back, lane, d)] : a }
      const late = mine.includes('@'), foes = put(foe, -d as Direction), my = put(mine.replace('@', '').replace('!', ''), d), gun = foes.find((q) => q.crew)
      const goes = my.filter((q) => !q.crew || mine.includes('!')), sent = goes.flatMap((q) => q.men), his = foes.flatMap((q) => q.men), todo = [...goes].reverse()
      let last = -9, t = 0
      for (; t < 150; t += S) {
        stepWorld(w, S); w.events.length = 0
        while (todo.length && todo[0].men.length === 0) todo.shift()
        const may = !late || last > 0 || !gun?.men.length || gun.crew!.gunner.reload !== undefined
        if (todo.length && may && t >= last + 1 && canOrder(w, todo[0]) && orderAdvance(w, todo[0])) { todo.shift(); last = t }
        if (!his.some(live) || !sent.some(live)) break
      }
      lost += sent.length - sent.filter(live).length; killed += his.length - his.filter(live).length
      if (!his.some(live)) { won++; here++ }
    }
    each.push(here)
  }
  const n = N * lanes.length * (process.env.WAYS ?? '1,-1').split(',').length, p = won / n
  console.log(JSON.stringify({ foe, mine, n, won: +(p * 100).toFixed(1), pm: +(196 * Math.sqrt(p * (1 - p) / n)).toFixed(1), lanes: each.map((x) => Math.round(x / n * lanes.length * 100)), lost: +(lost / n).toFixed(1), killed: +(killed / n).toFixed(1) }))
}
