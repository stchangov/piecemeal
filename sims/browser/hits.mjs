// node sims/browser/bundle.mjs first. Then: node sims/browser/hits.mjs [zones]
// What a bullet does to a man: for every zone a row from the game with the animation page below it, at the same moments after the hit.
// Zones: head, shoulder, chest, belly, leg (one rifle round), burst (seven machine gun rounds), kill (three rifle rounds, the last one kills).
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>{console.log('timeout');process.exit(1)},50000)
const zones=(process.argv[2]??'chest,leg,shoulder,belly,head,burst,kill').split(','),W=300,H=210,Z=1.05
const G=.1334,B={burst:['leg','belly','chest','belly','chest','shoulder','shoulder'].map((z,i)=>[i*G,z,'burst']),kill:[[0,'shoulder','single'],[1.3,'leg','single'],[2.6,'chest','kill']]}
const list=zones.map(z=>({z,hits:B[z]??[[0,z,'single']],T:z==='burst'?[.01,.15,.3,.42,.6,.85,1.1,2]:z==='kill'?[.01,.2,1.31,1.45,2.61,2.68,2.8,3]:[.005,.035,.08,.14,.25,.42,.65,1.3]}))
const [a,b]=await Promise.all([open(9387,{url:'about:blank'}),open(9388,{url:new URL('../../docs/animation-reference.html',import.meta.url).href})])
await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
await b.eval(`window.requestAnimationFrame=()=>0;1`)
const cell=`(r,i,f)=>{x.save();x.beginPath();x.rect(i*${W},r*${H},${W},${H});x.clip();x.translate(i*${W}+190,r*${H}+190);f();x.restore()}`
const make=`const c=document.createElement('canvas');c.width=${8*W};c.height=${list.length*H};const x=c.getContext('2d');x.fillStyle='#c9bd94';x.fillRect(0,0,c.width,c.height);const cell=${cell};`
const ours=await a.eval(`(()=>{${make}
${JSON.stringify(list)}.forEach(({hits,T},r)=>{const w=L.createWorld({...L.testMap,lanes:L.testMap.lanes.map(l=>({...l,walls:[]}))},()=>.5),v=L.createSoldierView(),[m]=L.addSquad(w,{...L.rifleman,squadSize:1},1,1).men,[foe]=L.addSquad(w,{...L.rifleman,squadSize:1},1,-1).men;foe.x=800;Object.assign(m,{x:300,across:0,state:'fighting',raised:1,speed:0,jogs:false});for(let i=0;i<60;i++)v.step(w,1/60);
let n=0,k=0;T.forEach((t,i)=>{while(n<=t*60){while(k<hits.length&&hits[k][0]*60<=n){const [,z,f]=hits[k++];L.hitPlaces.standing.splice(0,9,z);foe.unit.weapon.bullet.force=f==='kill'?'single':f;w.events.push({type:'shot',soldier:foe,target:m,hit:true},{type:'hit',soldier:m,fatal:f==='kill'});if(f==='kill'){w.events.push({type:'died',soldier:m,headshot:false});w.soldiers=[foe]}}v.step(w,1/60);n++}
cell(r,i,()=>{x.scale(${Z}*147/36,${Z}*147/36);x.translate(-300,-w.map.lanes[1].groundY);v.draw(x,w)})})});return c.toDataURL()})()`)
const page=await b.eval(`(()=>{cv.width=${8*W};cv.height=${list.length*H};const x=g;x.setTransform(1,0,0,1,0,0);x.fillStyle='#c9bd94';x.fillRect(0,0,cv.width,cv.height);const cell=${cell};
${JSON.stringify(list)}.forEach(({hits,T},r)=>{const m=HITS.man('Rifleman','C',hits.map(([t,z,f])=>[t,z,f==='kill'?'kill':f==='burst'?'mg':'rifle']),{seed:5});T.forEach((t,i)=>cell(r,i,()=>{x.scale(${Z},${Z});HITS.draw(m,t)}))});return cv.toDataURL()})()`)
if(!page||!ours){console.log('no picture');process.exit(1)}
const both=await a.eval(`(async()=>{const im=await Promise.all(${JSON.stringify([ours,page])}.map(s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s})));const c=document.createElement('canvas');c.width=im[0].width;c.height=${2*H*list.length};const x=c.getContext('2d');for(let r=0;r<${list.length};r++)im.forEach((q,i)=>x.drawImage(q,0,r*${H},c.width,${H},0,(2*r+i)*${H},c.width,${H}));return c.toDataURL()})()`)
writeFileSync(`${S}/hits.png`,Buffer.from(both.split(',')[1],'base64'))
console.log(S+'/hits.png')
await Promise.race([Promise.all([a.close(),b.close()]),new Promise(r=>setTimeout(r,1500))]);process.exit()
