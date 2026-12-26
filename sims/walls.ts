// node sims/walls.ts <rules as JSON> <0|1: also order the squad climbing past on> <attacks each> <lanes, e.g. 0,1,2> <walls of the bottom lane, e.g. 315,645>
const R='../src/'
const { testMap } = await import(R+'data/ww2/maps/test.ts'); const { squadRules } = await import(R+'data/rules.ts')
const { garrison, seeded } = await import(R+'game/testMap.ts'); const { addSquad, createWorld, stepWorld, takeEvents } = await import(R+'game/world.ts')
const { orderAdvance } = await import(R+'game/orders.ts')
const [RJ, send, runs] = [JSON.parse(process.argv[2]), process.argv[3]==='1', +(process.argv[4]??400)]; const bottom=process.argv[6]?.split(',').map(Number)??testMap.lanes[2].walls; const auto=!!({...squadRules,...RJ}).climbsPastFriends
const rules={...squadRules, ...RJ}; const map={...testMap, lanes: testMap.lanes.map((l,i)=>i===2?{...l,walls:bottom}:l)}; const [rifle]=map.cards; const S=1/60
function attack(lane:number,{support,flank,defenders=1}:any){ const next=lane===1?0:1; let won=0,lost=0,taken=0
 for(let s=1;s<=runs;s++){ const w=createWorld(map,seeded(s*7919),rules); const [near,far]=map.lanes[lane].walls
  garrison(w,rifle,lane,-1); const on=garrison(w,rifle,lane,1); if(flank) garrison(w,rifle,next,1)
  const put=(d:any,x:number)=>{const q=addSquad(w,rifle,lane,d);q.entering=false;q.men.forEach((m:any,r:number)=>Object.assign(m,{x:x-d*(14*r+.5),speed:0,jogs:false}));return q}
  if(defenders===2) put(-1,far+38.4); const charge=support?put(1,near-38.4):on
  for(let i=0;i<6;i++) stepWorld(w,S); if(!(auto&&support)&&!orderAdvance(w,charge)) throw new Error('refused '+lane)
  const alive=(d:number)=>w.soldiers.some((m:any)=>m.direction===d); const n=w.soldiers.filter((m:any)=>m.direction===1).length
  for(let t=0,q=0;t<120&&q<12&&alive(1)&&alive(-1);t+=S){if(auto&&support&&send&&!charge.wall&&!charge.ordered)orderAdvance(w,charge);stepWorld(w,S);q=takeEvents(w).length?0:q+S}
  if(!alive(-1)){won++;lost+=n-w.soldiers.filter((m:any)=>m.direction===1).length} }
 return `${Math.round(won/runs*100)}% (${won?(lost/won).toFixed(1):'-'})` }
const T:any={alone:{},support:{support:1},flank:{flank:1},'2v2':{support:1,defenders:2},'3v2':{support:1,flank:1,defenders:2}}
const only=process.argv[5]?.split(',').map(Number)??[0,1,2]
for(const k in T) console.log(`${process.argv[2]} send=${+send} ${k}: `+only.map(l=>attack(l,T[k])).join(' / '))
