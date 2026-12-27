// node sims/orders/oldfault.ts: the scene from seed 14, set up by hand with today's rules: two assault men and one rifleman both touched a wall. Do the assault men ever fire?
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, enemyRifleman } from '../../src/data/ww2/units.ts'
import { seeded } from '../../src/game/testMap.ts'
import { addSquad, createWorld, stepWorld } from '../../src/game/world.ts'
const w = createWorld({ ...testMap, enemyHolds: [] }, seeded(1)), wall = w.walls.find((x) => x.lane === 1 && x.x === 580)!
const put = (unit: any, d: 1 | -1, xs: number[]) => { const q = addSquad(w, unit, 1, d); const gone = q.men.splice(xs.length); w.soldiers = w.soldiers.filter((m) => !gone.includes(m)); q.men.forEach((m, i) => { m.x = xs[i]; m.speed = 0; m.jogs = false; m.state = 'standing' }); q.ordered = true; q.entering = false; return q }
const a = put(assaultTrooper, 1, [516, 502]), b = put(enemyRifleman, -1, [644, 658])
wall.rivals = [a, b]; a.contesting = b.contesting = wall
let mine = 0, his = 0, still = 0
// First two quiet seconds in which nobody is close, as in seed 14, where a grenade had pushed the riflemen's front man back.
for (let i = 0; i < 120; i++) { b.men.forEach((m, k) => { m.x = 760 + 14 * k }); stepWorld(w, 1 / 60) }
b.men.forEach((m, k) => { m.x = 644 + 14 * k }); w.events = []
console.log('assault front man at', a.men[0].x, a.men[0].state)
for (let i = 0; i < 60 * 8; i++) { const x = a.men[0].x; stepWorld(w, 1 / 60); if (a.men[0]?.x === x && !a.halted && !a.settled) still++; for (const e of w.events.splice(0)) if (e.type === 'shot') e.soldier.direction === 1 ? mine++ : his++; if (!a.men.length || !b.men.length) break }
console.log('seconds the assault squad stood still without stopping to fight', (still / 60).toFixed(1)); console.log('waitingPerLane', w.rules.waitingPerLane, 'shots by the assault men', mine, 'by the riflemen', his, 'men left', a.men.length, b.men.length)
