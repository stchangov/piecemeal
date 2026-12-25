import * as L from './lib.ts'
import {climbing as cl} from '../../src/data/effects.ts'
import {ease} from '../../src/render/random.ts'
import {garrison} from '../../src/game/testMap.ts'
import {createWorld,stepWorld,addSquad} from '../../src/game/world.ts'
const H=16-cl.sinkIn
const up=(w:any,m:any)=>{const s=L.climbing(w,m);return s?ease(s.height,0,1)*ease(m.pace,0,cl.upBy)*H:0}
// controlled: garrison ordered; and newcomer passing
for(const kind of ['ordered','newcomer']) for(const dir of [1,-1] as const){
 const w=createWorld(L.testMap,()=>0.5,{...L.squadRules})
 const g=garrison(w,L.testMap.cards[0],0,dir)
 const s=kind==='ordered'?g:addSquad(w,L.testMap.cards[0],0,dir)
 if(kind==='ordered')L.orderAdvance(w,g)
 const prev=new Map<number,number>(),px=new Map<number,number>(),mx=new Map<number,any>()
 for(let i=0;i<60*20;i++){stepWorld(w,L.DT);for(const m of s.men){const u=up(w,m),d=Math.abs(u-(prev.get(m.id)??0));if(d>(mx.get(m.id)?.d??0))mx.set(m.id,{d:+d.toFixed(2),from:+(prev.get(m.id)??0).toFixed(1),to:+u.toFixed(1),x:+m.x.toFixed(1),pace:+m.pace.toFixed(2)});prev.set(m.id,u)}}
 console.log(kind,dir,[...mx.values()].map(v=>JSON.stringify(v)).join('\n   '))
}
// battles
let n=0,big=0,worst=0,ex='';for(let seed=1;seed<=3;seed++){const r=L.rng(seed*977),b=L.createBattle(L.testMap,r),w=b.world;const prev=new Map<any,number>()
 for(let i=0;i<300*60;i++){L.deploy(b,b.cards[0],Math.floor(r()*3));const rd=w.squads.filter(s=>s.direction===1&&L.canOrder(w,s));if(rd.length&&r()<L.DT/8)L.orderAdvance(w,rd[Math.floor(r()*rd.length)]);L.stepBattle(b,L.DT)
 for(const m of w.soldiers){const u=up(w,m),p=prev.get(m)??0;if(p===0&&u>0)n++;const d=Math.abs(u-p);if(d>2){big++;if(d>worst){worst=d;ex=`seed${seed} t${(i/60).toFixed(2)} ${p.toFixed(1)}->${u.toFixed(1)} pace${m.pace.toFixed(2)} x${m.x.toFixed(1)}`}};prev.set(m,u)}}}
console.log('climbs',n,'jumps>2px in one step',big,'worst',worst,ex)
