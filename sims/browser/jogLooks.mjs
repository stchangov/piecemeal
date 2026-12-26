// Ducked on the jog and firing from the hip, the game (top) above the animation page (bottom) at the same moments of the step. Run bundle.mjs first.
// Saves jogLooks.png. The game's steps are shorter than the page's, everything else should match.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),40000)
const b=await open(9396,{url:new URL('../../docs/animation-reference.html',import.meta.url).href,init:'window.F=null;window.requestAnimationFrame=f=>{window.F=f;return 1}'})
await b.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
const d=await b.eval(`(()=>{const o=document.createElement('canvas');o.width=1200;o.height=1200;const x=o.getContext('2d');x.fillStyle='#c9bd94';x.fillRect(0,0,1200,1200);
const scale=cv.width/780,step=JOG.reach/JOG.planted,at=[.1,.22,.34,.46,.58,.7],z=1.15,press=t=>[...document.querySelectorAll('button')].find(q=>q.textContent===t).click();
const man=(u,ph,px,py,more)=>{x.save();x.translate(px,py);x.scale(z*147/36,z*147/36);L.drawFigure(x,u,{x:0,groundY:0,direction:1},{...L.STANDING,phase:ph,jog:1,stand:0,...more},new Set());x.restore()};
press('Ducked jog: options');let base=performance.now()+1e5;
at.forEach((a,i)=>{F(base+=16);t=a;F(base+=.001);const ph=t*JOG.speed/step+.26;
[[L.rifleman,184,0],[L.assaultTrooper,346,1]].forEach(([u,y,r])=>{man(u,ph,i*200+90,190+r*400,{low:L.duckedLowering(.15),rush:1});
x.drawImage(cv,390*scale,(y-155)*scale,195*scale,159*scale,i*200,210+r*400,195*1.15/.95,159*1.15/.95)})});
at.forEach((a,i)=>{const ph=a*2,fire=[9,.01,.03,.08,.01,.2][i],n=[0,0,1,2,2,2][i];man(L.assaultTrooper,ph,i*200+80,1000,{hip:1,shotOfBurst:n,sinceShot:fire});
const keep=g.getTransform();g.setTransform(1,0,0,1,0,0);g.fillStyle='#c9bd94';g.fillRect(0,0,cv.width,cv.height);g.setTransform(scale*z,0,0,scale*z,80*scale,185*scale);marchTest.drawMarch({hold:'B',ph,fire,n});g.setTransform(keep);
x.drawImage(cv,0,0,199*scale,195*scale,i*200,1005,199,195)});
return o.toDataURL()})()`)
if(d)writeFileSync(S+'/jogLooks.png',Buffer.from(d.split(',')[1],'base64'));await b.close();process.exit()
