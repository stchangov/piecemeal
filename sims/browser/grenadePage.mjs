// The page's own blast scene at the moments grenade.mjs shows, to compare. Saves page-blast.png and page-throw.png.
import {open,S} from './lib.mjs'
import {writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),40000)
const b=await open(9392,{url:new URL('../../docs/animation-reference.html',import.meta.url).href,init:'window.F=null;window.requestAnimationFrame=f=>{window.F=f;return 1}'})
for(const [name,title,step,from,to] of [['page-throw','Grenade: the throw',.1,0,3.6],['page-blast','Grenade: the blast',.1,.3,4.2]]){
const d=await b.eval(`(()=>{const btn=[...document.querySelectorAll('button')].find(q=>q.textContent==='${title}');btn.click();const base=performance.now()+1e5;
const n=Math.round((${to}-${from})/${step}),cols=6,W=390,H=180,o=document.createElement('canvas');o.width=cols*W;o.height=Math.ceil(n/cols)*H;const x=o.getContext('2d');x.fillStyle='#ddd';x.fillRect(0,0,o.width,o.height);
let k=0,i=0;const t0=t;for(;i<n&&k<2000;k++){F(base+k*1000/60);if(t-t0>=${from}+i*${step}){x.drawImage(cv,(i%cols)*W,Math.floor(i/cols)*H,W-4,H-4);x.fillStyle='#000';x.fillText((t-t0).toFixed(2),(i%cols)*W+W/2,Math.floor(i/cols)*H+12);i++}}return o.toDataURL()})()`)
if(d)writeFileSync(S+'/'+name+'.png',Buffer.from(d.split(',')[1],'base64'))}
await b.close();process.exit()
