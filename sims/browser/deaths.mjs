// node sims/browser/bundle.mjs first. Then: node sims/browser/deaths.mjs [name of a death in src/data/deaths.ts] [its button on the page]
// One picture per death: the game on top, the animation page below, at the same moments after the hit.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>{console.log('timeout');process.exit(1)},50000)
const all=[['kneeDeath','Down on one knee'],['spinDeath','Spun around'],['lastShotsDeath','Last shots'],['leanDeath','Leaning on his rifle'],['rollingHelmetDeath','Rolling helmet']]
const list=process.argv[2]?[[process.argv[2],process.argv[3]]]:all
const times={spinDeath:[.05,.18,.3,.42,.6,.8,1.05,2],lastShotsDeath:[.1,.3,.58,.68,.78,.9,1.2,2.2],rollingHelmetDeath:[.1,.3,.6,.8,1.2,1.8,2.6,3.6]},usual=[.1,.35,.7,1.2,1.62,1.8,2.1,3]
const [a,b]=await Promise.all([open(9385,{url:'about:blank'}),open(9386,{url:new URL('../../docs/animation-reference.html',import.meta.url).href})])
await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
await b.eval(`window.requestAnimationFrame=()=>0;1`)
for(const [name,button] of list){const T=times[name]??usual,W=330,H=230
const ours=await a.eval(`(()=>{L.smallArmsDeaths.often=[{death:L.${name},share:1}];L.smallArmsDeaths.rare=[];const c=document.createElement('canvas');c.width=${T.length*W};c.height=${H};const x=c.getContext('2d');x.fillStyle='#c9bd94';x.fillRect(0,0,c.width,c.height);
const w=L.createWorld({...L.testMap,lanes:L.testMap.lanes.map(l=>({...l,walls:[]}))},()=>.5),v=L.createSoldierView(),[m]=L.addSquad(w,{...L.rifleman,squadSize:1},1,1).men;Object.assign(m,{x:300,across:0,state:'fighting',raised:1,speed:0,jogs:false});for(let i=0;i<60;i++)v.step(w,1/60);
w.events=[{type:'hit',soldier:m,fatal:true},{type:'died',soldier:m,headshot:false}];w.soldiers=[];w.squads=[];v.step(w,1/60);let n=0;
${JSON.stringify(T)}.forEach((t,i)=>{while(n<t*60){v.step(w,1/60);n++}x.save();x.beginPath();x.rect(i*${W},0,${W},${H});x.clip();x.translate(i*${W}+215,205);x.scale(147/36,147/36);x.translate(-300,-w.map.lanes[1].groundY);v.draw(x,w);x.restore()});return c.toDataURL()})()`)
const page=await b.eval(`(()=>{[...document.querySelectorAll('button')].find(q=>q.textContent===${JSON.stringify(button)}).click();const c=document.createElement('canvas');c.width=${T.length*W};c.height=${H};const x=c.getContext('2d');let now=1000;last=null;const k=cv.width/780;
${JSON.stringify(T)}.forEach((t0,i)=>{while(t<t0+.35){frame(now);now+=1000/60}x.drawImage(cv,(780-X-215)*k,(G-205)*k,${W}*k,${H}*k,i*${W},0,${W},${H})});return c.toDataURL()})()`)
const both=await a.eval(`(async()=>{const im=await Promise.all(${JSON.stringify([ours,page])}.map(s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s})));const c=document.createElement('canvas');c.width=im[0].width;c.height=${2*H};const x=c.getContext('2d');im.forEach((q,i)=>x.drawImage(q,0,i*${H}));return c.toDataURL()})()`)
writeFileSync(`${S}/${name}.png`,Buffer.from(both.split(',')[1],'base64'))}
await a.close();await b.close();process.exit()
