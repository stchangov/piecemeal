// node sims/browser/bundle.mjs first. Then: node sims/browser/wallDeaths.mjs
// The three deaths of men kneeling behind a wall, one picture each, at the same moments after the hit. Top: the animation page, which draws
// the man in front of the bags. Then the game: the nearer kneeling man, the further one, and the nearer one facing left.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>{console.log('timeout');process.exit(1)},50000)
const T=[0.02,.1,.22,.4,.55,.75,.95,1.45,3],W=240,H=190
const [a,b]=await Promise.all([open(9387,{url:'about:blank'}),open(9388,{url:new URL('../../docs/animation-reference.html',import.meta.url).href})])
await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
await b.eval(`window.requestAnimationFrame=()=>0;1`)
for(const [i,name] of ['overWallDeath','downWallDeath','offWallDeath'].entries()){
const page=await b.eval(`(()=>{[...document.querySelectorAll('button')].find(q=>q.textContent==='Behind a wall deaths').click();const c=document.createElement('canvas');c.width=${T.length*W};c.height=${H};const x=c.getContext('2d');let now=1000;last=null;const k=cv.width/780;
${JSON.stringify(T)}.forEach((t0,n)=>{while(t<t0+1.001){frame(now);now+=1000/60}x.drawImage(cv,(${150+i*250}-125)*k,140*k,${W}*k,${H}*k,n*${W},0,${W},${H})});return c.toDataURL()})()`)
const ours=[]
for(const [place,way] of [[2,1],[1,1],[2,-1]])ours.push(await a.eval(`(()=>{L.smallArmsDeaths.behindWall=[{death:L.${name},share:1}];const c=document.createElement('canvas');c.width=${T.length*W};c.height=${H};const x=c.getContext('2d');x.fillStyle='#c9bd94';x.fillRect(0,0,c.width,c.height);
const w=L.createWorld(L.testMap,()=>.5),v=L.createSoldierView(),q=L.garrison(w,L.rifleman,1,${way}),m=q.men[${place}];for(const o of q.men)Object.assign(o,{state:'fighting',raised:1});m.kneel=1;v.step(w,1/60);
w.events=[{type:'hit',soldier:m,fatal:true},{type:'died',soldier:m,headshot:false}];w.soldiers=[];w.squads=[];v.step(w,0);if(v.bodies()[0].death!==L.${name})throw 'other death';let n=0;
const X=q.wall.x,y=w.map.lanes[1].groundY+m.across;
${JSON.stringify(T)}.forEach((t,i)=>{while(n<t*60){v.step(w,1/60);n++}x.save();x.beginPath();x.rect(i*${W},0,${W},${H});x.clip();x.translate(i*${W}+120,145);x.scale(3,3);x.translate(-X,-y);v.draw(x,w);x.restore()});return c.toDataURL()})()`))
const both=await a.eval(`(async()=>{const im=await Promise.all(${JSON.stringify([page,...ours])}.map(s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s})));const c=document.createElement('canvas');c.width=im[0].width;c.height=im.length*${H};const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);im.forEach((q,i)=>x.drawImage(q,0,i*${H}));return c.toDataURL()})()`)
writeFileSync(`${S}/${name}.png`,Buffer.from(both.split(',')[1],'base64'))}
await a.close();await b.close();process.exit()
