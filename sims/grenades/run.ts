// node sims/grenades/run.ts <scenes> <lanes> <fights per lane>: what assault squads and their grenades do, one fight at a time, by the rules of the game.
// The attackers go left (MIRROR=1: right, on the walls swapped). Scenes:
//   rWall, gWall      one assault squad sent off its own wall straight at a rifle squad or a loaded gun on the wall opposite
//   rEdge, gEdge      the same from the edge of the map under an order, own wall taken away
//   openR, openG, openA   both walk in from the edge, no walls. openRGo, openGGo, openAGo: ours under an order, so they close in
//   rFlank, gFlank    like the Wall ones, with a rifle squad of theirs on its wall in the next lane
//   smart, reload2    at a gun: sent a second after it starts its first reload while they are on their wall, or 2 seconds into a reload
//   gTwo, gThree, rTwo, rThree  that many assault squads, 5 seconds apart, the first off the wall
//   holdR, holdA, holdRR   an assault squad on its wall. A rifle or assault squad is sent off the wall opposite straight at it, with RR a second one 5 seconds behind. Won = it holds.
//   defR, defRR, defRRR  the opposite wall is free, so the first takes that and they shoot it out: an assault squad on its wall against that many rifle squads sent at it from the edge, 10 s apart. Won = it holds.
// WHO=R: riflemen instead of the assault squad (no grenades).
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../../src/data/ww2/units.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Squad } from '../../src/game/world.ts'
import { squadRules as rules } from '../../src/data/rules.ts'
import { countBlasts, emptyCount, showCount } from './count.ts'
const [,, scenes, ls, n] = process.argv, S = 1 / 60, N = +n
const SEED = +(process.env.SEED ?? 0) // SEED=5000: other fights
const D = process.env.MIRROR ? 1 : -1, unit = process.env.WHO === 'R' ? rifleman : assaultTrooper
for (const sc of scenes.split(',')) {
  const cells: string[] = [], c = emptyCount(); let wins = 0, left = 0, killed = 0, time = 0, fights = 0
  for (const lane of ls.split(',').map(Number)) {
    let won = 0
    for (let s = SEED + 1; s <= SEED + N; s++) {
      const open = sc.startsWith('open'), defends = sc.startsWith('def') || sc.startsWith('hold'), many = /Two|RR$/.test(sc) && !/RRR/.test(sc) ? 2 : /Three|RRR/.test(sc) ? 3 : 1
      const map: any = { ...testMap, enemyHolds: [], lanes: testMap.lanes.map((l) => (open ? { ...l, walls: [] } : l)) }
      const w = createWorld(map, seeded(s * 7919 + 31 * lane), rules), next = lane === 1 ? s % 2 * 2 : 1
      const foe = sc[0] === 'r' && !sc.startsWith('reload') ? rifleman : sc.startsWith('openR') ? rifleman : sc.startsWith('openA') ? assaultTrooper : machineGunner
      const own: Squad[] = [], foes: Squad[] = [], due: [number, () => void][] = []
      if (defends) {
        own.push(garrison(w, unit, lane, D))
        const at = sc === 'holdA' ? assaultTrooper : rifleman
        if (sc.startsWith('hold')) { const q = garrison(w, at, lane, -D as any); foes.push(q); due.push([1, () => { orderAdvance(w, q) }]); if (many > 1) due.push([6, () => { const p = addSquad(w, at, lane, -D as any); p.ordered = true; foes.push(p) }]) }
        else for (let i = 0; i < many; i++) due.push([i * 10, () => { const q = addSquad(w, rifleman, lane, -D as any); q.ordered = true; foes.push(q) }])
      } else {
        const f = open ? addSquad(w, foe, lane, -D as any) : garrison(w, foe, lane, -D as any); foes.push(f)
        if (!open) while (f.crew && f.crew.loaded < 1) stepWorld(w, S)
        const far = f.wall?.x
        if (sc.endsWith('Edge')) w.walls = w.walls.filter((x) => x.lane !== lane || x.x === far)
        if (sc.endsWith('Flank')) garrison(w, rifleman, next, D)
        const off = !open && !sc.endsWith('Edge')
        own.push(off ? garrison(w, unit, lane, D) : addSquad(w, unit, lane, D)); if (sc.endsWith('Edge') || sc.endsWith('Go')) own[0].ordered = true
        for (let i = 1; i < many; i++) due.push([i * 5, () => { const q = addSquad(w, unit, lane, D); q.ordered = true; own.push(q) }])
        if (sc === 'reload2') { const g = f.men[0]; g.reload = 2 / 8.5; g.rounds = 0; g.burst = 0 }
      }
      takeEvents(w)
      let t = 0, sent = open || defends || sc.endsWith('Edge'), could = 0, end = ''
      for (; t < 150; t += S) {
        for (const d of due) if (t >= d[0]) { d[1](); d[0] = Infinity }
        if (!sent) { const q = own[0], may = q.men.length > 0 && canOrder(w, q) && (sc !== 'smart' || foes[0].crew!.gunner.reload !== undefined); could = may ? could + S : 0; if (may && (sc[0] === 'g' || sc === 'reload2' || could > 1)) sent = orderAdvance(w, q) }
        stepWorld(w, S)
        const events = takeEvents(w); countBlasts(c, w, events, D as any)
        for (const e of events) if (e.type === 'died' && e.soldier.direction !== D) killed++
        const more = due.some((d) => d[0] !== Infinity)
        if (!own.some((q) => q.men.length) && (defends || !more)) { end = 'lost'; break }
        if (!foes.some((q) => q.men.length) && !(defends && more)) { end = 'won'; break }
      }
      if (end === 'won') { won++; left += own.reduce((x, q) => x + q.men.length, 0) }
      time += t; fights++
    }
    wins += won; const p = won / N; cells.push(`${Math.round(p * 100)}`)
  }
  const p = wins / fights
  console.log(`${sc.padEnd(8)} ${cells.join('/').padEnd(12)} avg ${(p * 100).toFixed(0).padStart(3)} ±${(200 * Math.sqrt(Math.max(p * (1 - p), 0.5 / fights) / fights)).toFixed(0)} | left ${(left / wins || 0).toFixed(1)} killed ${(killed / fights).toFixed(1)} ${(time / fights).toFixed(0)}s | ${showCount(c, fights)}`)
}
