// node sims/orders/show.ts <files...>: the table of the A and B trial.
import { readFileSync } from 'node:fs'
const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / Math.max(1, a.length)
const clip = (x: number) => Math.max(0, x)
console.log('cell'.padEnd(30), '  n win%(95%)      lose  none stand | lead       | chg late | outA outB lost kill | tkBack atk big size max | idleM x  openM x  front x  crowd x lane x | his idle x open x crowd x | wanted ref dur full | waves redir held over | sent atts')
const wil = (k: number, n: number) => { const p = k / n, z = 1.96, c = (p + z * z / 2 / n) / (1 + z * z / n), h = z * Math.sqrt(p * (1 - p) / n + z * z / 4 / n / n) / (1 + z * z / n); return `${Math.round(p * 100)}(${Math.round((c - h) * 100)}-${Math.round((c + h) * 100)})` }
for (const f of process.argv.slice(2)) {
  const r = readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)), n = r.length
  const lead = r.map((x) => clip(x.m1) - clip(x.m2)), av = mean(lead), pm = 1.96 * Math.sqrt(lead.reduce((q, x) => q + (x - av) ** 2, 0) / Math.max(1, n - 1) / n)
  const LEN = +(process.env.LEN ?? 300), none = lead.filter((x) => Math.abs(x) < 25).length, st = r.filter((x, i) => Math.abs(lead[i]) < 25 && x.end >= LEN - 1 && x.late <= 1).length
  const m = (k: string, d = 0) => mean(r.map((x) => x[k] ?? 0)).toFixed(d), M = (k: string) => Math.max(...r.map((x) => x[k] ?? 0))
  console.log(f.split('/').at(-1)!.replace('.jsonl', '').padEnd(30), String(n).padStart(3), wil(lead.filter((x) => x >= 25).length, n).padEnd(11), wil(lead.filter((x) => x <= -25).length, n).padEnd(11), wil(none, n).padEnd(10), wil(st, n).padEnd(10), '|', `${av.toFixed(0)}±${pm.toFixed(0)}`.padEnd(7), '|', m('changes', 1), m('late', 1), '|', m('outA', 1), m('outB', 1), m('lost'), m('killed'), '|', m('takesBack', 1), m('attacksHis', 1), m('bigHis', 1), (mean(r.map((x) => x.sizeHis)) / Math.max(0.01, mean(r.map((x) => x.attacksHis)))).toFixed(1), M('maxHis'), '|', m('idleMy', 1), M('xidleMy'), m('openMy', 1), M('xopenMy'), m('front', 1), M('xfront'), m('crowdMy', 1), M('xcrowdMy'), m('laneMy', 1), M('xlaneMy'), '|', m('idleHis', 1), M('xidleHis'), m('openHis', 1), M('xopenHis'), m('crowdHis', 1), M('xcrowdHis'), '|', m('wanted'), m('refused', 1), (mean(r.map((x) => x.fullFor)) / Math.max(0.01, mean(r.map((x) => x.refused)))).toFixed(1), m('allFull', 3), '|', m('waves', 1), m('redirected', 1), m('heldUp', 1), m('over', 3), '|', m('sent', 1), m('attacks', 1), 'end', m('end'))
}
