// node sims/orders/queue.mjs: the final battles, one per process. Starts one only while fewer than 6 simulations run on the whole machine, 5 of them ours. Skips what is already there.
import { spawn, execSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
const jobs = [], add = (file, options, players, a, b, len = 300) => { for (let s = a; s <= b; s++) for (const p of players) for (const o of options) jobs.push({ file, o: o + '+m5', p, s, len }) }
const F = 'results/final2.jsonl'
add(F, ['now', 'B+stay', 'B', 'C'], ['good', 'noorders'], 3001, 3040)
add(F, ['now', 'B+stay', 'B', 'C'], ['never', 'spam1', 'good-G'], 3001, 3040)
add(F, ['C+stay'], ['good', 'noorders'], 3001, 3040)
add(F, ['now', 'B+stay', 'B', 'C'], ['random', 'spam0'], 3001, 3040)
add('results/final-8min.jsonl', ['now', 'B+stay', 'B'], ['good'], 3001, 3020, 480)
const done = new Set(['results/final2.jsonl', 'results/final-8min.jsonl'].flatMap((f) => existsSync(f) ? readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => { const r = JSON.parse(l); return f + r.o + r.p + r.s }) : []))
const todo = jobs.filter((j) => !done.has(j.file + j.o + j.p + j.s))
let mine = 0, n = 0
const count = () => { try { return execSync('ps -Ao command').toString().split('\n').filter((l) => /^node sims\/\S*(run|checks|pair|inside|scenes|attack)\.ts/.test(l)).length } catch { return 6 } }
const timer = setInterval(() => {
  if (!todo.length && !mine) { clearInterval(timer); console.log('all done'); return }
  if (!todo.length || mine >= 5 || count() >= 6) return
  const j = todo.shift(); mine++
  const c = spawn('node', ['sims/orders/run.ts', j.o, j.p, `${j.s}-${j.s}`], { env: { ...process.env, RAW: '1', LEN: String(j.len) } }); let out = ''
  c.stdout.on('data', (d) => (out += d)); c.stderr.on('data', (d) => process.stderr.write(d))
  c.on('close', (code) => { mine--; if (code) console.log('failed', j.o, j.p, j.s); else appendFileSync(j.file, JSON.stringify({ o: j.o, p: j.p, ...JSON.parse(out) }) + '\n'); if (++n % 100 === 0) console.log(new Date().toTimeString().slice(0, 8), n, 'left', todo.length) })
}, 250)
