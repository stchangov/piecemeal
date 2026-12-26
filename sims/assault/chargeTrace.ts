// OPT=... node sims/chargeTrace.ts <lane> <seed> [ngun]: second by second, an assault squad sent off its wall at rifles on theirs.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../../src/data/ww2/units.ts'
import { orderAdvance } from '../../src/game/orders.ts'
import { garrison, seeded } from '../../src/game/testMap.ts'
import { createWorld, stepWorld } from '../../src/game/world.ts'
import { applyOption } from './options.ts'
const [, , lane, seed, gun] = process.argv, rules = applyOption(process.env.OPT ?? 'now'), S = 1 / 60
const w = createWorld({ ...testMap, enemyHolds: [] }, seeded(+seed * 7919 + 31 * +lane), rules)
if (gun) { garrison(w, machineGunner, +lane === 1 ? 0 : 1, -1); while (w.squads.some((q) => q.crew && q.crew.loaded < 1)) stepWorld(w, S) }
const foe = garrison(w, rifleman, +lane, 1), q = garrison(w, assaultTrooper, +lane, -1)
for (let i = 0; i <= 20 * 60 && q.men.length && foe.men.length; i++) {
  if (i === 60) orderAdvance(w, q)
  if (i % 30 === 0) console.log((i / 60).toFixed(1), 'charge', q.men.map((m) => `${m.x.toFixed(0)}${m.jogs ? 'j' : ''}${m.state[0]}${m.health.toFixed(0)}`).join(' '), '| rifles', foe.men.map((m) => `${m.health.toFixed(0)}${m.shaken ? 'z' : ''}`).join(' '), 'supp', foe.suppression.level.toFixed(2), 'nades', w.grenades.map((g) => g.left.toFixed(1)).join())
  stepWorld(w, S); w.events.length = 0
}
