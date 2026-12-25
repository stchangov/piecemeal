// node sims/browser/bundle.mjs first. Then: node sims/browser/slide.mjs
// A man killed while jogging: the animation page on top, then the game at four points in his step, at the same moments after the hit. Saves slide.png.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>{console.log('timeout');process.exit(1)},50000)
const T=[0,.05,.1,.15,.25,.34,.44,.54,.8,1.6],W=190,H=130
const [a,b]=await Promise.all([open(9385,{url:'about:blank'}),open(9386,{url:new URL('../../docs/animation-reference.html',import.meta.url).href})])
await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
await b.eval(`window.requestAnimationFrame=()=>0;1`)
const page=await b.eval(`(()=>{[...document.querySelectorAll('button')].find(q=>q.textContent==='Killed while jogging').click();const c=document.createElement('canvas');c.width=${T.length*W};c.height=${H};const x=c.getContext('2d');let now=1000;last=null;const k=cv.width/780;
${JSON.stringify(T)}.forEach((t0,i)=>{while(t<t0+2.001){frame(now);now+=1000/60}x.drawImage(cv,(340-50)*k,(G-107-110)*k,${W}*k,${H}*k,i*${W},0,${W},${H})});return c.toDataURL()})()`)
const ours=[]
for(const steps of [180,191,202,213])ours.push(await a.eval(`(()=>{const c=document.createElement('canvas');c.width=${T.length*W};c.height=${H};const x=c.getContext('2d');x.fillStyle='#c9bd94';x.fillRect(0,0,c.width,c.height);
const w=L.createWorld({...L.testMap,lanes:L.testMap.lanes.map(l=>({...l,walls:[]}))},()=>.5),v=L.createSoldierView(),[m]=L.addSquad(w,{...L.rifleman,squadSize:1},1,1).men;for(let i=0;i<${steps};i++){L.stepWorld(w,1/60);v.step(w,1/60)}
const at=m.x,y=w.map.lanes[1].groundY+m.across;w.events=[{type:'hit',soldier:m,fatal:true},{type:'died',soldier:m,headshot:false}];w.soldiers=[];w.squads=[];v.step(w,0);let n=0;
${JSON.stringify(T)}.forEach((t,i)=>{while(n<t*60){v.step(w,1/60);n++}x.save();x.beginPath();x.rect(i*${W},0,${W},${H});x.clip();x.translate(i*${W}+50,110);x.scale(.62*147/36,.62*147/36);x.translate(-at,-y);v.draw(x,w);x.restore()});return c.toDataURL()})()`))
const both=await a.eval(`(async()=>{const im=await Promise.all(${JSON.stringify([page,...ours])}.map(s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s})));const c=document.createElement('canvas');c.width=im[0].width;c.height=im.length*${H};const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);im.forEach((q,i)=>x.drawImage(q,0,i*${H}));return c.toDataURL()})()`)
writeFileSync(`${S}/slide.png`,Buffer.from(both.split(',')[1],'base64'))
await a.close();await b.close();process.exit()
