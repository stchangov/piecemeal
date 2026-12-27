// The page's own "Stronger blast" C at the moments grenade.mjs shows, to compare. Saves blast-page-wall.png and blast-page-open.png.
import {open,S} from './lib.mjs'
import {writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),50000)
const b=await open(9393,{url:new URL('../../docs/animation-reference.html',import.meta.url).href,init:'window.F=null;window.requestAnimationFrame=f=>{window.F=f;return 1}'})
// The part of the picture that is C, and when it goes off there: flight, fuse and when it is thrown.
for(const [name,title,clip,far,throwAt] of [['wall','Stronger blast: closer',[585,0,195,360],85,.25],['open','Stronger blast: in the open',[390,180,390,180],104,.2]]){
const bang=throwAt+.55+far*.004+.8
const d=await b.eval(`(()=>{const btn=[...document.querySelectorAll('button')].find(q=>q.textContent==='${title}');btn.click();const base=performance.now()+1e5;
const times=[-.3,-.02,.017,.05,.1,.2,.35,.5,.8,1.5,2.1,3.5],[X,Y,W,H]=[${clip}],r=cv.width/780,z=2,o=document.createElement('canvas');o.width=4*W*z;o.height=3*H*z;const x=o.getContext('2d');
let i=0;const t0=t;for(let k=0;i<12&&k<900;k++){F(base+k*1000/60);if(t-t0>=${bang}+times[i]){x.drawImage(cv,X*r,Y*r,W*r,H*r,(i%4)*W*z,Math.floor(i/4)*H*z,W*z-3,H*z-3);x.fillStyle='#000';x.font='16px sans-serif';x.fillText(times[i]+' s',(i%4)*W*z+8,Math.floor(i/4)*H*z+H*z-14);i++}}return o.toDataURL()})()`)
if(d)writeFileSync(S+'/blast-page-'+name+'.png',Buffer.from(d.split(',')[1],'base64'))}
await b.close();process.exit()
