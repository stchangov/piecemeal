// Runs run.ts and puts option and player in front of every battle.
import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
const [,, o, p, s] = process.argv
const r = spawnSync('node', ['sims/orders/run.ts', o, p, s], { encoding: 'utf8', maxBuffer: 1e9 })
if (r.status) { console.error(o, p, s, r.stderr.slice(0, 600)); process.exit(0) }
process.stdout.write(r.stdout.trim().split('\n').map((l) => JSON.stringify({ o, p, ...JSON.parse(l) })).join('\n') + '\n')
