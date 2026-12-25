import {open,sleep,CLOCK} from './lib.mjs'
setTimeout(()=>{console.log('timeout');process.exit(1)},70000)
const TIME=`{const r=requestAnimationFrame.bind(window);window.T=[];window.G=[];let l=0;window.requestAnimationFrame=f=>r(t=>{const a=Date.now?performanceNow():0;window.G.push(a-l);l=a;f(t);window.T.push(performanceNow()-a)})}`
const b=await open(9388,{init:'const performanceNow=performance.now.bind(performance);'+CLOCK+TIME,scale:2,width:1440,height:810})
const k=1.5,y=[280,350,420].map(v=>v*k)
for(let i=0;i<20;i++){await b.click(60*k,505*k);await b.click(500*k,y[i%3]);await sleep(10.2*1000/6)}
await b.eval('performance.now();window.K=1');await b.click(60*k,505*k);await b.click(500*k,y[1]);await sleep(300);await b.eval('T.length=0;G.length=0');await sleep(8000)
console.log(await b.eval(`(()=>{const s=a=>{a=[...a].sort((x,y)=>x-y);return {n:a.length,mid:+a[a.length>>1].toFixed(2),p99:+a[Math.floor(a.length*.99)].toFixed(2),max:+a.at(-1).toFixed(2)}};return JSON.stringify({work:s(T),between:s(G)})})()`))
await b.eval('performance.now();window.K=.001');await b.shot('big');await b.close()
const n=await open(9389,{init:CLOCK,scale:1});for(const [l,w] of [[1,10.4],[0,10.4],[1,10.4],[2,10.4],[1,3]]){await n.click(60,505);await n.click(500,[280,350,420][l]);await sleep(w*1000/6)}
for(let i=0;i<3;i++){await n.eval('performance.now();window.K=.001');await n.shot('norm'+i);await n.eval('performance.now();window.K=6');await sleep(1800)}
await n.close();process.exit()
