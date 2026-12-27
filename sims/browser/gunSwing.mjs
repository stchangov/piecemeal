// A gun team sets up, the animation page (upper row of each pair) above the game (lower row), at the same moments of the swing. Run bundle.mjs first.
// Saves gunSwing-wall.png, gunSwing-open.png and gunSwing-alone.png, where only the game is shown. Say "ducked" to see it under heavy fire, which saves gunSwing-ducked-*.png.
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),55000)
const ducked=process.argv.includes('ducked')
const b=await open(9398,{url:new URL('../../docs/animation-reference.html',import.meta.url).href,init:'window.F=null;window.requestAnimationFrame=f=>{window.F=f;return 1}'})
await b.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
await b.eval(`window.DUCKED=${ducked};window.playTeam=(where,helped,direction,at)=>{const {testMap}=L,world=L.createWorld(where==='open'?L.withoutWalls(testMap):testMap,L.seeded(5)),s=L.addSquad(world,L.machineGunner,1,direction);
if(!helped){s.men.pop();world.soldiers=[...s.men]}
if(where==='open'){const e=L.addSquad(world,{...(direction===1?L.enemyRifleman:L.rifleman),health:1e9,weapon:{...L.rifleman.weapon,range:1},walkSpeed:0,jogSpeed:0},1,-direction);e.men.forEach((m,i)=>m.x=480+direction*i*14)}
const view=L.createSoldierView(),dt=1/240,g=s.men[0],pics=[];const run=n=>{for(let i=0;i<n;i++){if(DUCKED&&g.x*direction>(where==='open'?100:280)*direction+(direction<0?-960:0))Object.assign(s.suppression,{level:1,quiet:0});L.stepWorld(world,dt);view.step(world,dt)}};
// Played twice: once to find when he starts to go down, then to stop at each moment.
return{world,view,g,run,dt}};
window.gunStrip=(where,helped,direction,times)=>{let down=0;const a=playTeam(where,helped,direction,times);while(a.g.kneel+a.g.prone===0&&down<20000){a.run(1);down++}
const c=playTeam(where,helped,direction,times);let done=0;return times.map(t=>{const want=down+Math.round(t/c.dt);c.run(want-done);done=want;const o=document.createElement('canvas');o.width=278*2;o.height=180*2;const x=o.getContext('2d');x.scale(2,2);x.fillStyle='#c9bd94';x.fillRect(0,0,278,180);
const z=2.95,G=c.world.map.lanes[1].groundY+c.g.across;x.translate(direction>0?150:128,150);x.scale(z,z);x.translate(-c.g.x,-G);c.view.draw(x,c.world);return o})};1`)
const save=async(name,js)=>{const d=await b.eval(js);if(d)writeFileSync(`${S}/${name}.png`,Buffer.from(d.split(',')[1],'base64'))}
const q=[-.1,.1,.25,.36,.5,.64,.8,1,1.2]
for(const [where,c,from,lasts,gameFrom] of [['wall',0,-.1,.7,-.2],['open',1,-.18,.68,-.18]]){
await save(`gunSwing${ducked?'-ducked':''}-${where}`,`(()=>{const q=${JSON.stringify(q)},W=240,H=Math.round(180*W/278),o=document.createElement('canvas');o.width=W*q.length;o.height=H*3;const x=o.getContext('2d'),scale=cv.width/780;
[...document.querySelectorAll('button')].find(e=>e.textContent===${JSON.stringify(ducked?'Gun team ducked: smoother swing':'Setting up normally: now or S2')}).click();let base=performance.now()+1e5;F(base+=16);
q.forEach((k,i)=>{t=1.5+${from}+${lasts}*k;F(base+=.001);const [sx,sy,sw,sh]=${ducked}?[${c}*390+120,240,185,120]:[${c}*390+112,180,278,180];x.drawImage(cv,sx*scale,sy*scale,sw*scale,sh*scale,i*W,0,W,H)});
[1,-1].forEach((d,r)=>gunStrip('${where}',true,d,q.map(k=>${gameFrom}+${lasts}*k)).forEach((p,i)=>x.drawImage(p,i*W,(r+1)*H,W,H)));return o.toDataURL()})()`)}
await save(`gunSwing${ducked?'-ducked':''}-alone`,`(()=>{const ts=[-.4,-.3,-.2,-.1,0,.1,.2,.3,.4,.5,.7],W=220,H=Math.round(180*W/278),o=document.createElement('canvas');o.width=W*ts.length;o.height=H*2;const x=o.getContext('2d');
['wall','open'].forEach((w,r)=>gunStrip(w,false,1,ts).forEach((p,i)=>x.drawImage(p,i*W,r*H,W,H)));return o.toDataURL()})()`)
await b.close();process.exit()
