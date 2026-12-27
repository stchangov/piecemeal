// node sims/orders/trace.ts <seed> <lane> <seconds from> <to>: what one lane looks like in a battle of checks.ts, every third of a second.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { describe, playLongBattle } from '../../src/game/longBattle.ts'
const [seed, lane, from, to] = process.argv.slice(2).map(Number)
try {
  playLongBattle(testMap, seed, {}, (world, time) => {
    if (time > to) throw new Error('end')
    if (time >= from) console.log(time.toFixed(1), world.squads.filter((squad) => squad.lane === lane).map((squad) => squad.men[0].id + describe(squad)).join('\n      '))
  })
} catch (e: any) { console.log(e.message) }
