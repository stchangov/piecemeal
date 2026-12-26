// node sims/stops.ts <never|random|spam> <seeds from-to> [v]: men who stop dead from a jog, and boots that slide or jump, in battles of 5 minutes
// CARDS=0,1 before the command says which cards the player uses, 0 (rifles) if not set.
import { testMap } from '../src/data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../src/game/battle.ts'
import { STEP } from '../src/game/clock.ts'
import { canOrder, orderAdvance } from '../src/game/orders.ts'
import { seeded } from '../src/game/testMap.ts'
import { createBootCheck } from '../src/render/bootCheck.ts'
import { createSoldierView } from '../src/render/soldiers.ts'
const [, , mode, seeds, v] = process.argv, [from, to] = seeds.split('-').map(Number)
const cards = (process.env.CARDS ?? '0').split(',').map(Number)
const T: Record<string, number> = {}, worst: Record<string, number> = {}
const hit = (k: string, size: number, where: string) => { T[k] = (T[k] ?? 0) + 1; if (size > (worst[k] ?? 0)) worst[k] = +size.toFixed(2); if (v && (T[k] <= +v)) console.log(k, size.toFixed(2), where) }
for (let seed = from; seed <= to; seed++) {
  const r = seeded(seed * 7919), b = createBattle(testMap, r), w = b.world, view = createSoldierView(), check = createBootCheck()
  const was = new Map<any, { x: number; v: number; jogs: boolean }>(), plant = new Map<string, number>()
  for (let i = 0; i < 300 * 60; i++) {
    for (const c of cards) deploy(b, b.cards[c], mode === 'spam' ? 1 : Math.floor(r() * 3))
    if (mode === 'random') { const q = w.squads.filter((s) => s.direction === 1 && canOrder(w, s)); if (q.length && r() < STEP / 8) orderAdvance(w, q[Math.floor(r() * q.length)]) }
    stepBattle(b, STEP)
    const at = (m: any) => `seed ${seed} t ${(i / 60).toFixed(2)} man ${m.id} lane ${m.lane} dir ${m.direction} x ${m.x.toFixed(1)} rank ${m.squad.men.indexOf(m)} ${m.state}${m.squad.entering ? ' entering' : ''}${m.squad.ordered ? ' ordered' : ''}${m.squad.wall ? ' wall' : ''}${m.squad.passingTo ? ' passing' : ''}${m.stopping ? ' stopping' : ''}`
    for (const m of w.soldiers) {
      const o = was.get(m), speed = o ? (Math.abs(m.x - o.x) / STEP) : m.speed
      const lost = o ? o.v - speed : 0
      if (o?.jogs && lost > 4 && m.x > 0 && m.x < testMap.width) hit(m.squad.entering ? 'dead stop entering' : 'dead stop', lost, at(m))
      was.set(m, { x: m.x, v: speed, jogs: m.jogs || m.stopping })
    }
    view.step(w, STEP)
    for (const { soldier: m, pose, boot, slid, moved } of check(w, view.poseOf)) {
      const kind = pose.climb > 0 ? 'climb' : pose.kneel > 0 ? 'kneel' : pose.crouch > 0 ? 'crouch' : m.shift ? 'sideways' : 'plain'
      const key = `${m.id}.${boot}`, sum = slid > 0.02 ? (plant.get(key) ?? 0) + slid : 0
      if (slid === 0) plant.delete(key); else if (sum) { if (sum > 2 && sum - slid <= 2) hit(`slid ${kind}`, sum, at(m) + ` stand ${pose.stand.toFixed(2)} go ${pose.braking?.go.toFixed(2)}`); worst[`slid ${kind}`] = Math.max(worst[`slid ${kind}`] ?? 0, +sum.toFixed(2)); plant.set(key, sum) }
      if (moved > 3) hit(`jump ${kind}`, moved, at(m) + ` stand ${pose.stand.toFixed(2)} go ${pose.braking?.go.toFixed(2)}`)
    }
  }
}
console.log(mode, seeds, JSON.stringify(T), 'worst', JSON.stringify(worst))
