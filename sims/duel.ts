// node duel.ts '<json>' from-to. Two sides: a (left, the player) and b (right). Each {in, lane, orders, ...}
import { testMap } from '../src/data/ww2/maps/test.ts'
import { squadRules } from '../src/data/rules.ts'
import { seeded } from '../src/game/testMap.ts'
import { canOrder, isLaneFull, orderAdvance, squadsToSend } from '../src/game/orders.ts'
import { addSquad, createWorld, stepWorld, takeEvents } from '../src/game/world.ts'
import { frontOf } from '../src/game/walls.ts'
const c:any=JSON.parse(process.argv[2]); const [from,to]=process.argv[3].split('-').map(Number); const S=1/60, D=0.1
const rules:any={...squadRules,...(c.rules??{})}, W=960, map:any=testMap, unit=(d:number)=>d===1?map.cards[0]:map.waves.pile[0]
const max=(c.minutes??15)*60, SIZES=c.sizes??[1,1,1,4,1,1,1,5,1,1,1,6]
const blank=()=>({win:0,lost:0,in:0,orders:0,stack:0,near:0,far:0,passed:0,took:0,died:0,idle:0,past:0})
const A=blank(),B=blank(); let n=0,time=0,draw=0,filled=0,crowd=0; const lostList:number[]=[]
for(let s=from;s<=to;s++){ n++
 const w=createWorld(map,seeded(s*104729+17),rules); let t=0,winner=0; const morale:any={1:c.morale??100,'-1':c.morale??100}
 const mk=(d:number,p:any,o:any)=>{ const r=seeded(s*7919+(d===1?0:13)); 
  const u=(q:any)=>d===1?frontOf(q):W+frontOf(q)            // how far a squad has come, from its own edge
  const foe=(q:any)=>d===1?-frontOf(q):-frontOf(q)+0; const fu=(q:any)=>d===1?-frontOf(q):W-frontOf(q) // where an enemy's front is, on the same scale
  const sq=(l:number)=>w.squads.filter((q:any)=>q.direction===d&&q.lane===l) as any[], en=(l:number)=>w.squads.filter((q:any)=>q.direction===-d&&q.lane===l) as any[]
  const walls=(l:number)=>w.walls.filter((x:any)=>x.lane===l).sort((a:any,b:any)=>(a.x-b.x)*d) as any[]; const wu=(x:any)=>d===1?x.x:W-x.x
  const foes=(l:number,a:number,z:number)=>en(l).reduce((k,q)=>k+(fu(q)>=a-10&&fu(q)<=z?q.men.length:0),0)
  const help=(l:number,z:number,not?:any)=>{ let k=0; for(const q of w.squads as any[]) if(q!==not&&q.direction===d&&Math.abs(q.lane-l)<=1&&(q.settled||q.halted)&&z-u(q)<420&&u(q)<z) k+=q.men.length*(q.lane===l?.8:.4); return k }
  const stretch=(l:number,q?:any)=>{ const f=q?u(q):wu(walls(l)[0]); return {f,z:(walls(l).map(wu).find(x=>x>f+20)??900)+60} }
  const odds=(l:number,k:number,q?:any)=>{ const {f,z}=stretch(l,q), e=foes(l,f,z); return e===0?9:(k+help(l,z,q))/e }
  const GO=p.go??1.6; let card=p.first??0, order:number[]=[], due=0, at=0; const queue:number[]=[], waited=new Map<any,number>()
  const put=(l:number)=>{ addSquad(w,unit(d),l,d as any); if(t<300)o.in++ }
  const open=()=>[0,1,2].filter(l=>!isLaneFull(w,l,d as any))
  const turn=()=>{ const op=open(); if(!op.length) return -1; if(!order.length) order=[0,1,2]; const dd=order.filter(l=>op.includes(l)); const ch=dd.length?dd:op; const l=ch[Math.floor(r()*ch.length)]; if(dd.length) order.splice(order.indexOf(l),1); return l }
  const smart=()=>{ let best=-1,score=-1; for(const l of open()){ const a=walls(l)[0], mine=a.holder?.direction===d, coming=sq(l).some(q=>!q.wall&&u(q)<wu(a)); let v
    if(!mine&&!coming) v=100-(foes(l,0,wu(a)+250)?0:10); else { const k=odds(l,5); if(mine&&a.holder.men.length<=2&&!coming) v=50; else if(k>=GO) v=10+Math.min(k,9); else v=p.lane==='save'?-1:k }
    if(v>score){score=v;best=l} } return best }
  return ()=>{ card-=S
   if(p.in==='gather'){ if(card<=0){ due++; card+=10+(r()*2-1); const need=SIZES[at%SIZES.length]; if(due>=need){ due-=need; at++; if(need===1) queue.push(-1); else { const m=Math.floor(r()*3), list=p.fist?Array(need).fill(m):[m,m,...(m===1?[0,2]:[1,1])]; while(list.length<need) list.push([0,1,2].find(l=>list.filter(x=>x===l).length<2)??m); queue.push(...list) } } }
     while(queue.length){ let l=queue[0]; if(l>=0&&p.fist){ queue.shift(); put(l); w.squads.at(-1)!.ordered=true; continue } if(l<0||isLaneFull(w,l,d as any)){ l=turn(); if(l<0) break } queue.shift(); put(l) } }
   else if(card<=0){ const l=p.lane==='smart'||p.lane==='save'?smart():p.in==='wave'||p.lane==='turn'?turn():(()=>{const x=Math.floor(r()*3); return isLaneFull(w,x,d as any)?-1:x})(); if(l>=0){ put(l); card=(p.every??10)+(p.in==='wave'?r()*2-1:0) } else { card=0; if(t<300)o.idle+=S } }
   const go=(q:any)=>{ if(orderAdvance(w,q)&&t<300) o.orders++ }
   if(p.orders==='random'){ const q=w.squads.filter((x:any)=>x.direction===d&&canOrder(w,x)); if(q.length&&r()<S/8) go(q[Math.floor(r()*q.length)]) }
   if(p.orders==='logic'){ const q=squadsToSend(w,d as any); for(const k of waited.keys()) if(!q.includes(k)) waited.delete(k); for(const k of q){ const x=(waited.get(k)??0)+S; waited.set(k,x); if(x>=2) go(k) } }
   if(p.orders==='smart'&&Math.round(t*60)%30===0) for(let l=0;l<3;l++) for(const q of sq(l)){ if(!canOrder(w,q)) continue; const {f,z}=stretch(l,q), e=foes(l,f,z), k=odds(l,q.men.length,q), m=q.men.length, first=q.wall===walls(l)[0]
     const near=sq(l).find(x=>x!==q&&!x.wall&&u(x)<u(q)&&u(q)-u(x)<150)
     let g=false
     if(q.settled&&!q.wall) g=m>=3&&(e===0||k>=GO)
     else if(!q.wall) g=e>0&&k>=GO+.6&&m>=2
     else if(first) g=!!near&&!near.settled&&m>=3&&e>0&&k>=GO
     else g=(!!near||!!rules.ownSquads&&isLaneFull(w,l,d as any))&&e===0&&m>=3
     if(g) go(q) } } }
 const stepA=mk(1,c.a,A), stepB=mk(-1,c.b,B); const pass=new Map<any,string>(), past=new Set<any>(); let lostA=0
 for(let i=0;t<max&&!winner;i++){ t=i*S; if(i%2){stepA();stepB()} else {stepB();stepA()}
  stepWorld(w,S)
  for(const e of takeEvents(w) as any[]) if(e.type==='died'){ const d=e.soldier.direction; if(t<300) (d===1?A:B).lost++; if(d===1&&t<300) lostA++; morale[d]-=.4*(t>=(c.dbl??480)?2:1) }
  if(i%6===0){ const z:any={1:0,'-1':0}; for(let l=0;l<3;l++){ const has=(d:number,a:number,b:number)=>w.soldiers.some((m:any)=>m.lane===l&&m.direction===d&&m.x>=a&&m.x<=b)
     if(has(1,760,900)&&!has(-1,760,900)) z[1]++; if(has(-1,60,200)&&!has(1,60,200)) z[-1]++
     if(t<300) for(const [d,o] of [[1,A],[-1,B]] as any){ const ws=w.walls.filter((x:any)=>x.lane===l).sort((a:any,b:any)=>(a.x-b.x)*d) as any[]
       if(ws[0].holder?.direction===d) o.near+=D; if(ws[1].holder?.direction===d) o.far+=D
       for(const wl of ws) if(wl.holder?.direction===d) o.stack+=D*w.squads.filter((q:any)=>q!==wl.holder&&q.lane===l&&q.direction===d&&!q.entering&&q.men[0].x*d<wl.x*d-14&&q.men[0].x*d>wl.x*d-120&&['standing','fighting'].includes(q.men[0].state)).length }
     crowd=Math.max(crowd,w.squads.filter((q:any)=>q.lane===l&&q.direction===1).length,w.squads.filter((q:any)=>q.lane===l&&q.direction===-1).length) }
   const f=t>=(c.dbl??480)?2:1, Z=[0,.5,1.25,2.5]; morale[-1]-=Z[z[1]]*D*f; morale[1]-=Z[z[-1]]*D*f }
  if(t<300) for(const q of w.squads as any[]){ if(q.passedFriend&&!pass.has(q)) pass.set(q,'go'); if(pass.get(q)==='go'&&q.wall) pass.set(q,'took')
    if(q.direction===-1&&q.men[0].x<map.lanes[q.lane].walls[0]) past.add(q) }
  if(t<300||i%60===0) for(const [q,v] of pass) if(v==='go'&&q.men.length===0) pass.set(q,'died')
  if(!c.noEnd){ if(morale[1]<=0&&morale[-1]<=0) winner=2; else if(morale[1]<=0) winner=-1; else if(morale[-1]<=0) winner=1 } }
 if(!winner&&!c.noEnd) winner=morale[1]>morale[-1]+5?1:morale[-1]>morale[1]+5?-1:2
 if(winner===1)A.win++; else if(winner===-1)B.win++; else draw++
 time+=t; filled+=(w as any).filled??0; B.past+=past.size; lostList.push(lostA); for(const [q,v] of pass){ const o=q.direction===1?A:B; o.passed++; if(v==='took')o.took++; if(v==='died')o.died++ } }
const m=lostList.reduce((a,b)=>a+b,0)/n, se=Math.sqrt(lostList.reduce((a,b)=>a+(b-m)**2,0)/n/n)
const f=(x:number)=>Math.round(x/n*10)/10
console.log(JSON.stringify({name:c.name,win:Math.round(A.win/n*100)+'%',lose:Math.round(B.win/n*100)+'%',time:f(time/60),lostA:f(A.lost),se:Math.round(se*10)/10,lostB:f(B.lost),inA:f(A.in),inB:f(B.in),ordA:f(A.orders),stackA:f(A.stack),stackB:f(B.stack),nearA:f(A.near),farA:f(A.far),nearB:f(B.near),farB:f(B.far),passA:f(A.passed),tookA:f(A.took),diedA:f(A.died),passB:f(B.passed),diedB:f(B.died),pastB:f(B.past),filled:f(filled),idleA:f(A.idle),crowd}))
