import { squadRules } from '../../src/data/rules.ts'
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../../src/game/battle.ts'
import { canOrder, orderAdvance, squadsToSend, isLaneFull } from '../../src/game/orders.ts'
import { routeOf, frontOf, firstWall } from '../../src/game/walls.ts'
import { climbing } from '../../src/game/line.ts'
export const DT=1/60
export const rng=(s:number)=>{let a=s>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296}}
export {squadRules,testMap,createBattle,deploy,stepBattle,canOrder,orderAdvance,squadsToSend,isLaneFull,routeOf,frontOf,firstWall,climbing}
export const modes=[[true,false],[true,true],[false,false],[false,true]] as const
