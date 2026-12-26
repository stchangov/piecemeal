// node sims/deploying/stops.ts [seeds from-to]. A new squad is sent toward a free wall: how often it takes that wall, by which enemies were near it at that moment.
import { squadRules } from '../../src/data/rules.ts'
import { testMap } from '../../src/data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../../src/game/battle.ts'
import { STEP } from '../../src/game/clock.ts'
import { orderAdvance, squadsToSend } from '../../src/game/orders.ts'
import { seeded } from '../../src/game/testMap.ts'
import { routeOf, type Wall } from '../../src/game/walls.ts'
import type { Squad } from '../../src/game/world.ts'

const [from, to] = (process.argv[2] ?? '1-20').split('-').map(Number)
const NEAR = 300
const table = new Map<string, { sent: number; took: number; died: number; other: number }>()
for (let seed = from; seed <= to; seed++) {
  const random = seeded(seed * 31), battle = createBattle(testMap, random), { world } = battle
  world.rules = { ...squadRules }
  const waited = new Map<Squad, number>()
  let sent: { squad: Squad; wall: Wall; key: string }[] = []
  for (let i = 0; i < 400 / STEP; i++) {
    for (const card of battle.cards) {
      if (card.wait > 0) continue
      const lane = Math.floor(random() * 3), { over, to: wall } = routeOf(world, lane, 1)
      if (!deploy(battle, card, lane) || !wall) continue
      const near = world.squads.filter((squad) => squad.direction === -1 && Math.abs(squad.lane - lane) <= 1 && squad.men.some(({ x }) => Math.abs(x - wall.x) <= NEAR))
      const kinds = [['own lane, open', true, false], ['own lane, on a wall', true, true], ['next lane, open', false, false], ['next lane, on a wall', false, true]] as const
      const found = kinds.find(([, own, onWall]) => near.some((squad) => (squad.lane === lane) === own && (squad.settled && !!squad.wall) === onWall))
      sent.push({ squad: world.squads.at(-1)!, wall, key: `${over ? 'past friends' : 'first wall  '} | ${found?.[0] ?? 'nobody near'}` })
    }
    const ready = squadsToSend(world, 1)
    for (const squad of [...waited.keys()]) if (!ready.includes(squad)) waited.delete(squad)
    for (const squad of ready) {
      waited.set(squad, (waited.get(squad) ?? 0) + STEP)
      if (waited.get(squad)! >= 2) orderAdvance(world, squad)
    }
    stepBattle(battle, STEP)
    world.events.length = 0
    sent = sent.filter(({ squad, wall, key }) => {
      const isDead = squad.men.length === 0
      if (!squad.wall && !isDead && !squad.halted) return true
      if (squad.wall && !squad.settled && !isDead) return true
      const row = table.get(key) ?? { sent: 0, took: 0, died: 0, other: 0 }
      row.sent++
      if (isDead) row.died++
      else if (squad.wall === wall) row.took++
      else row.other++
      table.set(key, row)
      return false
    })
  }
}
for (const [key, { sent, took, died, other }] of [...table].sort()) console.log(`${key.padEnd(38)} sent ${String(sent).padStart(4)}  took it ${Math.round((took / sent) * 100)}%  died ${died}  stopped elsewhere ${other}`)
