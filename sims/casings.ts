import { testMap } from '../src/data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../src/game/battle.ts'
import { canOrder, orderAdvance } from '../src/game/orders.ts'
import { seeded } from '../src/game/testMap.ts'
import { createSoldierView } from '../src/render/soldiers.ts'
const r=seeded(3),b=createBattle(testMap,r),v=createSoldierView();const n:number[]=[]
for(let i=0;i<60*600;i++){deploy(b,b.cards[0],Math.floor(r()*3));const q=b.world.squads.filter(s=>s.direction===1&&canOrder(b.world,s));if(q.length&&r()<1/480)orderAdvance(b.world,q[Math.floor(r()*q.length)])
stepBattle(b,1/60);v.step(b.world,1/60);n.push(v.casings())}
n.sort((a,b)=>a-b);console.log('casings median',n[n.length>>1],'99%',n[Math.floor(n.length*.99)],'max',n.at(-1))
