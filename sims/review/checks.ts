import {spanInfo} from './spans.ts'
import * as L from './lib.ts'
// strategy: random/spam ; orders
const [,,seeds='6',secs='600',only]=process.argv // only: one setup, 0 to 7
let setup=0
for(const [climbs,limits] of L.modes) for(const strat of ['random','onelane'] as const){
 if(only!==undefined&&setup++!==+only)continue
 const T:Record<string,number>={}; const ex:Record<string,string>={}
 const hit=(k:string,w:string)=>{T[k]=(T[k]??0)+1; ex[k]??=w}
 let t0=performance.now()
 for(let seed=1;seed<=+seeds;seed++){
  const r=L.rng(seed*977); const b=L.createBattle(L.testMap,r); const w=b.world
  w.rules={...L.squadRules,climbsPastFriends:climbs,limitsLanes:limits}
  const passing=new Map<any,number>(); const overl=new Map<string,number>(); const still=new Map<any,{x:number,t:number,rep:boolean}>(); const wallTime=new Map<any,number>()
  const inside=new Map<string,number>()
  for(let i=0;i<+secs*60;i++){
   L.deploy(b,b.cards[0],strat==='onelane'?1:Math.floor(r()*3))
   const rd=w.squads.filter(s=>s.direction===1&&L.canOrder(w,s)); if(rd.length&&r()<L.DT/8)L.orderAdvance(w,rd[Math.floor(r()*rd.length)])
   const pre=w.squads.map(s=>[s,s.passingTo,s.ordered,s.wall,s.halted] as const)
   L.stepBattle(b,L.DT)
   T.maxsquads=Math.max(T.maxsquads??0,w.squads.length); T.maxmen=Math.max(T.maxmen??0,w.soldiers.length)
   for(const [s,p,o,wall] of pre){ if(!s.men.length)continue
     if(p===undefined&&s.passingTo!==undefined)hit('passStart','')
     if(p!==undefined&&s.passingTo===undefined&&!s.wall){ // clear?
       const ov=w.squads.some(q=>q!==s&&q.lane===s.lane&&q.direction===s.direction&&spanInfo(s,q)<13)
       hit(ov?'passAbandonedInside':'passDone',`seed${seed} t${(i/60).toFixed(1)} lane${s.lane} dir${s.direction}`)}
     if(s.direction===-1&&!o&&s.ordered){hit('enemyOrder','');if(wall)hit('enemyOrderFromWall','');
       if(wall&&w.squads.some(q=>q!==s&&q.lane===s.lane&&q.direction===-1&&!q.wall&&!q.ordered&&L.frontOf(q)>L.frontOf(s)))hit('enemyWallSentWhileFriendOpenAhead',`seed${seed} t${(i/60).toFixed(1)} lane${s.lane}`)}
   }
   if(i%10)continue
   for(const s of w.squads){
     const f=L.frontOf(s); const st=still.get(s)
     if(!st||Math.abs(st.x-f)>.01||s.halted||s.settled)still.set(s,{x:f,t:i,rep:false})
     else if(!st.rep&&i-st.t>600&&s.men[0].x>0&&s.men[0].x<960){st.rep=true;hit('still10s',`seed${seed} t${(i/60).toFixed(1)} lane${s.lane} dir${s.direction} x${s.men[0].x.toFixed(0)} pass${s.passingTo}`)}
     for(const m of s.men){const c=L.climbing(w,m); const k='c'+m.id; const v=(inside.get(k+'x')); 
       if(c&&v===m.x)hit('stillOnWall10f',`seed${seed} t${(i/60).toFixed(1)} man${m.id}`); if(c)inside.set(k+'x',m.x);else inside.delete(k+'x')}
     for(const q of w.squads){ if(q===s||q.lane!==s.lane)continue
       if(q.direction!==s.direction){ if(s.direction===1&&-L.frontOf(q)<L.frontOf(s)+13)hit('enemyClose',`seed${seed} t${(i/60).toFixed(1)} apart ${(-L.frontOf(q)-f).toFixed(1)}`)}
       else if(s.men[0].id<q.men[0].id){ const g=spanInfo(s,q); const k=s.men[0].id+'-'+q.men[0].id
         const stand=(s.halted||s.settled)&&(q.halted||q.settled)
         if(g<12.5&&stand){overl.set(k,(overl.get(k)??0)+1); if(overl.get(k)===6)hit('standInside1s',`seed${seed} t${(i/60).toFixed(1)} lane${s.lane} dir${s.direction} gap ${g.toFixed(1)}`)} else overl.delete(k)
         // actual men overlap
         if(s.men.some(a=>q.men.some(c=>Math.abs(a.x-c.x)<4&&Math.abs(a.across-c.across)<4))){inside.set(k,(inside.get(k)??0)+1); if(inside.get(k)===6)hit('menOverlap1s',`seed${seed} t${(i/60).toFixed(1)} lane${s.lane} ${s.halted}${s.settled}${q.halted}${q.settled}`)}else inside.delete(k)
       }
     }}
   for(const wl of w.walls)if(wl.rivals)T.rivalSamples=(T.rivalSamples??0)+1
  }
 }
 console.log(JSON.stringify({climbs,limits,strat,ms:Math.round(performance.now()-t0),T,ex:Object.fromEntries(Object.entries(ex).filter(([,v])=>v))}))
}
