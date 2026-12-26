// OPT=... node sims/pressure.ts <lane>: how far fire keeps 5 riflemen on their wall down, a machine gun against an assault squad, both on the wall opposite. Nobody dies. Average level over 40 seconds, 20 fights.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../../src/data/ww2/units.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { createWorld, stepWorld } from '../../src/game/world.ts'
import { applyOption } from './options.ts'
const lane = +process.argv[2], rules = applyOption(process.env.OPT ?? 'now'), S = 1 / 60
for (const [name, u] of [['gun', machineGunner], ['assault', assaultTrooper]] as const) {
  let sum = 0, n = 0, low = 0
  for (let s = 1; s <= 20; s++) {
    const w = createWorld({ ...testMap, enemyHolds: [] }, seeded(s * 7919), rules); garrison(w, u, lane, -1); while (w.squads[0].crew && w.squads[0].crew.loaded < 1) stepWorld(w, S)
    const foe = garrison(w, rifleman, lane, 1)
    for (let i = 0; i < 2400; i++) { stepWorld(w, S); w.events.length = 0; for (const m of w.soldiers) m.health = 100; if (w.soldiers.length < 6) break; sum += foe.suppression.level; if (foe.suppression.holds) low++; n++ }
  }
  console.log(process.env.OPT, 'lane', lane, name, 'average level', (sum / n).toFixed(2), 'too low to advance', Math.round(low / n * 100) + '%')
}
