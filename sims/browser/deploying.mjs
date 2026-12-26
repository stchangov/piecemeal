// The marks on the ground while a card is picked. Needs `npm run build` and `npx vite preview --port 4391`. Saves de0.png and on.
import {open,sleep,CLOCK} from './lib.mjs'
setTimeout(()=>process.exit(1),50000)
const b=await open(9387,{init:CLOCK,scale:2}),game=s=>sleep(s*1000/6),speed=k=>b.eval('performance.now();window.K='+k)
const card=()=>b.click(60,505),over=(x,y)=>b.mouse('mouseMoved',x,y)
const shot=async n=>{await speed(.001);await b.shot(n);await speed(6)}
await card();await over(500,350);await game(1.2);await shot('de0')
await b.click(500,350);await game(.25);await shot('de1')
await game(12);await card();await over(500,350);await game(2);await shot('de2')
await over(500,280);await game(1.5);await shot('de3')
await b.click(500,280);await game(14);await card();await over(500,280);await game(1.6);await shot('de4')
await over(500,425);await game(1.6);await shot('de5')
await b.close();process.exit()
