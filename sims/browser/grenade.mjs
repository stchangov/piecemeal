// The throw, the grenade in the air, the blast and the men near it, moment by moment. Run bundle.mjs first. Saves grenade-<name>.png.
// Name is thrown (the throw), wall (behind the bags), short (in front of them) or open (away from walls).
import {open,S} from './lib.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
setTimeout(()=>process.exit(1),55000)
const a=await open(9391,{url:'about:blank'});await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
for(const name of process.argv.slice(2).length?process.argv.slice(2):['thrown','wall','short','open']){
const d=await a.eval(`(()=>{const name='${name}';const times=name==='thrown'?[.05,.2,.35,.5,.6,.64,.72,.85,.98]:[-.3,-.02,.017,.05,.1,.2,.35,.5,.8,1.5,2.1,3.5];
const cols=name==='thrown'?5:4,rows=Math.ceil(times.length/cols),W=name==='thrown'?360:480,H=name==='thrown'?330:400,z=name==='thrown'?7:3.4;
const c=document.createElement('canvas');c.width=W*cols;c.height=H*rows;const x=c.getContext('2d');
const w=L.createWorld(L.testMap,()=>.5),v=L.createSoldierView();
const def=L.assaultTrooper.grenade,wall=w.walls.find(q=>q.lane===1&&q.x>300)??w.walls[0],lane=wall.lane,g=w.map.lanes[lane].groundY;
const us=L.addSquad(w,L.assaultTrooper,lane,1);
const X=name==='open'?wall.x-160:wall.x;
let them;if(name!=='thrown'){them=L.addSquad(w,L.rifleman,lane,-1);them.entering=false;
 them.men.forEach((m,i)=>{m.across=[-20,-7,7,20][i]??0;m.x=X+22;m.kneel=i===1?1:0;m.raised=1;m.inLine=name!=='open';m.speed=0;m.jogs=false});if(name!=='open')them.wall=wall}
us.entering=false;us.men.forEach((m,i)=>{m.x=X-(name==='thrown'?100:130)-i*14;m.across=[-20,-10,0,10,20][i]});
const t0=us.men[2];const cx=()=>name==='thrown'?t0.x+8:X+26,cy=g-(name==='thrown'?17:14);
const paint=i=>{x.save();x.beginPath();x.rect((i%cols)*W,Math.floor(i/cols)*H,W-3,H-3);x.clip();x.translate((i%cols)*W+W/2,Math.floor(i/cols)*H+H*.55);x.scale(z,z);const s=v.shake();x.translate(-cx()+s.x,-cy+s.y);L.drawMap(x,w.map);v.draw(x,w);x.restore();x.fillStyle='#000';x.font='16px sans-serif';x.fillText(times[i]+' s',(i%cols)*W+8,Math.floor(i/cols)*H+20)};
let grenade;const dt=1/60;let i=0;
if(name==='thrown'){us.men.forEach(m=>{m.jogs=true;m.speed=41});for(let n=0;n<30;n++)v.step(w,dt);
 us.men.forEach(m=>{if(m!==t0)m.across=999});const th={man:t0,wall,time:0,released:false};us.throwing=th;
 for(let t=0;i<times.length;t+=dt){th.time=t;t0.x+=41*dt;if(t>=def.release&&!grenade){grenade={def,thrower:t0,lane,direction:1,from:{x:t0.x,across:t0.across},to:{x:t0.x+110,across:0},wall,short:false,time:0,flight:.99,bang:1.79};w.grenades.push(grenade)}else if(grenade)grenade.time+=dt;v.step(w,dt);if(t>=times[i]-1e-6)paint(i++)}
}else{for(let n=0;n<60;n++)v.step(w,dt);
 const to=name==='short'?{x:X-22,across:4}:{x:X+17,across:name==='wall'?0:10};
 grenade={def,thrower:t0,lane,direction:1,from:{x:t0.x,across:t0.across},to,wall,short:name==='short',time:.99-.5,flight:.99,bang:1.79};w.grenades.push(grenade);
 for(let t=grenade.time-grenade.bang;i<times.length;t+=dt){
  if(w.grenades.length){L.stepGrenades(w,dt);const dead=them.men.filter(m=>m.health<=0);for(const m of dead){w.events.push({type:'died',soldier:m,headshot:false,blast:grenade})}w.soldiers=w.soldiers.filter(m=>m.health>0);them.men=them.men.filter(m=>m.health>0)}
  else for(const m of w.soldiers)m.shaken=Math.max(0,m.shaken-dt);
  v.step(w,dt);if(t>=times[i]-1e-6)paint(i++)}}
return c.toDataURL()})()`)
if(d)writeFileSync(S+'/grenade-'+name+'.png',Buffer.from(d.split(',')[1],'base64'))}
await a.close();process.exit()
