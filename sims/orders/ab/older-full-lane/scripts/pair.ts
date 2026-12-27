// node sims/orders/pair.ts <fights>: my squad on the wall and one or two behind it against a squad on the other wall, with nobody or one squad behind it. Who goes: only those who wait, or the wall squad right behind them too. Lanes 0 and 1.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { squadRules } from '../../src/data/rules.ts'
import { assaultTrooper as A, enemyMachineGunner as EG, enemyRifleman as ER, machineGunner as G, rifleman as R } from '../../src/data/ww2/units.ts'
import { garrison } from '../../src/game/garrison.ts'
import { isPast, orderAdvance } from '../../src/game/orders.ts'
import { seeded } from '../../src/game/testMap.ts'
import { addSquad, createWorld, stepWorld } from '../../src/game/world.ts'
const U: any = { R, A, G }, E: any = { R: ER, G: EG }, S = 1 / 60, n = +process.argv[2]
console.log('wall + waiting -> foe    | only the waiting go: lost/killed, his wall mine, mine lost | the wall squad goes too')
for (const [on, go] of [['R', 'A'], ['A', 'R'], ['R', 'R'], ['G', 'A'], ['G', 'R'], ['R', 'RA']]) for (const foe of ['R', 'RR', 'G']) {
  const cell = (along: boolean) => {
    let lost = 0, killed = 0, took = 0, gone = 0, k = 0
    for (const lane of [0, 1]) for (let s = 1; s <= n; s++, k++) {
      const w = createWorld({ ...testMap, enemyHolds: [] }, seeded(s * 7919 + 13), squadRules)
      const wall = garrison(w, U[on], lane, 1), near = wall.wall!; garrison(w, E[foe[0]], lane, -1)
      const team = [...go].map((c) => addSquad(w, U[c], lane, 1)); [...foe.slice(1)].forEach((c) => addSquad(w, E[c], lane, -1))
      let t = 0, start = 0, m0 = 0, f0 = 0; const sent = new Set<any>()
      for (; !start || t < start + 45; t += S) {
        stepWorld(w, S); w.events = []
        if (!start && t > 14 && (team.every((q) => q.settled || !q.men.length) || t > 25)) { start = t; m0 = w.soldiers.filter((m) => m.direction === 1).length; f0 = w.soldiers.length - m0 }
        if (!start) continue
        for (const q of team) if (!sent.has(q) && orderAdvance(w, q)) sent.add(q)
        if (along && !sent.has(wall) && team.some((q) => isPast(w, q, near)) && team.every((q) => !q.men.length || isPast(w, q, near)) && orderAdvance(w, wall)) sent.add(wall)
      }
      const m1 = w.soldiers.filter((m) => m.direction === 1).length; lost += m0 - m1; killed += f0 - (w.soldiers.length - m1)
      if (w.walls.find((x) => x.lane === lane && x !== near)!.holder?.direction === 1) took++
      if (near.holder?.direction !== 1) gone++
    }
    return `${(lost / k).toFixed(1)}/${(killed / k).toFixed(1)}  ${Math.round(took / k * 100)}%  ${Math.round(gone / k * 100)}%`.padEnd(26)
  }
  console.log(`${on} + ${go.padEnd(2)} -> ${foe.padEnd(2)}`.padEnd(24), '|', cell(false), '|', on === 'G' ? '' : cell(true))
}
