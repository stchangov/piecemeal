import * as L from './lib.ts'
import {createSoldierView} from '../../src/render/soldiers.ts'
import {garrison} from '../../src/game/testMap.ts'
import {createWorld,stepWorld} from '../../src/game/world.ts'
// real view: track the vertical position of the helmet through a mock ctx with matrix
function mock(){let m=[1,0,0,1,0,0];const st:any[]=[];const out:any[]=[];let calls=0
 const ctx:any={save(){st.push([...m])},restore(){m=st.pop()},translate(x:number,y:number){m[4]+=m[0]*x+m[2]*y;m[5]+=m[1]*x+m[3]*y},scale(x:number,y:number){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y},rotate(a:number){const c=Math.cos(a),s=Math.sin(a);m=[m[0]*c+m[2]*s,m[1]*c+m[3]*s,-m[0]*s+m[2]*c,-m[1]*s+m[3]*c,m[4],m[5]]},fillRect(x:number,y:number,w:number,h:number){calls++;if(w===44&&h===17)out.push([m[4]+m[0]*x+m[2]*y,m[5]+m[1]*x+m[3]*y])},set fillStyle(v:any){},beginPath(){},moveTo(){},lineTo(){},stroke(){},set strokeStyle(v:any){},set lineWidth(v:any){},set lineJoin(v:any){},set globalAlpha(v:any){},get globalAlpha(){return 1}}
 return{ctx,out,calls:()=>calls}}
const w=createWorld(L.testMap,()=>0.5,{...L.squadRules});const g=garrison(w,L.testMap.cards[0],0,1);L.orderAdvance(w,g)
const v=createSoldierView();let prev:number[]=[];
for(let i=0;i<200;i++){stepWorld(w,L.DT);v.step(w,L.DT);const k=mock();v.draw(k.ctx,w);const ys=k.out.map(o=>o[1]).sort()
 // match by nearest x
 const cur=k.out.map(o=>o);const p=(prev as any[]);for(const o of cur){const q=p.sort((a:any,b:any)=>Math.abs(a[0]-o[0])+Math.abs(a[1]-o[1])-Math.abs(b[0]-o[0])-Math.abs(b[1]-o[1]))[0];if(q&&Math.abs(q[1]-o[1])>2)console.log('step',i,'helmet y',q[1].toFixed(1),'->',o[1].toFixed(1),'x',o[0].toFixed(1))}
 prev=cur as any}
// perf in big battle
const r=L.rng(5),b=L.createBattle(L.testMap,r),W=b.world;const V=createSoldierView();let ts=0,td=0,ms=0,md=0,n=0,cmax=0,men=0,rect=0
for(let i=0;i<400*60;i++){b.cards[0].wait=Math.min(b.cards[0].wait,3);L.deploy(b,b.cards[0],Math.floor(r()*3));let a=performance.now();L.stepBattle(b,L.DT);V.step(W,L.DT);let d=performance.now()-a;ts+=d;ms=Math.max(ms,d);cmax=Math.max(cmax,V.casings());men=Math.max(men,W.soldiers.length)
 if(i%6===0){const k=mock();a=performance.now();V.draw(k.ctx,W);d=performance.now()-a;td+=d;md=Math.max(md,d);n++;rect=Math.max(rect,k.calls())}}
console.log('step avg/max ms',(ts/24000).toFixed(3),ms.toFixed(1),'draw avg/max (no gpu)',(td/n).toFixed(2),md.toFixed(1),'casings max',cmax,'men',men,'rects',rect)
