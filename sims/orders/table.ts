// A big lead is 25 of the trial morale, which nobody gets from kills alone (BIG=10 for another line).
// node sims/orders/table.ts <file>: averages by option and player. The range after a win share is the 95 percent Wilson range.
import { readFileSync } from 'node:fs'
const groups = new Map<string, any[]>()
for (const f of process.argv.slice(2)) for (const l of readFileSync(f, 'utf8').trim().split('\n')) { const r = JSON.parse(l), k = r.o + ' | ' + r.p; groups.has(k) ? groups.get(k)!.push(r) : groups.set(k, [r]) }
const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / Math.max(1, a.length)
const f = (x: number, d = 0) => x.toFixed(d).padStart(d ? 5 : 4)
console.log('option | player'.padEnd(44), 'n   win draw lose  win%  (95%)    lead +-  end  mA  mB lost kill outA outB thrA thrB zonA zonB takes back sent used hopeA hopeB edge swing decided open')
for (const [k, r] of groups) {
  const lead = (x: any) => Math.max(0, x.m1) - Math.max(0, x.m2), BIG = +(process.env.BIG ?? 25), won = r.filter((x) => lead(x) >= BIG).length, lost = r.filter((x) => lead(x) <= -BIG).length, average = r.reduce((n, x) => n + lead(x), 0) / r.length, range = 1.96 * Math.sqrt(r.reduce((n, x) => n + (lead(x) - average) ** 2, 0) / Math.max(1, r.length - 1) / r.length)
  const n = r.length, p = won / n, z = 1.96, c = (p + z * z / 2 / n) / (1 + z * z / n), h = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n)
  const a = (x: string, d = 0) => f(mean(r.map((y) => y[x])), d)
  console.log(k.padEnd(42), String(n).padStart(3), f(won), f(n - won - lost), f(lost), f(p * 100), `(${Math.round((c - h) * 100)}-${Math.round((c + h) * 100)})`.padEnd(9), f(average), f(range), a('end'), a('m1'), a('m2'), a('lost'), a('killed'), a('outA'), a('outB'), a('throwsA'), a('throwsB'), a('zoneA'), a('zoneB'), a('takes', 1), a('takesBack', 1), a('sent'), a('used'), a('hopeA', 2), a('hopeB', 2), a('edgeMen', 1), a('swings', 1), a('decided'), a('open', 2))
}
