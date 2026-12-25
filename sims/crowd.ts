import { squadRules } from '../src/data/rules.ts'
import { testMap } from '../src/data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../src/game/battle.ts'
import { STEP } from '../src/game/clock.ts'
import { canOrder, orderAdvance } from '../src/game/orders.ts'
import { seeded } from '../src/game/testMap.ts'
const [,,rj,range]=process.argv; const [a,b]=range.split('-').map(Number); let n=0
for(let seed=a;seed<=b;seed++){const r=seeded(seed),bt=createBattle(testMap,r),w=bt.world; w.rules={...squadRules,...JSON.parse(rj)}
 const inside=new Map<any,number>()
 for(let i=0;i<600/STEP;i++){deploy(bt,bt.cards[0],Math.floor(r()*3))
  const ready=w.squads.filter(s=>s.direction===1&&canOrder(w,s)); if(ready.length&&r()<STEP/8)orderAdvance(w,ready[Math.floor(r()*ready.length)])
  stepBattle(bt,STEP);w.events.length=0; if(i%20)continue
  for(const m of w.soldiers){const c=m.squad.men.find(o=>o!==m&&Math.abs(o.x-m.x)<5&&Math.abs(o.across-m.across)<5); const k=c?(inside.get(m)??0)+1:0; inside.set(m,k)
   if(k*20*STEP>=3&&(k-1)*20*STEP<3&&m.id>c!.id){n++;const s=m.squad;console.log(seed,(i*STEP).toFixed(1),'lane',s.lane,s.direction,s.halted?'H':'',s.settled?'S':'',s.wall?.x,s.ordered?'O':'','L',s.leaving?.x,'P',s.passingTo,s.men.map(q=>`${q.x.toFixed(1)}/${q.across.toFixed(1)}${q.fallingIn?'f':''}${q.shift?'>'+q.shift.to.toFixed(0):''}${q===m||q===c?'*':''}${q.state[0]}`).join(' '))}}
 }}
console.log(range,n)
