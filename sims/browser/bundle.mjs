import {createRequire} from 'node:module'
const P=new URL('../../',import.meta.url).pathname,S=(await import('./lib.mjs')).S
const {build}=await import(P+'node_modules/vite/dist/node/index.js')
import {writeFileSync} from 'node:fs'
writeFileSync(S+'/entry.ts',['render/figure','render/soldiers','render/walls','data/ww2/units','data/ww2/guns','data/ww2/maps/test','data/rules','game/battle','game/world','game/testMap','game/orders','game/clock','data/deaths','data/bar','data/hits','render/map','game/grenades','render/lowering','render/orderSign','render/bar'].map((m,i)=>`import * as m${i} from '${P}src/${m}.ts'`).join('\n')+`\n;(globalThis as any).L=Object.assign({},...[${Array.from({length:20},(_,i)=>'m'+i)}])`)
await build({root:S+'/lib0',configFile:false,logLevel:'error',build:{minify:false,outDir:S+'/libout',emptyOutDir:false,lib:{entry:S+'/entry.ts',formats:['iife'],name:'LL',fileName:()=>'lib.js'}}})
