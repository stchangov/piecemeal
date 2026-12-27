// node sims/orders/run.ts <option> <player> <seeds from-to>: whole battles with a trial version of morale.
// Options are in options.ts, joined with +. Players: never, random, logic, spam0..2, good, noorders (good cards, no orders), randgood (random lanes, good orders), good-R, good-A, good-G (without a class), onlyR, onlyA, onlyG, swapR.. (that class's card brings rifles).
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { createBattle, stepBattle } from '../../src/game/battle.ts'
import { seeded } from '../../src/game/testMap.ts'
import { takeEvents, type World } from '../../src/game/world.ts'
import { isLaneFull, placesIn } from '../../src/game/orders.ts'
import { createPlayer, tune, type PlayerDef } from './players.ts'
import { setUp } from './options.ts'
const [,, option, who, seeds] = process.argv, [from, to] = seeds.split('-').map(Number)
const S = 1 / +(process.env.HZ ?? 60), LEN = +(process.env.LEN ?? 300)
if (process.env.TUNE) Object.assign(tune, JSON.parse(process.env.TUNE))
const all = [0, 1, 2]
const cardsOf = (n: string) => ({ R: 0, A: 1, G: 2 } as any)[n]
function playerDef(name: string): PlayerDef {
  if (name === 'never') return { place: 'random', orders: 'none', cards: all }
  if (name === 'random' || name === 'logic') return { place: 'random', orders: name, cards: all }
  if (name.startsWith('spam')) return { place: +name[4], orders: name.endsWith('g') ? 'good' : 'none', cards: all }
  if (name === 'good') return { place: 'good', orders: 'good', cards: all }
  if (name === 'save') return { place: 'save', orders: 'good', cards: all }
  if (name === 'noorders') return { place: 'good', orders: 'none', cards: all }
  if (name === 'randgood') return { place: 'random', orders: 'good', cards: all }
  if (name.startsWith('good-')) return { place: 'good', orders: 'good', cards: all.filter((c) => c !== cardsOf(name[5])) }
  if (name.startsWith('only')) return { place: 'good', orders: 'good', cards: [cardsOf(name[4])] }
  if (name.startsWith('swap')) return { place: 'good', orders: 'good', cards: all }
  throw new Error('No player ' + name)
}
const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / Math.max(1, a.length)
const rows: any[] = []
for (let s = from; s <= to; s++) {
  const { map, rules, morale } = setUp(option, testMap)
  if (who.startsWith('swap')) { const c = cardsOf(who[4]); (map as any).cards = map.cards.map((u: any, i: number) => (i === c ? { ...map.cards[0], cooldown: u.cooldown } : u)) }
  const b = createBattle(map, seeded(s * 7919)), w: World = b.world
  w.rules = rules
  const player = createPlayer(b, playerDef(who), seeded(s * 104729 + 5))
  const m: any = { 1: 100, '-1': 100 }, count = { lost: 0, killed: 0, outA: 0, outB: 0, throwsA: 0, throwsB: 0, takes: 0, takesBack: 0, zoneA: 0, zoneB: 0 }
  const owner = w.walls.map((x) => x.holder?.direction ?? 0) as number[]
  let end = LEN, winner = 0, i = 0, edgeMen = 0, hope = { a: 0, b: 0, n: 0 }, okA = 0, okB = 0, lastFlip = 0, sign = 0, swings = 0
  // What the lanes look like twice a second, for the player and the enemy: how many wait (0, 1, 2, 3 or more), lanes full, all full, squads wholly off the map, empty near walls.
  const q: any = { n: 0, waitA: [0, 0, 0, 0], waitB: [0, 0, 0, 0], maxA: 0, maxB: 0, hereA: 0, hereB: 0, fullA: 0, fullB: 0, allA: 0, allB: 0, offA: 0, offB: 0, nearA: 0, nearB: 0 }
  const wasOrdered = new Set<any>(), raids: any[] = []
  let change = 0, longest = 0
  const marks: any[] = [], arrived = new Set<any>()
  for (; i < LEN / S; i++) {
    player.step(S)
    stepBattle(b, S)
    const t = i * S
    for (const z of w.squads) {
      if (!z.ordered) { wasOrdered.delete(z); continue }
      if (wasOrdered.has(z)) continue
      wasOrdered.add(z)
      // An attack: orders in one lane, up to 8 seconds apart, while the other side holds a wall there.
      const targets = w.walls.filter((x) => x.lane === z.lane && x.holder?.direction === -z.direction)
      const raid = raids.findLast((r) => r.lane === z.lane && r.d === z.direction)
      if (raid && t - raid.last <= 8) { raid.last = t; raid.squads.add(z) }
      else if (targets.length > 0) raids.push({ lane: z.lane, d: z.direction, at: t, last: t, squads: new Set([z]), targets, won: false, gathered: !!z.leaving || w.walls.some((x) => x.lane === z.lane && x.holder?.direction === z.direction) })
    }
    for (const e of takeEvents(w)) {
      if (e.type === 'died') { const d = e.soldier.direction; m[d] -= e.soldier.unit.weapon.team ? morale.man * 2.5 : morale.man; d === 1 ? count.lost++ : count.killed++ }
      if (e.type === 'left') { m[-e.squad.direction] -= morale.out * e.squad.men.reduce((n, x) => n + (x.unit.weapon.team ? 2.5 : 1), 0); e.squad.direction === 1 ? count.outA++ : count.outB++ }
      if (e.type === 'blast') e.soldier.direction === 1 ? count.throwsA++ : count.throwsB++
    }
    if (process.env.VIEW && i % Math.round(+process.env.VIEW / S) === 0) {
      console.log('--', t.toFixed(0), 'morale', m[1].toFixed(0), m[-1].toFixed(0), 'sent', player.stats.sent)
      for (const l of all) console.log(l, w.squads.filter((q) => q.lane === l).sort((a, b) => a.men[0].x - b.men[0].x).map((q) => `${q.direction === 1 ? '>' : '<'}${q.crew ? 'G' : q.men[0].unit.grenade ? 'A' : 'R'}${q.men.length}@${q.men[0].x.toFixed(0)}${q.wall ? '#' : ''}${q.ordered ? '!' : ''}${q.settled && !q.wall ? 'w' : ''}${q.suppression.ducks ? 'd' : ''}`).join('  '))
    }
    if (i % Math.round(0.5 / S) === 0) {
      w.walls.forEach((x, k) => {
        const now = x.holder?.direction ?? 0
        if (now && now !== owner[k]) { for (const r of raids) if (r.targets.includes(x) && r.d === now && t - r.last <= 45) r.won = true; if (owner[k]) { longest = Math.max(longest, t - change); change = t }; if (owner[k] && t > 60) now === 1 ? count.takes++ : count.takesBack++; owner[k] = now }
      })
      q.n++
      for (const [d, k] of [[1, 'A'], [-1, 'B']] as const) {
        let full = 0
        for (const l of all) {
          const { squads } = placesIn(w, l, d), waiting = squads.filter((z) => !z.wall && !z.ordered && (z.queued || z.settled)).length
          q['wait' + k][Math.min(3, waiting)]++; q['max' + k] = Math.max(q['max' + k], waiting); q['here' + k] += squads.length
          if (isLaneFull(w, l, d)) full++
          if (w.walls.filter((x) => x.lane === l).sort((a, b) => (a.x - b.x) * d)[0].holder?.direction === d) q['near' + k]++
        }
        q['full' + k] += full; if (full === 3) q['all' + k]++
        q['off' + k] += w.squads.filter((z) => z.direction === d && z.men.every((m) => m.x < -30 || m.x > map.width + 30)).length
      }
      const heldNow = (d: number) => w.walls.filter((x) => x.holder?.direction === d).length
      if (heldNow(1) >= 2) okA = t
      if (heldNow(-1) >= 2) okB = t
      // Where squads stay on the map at the far end, each counts once when it gets there.
      if (!w.rules.breaksThrough) for (const q of w.squads) if (!arrived.has(q) && q.men[0].x * q.direction >= (q.direction === 1 ? map.player.stop : -map.enemy.stop) - 1) { arrived.add(q); m[-q.direction] -= morale.out * q.men.reduce((n, x) => n + (x.unit.weapon.team ? 2.5 : 1), 0); q.direction === 1 ? count.outA++ : count.outB++ }
      const held = (d: number) => w.walls.filter((x) => x.holder?.direction === d).length
      // The walls nearest the other side's edge.
      for (const d of [1, -1]) { const n = all.filter((l) => w.walls.filter((x) => x.lane === l).sort((a, b) => (b.x - a.x) * d)[0].holder?.direction === d).length; m[-d] -= [0, 0.5, 1.25, 2.5][n] * morale.zone * 0.5; d === 1 ? count.zoneA += n / 2 : count.zoneB += n / 2 }
      m[held(1) > held(-1) ? -1 : 1] -= Math.abs(held(1) - held(-1)) * morale.wall * 0.5
      if (t > 60) {
        hope.n++
        const past = (d: number) => w.soldiers.some((x) => x.direction === d && x.x * d > 480 * d)
        void past
        if (held(1) === 0) hope.a++
        if (held(-1) === 0) hope.b++
        edgeMen += w.soldiers.filter((x) => x.direction === 1 && x.x > w.map.lanes[x.lane].walls[1] + 40).length
      }
      const lead = m[1] - m[-1]
      if (Math.abs(lead) > 3 && Math.sign(lead) !== sign) { if (sign) swings++; sign = Math.sign(lead); lastFlip = t }
    }
    if ((i + 1) % Math.round(60 / S) === 0) marks.push({ men: [1, -1].map((d) => w.soldiers.filter((x) => x.direction === d).length), walls: [1, -1].map((d) => w.walls.filter((x) => x.holder?.direction === d).length), front: Math.round(mean(all.map((l) => Math.max(0, ...w.soldiers.filter((x) => x.lane === l && x.direction === 1).map(({ x }) => x))))), lost: [count.lost, count.killed], m: [Math.round(m[1]), Math.round(m[-1])], edge: w.soldiers.filter((x) => x.direction === 1 && x.x > w.map.lanes[x.lane].walls[1] + 40).length })
    if (!process.env.NOEND && (m[1] <= 0 || m[-1] <= 0)) { end = t; winner = m[1] <= 0 && m[-1] <= 0 ? 0 : m[1] <= 0 ? -1 : 1; break }
  }
  if (!winner && end === LEN) winner = Math.sign(Math.round(m[1] - m[-1]))
  longest = Math.max(longest, end - change)
  const raidOf = (d: number) => { const r = raids.filter((r) => r.d === d && r.gathered); return { open: raids.filter((r) => r.d === d).length - r.length, openWon: raids.filter((r) => r.d === d && !r.gathered && r.won).length, n: r.length, size: r.reduce((n, r) => n + r.squads.size, 0), won: r.filter((r) => r.won).length, one: r.filter((r) => r.squads.size === 1).length } }
  rows.push({ longest: Math.round(longest), q, raidA: raidOf(1), raidB: raidOf(-1), heldBack: Math.round(b.heldBack), waves: b.wavesSent, refused: player.stats.refused, noLane: player.stats.noLane, looks: player.stats.looks, cardWait: mean(player.stats.waits), s, winner, end: Math.round(end), m1: Math.round(m[1]), m2: Math.round(m[-1]), ...count, sent: player.stats.sent, used: player.stats.used, hopeA: hope.a / Math.max(1, hope.n), hopeB: hope.b / Math.max(1, hope.n), edgeMen: edgeMen / Math.max(1, hope.n), swings, decided: Math.round(Math.min(okA, okB) >= end - 15 ? end : Math.min(okA, okB)), open: +(Math.min(okA, okB) >= end - 15), lastFlip: Math.round(lastFlip), marks })
}
if (process.env.RAW) for (const r of rows) console.log(JSON.stringify(r))
else console.log(JSON.stringify(summary(rows)))
function summary(rs: any[]) {
  const o: any = { option, who, n: rs.length, win: rs.filter((r) => r.winner === 1).length, draw: rs.filter((r) => !r.winner).length }
  for (const k of ['end', 'm1', 'm2', 'lost', 'killed', 'outA', 'outB', 'throwsA', 'throwsB', 'takes', 'takesBack', 'zoneA', 'zoneB', 'sent', 'used', 'hopeA', 'hopeB', 'edgeMen', 'swings', 'lastFlip']) o[k] = Math.round(mean(rs.map((r) => r[k])) * 100) / 100
  if (process.env.MARKS) o.marks = [0, 1, 2, 3, 4].map((k) => { const at = rs.map((r) => r.marks[k]).filter(Boolean); return at.length ? { n: at.length, men: [0, 1].map((j) => Math.round(mean(at.map((a) => a.men[j])))), walls: [0, 1].map((j) => +mean(at.map((a) => a.walls[j])).toFixed(1)), front: Math.round(mean(at.map((a) => a.front))), edge: Math.round(mean(at.map((a) => a.edge))), lost: [0, 1].map((j) => Math.round(mean(at.map((a) => a.lost[j])))), m: [0, 1].map((j) => Math.round(mean(at.map((a) => a.m[j])))) } : 0 })
  return o
}
