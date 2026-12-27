// node sims/orders/tune.ts <versions,> <player> <candidates> <out>: the same random list of candidates for every version, 10 battles each (seeds 1001-1010), then the 6 best again on 30 others (1011-1040). Number 0 is the unchanged player.
import { spawn } from 'node:child_process'
import { appendFileSync, writeFileSync } from 'node:fs'
const [,, versions, player, count, out] = process.argv
let seed = 4242; const r = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296
const u = (a: number, b: number) => Math.round((a + r() * (b - a)) * 100) / 100, p = (...a: number[]) => a[Math.floor(r() * a.length)]
const list: any[] = [{}]
while (list.length < +count) list.push({ attack: u(0.6, 2), follow: u(0.2, 0.8), minMen: p(4, 5, 8, 10), noAssault: u(1, 4), run: u(0.8, 2.2), need: u(0.6, 2), pile: u(0, 1.5), lost: u(0, 2), empty: u(1, 3), assault: u(0, 1), cover: u(0.8, 1.3), crew: u(2, 8), holderGoes: p(0, 0, 0.5, 1), charge: p(0, 0, 0.8, 1.5), bunch: p(0, 0, 0, 2, 3), keep: p(99, 1, 0.3) })
const lead = (x: any) => Math.max(0, x.m1) - Math.max(0, x.m2)
const run = (o: string, k: number, seeds: string) => new Promise<number[]>((done) => {
  const c = spawn('node', ['sims/orders/run.ts', o + '+m5', player, seeds], { env: { ...process.env, RAW: '1', TUNE: JSON.stringify(list[k]) } }); let s = ''
  c.stdout.on('data', (d) => (s += d)); c.stderr.on('data', (d) => process.stderr.write(d)); c.on('close', () => done(s.trim().split('\n').map((l) => lead(JSON.parse(l)))))
})
const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / a.length
async function all(jobs: (() => Promise<void>)[]) { let i = 0; await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { while (i < jobs.length) await jobs[i++]() })) }
writeFileSync(out, '')
const vs = versions.split(','), first: any = {}, second: any = {}
for (const v of vs) first[v] = [], second[v] = {}
await all(list.flatMap((_, k) => vs.map((v) => async () => { first[v][k] = mean(await run(v, k, '1001-1010')) })))
const best: any = {}
for (const v of vs) best[v] = [...list.keys()].sort((a, b) => first[v][b] - first[v][a]).slice(0, 6)
await all(vs.flatMap((v) => [...new Set([0, ...best[v]])].flatMap((k: any) => ['1011-1020', '1021-1030', '1031-1040'].map((s) => async () => { const l = await run(v, k, s); (second[v][k] ??= []).push(...l) }))))
for (const v of vs) for (const k of Object.keys(second[v]).sort((a, b) => mean(second[v][b]) - mean(second[v][a]))) appendFileSync(out, JSON.stringify({ version: v, player, k: +k, first: +first[v][k].toFixed(1), second: +mean(second[v][k]).toFixed(1), tune: list[+k] }) + '\n')
