import { squadRules, type SquadRules } from '../data/rules.ts'
import type { MapDef } from '../data/types.ts'
import { createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { isBehindOldWall } from './line.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { sharesLine } from './spacing.ts'
import { seeded } from './testMap.ts'
import { frontOf, stepsBackTo } from './walls.ts'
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
export const describe = ({ wall, settled, halted, ordered, crew, leaving, passingTo, direction, men }: Squad): string =>
  `[${[direction === 1 ? 'right' : 'left', wall && `wall ${wall.x}`, settled && 'settled', halted && 'halted', ordered && 'ordered', crew && 'gun', leaving && `leaving ${leaving.x}`, passingTo !== undefined && `passing to ${passingTo.toFixed(0)}`].filter(Boolean).join(', ')}: ${men.map(({ x, inLine, filling }) => x.toFixed(0) + (inLine ? '|' : '') + (filling ? 'f' : '')).join(' ')}]`

/** Plays ten minutes at random and checks that no squad is ever stuck, crossed or inside another. For tests. */
export function playLongBattle(map: MapDef, seed: number, rules: Partial<SquadRules> = {}, watch?: (world: World, time: number) => void): void {
  const random = seeded(seed)
  const battle = createBattle(map, random)
  const { world } = battle
  world.rules = { ...squadRules, ...rules }
  /** How long each man has stood inside a friend, in checks. */
  const inside = new Map<Soldier, number>()
  /** Where each man was at the last check. */
  const was = new Map<Soldier, number>()
  /** How long two squads who have stopped have been in the same place, in checks. */
  const meeting = new Map<Squad, Map<Squad, number>>()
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
    watch?.(world, step * STEP)
    for (const man of world.soldiers) {
      const crowded = world.soldiers.some(
        (mate) => mate !== man && mate.lane === man.lane && mate.direction === man.direction &&
          Math.abs(mate.x - man.x) < 5 && Math.abs(mate.across - man.across) < 5,
      )
      inside.set(man, crowded ? (inside.get(man) ?? 0) + 1 : 0)
      if (inside.get(man)! * every * STEP >= 3) throw new Error(`men inside each other after ${(step * STEP).toFixed(1)} s in lane ${man.lane}: ${world.squads.filter(({ lane }) => lane === man.lane).map(describe).join(' ; ')}`)
    }
    for (const squad of world.squads) {
      squad.men.forEach((man, place) => {
        const ahead = squad.men[place - 1]
        // In a line behind a wall, or just off one, they stand side by side.
        if (ahead && !man.fallingIn && !isBehindOldWall(world, man) && man.place === undefined && !hasClimbed(world, man)) if ((ahead.x - man.x) * man.direction <= squadRules.gap - 0.01) throw new Error(`men too close after ${(step * STEP).toFixed(1)} s in lane ${squad.lane}: ${describe(squad)}`)
      })
      for (const other of world.squads) {
        if (other === squad || other.lane !== squad.lane) continue
        if (other.direction !== squad.direction) {
          const apart = -frontOf(other) - frontOf(squad)
          check(apart >= squadRules.closestEntering - 0.01, 'enemies too close')
        } else if (isStanding(squad) && isStanding(other) && !sharesLine(squad, other) && !sharesLine(other, squad)) {
          // Whoever is still moving to his own place may go past others, but not for long.
          const isStill = (man: Soldier) => Math.abs(man.x - (was.get(man) ?? Infinity)) <= 0.5
          const apart = (mine: Soldier[], theirs: Soldier[]) => Math.min(...mine.flatMap((a) => theirs.map((b) => Math.abs(a.x - b.x))))
          const closest = apart(squad.men.filter(isStill), other.men.filter(isStill))
          const met = meeting.get(squad)?.get(other) ?? 0
          const isIn = (man: Soldier) => !man.filling
          const now = apart(squad.men.filter(isIn), other.men.filter(isIn)) < squadRules.gap / 2 ? met + 1 : 0
          if (!meeting.has(squad)) meeting.set(squad, new Map())
          meeting.get(squad)!.set(other, now)
          if (now * every * STEP > 6) throw new Error(`squads moving inside each other until ${(step * STEP).toFixed(1)} s in lane ${squad.lane}: ${describe(squad)} and ${describe(other)}`)
          // Close behind a wall it can be a little less, as lines and gun teams are not equally deep.
          // A squad deliberately backing into its queue is still checked for sustained or physical overlap above.
          const retracting = stepsBackTo(world, squad) !== undefined || stepsBackTo(world, other) !== undefined
          if (!retracting && closest <= squadRules.gap - 1 - ([squad, other].some(({ wall, leaving }) => wall ?? leaving) ? squadRules.pastSpot : 0)) throw new Error(`squads inside each other after ${(step * STEP).toFixed(1)} s in lane ${squad.lane}: ${describe(squad)} and ${describe(other)}`)
        }
      }
      const last = stuck.get(squad)
      const free = !squad.halted && !squad.settled && hasRoom(world, squad)
      if (!last || !free || last.x !== squad.men[0].x) stuck.set(squad, { x: squad.men[0].x, since: step })
      else if ((step - last.since) * STEP >= 6) throw new Error(`squad stuck after ${(step * STEP).toFixed(1)} s in lane ${squad.lane}: ${describe(squad)} of ${world.squads.filter(({ lane }) => lane === squad.lane).map(describe).join(' ; ')}`)
    }
    for (const man of world.soldiers) was.set(man, man.x)
  }
}
