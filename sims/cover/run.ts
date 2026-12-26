// node sims/cover/run.ts <scenes> <attackers R,A,G> <lanes> <fights per lane>: one squad against a machine gun. OPT picks options from ../assault/options.ts.
// The attackers go left. A loaded gun is on the left wall of their lane, unless it says something else.
//   wall      sent straight off their own wall at the loaded gun
//   reloadN   the same, N seconds after its reload starts
//   smart     sent off their wall when the gun starts its first reload after firing at them there, one second after the player could click
//   edgeGo    from the edge of the map under an order, their own wall taken away. edge: the same without an order, so they stop to shoot
//   two       two squads of the class: one sent off the wall, the second comes from 5 seconds behind it, also under an order
//   past      a rifle squad holds their wall and fires, they climb past it
//   flank     like wall, with a rifle squad of theirs on its wall in the next lane
//   free      from the edge to their own free wall, the gun on the wall opposite
//   freeSide  the same, with the gun in the next lane.   freeNext  sent off their wall to the free wall opposite, with the gun in the next lane
//   meet      both walk in from the edge, no walls
// took = they killed the gun. For the free scenes: how often at least one man gets in place, and how many do on average (0 if none).
// off = men lost before the last one was over their own wall. duck = times a squad ducked. ± is 2 standard errors, for each lane.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../../src/data/ww2/units.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { isBehindOldWall } from '../../src/game/line.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Squad } from '../../src/game/world.ts'
import { applyOption } from '../assault/options.ts'
const [,, scenes, atk, ls, n] = process.argv, S = 1 / 60, { OPT = 'now', TRACE } = process.env, rules = applyOption(OPT), N = +n
const U: any = { R: rifleman, A: assaultTrooper, G: machineGunner }, f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : '-')
for (const sc of scenes.split(',')) for (const a of atk.split(',')) {
  const cells: string[] = [], all = { won: 0, lost: 0, inWins: 0, off: 0, duck: 0, n: 0, t: 0, shares: 0 }
  for (const lane of ls.split(',').map(Number)) {
    let won = 0, left = 0
    for (let s = 1; s <= N; s++) {
      const open = sc === 'meet', isFree = sc.startsWith('free')
      const map: any = { ...testMap, enemyHolds: [], lanes: testMap.lanes.map((l: any) => (open ? { ...l, walls: [] } : l)) }
      const w = createWorld(map, seeded(s * 7919 + 31 * lane), rules), [L, R] = testMap.lanes[lane].walls, next = lane === 1 ? s % 2 * 2 : 1, U1 = U[a]
      const gun = open ? addSquad(w, machineGunner, lane, 1) : garrison(w, machineGunner, sc === 'freeNext' || sc === 'freeSide' ? next : lane, 1)
      if (!open) while (gun.crew!.loaded < 1) stepWorld(w, S)
      if (sc.startsWith('edge')) w.walls = w.walls.filter((x) => x.lane !== lane || x.x !== R)
      const own: Squad[] = [], isSent = ['wall', 'two', 'smart', 'flank', 'freeNext'].includes(sc) || sc.startsWith('reload')
      if (sc === 'past') garrison(w, rifleman, lane, -1)
      if (sc === 'flank') garrison(w, rifleman, next, -1)
      own.push(isSent ? garrison(w, U1, lane, -1) : addSquad(w, U1, lane, -1))
      if (sc === 'edgeGo') own[0].ordered = true
      if (sc === 'two') { const q = addSquad(w, U1, lane, -1); q.entering = false; q.ordered = true; q.men.forEach((m, r) => { m.x = R + 180 + 14 * r }); own.push(q) }
      const wait = sc.match(/^reload(\d+)$/)
      if (wait) { const g = gun.men[0]; g.reload = +wait[1] / 8.5; g.rounds = 0; g.burst = 0 }
      takeEvents(w)
      let t = 0, sent = !isSent, could = 0, lost = 0, off = 0, ducked = new Set<Squad>(), end = ''; const me = own[0]
      for (; t < 150; t += S) {
        if (!sent) { const may = me.men.length > 0 && canOrder(w, me) && (sc !== 'smart' || gun.crew!.gunner.reload !== undefined); could = may ? could + S : 0; if (may && (sc !== 'smart' || could > 1)) sent = orderAdvance(w, me) }
        stepWorld(w, S)
        for (const q of own) if (q.suppression.ducks && !q.settled) { if (!ducked.has(q)) all.duck++; ducked.add(q) } else ducked.delete(q)
        const climbs = own[0].leaving !== undefined && own[0].men.some((m) => isBehindOldWall(w, m))
        for (const e of takeEvents(w)) if (e.type === 'died' && own.includes(e.soldier.squad)) { lost++; if (climbs) off++ }
        if (TRACE && Math.round(t * 60) % 60 === 0) console.log(t.toFixed(0).padStart(3), ...w.squads.map((q) => `[${q === gun ? 'gun' : q.men[0].unit.id.slice(0, 6)} ${q.men.map((m) => m.x.toFixed(0) + (m.inLine ? '|' : m.state[0])).join(' ')} lvl${q.suppression.level.toFixed(2)}${q.suppression.ducks ? ' DUCK' : ''}${q.halted ? ' halt' : ''}${q.ordered ? ' ord' : ''}${q.crew ? ` rounds${q.crew.gunner.rounds} load${q.crew.loaded.toFixed(1)}` : ''}]`))
        if (!own.some((q) => q.men.length)) { end = 'dead'; break }
        if (!gun.men.length) { end = 'won'; break }
        const goal = sc === 'freeNext' ? L : R
        if (isFree && me.wall?.x === goal && me.men.every((m) => m.inLine) && sent && (sc !== 'freeNext' || me.leaving === undefined)) { end = 'there'; break }
      }
      if (end === 'won' || end === 'there') { won++; left += own.reduce((x, q) => x + q.men.length, 0); all.inWins += lost }
      all.lost += lost; all.off += off; all.n++; all.t += t
    }
    const p = won / N
    all.won += won
    cells.push(isFree(sc) ? `${Math.round(p * 100)}% ${f1(left / N)} men` : `${Math.round(p * 100)}±${Math.round(200 * Math.sqrt(Math.max(p * (1 - p), 0.5 / N) / N))}`)
  }
  console.log(`${OPT.padEnd(14)} ${sc.padEnd(8)} ${a} ${cells.join(' / ').padEnd(isFree(sc) ? 42 : 24)} avg ${Math.round(all.won / all.n * 100)}% | lost ${f1(all.lost / all.n)}, in wins ${f1(all.inWins / all.won)}, climbing off ${f1(all.off / all.n)} | duck ${f1(all.duck / all.n)}x | ${f1(all.t / all.n)} s`)
}
function isFree(sc: string) { return sc.startsWith('free') }
