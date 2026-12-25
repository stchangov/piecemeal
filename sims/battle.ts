// node sims/battle.ts <rules as JSON> <never|random|logic|spam> <seeds from-to>: battles of 5 minutes
const R='../src/'
const { testMap } = await import(R+'data/ww2/maps/test.ts'); const { squadRules } = await import(R+'data/rules.ts')
const { seeded } = await import(R+'game/testMap.ts'); const { createBattle, deploy, stepBattle } = await import(R+'game/battle.ts')
const { orderAdvance, canOrder, squadsToSend } = await import(R+'game/orders.ts'); const { takeEvents } = await import(R+'game/world.ts')
const [RJ,mode,[from,to]]=[JSON.parse(process.argv[2]),process.argv[3],process.argv[4].split('-').map(Number)]; const S=1/60
let out={mine:0,theirs:0,past:0,cards:0,far:0,ends:0,first:0}
for(let s=from;s<=to;s++){ const r=seeded(s*7919), b=createBattle(testMap,r); b.world.rules={...squadRules,...RJ}; let got=0;const passed=new Set(), waited=new Map<any,number>()
 for(let i=0;i<300*60;i++){ if(mode==='spam'?deploy(b,b.cards[0],1):deploy(b,b.cards[0],Math.floor(r()*3)))out.cards++
  if(mode==='random'){const q=b.world.squads.filter((x:any)=>x.direction===1&&canOrder(b.world,x)); if(q.length&&r()<S/8) orderAdvance(b.world,q[Math.floor(r()*q.length)])}
  if(mode==='logic'){const q=squadsToSend(b.world,1); for(const k of waited.keys()) if(!q.includes(k)) waited.delete(k); for(const k of q){const t=(waited.get(k)??0)+S; waited.set(k,t); if(t>=2) orderAdvance(b.world,k)}}
  stepBattle(b,S); for(const e of takeEvents(b.world)) if(e.type==='died') e.soldier.direction===1?out.mine++:out.theirs++
  for(const q of b.world.squads) if(q.direction===-1&&q.men[0].x<testMap.lanes[q.lane].walls[0]) passed.add(q); if(i%60===0)for(const q of b.world.squads){if(q.direction===1&&q.men[0].x>testMap.lanes[q.lane].walls[1]){out.far++;if(!got&&q.men[0].x>780){got=i/60;out.ends++;out.first+=got}}}}
 out.past+=passed.size }
out.first=Math.round(out.first/Math.max(1,out.ends));console.log(JSON.stringify({rules:RJ,mode,seeds:to-from+1,...out}))
