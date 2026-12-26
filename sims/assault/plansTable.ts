// node sims/plansTable.ts <files>: adds up the lines plans.ts printed. The +- is one standard error over battles, for killed per man lost (jackknife).
import { readFileSync } from 'node:fs'
const g = new Map<string, any[]>()
for (const f of process.argv.slice(2)) for (const l of readFileSync(f, 'utf8').trim().split('\n')) { if (!l) continue; const o = JSON.parse(l), k = `${o.cards} ${o.mode} ${o.try}`; g.set(k, [...(g.get(k) ?? []), o]) }
const tot = (a: any[], k: string) => a.reduce((x, o) => x + o[k], 0), by = (a: any[], k: string) => { const t: any = {}; for (const o of a) for (const u in o[k]) t[u] = (t[u] ?? 0) + o[k][u]; return Object.entries(t).map(([u, v]: any) => `${u.slice(0, 7)} ${(v / a.length).toFixed(0)}`).join(', ') }
for (const [k, a] of [...g].sort()) { const n = a.length, ratio = (b: any[]) => tot(b, 'theirs') / tot(b, 'mine'), j = a.map((_, i) => ratio(a.filter((_, m) => m !== i))), m = j.reduce((x, y) => x + y, 0) / n
  const se = Math.sqrt((n - 1) / n * j.reduce((x, y) => x + (y - m) ** 2, 0)), f = (q: string, d = 0) => (tot(a, q) / n).toFixed(d)
  console.log(`${k.padEnd(18)} n${n} kill/lost ${ratio(a).toFixed(2)} +-${se.toFixed(2)} | killed ${f('theirs')} lost ${f('mine')} | per 100 card s ${(tot(a, 'theirs') / tot(a, 'secs') * 100).toFixed(1)} | past ${f('past', 1)} holds far wall ${f('far')} s, edge ${Math.round(tot(a, 'reach') / n * 100)}% | gun dead at ${f('gunAt')} | lost: ${by(a, 'lostBy')} | kills: ${by(a, 'killsBy')}`) }
