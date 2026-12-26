// args: name, list of poses as JSON [{reload,kneel,fire,...}], unit. For men on the move: {walk:1,stand:0,phase,jog,go,left,nearFirst}
import {open,sleep,S} from './lib.mjs'
import {writeFileSync,readFileSync} from 'node:fs'
setTimeout(()=>{console.log('timeout');process.exit(1)},25000)
const [,,name,poses,gun='rifle']=process.argv
const list=JSON.parse(poses)
const [a,b]=await Promise.all([open(9383,{url:'about:blank'}),open(9384,{url:new URL('../../docs/animation-reference.html',import.meta.url).href})])
await a.eval(readFileSync(S+'/libout/lib.js','utf8')+';1')
const ours=await a.eval(`(async()=>{const f=L,u=L,G=L;
const c=document.createElement('canvas');c.width=${list.length*340};c.height=420;const x=c.getContext('2d');x.fillStyle='#c9bd94';x.fillRect(0,0,c.width,420);x.scale(2,2);
let unit={...('${gun}'==='submachine'?u.assaultTrooper:u.rifleman),height:147};
if('${gun}'==='machine'){const g=G['${gun}Gun'];unit={...unit,weapon:{...unit.weapon,carry:G[{machine:'machineGunCarry',submachine:'submachineCarry'}['${gun}']],action:G[{machine:'machineGunAction',submachine:'submachineAction'}['${gun}']],reloadLook:undefined},figure:{...unit.figure,parts:unit.figure.parts.flatMap(p=>p.kind!=='gun'?[p]:p===unit.figure.parts.find(q=>q.kind==='gun')?g:[])}};}
${JSON.stringify(list)}.forEach((o,i)=>f.drawFigure(x,unit,{x:60+i*170,groundY:185,direction:1},{...f.STANDING,aim:o.aim??1,kneel:o.kneel??0,reload:o.reload,sinceShot:o.fire??Infinity,phase:o.phase??0,stand:o.stand??1,jog:o.jog??0,braking:o.go===undefined?undefined:{go:o.go,left:o.left,nearFirst:o.nearFirst}},new Set()));
return c.toDataURL()})()`)
const u={rifle:'Rifleman',submachine:'Assault',machine:'Machine gunner'}[gun]
const ref=await b.eval(`(()=>{const k=2,keep=[cv.width,cv.height];cv.width=${list.length*340};cv.height=420;g.setTransform(1,0,0,1,0,0);g.fillStyle='#c9bd94';g.fillRect(0,0,cv.width,420);
const old=fx;fx={smoke:[],dots:[],pops:[],shots:[],say:[],gey:[],fire:[],craters:[],bombs:[]};g.setTransform(-k,0,0,k,780*k,0);
${JSON.stringify(list)}.forEach((o,i)=>o.walk?(g.save(),g.translate(0,185-G),drawWalker('${u}',60+i*170,o.phase,o.aim??0,o.fire??9,0,null,o.jog?JOG:null,o.go??1),g.restore()):drawPose({x:60+i*170,y:185,u:'${u}',kneel:o.kneel??0,reload:o.reload??null,fire:o.fire??9}));
return cv.toDataURL()})()`)
const both=await a.eval(`(async()=>{const im=await Promise.all(${JSON.stringify([ours,ref])}.map(s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src=s})));const c=document.createElement('canvas');c.width=im[0].width;c.height=840;const x=c.getContext('2d');x.drawImage(im[0],0,0);x.drawImage(im[1],0,420);const p=x.getImageData(0,0,c.width,420).data,q=x.getImageData(0,420,c.width,420).data;let n=0;for(let k=0;k<p.length;k+=4)if(Math.abs(p[k]-q[k])+Math.abs(p[k+1]-q[k+1])+Math.abs(p[k+2]-q[k+2])>60)n++;return [n/(p.length/4),c.toDataURL()]})()`)
console.log('different pixels',(both[0]*100).toFixed(2)+'%');writeFileSync(`${S}/${name}.png`,Buffer.from(both[1].split(',')[1],'base64'))
await a.close();await b.close();process.exit()
