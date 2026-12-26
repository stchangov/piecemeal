// node sims/coverfight.ts '<JSON {name:{aim,covered,ease?,gun:{...weapon overrides, front?}}}>' <lanes 0,1,2> <fights> <scenes> [seed offset]
const R='../src/'
const { testMap } = await import(R+'data/ww2/maps/test.ts'); const { machineGunner:MG, rifleman } = await import(R+'data/ww2/units.ts')
const { squadRules } = await import(R+'data/rules.ts')
const { garrison, seeded } = await import(R+'game/testMap.ts'); const { addSquad, createWorld, stepWorld, takeEvents } = await import(R+'game/world.ts')
const sets=JSON.parse(process.argv[2]), lanes=process.argv[3].split(',').map(Number), runs=+process.argv[4], names=process.argv[5].split(','), off=+(process.argv[6]??0), S=1/60
const map:any={...testMap,enemyHolds:[]}
const q=(a:number[],p:number)=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[Math.min(s.length-1,Math.floor(p*s.length))]:NaN}
const mean=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length, f=(n:number)=>n.toFixed(1), pc=(a:any[],t:(x:any)=>boolean)=>Math.round(a.filter(t).length/a.length*100)+'%'
for(const [set,c] of Object.entries<any>(sets)) for(const name of names) for(const lane of lanes){
 const {front,rounds,...g}=c.gun??{}, b=MG.weapon
 const weapon={...b,...g,suppresses:{...b.suppresses,...(rounds?{rounds}:{})},team:{...b.team,hitShare:{...b.team.hitShare,onWall:{...b.team.hitShare.onWall,...(front?{front}:{})}}}}
 const gunner:any={...MG,weapon}
 const s0=squadRules.suppressed, rules:any={...squadRules,suppressed:{...s0,aim:c.aim??s0.aim,easeTime:c.ease??s0.easeTime,hit:{...s0.hit,covered:c.covered??s0.hit.covered}}}
 const beside=lane===1?0:1, end=map.lanes[lane].walls[1]
 const setUp=(w:any)=>{while(w.squads.some((s:any)=>s.crew&&s.crew.loaded<1))stepWorld(w,S)}
 const gun=(w:any)=>{garrison(w,gunner,lane,1);setUp(w)}
 const send=(w:any,...s:any[])=>{w.walls=w.walls.filter((x:any)=>x.lane!==lane||x.x!==end);for(const k of s)k.ordered=true}
 const reload=(d:number)=>(w:any)=>{gun(w);const m=w.squads[0].men[0],k=addSquad(w,rifleman,lane,-1);k.entering=false;k.men.forEach((n:any,r:number)=>(n.x=m.x+d+14*r));send(w,k);m.reload=0;m.rounds=0;m.burst=0}
 const scenes:any={rush:(w:any)=>{gun(w);send(w,addSquad(w,rifleman,lane,-1))},two:(w:any)=>{gun(w);send(w,addSquad(w,rifleman,lane,-1),addSquad(w,rifleman,lane,-1))},
  flank:(w:any)=>{gun(w);garrison(w,rifleman,beside,-1);send(w,addSquad(w,rifleman,lane,-1))},reload330:reload(330),reload300:reload(300),reload250:reload(250),
  rifles:(w:any)=>{gun(w);garrison(w,rifleman,lane,-1)},guns:(w:any)=>{garrison(w,gunner,lane,1);garrison(w,gunner,lane,-1);setUp(w)},
  gunsOpen:(w:any)=>{w.walls=[];const put=(d:number,x:number)=>{const k=addSquad(w,gunner,lane,d);k.entering=false;k.men.forEach((m:any,r:number)=>(m.x=x-d*14*r))};put(1,320);put(-1,620)}}
 const won:string[]=[],dead:number[]=[],first:number[]=[],last:number[]=[],time:number[]=[],own:number[]=[],both:number[]=[]
 for(let i=1+off;i<=runs+off;i++){ const w=createWorld(map,seeded(i*7919),rules); scenes[name](w); takeEvents(w)
  const n0=w.soldiers.filter((m:any)=>m.direction===-1).length, gs=w.soldiers.filter((m:any)=>m.direction===1&&m.unit===gunner), al=(d:number)=>w.soldiers.some((m:any)=>m.direction===d)
  let t=0,a=NaN,z=Infinity,silent=0,ms=0; const can:any=new Map(w.squads.map((s:any)=>[s,[0,0,0]]))
  for(;t<300&&al(1)&&al(-1);t+=S){stepWorld(w,S);const ev=takeEvents(w),shot=new Set(ev.filter((e:any)=>e.type==='shot').map((e:any)=>e.soldier.squad))
   silent=shot.size?0:silent+S;if(t>8)ms=Math.max(ms,silent) // nobody at all fires
   for(const [s,v] of can){if(!s.crew||!s.men.length)continue;const m=s.crew.gunner;if(shot.has(s)){v[0]=0;v[2]=1}else if(v[2]&&m.reload===undefined&&s.crew.takeOver===0&&s.crew.loaded===1&&m.prone+m.kneel>=1){v[0]+=S;v[1]=Math.max(v[1],v[0])}else v[0]=0}
   if(isNaN(a)&&gs.some((m:any)=>m.health<=0))a=t; if(z===Infinity&&gs.every((m:any)=>m.health<=0))z=t}
  won.push(al(1)&&al(-1)?'o':al(1)?'w':'l');dead.push(n0-w.soldiers.filter((m:any)=>m.direction===-1).length);if(!isNaN(a))first.push(a);last.push(z);time.push(t);own.push(Math.max(...[...can.values()].map((v:any)=>v[1])));both.push(ms)}
 let o=`${set.padEnd(8)} ${name.padEnd(9)} L${lane}: won ${pc(won,x=>x==='w')} lost ${pc(won,x=>x==='l')} open ${pc(won,x=>x==='o')}`
 if(name==='rifles')o+=` | rifles dead mean ${f(mean(dead))} med ${q(dead,.5)} 0:${pc(dead,x=>x===0)} 1-2:${pc(dead,x=>x===1||x===2)} 3+:${pc(dead,x=>x>2)} | first gun man dead med ${f(q(first,.5))} | gun gone med ${f(q(last,.5))} p10 ${f(q(last,.1))} p90 ${f(q(last,.9))} <30s ${pc(last,x=>x<30)}`
 else if(name.startsWith('guns'))o+=` | time med ${f(q(time,.5))} p90 ${f(q(time,.9))} max ${f(q(time,1))} | own longest pause med ${f(q(own,.5))} max ${f(q(own,1))} | nobody fires: med ${f(q(both,.5))} p90 ${f(q(both,.9))} max ${f(q(both,1))}`
 else o+=` | rifles dead ${f(mean(dead))} time ${f(q(time,.5))}`
 console.log(o)}
