// A real battle with only assault squads sent in, at game size times 3. Shows a man who fires on the move and then one grenade. Run bundle.mjs first.
// node sims/browser/assault.mjs <seed>. Saves assault.png, and prints how long a frame takes to draw.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),55000)
const seed=+(process.argv[2]??1),a=await open(9394,{url:'about:blank'});await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
const d=await a.eval(`(()=>{let q=${seed}*7919;const r=()=>{q=(q*16807)%2147483647;return q/2147483647};
const b=L.createBattle(L.testMap,r),w=b.world,v=L.createSoldierView(),dt=1/60,cols=3,W=640,H=400,z=3;
const c=document.createElement('canvas');c.width=W*cols;c.height=H*3;const x=c.getContext('2d');let i=0;
const paint=(px,py,s)=>{if(i>8)return;x.save();x.beginPath();x.rect((i%3)*W,Math.floor(i/3)*H,W-3,H-3);x.clip();x.translate((i%3)*W+W/2,Math.floor(i/3)*H+H/2);x.scale(z,z);const k=v.shake();x.translate(-px+k.x,-py+k.y);L.drawMap(x,w.map);v.draw(x,w);x.restore();x.fillStyle='#000';x.font='16px sans-serif';x.fillText(s,(i%3)*W+8,Math.floor(i/3)*H+20);i++};
const card=b.cards.find(k=>k.unit.id===L.assaultTrooper.id);let marched=0,blast,at=0,seen;const small=document.createElement('canvas');small.width=1920;small.height=1080;const y=small.getContext('2d');y.scale(2,2);let ms=0,n=0,worst=0;
for(let s=0;s<60*200;s++){card.wait=0;if(s%900===0)L.deploy(b,card,1);if(s%60===0)for(const k of L.squadsToSend(w,1))L.orderAdvance(w,k);
 const mine=w.squads.find(k=>k.direction===1&&k.throwing);if(mine&&!seen){seen=mine.throwing}
 L.stepBattle(b,dt);const ev=[...w.events];v.step(w,dt);
 const m=ev.find(e=>e.type==='shot'&&e.soldier.jogs&&e.soldier.speed>20&&e.soldier.lane===1&&e.soldier.direction===1);if(m&&marched<2&&s%7===0){marched++;paint(m.soldier.x+30,w.map.lanes[1].groundY-10,'firing on the move')}
 if(seen&&!blast&&marched>1){if(seen.time>.5&&!seen.p){seen.p=1;paint(seen.man.x+40,w.map.lanes[1].groundY-10,'throw')}const g=w.grenades.find(g=>g.thrower===seen.man);if(g&&g.time>g.flight*.6&&!g.p){g.p=1;paint(g.to.x-30,w.map.lanes[1].groundY-10,'in the air')}}
 const e=ev.find(e=>e.type==='blast');if(e&&marched>1&&!blast&&seen){blast=e.grenade;at=s}
 if(blast&&[1,12,30,90,240].includes(s-at))paint(blast.to.x,w.map.lanes[1].groundY-10,((s-at)/60).toFixed(2)+' s after');
 if(s%30===0){const t=performance.now();v.draw(y,w);const g=performance.now()-t;ms+=g;n++;worst=Math.max(worst,g)}}
return JSON.stringify({p:c.toDataURL(),info:'drawing '+(ms/n).toFixed(2)+' ms, worst '+worst.toFixed(1)+' ms, blasts now '+v.grenades.blasts().length+', men '+w.soldiers.length})})()`)
const o=JSON.parse(d);console.log(o.info);writeFileSync(S+'/assault.png',Buffer.from(o.p.split(',')[1],'base64'));await a.close();process.exit()
