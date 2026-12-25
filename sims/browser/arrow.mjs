import {open,sleep,CLOCK} from './lib.mjs'
setTimeout(()=>process.exit(1),40000)
const b=await open(9387,{init:CLOCK,scale:2});const y=[280,350,420],game=s=>sleep(s*1000/6);const speed=k=>b.eval('performance.now();window.K='+k)
const card=()=>b.click(60,505)
await card();await b.mouse('mouseMoved',500,350);await game(.3);await speed(.001);await b.shot('ar0');await speed(6)
await b.click(500,350);await game(12);await card();await b.mouse('mouseMoved',500,350);await game(.3);await speed(.001);await b.shot('ar1');await speed(6)
await b.click(500,350);await game(9.6);await speed(.001);await b.shot('ar2');await speed(6);await game(1.5);await speed(.001);await b.shot('ar3');await speed(6);await game(25);await speed(.001);await b.shot('ar4')
await b.close();process.exit()
