import {open} from './lib.mjs'
setTimeout(()=>process.exit(1),25000)
for(const [w,h,s] of [[1281,800,1],[1440,813,2],[1111,777,1.5]]){const b=await open(9386,{width:w,height:h,scale:s})
console.log(w,h,s,await b.eval(`(()=>{const c=document.querySelector('canvas'),r=c.getBoundingClientRect(),d=devicePixelRatio;return JSON.stringify({pix:[c.width,c.height],css:[r.width*d,r.height*d],at:[r.x*d,r.y*d]})})()`));if(w===1281)await b.shot('sharp');await b.close()}
process.exit()
