// node sims/gaps/checks.ts <seeds from-to>: the long battle check of the tests (10 minutes at random: nobody stuck, crossed or inside another). GUNS=1 puts a gun in every enemy lane, OFF=1 fills no gaps.
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { enemyMachineGunner } from '../../src/data/ww2/units.ts'
import { playLongBattle } from '../../src/game/longBattle.ts'
const [a, b] = process.argv[2].split('-').map(Number)
const map = process.env.GUNS ? { ...testMap, enemyHolds: [0, 1, 2].map((lane) => ({ unit: enemyMachineGunner, lane })) } : testMap
const bad: string[] = []
for (let s = a; s <= b; s++) try { playLongBattle(map, s, process.env.OFF ? { fillsGaps: false } : {}) } catch (e: any) { bad.push(s + ': ' + e.message) }
console.log(process.argv[2], process.env.GUNS ? 'guns' : '', process.env.OFF ? 'off' : 'on', 'problems', bad.length, bad.join('; '))
