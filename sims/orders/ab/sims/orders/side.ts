// node sims/orders/side.ts <seeds from-to>: how much fire from the next lane's wall does to a gun on its wall. 60 seconds, both directions.
// SCENES: <who stands on the side walls>/<the gun's wall>/<who attacks head on, or ->. One side squad stands in lane 0, two in lanes 0 and 2, the gun is in lane 1.
// VERSIONS: off, on (as written, no suppression from the side), half (sideShare 0.7).
import { assaultTrooper } from '../../src/data/ww2/units.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { stepWorld, takeEvents, type Direction } from '../../src/game/world.ts'
import { hold, makeWorld, S } from './scene.ts'
const [a, b] = process.argv[2].split('-').map(Number), share = assaultTrooper.weapon.marching!.suppresses as any
for (const scene of (process.env.SCENES ?? 'A/G/-,R/G/-,AA/G/-,RR/G/-,-/G/A,A/G/A,R/G/A,AA/G/A,RR/G/A,A/G3R/A,R/G3R/A,-/G3R/A,A/G3R/-,R/G3R/-,G/G/A,GA/G/A').split(',')) for (const v of (process.env.VERSIONS ?? 'off,on,half').split(',')) {
  const [side, foe, front] = scene.split('/'); share.sideShare = v === 'half' ? 0.7 : 0
  let n = 0, level = 0, high = 0, looks = 0, shots = 0, hits = 0, lives = 0, dead = 0, taken = 0, lost = 0, killed = 0, most = 0
  for (const d of [1, -1] as Direction[]) for (let s = a; s <= b; s++) {
    const w = makeWorld(s * 7919 + 17, { sharesWalls: true, waitingStaysDown: true, burstsSideways: v !== 'off' })
    const [gun] = hold(w, foe, 1, -d as Direction)
    if (side !== '-') [...side].forEach((c, i) => hold(w, c, [0, 2][i], d))
    const go = front === '-' ? undefined : hold(w, front, 1, d)[0]
    const men0 = w.soldiers.filter((m) => m.direction === d).length, his0 = w.soldiers.length - men0
    let sent = !go, died = 60, top = 0
    for (let t = 0; t < 60; t += S) {
      stepWorld(w, S)
      if (!sent && t > 2 && canOrder(w, go!)) sent = orderAdvance(w, go!)
      for (const e of takeEvents(w)) if (e.type === 'shot' && e.soldier.squad === gun) { shots++; if (e.hit) hits++ }
      if (gun.men.length === 0) { died = Math.min(died, t); continue }
      looks++; level += gun.suppression.level; top = Math.max(top, gun.suppression.level); if (gun.suppression.level >= 0.7) high++
    }
    n++; lives += died; if (died < 60) dead++; most += top
    const mine = w.soldiers.filter((m) => m.direction === d).length; lost += men0 - mine; killed += his0 - (w.soldiers.length - mine)
    if (w.walls.some((x) => x.lane === 1 && x.holder?.direction === d && x.x * d > 480 * d)) taken++
  }
  console.log(JSON.stringify({ scene, v, n, level: +(level / looks).toFixed(2), top: +(most / n).toFixed(2), ducked: `${Math.round(high / looks * 100)}%`, shots: Math.round(shots / n), hitShare: `${(hits / Math.max(1, shots) * 100).toFixed(1)}%`, hits: +(hits / n).toFixed(1), gunLives: +(lives / n).toFixed(1), gunDead: `${Math.round(dead / n * 100)}%`, taken: `${Math.round(taken / n * 100)}%`, lost: +(lost / n).toFixed(1), killed: +(killed / n).toFixed(1) }))
}
