// node sims/jogTrace.ts [in|sent|past|fight]: where a squad's men are, how fast they go and who jogs, five times a second
import { testMap } from '../src/data/ww2/maps/test.ts'
import { STEP } from '../src/game/clock.ts'
import { orderAdvance } from '../src/game/orders.ts'
import { garrison } from '../src/game/testMap.ts'
import { addSquad, createWorld, stepWorld } from '../src/game/world.ts'
const kind = process.argv[2] ?? 'in', [unit] = testMap.cards, world = createWorld(testMap, () => 0.5)
const harmless = { ...unit, weapon: { ...unit.weapon, hitChance: 0 } }
if (kind === 'past') garrison(world, harmless, 0, 1)
if (kind === 'fight') { garrison(world, harmless, 0, -1); const w = world.walls.find((q) => q.lane === 0 && q.x === 320)!; world.squads[0].wall!.holder = undefined; world.squads[0].wall = w; w.holder = world.squads[0]; world.soldiers.forEach((m) => (m.x -= 320)) }
const squad = kind === 'sent' ? garrison(world, harmless, 0, 1) : addSquad(world, harmless, 0, 1)
if (kind === 'sent') orderAdvance(world, squad)
let still = 0
for (let i = 0; i < 40 / STEP && still < 60; i++) {
  if (i % 12 === 0) console.log((i * STEP).toFixed(1).padStart(5), squad.halted ? 'H' : ' ', squad.settled ? 'S' : ' ', squad.men.map((m) => `${m.x.toFixed(1).padStart(6)} ${m.speed.toFixed(0).padStart(2)}${m.jogs ? 'j' : '.'}${m.stopping ? 's' : ' '}${m.fallingIn ? 'f' : ' '}`).join(' | '))
  stepWorld(world, STEP)
  still = squad.men.every((m) => m.speed === 0) && i > 60 ? still + 1 : 0
}
