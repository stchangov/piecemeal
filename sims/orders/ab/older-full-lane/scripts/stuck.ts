// node sims/orders/stuck.ts: seed 14 with one waiting squad, lane 1, just before the check says "squad stuck".
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { describe, playLongBattle } from '../../src/game/longBattle.ts'
import { setUp } from './options.ts'
const { map, rules } = setUp('B', testMap)
let ended = 0
try { playLongBattle(map, 14, rules, (w, t) => {
  if (t < 34 || t > 60) return
  ended = t
  const z = w.squads.filter((q) => q.lane === 1 && Math.abs(q.men[0].x - 580) < 110)
  if (Math.round(t * 3) % 3 === 0) console.log(t.toFixed(1), 'rivals', w.walls.find((x) => x.lane === 1 && x.x === 580)!.rivals?.length ?? 0, z.map((q) => describe(q) + ' contesting ' + !!q.contesting + ' health ' + q.men.map((m) => m.health + '/' + m.state + '/target ' + !!m.target + '/shaken ' + m.shaken.toFixed(1) + '/reload ' + (m.reload?.toFixed(2) ?? '-')).join(' ')).join(' ; '), 'grenades', w.grenades.length)
}) } catch (e: any) { console.log(ended.toFixed(1), e.message) }
