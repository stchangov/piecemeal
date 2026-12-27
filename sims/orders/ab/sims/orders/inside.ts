// sims/inside.ts for the options of options.ts. Two squads who share a wall don't count.
// CARDS=0,1 before the command says which cards the player uses, 0 (rifles) if not set. JOG=30 gives the last of them that jog speed.
import { squadRules } from '../../src/data/rules.ts'
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../../src/game/battle.ts'
import { STEP } from '../../src/game/clock.ts'
import { canOrder, orderAdvance } from '../../src/game/orders.ts'
import { seeded } from '../../src/game/testMap.ts'
import { setUp } from './options.ts'
const [,,opt,range,mode='random',verbose='']=process.argv
const [a,b]=range.split('-').map(Number)
const cards=(process.env.CARDS??'0').split(',').map(Number)
if(process.env.JOG)testMap.cards[cards.at(-1)!].jogSpeed=+process.env.JOG
let events=0,secs=0,battles=0,max=0
const show=(s:any)=>`[${s.direction} n${s.men.length} ${s.halted?'H':''}${s.settled?'S':''}${s.wall?'W'+s.wall.x:''}${s.ordered?'O':''}${s.leaving?'L'+s.leaving.x:''}${s.passingTo!==undefined?'P'+s.passingTo.toFixed(0):''} x:${s.men.map((m:any)=>m.x.toFixed(0)+(m.fallingIn?'f':'')+(m.jogs?'j'+m.speed.toFixed(0):'')).join(',')}]`
for(let seed=a;seed<=b;seed++){battles++
 const r=seeded(seed),{map,rules}=setUp(opt,testMap),bt=createBattle(map,r),w=bt.world; w.rules=rules
 const seen=new Map<string,number>()
 for(let i=0;i<(mode==='flood'?300:600)/STEP;i++){
  const spam=mode==='spam'
  if(mode==='flood'){if(i%180===0){bt.cards[0].wait=0;deploy(bt,bt.cards[0],Math.floor(i*STEP/100)%3)}}else
  for(const c of cards)deploy(bt,bt.cards[c],spam?Math.floor(i*STEP/200)%3:Math.floor(r()*3))
  if(mode==='random'){const ready=w.squads.filter(s=>s.direction===1&&canOrder(w,s)); if(ready.length&&r()<STEP/8)orderAdvance(w,ready[Math.floor(r()*ready.length)])}
  stepBattle(bt,STEP); w.events.length=0
  if(i%20)continue
  max=Math.max(max,w.squads.length)
  w.squads.forEach((s,k)=>{for(const o of w.squads.slice(k+1)){ if(o.lane!==s.lane||o.direction!==s.direction||(s.wall&&s.wall===o.wall))continue
   if(!((s.halted||s.settled)&&(o.halted||o.settled)))continue
   if(mode==='flood'&&(s.entering&&o.entering))continue;const c=Math.min(...s.men.flatMap(p=>o.men.map(q=>Math.abs(p.x-q.x))))
   if(c<=w.rules.gap-1){secs+=20*STEP;const id=s.men[0].id+':'+o.men[0].id; const n=(seen.get(id)??0)+1; seen.set(id,n); if(n===1){events++; if(verbose)console.log(seed,(i*STEP).toFixed(1),'lane',s.lane,c.toFixed(1),show(s),show(o))}}
  }})
 }}
console.log(JSON.stringify({rules:opt,mode,battles,events,secs:+secs.toFixed(1),max}))
