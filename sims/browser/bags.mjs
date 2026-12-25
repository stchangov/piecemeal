import {open,sleep,CLOCK} from './lib.mjs'
const b=await open(9381,{init:CLOCK,scale:3})
const y=[280,350,420],game=s=>sleep(s*1000/6)
for(const l of [0,1,2]){await b.click(60,505);await b.click(500,y[l]);await game(10.3)}
await game(3);await b.eval('performance.now();window.K=0.001')
await b.shot('bags',{x:220,y:200,width:500,height:275})
await b.close()
const q=await open(9382,{url:new URL('../../docs/animation-reference.html',import.meta.url).href,width:900,height:1100,scale:2})
await q.eval(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Sandbag walls').click()`);await sleep(900)
const r=await q.eval(`(()=>{const r=document.querySelector('canvas').getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height}})()`)
await q.shot('bagpage',r);await q.close();process.exit()
