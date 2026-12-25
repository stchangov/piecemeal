import * as L from './lib.ts'
import {createWorld,addSquad,stepWorld} from '../../src/game/world.ts'
// mirrored: both sides same unit, same timing, same lane picks in mirror, both order via squadsToSend
const map={...L.testMap,player:{enter:40,stop:860},enemy:{enter:920,stop:100}, lanes:[{groundY:290,walls:[320,640]},{groundY:360,walls:[380,580]},{groundY:430,walls:[320,640]}]}
for(const [c,l] of L.modes.slice(0,3)){let k=[0,0],adv=0,N=24
for(let seed=1;seed<=N;seed++){const r=L.rng(seed*131),w=createWorld(map as any,r,{...L.squadRules,climbsPastFriends:c,limitsLanes:l});const wait=new Map()
 for(let i=0;i<240*60;i++){ if(i%600===0){const pl=[0,1,2].filter(x=>!L.isLaneFull(w,x,1)),pr=[0,1,2].filter(x=>!L.isLaneFull(w,x,-1));if(pl.length)addSquad(w,map.cards[0],pl[Math.floor(r()*pl.length)],1);if(pr.length)addSquad(w,map.cards[0],pr[Math.floor(r()*pr.length)],-1)}
  for(const d of [1,-1] as const){const rd=L.squadsToSend(w,d);for(const s of rd){const t=(wait.get(s)??0)+L.DT;wait.set(s,t);if(t>=2)L.orderAdvance(w,s)}}
  stepWorld(w,L.DT);for(const e of w.events)if(e.type==='died')k[e.soldier.direction===1?1:0]++;w.events=[]}
 // mean front
 const mid=w.squads.reduce((s,q)=>s+q.men[0].x,0)/Math.max(1,w.squads.length);adv+=mid-480}
console.log(c,l,'kills by right-movers/left-movers',k,'mean position',(adv/N).toFixed(0))}
