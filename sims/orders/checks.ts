// node sims/orders/checks.ts <option> <seeds>: the long battle check of the tests (10 minutes, random orders: nobody stuck, crossed or inside another) with a trial option.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { playLongBattle } from '../../src/game/longBattle.ts'
import { setUp } from './options.ts'
const [,, option, seeds] = process.argv, [a, b] = seeds.split('-').map(Number)
for (let s = a; s <= b; s++) { const { map, rules } = setUp(option, testMap); try { playLongBattle(map, s, rules); console.log(option, s, 'ok') } catch (e: any) { console.log(option, s, e.message) } }
