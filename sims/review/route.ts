import * as L from './lib.ts'
import {wallsAhead} from '../../src/game/walls.ts'
// node sims/review/route.ts [rule set 0-2] [seeds from-to] [quiet]: all three and 1-12 without them. quiet: the player gives no orders
const [,,only,seeds='1-12',quiet]=process.argv,[from,to]=seeds.split('-').map(Number)
for(const [climbs,limits] of only===undefined?L.modes.slice(0,3):[L.modes[+only]]){
const T:Record<string,number>={},ex:Record<string,string>={}
const ref=(w:any,lane:number,dir:number)=>w.squads.filter((s:any)=>s.lane===lane&&s.direction===dir)
for(let seed=from;seed<=to;seed++){const r=L.rng(seed*31),b=L.createBattle(L.testMap,r),w=b.world;w.rules={...L.squadRules,climbsPastFriends:climbs,limitsLanes:limits}
 const track:any[]=[]; const blockedOpen=new Map<any,number>()
 for(let i=0;i<400*60;i++){
  const lane=Math.floor(r()*3); const route=L.routeOf(w,lane,1); const full=L.isLaneFull(w,lane,1)
  const n=w.squads.length
  if(L.deploy(b,b.cards[0],lane)&&!full){const s=w.squads[n];track.push({s,route,lane,t:i,snap:ref(w,lane,1).slice(0,-1).map((q:any)=>`${q.men[0].x.toFixed(0)}w${q.wall?.x??''}${q.settled?'S':''}${q.ordered?'O':''}${q.halted?'H':''}`).join(' ')+' | '+ref(w,lane,-1).map((q:any)=>`${q.men[0].x.toFixed(0)}w${q.wall?.x??''}`).join(' ')})}
  const rd=w.squads.filter(s=>s.direction===1&&L.canOrder(w,s)); if(!quiet&&rd.length&&r()<L.DT/8)L.orderAdvance(w,rd[Math.floor(r()*rd.length)])
  const ord=new Map(w.squads.filter(s=>s.direction===-1).map(s=>[s,[s.ordered,s.wall] as const]))
  L.stepBattle(b,L.DT)
  for(const [s,[o,wl]] of ord)if(!o&&s.ordered&&wl){const nx=w.walls.filter(q=>q.lane===s.lane&&q.x<wl.x).sort((a,c)=>c.x-a.x)[0]
    T.wallOrders=(T.wallOrders??0)+1; const k=!nx?'fromLastWall':nx.holder?(nx.holder.direction===-1?'nextHeldByFriend':'nextHeldByPlayer'):'nextFree';T['order:'+k]=(T['order:'+k]??0)+1;ex['order:'+k]??=`seed${seed} t${(i/60).toFixed(0)} lane${s.lane}`}
  if(i%30===0)for(const s of w.squads)if(s.direction===-1&&s.wall&&L.canOrder(w,s)){const [nx]=wallsAhead(w,s).filter(q=>q!==s.wall)
    const going=w.squads.some(o=>o!==s&&o.lane===s.lane&&o.direction===-1&&!o.wall&&wallsAhead(w,o).includes(nx)&&(o.ordered||L.frontOf(o)>L.frontOf(s)))
    if(nx&&!nx.holder&&!nx.rivals&&!going){T.shouldAdvanceHalfSec=(T.shouldAdvanceHalfSec??0)+1;if(!L.squadsToSend(w,-1).includes(s)){T.butNot=(T.butNot??0)+1;const c=(blockedOpen.get(s)??0)+1;blockedOpen.set(s,c);if(c===20){T.blocked10s=(T.blocked10s??0)+1;ex.blocked10s??=`seed${seed} t${(i/60).toFixed(0)} lane${s.lane}`}}}}
  for(const t of [...track]){const {s}=t;if(!s.men.length){track.splice(track.indexOf(t),1);T.died=(T.died??0)+1;continue}
   if(s.wall){track.splice(track.indexOf(t),1);const ok=s.wall===t.route.to;const k=(t.route.to?(t.route.over.length?'over->far':'near'):(t.route.over.length?'over,noTo':'none'))+(ok?' OK':` got ${s.wall===L.firstWall(w,t.lane,1)?'near':'far'}`);T[k]=(T[k]??0)+1;if(!ok)ex[k]??=`seed${seed} t${(t.t/60).toFixed(0)} lane${t.lane} snap ${t.snap}`}
   else if(L.frontOf(s)>850){track.splice(track.indexOf(t),1);const k=(t.route.to?'to':'noTo')+' got end';T[k]=(T[k]??0)+1}}
 }}
console.log(climbs,limits,T,ex)}
