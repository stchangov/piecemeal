import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),25000)
const a=await open(9385,{url:'about:blank'});await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
const d=await a.eval(`(()=>{const c=document.createElement('canvas');c.width=1800;c.height=1000;const x=c.getContext('2d');x.fillStyle='#c9bd94';x.fillRect(0,0,1800,1000);
const w=L.createWorld(L.testMap,()=>.5),v=L.createSoldierView();const s=L.addSquad(w,L.rifleman,1,1);s.men.forEach((m,i)=>{m.x=300-i*40;m.across=0});v.step(w,1/60);
w.events=s.men.map((m,i)=>({type:'died',soldier:m,headshot:i%2===1}));w.soldiers=[];w.squads=[];w.map={...w.map,lanes:w.map.lanes.map(l=>({...l,walls:[]}))};
let n=0;for(const t of [.5,.8,1.2,2.5]){while(n<t*60){v.step(w,1/60);n++}x.save();x.scale(5,5);x.translate(-60+([.5,.8,1.2,2.5].indexOf(t)%2)*10,-310+[.5,.8,1.2,2.5].indexOf(t)*48);v.draw(x,w);x.restore()}
return c.toDataURL()})()`)
writeFileSync(S+'/death.png',Buffer.from(d.split(',')[1],'base64'));await a.close();process.exit()
