// node sims/gun.ts <fights each> <lanes, e.g. 0,1,2>: one gun team against one rifle squad, without pinning. How often the gun wins, and what is left of it.
const R='../src/'
const { testMap } = await import(R+'data/ww2/maps/test.ts'); const { machineGunner, rifleman } = await import(R+'data/ww2/units.ts')
const { garrison, seeded, withoutWalls } = await import(R+'game/testMap.ts'); const { addSquad, createWorld, stepWorld, takeEvents } = await import(R+'game/world.ts')
const runs=+(process.argv[2]??200), lanes=(process.argv[3]??'0,1,2').split(',').map(Number), S=1/60
// Steps until the gun on its wall is loaded, however long that takes.
const setUp=(w:any)=>{while(w.squads.some((q:any)=>q.crew&&q.crew.loaded<1))stepWorld(w,S)}
const setups:any={
 'both walk in, no walls':(w:any,l:number)=>{addSquad(w,machineGunner,l,1);addSquad(w,rifleman,l,-1)},
 'gun set up on its wall, rifles walk in':(w:any,l:number)=>{garrison(w,machineGunner,l,1);setUp(w);addSquad(w,rifleman,l,-1)},
 'both on their walls, gun set up':(w:any,l:number)=>{garrison(w,machineGunner,l,1);setUp(w);garrison(w,rifleman,l,-1)},
}
for(const [name,put] of Object.entries<any>(setups)) console.log(name+': '+lanes.map(lane=>{ let won=0,open=0,killed=0,shots=0,first=0,fired=0
 for(let s=1;s<=runs;s++){ const w=createWorld(name.includes('no walls')?withoutWalls(testMap):testMap,seeded(s*7919)); put(w,lane); const alive=(d:number)=>w.soldiers.filter((m:any)=>m.direction===d).length
  let t=0,at=0; for(;t<180&&alive(1)&&alive(-1);t+=S){stepWorld(w,S); for(const e of takeEvents(w)) if(e.type==='shot'&&e.soldier.direction===1){shots++;at||=t}}
  if(at){fired++;first+=at} if(alive(1)&&alive(-1)) open++; else if(alive(1)) won++; killed+=5-alive(-1) }
 return `lane ${lane} gun wins ${Math.round(won/runs*100)}%, undecided ${Math.round(open/runs*100)}%, kills ${(killed/runs).toFixed(1)} of 5, ${Math.round(shots/runs)} rounds, first after ${(first/Math.max(1,fired)).toFixed(1)} s in ${Math.round(fired/runs*100)}%`}).join(' | '))
