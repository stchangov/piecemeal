// node sims/assault.ts <attackers, e.g. A,R,RR,AR> <scenes> <lanes 0,1,2> <fights per lane>
// One lane. The attackers come from the right, the defenders hold the left wall (or meet them in the open). A assault, R rifles, G machine gun, N nobody (only the support fires).
// A scene is <defender>:<start>[:go][:sup]. Defender: G or R or A on its wall, O rifles in the open, OO two rifle squads there 10 s apart.
//   start: edge = from off the map, own wall taken away. off = sent off their own wall (with G: when its natural reload starts, else after 1 s).
//          offnow = the same, with the gun's reload forced at once. r250 = already jogging at the gun, 250 away, when its reload starts.
//   go = ordered to charge, else they stop where they normally stop. sup = a rifle squad fires from the attackers' wall behind, gun = a loaded machine gun does.
// ngun / nrif = a loaded gun / a rifle squad fires from the attackers' wall in the next lane. DELAY=10 sends squads off their wall after that many seconds.
// OPT=march+nade picks options from options.ts, or JSON for the assault unit.
// LONG=1 lets a next door gun go on alone once the charge is dead, and counts it as taken if it clears the wall.
// GAP=10 sends further attacker squads that many seconds apart (0 = together).
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../../src/data/ww2/units.ts'
import { applyOption } from './options.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { addSquad, createWorld, stepWorld, takeEvents } from '../../src/game/world.ts'
const [,, atk, scenes, ls, n] = process.argv, S = 1 / 60, runs = +n, GAP = +(process.env.GAP ?? 0)
const { OPT = 'now' } = process.env, DELAY = +(process.env.DELAY ?? 1), rules = applyOption(OPT)
const U: any = { A: assaultTrooper, R: rifleman, G: machineGunner }, mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
const out = (r: any[]) => { const p = (k: string) => Math.round(r.filter((x) => x.end === k).length / r.length * 100) + '%', won = r.filter((x) => x.end === 'won')
  return `took ${p('won')} lost ${p('lost')} open ${p('open')} | lost men ${mean(r.map((x) => x.lost)).toFixed(1)}, in wins ${mean(won.map((x) => x.lost)).toFixed(1)} | killed ${mean(r.map((x) => x.killed)).toFixed(1)} | ${Math.round(mean(r.map((x) => x.t)))} s${r[0].closest !== undefined ? ` | refused/canceled ${Math.round(mean(r.map((x) => x.never)) * 100)}%` : ''}` }
