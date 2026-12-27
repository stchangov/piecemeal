// Squads that wait for an order, and men who jog off the map at the far end. Run bundle.mjs first.
// Saves waiting-<seconds>.png from a battle where the player gives no orders, and off-<n>.png of a gun team and a rifle squad leaving.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),60000)
const b=await open(9397,{url:'about:blank'})
await b.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
await b.eval(`window.shoot=(w,v,t,x0=0)=>{const o=document.createElement('canvas');o.width=1920;o.height=1080;const x=o.getContext('2d');x.scale(2,2);L.drawMap(x,L.testMap);v.draw(x,w);L.drawOrderSigns(x,w,undefined,t);return o.toDataURL()};1`)
const save=(n,d)=>d&&writeFileSync(S+'/'+n+'.png',Buffer.from(d.split(',')[1],'base64'))
const seed=process.argv[2]??3
await b.eval(`{const r=L.seeded(${seed});window.B=L.createBattle(L.testMap,r);window.V=L.createSoldierView();window.T=0;window.play=s=>{for(const e=T+s;T<e;T+=L.STEP){for(const c of B.cards)L.deploy(B,c,Math.floor(r()*3));L.stepBattle(B,L.STEP);V.step(B.world,L.STEP)}}};1`)
for(const t of [30,60,90,120,180]){await b.eval(`play(${t}-T);1`);save('waiting-'+t,await b.eval('shoot(B.world,V,.25)'))}
await b.eval(`{const w=window.W=L.createWorld({...L.testMap,enemyHolds:[]},()=>.5);const v=window.V2=L.createSoldierView();
L.testMap.cards.forEach((u,l)=>{const s=L.addSquad(w,u,l,1);s.ordered=true;s.entering=false;s.men.forEach((m,i)=>m.x=820-14*i)});L.addSquad(w,L.testMap.waves.pile[0],1,-1);
window.go=s=>{for(let t=0;t<s;t+=L.STEP){L.stepWorld(w,L.STEP);v.step(w,L.STEP)}}};1`)
for(let i=0;i<4;i++){await b.eval('go(.9);1');save('off-'+i,await b.eval('shoot(W,V2,0)'))}
await b.close();process.exit()
