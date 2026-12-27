import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
// pictures and other output go here, outside the project
export const S=process.env.OUT??tmpdir()+'/piecemeal-sims'; mkdirSync(S,{recursive:true})
export const sleep=ms=>new Promise(r=>setTimeout(r,ms))
export async function open(port,{width=960,height=540,scale=2,url='http://localhost:4391/',init=''}={}){
const c=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+mkdtempSync(S+'/chrome-'),'--window-size=1280,800','--no-first-run','about:blank'],{stdio:'ignore'})
let t; for(let i=0;i<60&&!t;i++){await sleep(200);try{t=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r)
let id=0; const p=new Map(); ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.method==='Runtime.exceptionThrown')console.log('PAGE ERROR',JSON.stringify(m.params).slice(0,500)); p.get(m.id)?.(m.result)}
const send=(method,params={})=>new Promise(r=>{p.set(++id,r);ws.send(JSON.stringify({id,method,params}))})
await send('Page.enable');await send('Runtime.enable')
await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:false})
if(init)await send('Page.addScriptToEvaluateOnNewDocument',{source:init})
await send('Page.navigate',{url}); await sleep(600)
const mouse=(type,x,y)=>send('Input.dispatchMouseEvent',{type,x,y,button:type==='mouseMoved'?'none':'left',clickCount:1})
return {send,mouse,
 click:async(x,y)=>{await mouse('mouseMoved',x,y);await mouse('mousePressed',x,y);await mouse('mouseReleased',x,y)},
 eval:async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)console.log('EVAL',JSON.stringify(r.exceptionDetails.exception?.description??r.exceptionDetails).slice(0,400));return r.result?.value},
 shot:async(n,clip)=>{const {data}=await send('Page.captureScreenshot',{format:'png',...(clip&&{clip:{scale:1,...clip}})});writeFileSync(`${S}/${n}.png`,Buffer.from(data,'base64'))},
 close:async()=>{await send('Browser.close');c.kill()}}}
export const CLOCK=`window.K=6;{const n=performance.now.bind(performance),r=requestAnimationFrame.bind(window);let b0=n(),v=b0;const now=()=>{const x=n();v+=(x-b0)*window.K;b0=x;return v};performance.now=now;window.requestAnimationFrame=f=>r(()=>f(now()))}`
