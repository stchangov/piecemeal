// node sims/orders/batch.ts <folder> <parts of 5 battles, first-last seed> <option/player[/TUNE key]>...: whole battles, 6 at once, one file per cell, one line per battle. The TUNE key is a name in results/players.json.
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const [,, folder, seeds, ...cells] = process.argv, [a, b] = seeds.split('-').map(Number)
mkdirSync(folder, { recursive: true })
const players = existsSync('results/players.json') ? JSON.parse(readFileSync('results/players.json', 'utf8')) : {}
const jobs: any[] = [], got: any = {}
for (const cell of cells) { got[cell] = []; for (let s = a; s <= b; s += 5) jobs.push([cell, s, Math.min(b, s + 4)]) }
let i = 0
await Promise.all(Array.from({ length: +(process.env.JOBS ?? 6) }, async () => {
  while (i < jobs.length) {
    const [cell, s, e] = jobs[i++], [o, p, t] = cell.split('/')
    const text = await new Promise<string>((done) => { const c = spawn('node', ['sims/orders/run.ts', o + '+m5', p, `${s}-${e}`], { env: { ...process.env, RAW: '1', ...(t ? { TUNE: JSON.stringify(players[t]) } : {}) } }); let x = ''; c.stdout.on('data', (d) => (x += d)); c.stderr.on('data', (d) => process.stderr.write(cell + s + d)); c.on('close', () => done(x)) })
    for (const l of text.trim().split('\n')) if (l) { const r = JSON.parse(l); delete r.marks; got[cell].push({ o, p, t, ...r }) }
    if (!jobs.slice(i).some((j) => j[0] === cell)) writeFileSync(`${folder}/${cell.replaceAll('/', '_')}_${seeds}.jsonl`, got[cell].sort((x: any, y: any) => x.s - y.s).map((r: any) => JSON.stringify(r)).join('\n') + '\n')
  }
}))
