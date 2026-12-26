// Squads jogging at a loaded gun and at a rifle wall, at game size times 3. Run bundle.mjs first.
// node sims/browser/jogBattle.mjs <seed> <three moments in seconds>. Saves jogBattle.png.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),40000)
const seed=+(process.argv[2]??1),a=await open(9397,{url:'about:blank'});await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
const d=await a.eval(`(()=>{let q=${seed}*7919;const r=()=>{q=(q*16807)%2147483647;return q/2147483647};
const w=L.createWorld({...L.testMap,enemyHolds:[]},r),v=L.createSoldierView(),W=640,H=300,z=3,c=document.createElement('canvas');c.width=W*3;c.height=H*3;const x=c.getContext('2d');
L.garrison(w,L.machineGunner,0,-1);L.garrison(w,L.rifleman,1,-1);L.garrison(w,L.machineGunner,2,-1);
const s=[[L.rifleman,0],[L.assaultTrooper,1],[L.assaultTrooper,2]].map(([u,l])=>{const k=L.addSquad(w,u,l,1);k.entering=false;k.men.forEach((m,i)=>m.x=150-i*14);return k}),at=("${process.argv[3]??'3.6,4.4,5.5'}").split(',').map(Number);let i=0;
for(let n=0;n<60*10&&i<3;n++){L.stepWorld(w,1/60);v.step(w,1/60);if(n/60>=at[i]){s.forEach((k,row)=>{if(!k.men.length)return;const X=k.men.reduce((m,o)=>m+o.x,0)/k.men.length+20,Y=w.map.lanes[row].groundY-18;
x.save();x.beginPath();x.rect(i*W,row*H,W-3,H-3);x.clip();x.translate(i*W+W/2,row*H+H/2);x.scale(z,z);x.translate(-X,-Y);L.drawMap(x,w.map);v.draw(x,w);x.restore();x.fillStyle='#000';x.font='16px sans-serif';x.fillText(k.men[0].unit.id+' '+(n/60).toFixed(1)+' s, fire '+k.suppression.level.toFixed(2),i*W+8,row*H+20)});i++}}
return c.toDataURL()})()`)
if(d)writeFileSync(S+'/jogBattle.png',Buffer.from(d.split(',')[1],'base64'));await a.close();process.exit()
