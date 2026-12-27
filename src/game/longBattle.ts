import { squadRules, type SquadRules } from '../data/rules.ts'
import type { MapDef } from '../data/types.ts'
import { createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { seeded } from './testMap.ts'
import { frontOf } from './walls.ts'
import type { Soldier, Squad, World } from './world.ts'

/** Much faster than expect, which matters when it runs a million times. */
function check(ok: boolean, problem: string): void {
  if (!ok) throw new Error(problem)
}

/** Whether a squad has anywhere to go: nobody close ahead on either side, no friend walking past it, and not at the end. */
function hasRoom({ squads, map }: World, squad: Squad): boolean {
  const front = squad.men[0].x
  const stop = squad.direction === 1 ? map.player.stop : map.enemy.stop
  const isPassed = squads.some((other) => other.lane === squad.lane && other.direction === squad.direction && other.passingTo !== undefined)
  const ahead = squads.flatMap((other) => (other === squad || other.lane !== squad.lane ? [] : other.men))
  return (
    Math.abs(stop - front) > 1 &&
    !isPassed &&
    ahead.every(({ x }) => (x - front) * squad.direction < 0 || Math.abs(x - front) > squadRules.closest + 1)
  )
}

/**
 * Whether a man has just come over a wall. If the man in front stops right then, he still gets
 * down from it, so he can end up a little too close.
 */
const hasClimbed = ({ walls, map }: World, man: Soldier): boolean =>
  walls.some((wall) => wall.lane === man.lane && Math.abs(wall.x - man.x) < map.cover.climb.to + squadRules.gap)

/** Whether a squad has stopped, to fight or in place on or behind a wall. */
const isStanding = (squad: Squad): boolean => squad.halted || squad.settled

/** What a squad is doing and where its men are, for the message when something is wrong. */
const describe = ({ wall, settled, halted, ordered, crew, leaving, passingTo, direction, men }: Squad): string =>
  `[${[direction === 1 ? 'right' : 'left', wall && `wall ${wall.x}`, settled && 'settled', halted && 'halted', ordered && 'ordered', crew && 'gun', leaving && `leaving ${leaving.x}`, passingTo !== undefined && `passing to ${passingTo.toFixed(0)}`].filter(Boolean).join(', ')}: ${men.map(({ x, inLine, filling }) => x.toFixed(0) + (inLine ? '|' : '') + (filling ? 'f' : '')).join(' ')}]`

/** Plays ten minutes at random and checks that no squad is ever stuck, crossed or inside another. For tests. */
export function playLongBattle(map: MapDef, seed: number, rules: Partial<SquadRules> = {}): void {
  const random = seeded(seed)
  const battle = createBattle(map, random)
  const { world } = battle
  world.rules = { ...squadRules, ...rules }
  /** How long each man has stood inside a friend, in checks. */
  const inside = new Map<Soldier, number>()
  const stuck = new Map<Squad, { x: number; since: number }>()
  // Checking every step is slow and finds nothing more.
  const every = 20
  for (let step = 0; step < 600 / STEP; step++) {
    for (const card of battle.cards) deploy(battle, card, Math.floor(random() * 3))
    // Now and then the player sends somebody on.
    const ready = world.squads.filter((squad) => squad.direction === 1 && canOrder(world, squad))
    if (ready.length > 0 && random() < STEP / 8) orderAdvance(world, ready[Math.floor(random() * ready.length)])
    stepBattle(battle, STEP)
    if (step % every > 0) continue
    // Fails at once if cards stop waiting, instead of filling the lanes forever.
    check(world.squads.length < 200, 'too many squads')
    for (const man of world.soldiers) {
      const crowded = man.squad.men.some(
        (mate) => mate !== man && Math.abs(mate.x - man.x) < 5 && Math.abs(mate.across - man.across) < 5,
      )
      inside.set(man, crowded ? (inside.get(man) ?? 0) + 1 : 0)
      check(inside.get(man)! * every * STEP < 3, 'men inside each other')
    }
    for (const squad of world.squads) {
      squad.men.forEach((man, place) => {
        const ahead = squad.men[place - 1]
        // In a line behind a wall, or just off one, they stand side by side.
        if (ahead && !man.fallingIn && man.place === undefined && !hasClimbed(world, man)) check((ahead.x - man.x) * man.direction > squadRules.gap - 0.01, 'men too close')
      })
      for (const other of world.squads) {
        if (other === squad || other.lane !== squad.lane) continue
        if (other.direction !== squad.direction) {
          const apart = -frontOf(other) - frontOf(squad)
          check(apart >= squadRules.closestEntering - 0.01, 'enemies too close')
        } else if (isStanding(squad) && isStanding(other)) {
          const closest = Math.min(...squad.men.flatMap((a) => other.men.map((b) => Math.abs(a.x - b.x))))
          if (closest <= squadRules.gap - 1) throw new Error(`squads inside each other after ${(step * STEP).toFixed(1)} s in lane ${squad.lane}: ${describe(squad)} and ${describe(other)}`)
        }
      }
      const last = stuck.get(squad)
      const free = !squad.halted && !squad.settled && hasRoom(world, squad)
      if (!last || !free || last.x !== squad.men[0].x) stuck.set(squad, { x: squad.men[0].x, since: step })
      else check((step - last.since) * STEP < 6, 'squad stuck')
    }
  }
}
