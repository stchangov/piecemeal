// node sims/orders/lanes.ts <file>: the full lane, danger and standoff numbers of battles from one.mjs, one row per option and player.
import { readFileSync } from 'node:fs'
const groups = new Map<string, any[]>()
for (const f of process.argv.slice(2)) for (const l of readFileSync(f, 'utf8').trim().split('\n')) { const r = JSON.parse(l), k = r.o + ' | ' + r.p; groups.has(k) ? groups.get(k)!.push(r) : groups.set(k, [r]) }
const mean = (a: number[]) => a.reduce((n, x) => n + x, 0) / Math.max(1, a.length)
const sum = (a: number[]) => a.reduce((n, x) => n + x, 0)
for (const [k, r] of groups) {
  const min = sum(r.map((x) => x.end)) / 60, p = (x: number, d = 0) => (x * 100).toFixed(d) + '%', looks = sum(r.map((x) => x.q.n))
  const wait = (s: string) => [0, 1, 2, 3].map((i) => p(sum(r.map((x) => x.q['wait' + s][i])) / looks / 3)).join('/')
  const raid = (s: string) => { const all = r.map((x) => x['raid' + s]), n = sum(all.map((x) => x.n)); return `${(n / min).toFixed(1)}/min size ${(sum(all.map((x) => x.size)) / n).toFixed(1)} alone ${p(sum(all.map((x) => x.one)) / n)} take ${p(sum(all.map((x) => x.won)) / n)}, and ${(sum(all.map((x) => x.open)) / min).toFixed(1)}/min without a wall take ${p(sum(all.map((x) => x.openWon)) / Math.max(1, sum(all.map((x) => x.open))))}` }
  const q = (s: string, lanes = 1) => p(sum(r.map((x) => x.q[s])) / looks / lanes)
  const lead = r.map((x) => Math.max(0, x.m1) - Math.max(0, x.m2))
  console.log(`${k}  n ${r.length}
  me:    waiting 0/1/2/3+ ${wait('A')} most ${Math.max(...r.map((x) => x.q.maxA))}, full ${q('fullA', 3)}, all three ${q('allA')}, near wall mine ${q('nearA', 3)}, squads off map ${(sum(r.map((x) => x.q.offA)) / looks).toFixed(2)}
  enemy: waiting 0/1/2/3+ ${wait('B')} most ${Math.max(...r.map((x) => x.q.maxB))}, full ${q('fullB', 3)}, all three ${q('allB')}, near wall his ${q('nearB', 3)}, squads off map ${(sum(r.map((x) => x.q.offB)) / looks).toFixed(2)}, held back ${mean(r.map((x) => x.heldBack)).toFixed(0)} s, squads sent ${(sum(r.map((x) => x.waves)) / min).toFixed(1)}/min
  my attacks ${raid('A')} | his ${raid('B')}
  walls I take ${(sum(r.map((x) => x.takes)) / min).toFixed(2)}/min, he takes ${(sum(r.map((x) => x.takesBack)) / min).toFixed(2)}/min (after minute 1), men lost ${(sum(r.map((x) => x.lost)) / min).toFixed(0)}/min, killed ${(sum(r.map((x) => x.killed)) / min).toFixed(0)}/min
  nothing changes hands: longest ${mean(r.map((x) => x.longest)).toFixed(0)} s on average, ${Math.max(...r.map((x) => x.longest))} at most; undecided ${p(lead.filter((x) => Math.abs(x) < 25).length / r.length)}, ends early ${p(r.filter((x) => x.end < +(process.env.LEN ?? 300) - 1).length / r.length)}
  cards ${(sum(r.map((x) => x.used)) / min).toFixed(1)}/min, refused ${mean(r.map((x) => x.refused)).toFixed(1)} per battle, no lane open in ${p(sum(r.map((x) => x.noLane)) / Math.max(1, sum(r.map((x) => x.looks))))} of looks with a card, ready card lies ${mean(r.map((x) => x.cardWait)).toFixed(1)} s`)
}
