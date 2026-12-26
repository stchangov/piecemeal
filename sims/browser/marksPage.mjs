// "Light lanes: 1" on the animation page at some moments, to compare with deploying.mjs. Saves page-live.png and page-wide.png.
import {open,S} from './lib.mjs'
import {writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),40000)
const b=await open(9393,{url:new URL('../../docs/animation-reference.html',import.meta.url).href,init:'window.F=null;window.requestAnimationFrame=f=>{window.F=f;return 1}'})
for(const [name,title,moments] of [['page-live','Light lanes: 1, live',[4,9.5,14]],['page-wide','Light lanes: 1, scrolled right',[3,8,13]]]){
const d=await b.eval(`(()=>{const btn=[...document.querySelectorAll('button')].find(q=>q.textContent==='${title}');btn.click();const base=performance.now()+1e5,at=${JSON.stringify(moments)};
const o=document.createElement('canvas');o.width=cv.width;o.height=cv.height*at.length;const x=o.getContext('2d');let i=0;const t0=t;
for(let k=0;i<at.length&&k<3000;k++){F(base+k*1000/60);if(t-t0>=at[i]){x.drawImage(cv,0,cv.height*i);i++}}return o.toDataURL()})()`)
if(d)writeFileSync(S+'/'+name+'.png',Buffer.from(d.split(',')[1],'base64'))}
await b.close();process.exit()
