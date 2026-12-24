import { expect } from 'vitest'
import { squadRules } from '../data/rules.ts'
import type { MapDef } from '../data/types.ts'
import { createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { seeded } from './testMap.ts'
import type { Squad, World } from './world.ts'

/** Whether a squad has anywhere to go: nobody close ahead on either side, and not at the end. */
function hasRoom({ squads, map }: World, squad: Squad): boolean {
  const front = squad.men[0].x
  const stop = squad.direction === 1 ? map.player.stop : map.enemy.stop
  const ahead = squads.flatMap((other) => (other === squad || other.lane !== squad.lane ? [] : other.men))
  return (
    Math.abs(stop - front) > 1 &&
    ahead.every(({ x }) => (x - front) * squad.direction < 0 || Math.abs(x - front) > squadRules.closest + 1)
  )
}

/** Whether a squad has stopped, to fight or in place on or behind a wall. */
const isStanding = (squad: Squad): boolean => squad.halted || squad.settled

/** Plays ten minutes at random and checks that no squad is ever stuck, crossed or inside another. For tests. */
export function playLongBattle(map: MapDef, seed: number): void {
  const random = seeded(seed)
  const battle = createBattle(map, random)
  const { world } = battle
  const stuck = new Map<Squad, { x: number; since: number }>()
  // Checking every step is slow and finds nothing more.
  const every = 20
  for (let step = 0; step < 600 / STEP; step++) {
    deploy(battle, battle.cards[0], Math.floor(random() * 3))
    // Now and then the player sends somebody on.
    const ready = world.squads.filter((squad) => squad.direction === 1 && canOrder(squad))
    if (ready.length > 0 && random() < STEP / 8) orderAdvance(ready[Math.floor(random() * ready.length)])
    stepBattle(battle, STEP)
    if (step % every > 0) continue
    // Fails at once if cards stop waiting, instead of filling the lanes forever.
    expect(world.squads.length).toBeLessThan(200)
    for (const squad of world.squads) {
      squad.men.forEach((man, place) => {
        const ahead = squad.men[place - 1]
        if (ahead) expect((ahead.x - man.x) * man.direction).toBeGreaterThan(squadRules.gap - 0.01)
      })
      for (const other of world.squads) {
        if (other === squad || other.lane !== squad.lane) continue
        if (other.direction !== squad.direction) {
          const apart = (other.men[0].x - squad.men[0].x) * squad.direction
          expect(apart).toBeGreaterThanOrEqual(squadRules.closestEntering - 0.01)
        } else if (isStanding(squad) && isStanding(other)) {
          const closest = Math.min(...squad.men.flatMap((a) => other.men.map((b) => Math.abs(a.x - b.x))))
          expect(closest).toBeGreaterThan(squadRules.gap - 1)
        }
      }
      const last = stuck.get(squad)
      const free = !squad.halted && !squad.settled && hasRoom(world, squad)
      if (!last || !free || last.x !== squad.men[0].x) stuck.set(squad, { x: squad.men[0].x, since: step })
      else expect((step - last.since) * STEP).toBeLessThan(6)
    }
  }
}
