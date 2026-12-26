// node sims/lane.ts <walls, e.g. 315,645> <lane> <fights each> <scenes, e.g. rush,two or all>: a gun on its sandbags in one lane, with its walls where you say.
// Won is how often the left side, the gun, is the only one left. Open is still undecided after 3 minutes.
const R='../src/'
const { testMap } = await import(R+'data/ww2/maps/test.ts'); const { machineGunner, rifleman } = await import(R+'data/ww2/units.ts')
const { garrison, seeded } = await import(R+'game/testMap.ts'); const { addSquad, createWorld, stepWorld, takeEvents } = await import(R+'game/world.ts')
const walls=process.argv[2].split(',').map(Number), lane=+process.argv[3], runs=+(process.argv[4]??100), S=1/60
const map:any={...testMap,enemyHolds:[],lanes:testMap.lanes.map((l:any,i:number)=>i===lane?{...l,walls}:l)}; const beside=lane===1?0:1
const setUp=(w:any)=>{while(w.squads.some((q:any)=>q.crew&&q.crew.loaded<1))stepWorld(w,S)}
const gun=(w:any)=>{garrison(w,machineGunner,lane,1);setUp(w)}
const row=(w:any,l:number,x:number)=>{const q=addSquad(w,rifleman,l,-1);q.entering=false;q.men.forEach((m:any,r:number)=>(m.x=x+14*r));return q}
/** Sent on for good, so it stops neither at its own wall, which is taken away, nor to shoot. */
const send=(w:any,...squads:any[])=>{w.walls=w.walls.filter((x:any)=>x.lane!==lane||x.x!==walls[1]);for(const q of squads)q.ordered=true}
/** The gun starts its reload when a squad jogging at it is this far away. */
const reload=(away:number)=>(w:any)=>{gun(w);const g=w.squads[0].men[0];send(w,row(w,lane,g.x+away));g.reload=0;g.rounds=0;g.burst=0}
const scenes:any={
 rush:(w:any)=>{gun(w);send(w,addSquad(w,rifleman,lane,-1))},
 two:(w:any)=>{gun(w);send(w,addSquad(w,rifleman,lane,-1),addSquad(w,rifleman,lane,-1))},
 flank:(w:any)=>{gun(w);garrison(w,rifleman,beside,-1);send(w,addSquad(w,rifleman,lane,-1))},
 reload330:reload(330),reload300:reload(300),reload250:reload(250),
 rifles:(w:any)=>{gun(w);garrison(w,rifleman,lane,-1)},
 guns:(w:any)=>{garrison(w,machineGunner,lane,1);garrison(w,machineGunner,lane,-1);setUp(w)},
}
const names=!process.argv[5]||process.argv[5]==='all'?Object.keys(scenes):process.argv[5].split(',')
for(const name of names){ let won=0,lost=0,open=0,time=0,both=0
 for(let s=1;s<=runs;s++){ const w=createWorld(map,seeded(s*7919)); scenes[name](w); takeEvents(w)
  const alive=(d:number)=>w.soldiers.some((m:any)=>m.direction===d); let t=0; const fired=new Set<number>()
  for(;t<180&&alive(1)&&alive(-1);t+=S){stepWorld(w,S);for(const e of takeEvents(w))if(e.type==='shot')fired.add(e.soldier.direction)}
  if(alive(1)&&alive(-1))open++;else if(alive(1))won++;else lost++; time+=t; if(fired.size===2)both++ }
 const p=(n:number)=>Math.round(n/runs*100)+'%'
 console.log(`walls ${walls} lane ${lane} ${name}: won ${p(won)}, lost ${p(lost)}, open ${p(open)}, ${Math.round(time/runs)} s, both sides fired ${p(both)}`) }
