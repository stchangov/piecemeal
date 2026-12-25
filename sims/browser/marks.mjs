// node sims/browser/bundle.mjs first. Then: node sims/browser/marks.mjs [strengths]. The marked wall in each strength, big and at game size, with men behind and in front. Saves marks.png.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>{console.log('timeout');process.exit(1)},30000)
const list=(process.argv[2]??'0,0.3,0.5,0.7').split(',').map(Number)
const a=await open(9385,{url:'about:blank'});await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
const d=await a.eval(`(()=>{const list=${JSON.stringify(list)},W=460,c=document.createElement('canvas');c.width=W*list.length;c.height=720;const x=c.getContext('2d');x.fillStyle=L.testMap.colors.ground;x.fillRect(0,0,c.width,c.height);
const w=L.createWorld(L.testMap,()=>.5),v=L.createSoldierView();const near=L.addSquad(w,{...L.rifleman,squadSize:2},1,1);near.men.forEach((m,i)=>Object.assign(m,{x:[392,352][i],across:[24,-10][i],speed:0,jogs:false,state:'standing'}));for(let i=0;i<60;i++)v.step(w,1/60);
list.forEach((s,i)=>{L.laneArrow.wallMark.white=s;for(const [z,ox,oy,h] of [[6,230,330,480],[2,230,130,240]]){x.save();x.beginPath();x.rect(i*W,z===6?0:480,W,h);x.clip();x.translate(i*W+ox,(z===6?0:480)+oy);x.scale(z,z);x.translate(-380,-360);v.draw(x,w,s?{lane:1,x:380}:undefined);x.restore()}
x.fillStyle='#000';x.font='20px sans-serif';x.fillText(s?'strength '+s:'not marked',i*W+12,28)});return c.toDataURL()})()`)
writeFileSync(S+'/marks.png',Buffer.from(d.split(',')[1],'base64'));await a.close();process.exit()