for (const sc of scenes.split(',')) for (const a of atk.split(',')) {
  const [def, start, ...flags] = sc.split(':'), go = flags.includes('go'), sup = flags.includes('sup') || flags.includes('gun'), next = flags.includes('ngun') ? machineGunner : flags.includes('nrif') ? rifleman : undefined, all: any[] = [], per: string[] = []
  for (const lane of ls.split(',').map(Number)) { const res: any[] = []
    for (let s = 1; s <= runs; s++) {
      const open = def[0] === 'O', map: any = { ...testMap, enemyHolds: [], lanes: testMap.lanes.map((l: any, i: number) => i === lane && open ? { ...l, walls: [] } : l) }
      const w = createWorld(map, seeded(s * 7919 + 31 * lane), rules), later: [number, () => void][] = [], wait: any[] = []
      let D0 = open ? 0 : 1, killed = 0, lost = 0, t = 0, dq = [] as any[], end = 'open', never = 0
      // The support is set up before anybody can shoot at it.
      if (sup) { // eslint-disable-line
        garrison(w, flags.includes('gun') ? machineGunner : rifleman, lane, -1); while (w.squads.some((q) => q.crew && q.crew.loaded < 1)) stepWorld(w, S) }
      const helper = next && garrison(w, next, lane === 1 ? 0 : 1, -1); while (w.squads.some((q) => q.crew && q.crew.loaded < 1)) stepWorld(w, S)
      if (open) for (let i = 0; i < def.length; i++) later.push([i * 10, () => addSquad(w, rifleman, lane, 1)])
      else { dq = [garrison(w, U[def[0]], lane, 1)]; while (w.squads.some((q) => q.crew && q.crew.loaded < 1)) stepWorld(w, S) }
      const gun = dq[0]?.crew ? dq[0].men[0] : undefined
      const mine = map.lanes[lane].walls[1], charge = a === 'N' ? [] : [...a]
      const reloadNow = () => { gun.reload = 0; gun.rounds = 0; gun.burst = 0 }
      if (sup) {}
      else if (!start.startsWith('off')) w.walls = w.walls.filter((x) => x.lane !== lane || x.x !== mine)
      charge.forEach((c, i) => {
        if (start === 'edge') later.push([i * GAP, () => { const q = addSquad(w, U[c], lane, -1); if (go) q.ordered = true }])
        else if (start[0] === 'r') { const q = addSquad(w, U[c], lane, -1), x0 = (gun ?? dq[0].men[0]).x + +start.slice(1) + i * 84; q.entering = false; q.ordered = true; q.men.forEach((m, r) => (m.x = x0 + 14 * r)) }
        else if (i === 0) wait.push(garrison(w, U[c], lane, -1))
        else later.push([i * GAP, () => { const q = addSquad(w, U[c], lane, -1); if (go) q.ordered = true }])
      })
      if (gun && (start[0] === 'r' || start === 'offnow')) reloadNow()
      takeEvents(w); let sent = 0, reloading = start !== 'off' || !gun, canceled = false
      const alive = (d: number) => w.soldiers.some((m) => m.direction === d)
      for (; t < 180; t += S) {
        for (const l of later) if (t >= l[0]) { l[1](); l[0] = Infinity }
        if (gun?.reload !== undefined) reloading = true
        // Told to go as soon as it can during that reload, and again if fire sends it back.
        for (const q of wait) if (q.men.length && q.wall && canOrder(w, q) && (gun ? (gun.health > 0 ? gun.reload !== undefined && gun.reload < 0.6 : true) : t >= DELAY)) { if (sent && gun?.health > 0) canceled = true; if (orderAdvance(w, q)) sent ||= t || S }
        stepWorld(w, S)
        for (const e of takeEvents(w)) if (e.type === 'died') e.soldier.direction === 1 ? killed++ : lost++
        const more = later.some((l) => l[0] !== Infinity)
        if (!alive(1) && !(open && more)) { end = 'won'; break }
        if (!alive(-1) && !later.some((l, i) => l[0] !== Infinity)) { end = 'lost'; break }
        if (!process.env.LONG && helper && charge.length && !more && t > 1 && !w.squads.some((q) => q.direction === -1 && q !== helper)) { end = 'lost'; break }
        // Only the rifles on the wall behind are left: the charge has failed.
        if (sup && charge.length && !more && t > 1 && !w.squads.some((q) => q.direction === -1 && !(q.wall && q.wall.x === mine))) { end = 'lost'; break }
      }
      if (start === 'off' && gun && !sent) never = 1; if (canceled) never = 1
      const at = w.squads.map((q) => `${q.direction}:${q.men[0].unit.id}@${q.men[0].x.toFixed(0)}x${q.men.length}${q.settled ? 'S' : ''}${q.halted ? 'H' : ''}${q.ordered ? 'O' : ''}`).join(' ')
      if (end === 'open' && process.env.SHOW && res.filter((x) => x.end === 'open').length < 2) console.log('  open', a, sc, 'lane', lane, 'seed', s, at)
      res.push({ end, lost, killed, t, never, closest: start === 'off' && gun ? 1 : undefined })
    }
    all.push(...res); per.push(Math.round(res.filter((x) => x.end === 'won').length / runs * 100) + '')
  }
  console.log(`${OPT.padEnd(12)} ${sc.padEnd(14)} ${a.padEnd(3)} ${out(all)} | by lane ${per.join('/')}`)
}
