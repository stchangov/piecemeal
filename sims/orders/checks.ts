// node sims/orders/checks.ts <seeds from-to> [option]: the long battle check of the tests on the real map (10 minutes, random orders: nobody stuck, crossed or inside another). An option from options.ts plays with other rules.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { playLongBattle } from '../../src/game/longBattle.ts'
import { setUp } from './options.ts'
const [,, seeds, option = 'now'] = process.argv, [a, b] = seeds.split('-').map(Number)
for (let s = a; s <= (b || a); s++) {
  const { map, rules } = setUp(option, testMap), start = Date.now()
  let says = 'ok'
  try { playLongBattle(map, s, rules) } catch (e: any) { says = e.message }
  console.log(s, says, `(${((Date.now() - start) / 1000).toFixed(0)} s)`)
}
