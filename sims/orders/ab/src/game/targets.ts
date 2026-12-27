import { TINY } from './line.ts'
import { onMap } from './spacing.ts'
import { isWaiting } from './walls.ts'
import type { Soldier, Squad, World } from './world.ts'

/** Whether an enemy is ahead, in this lane or a neighboring one, and close enough to shoot. */
function isNear(man: Soldier, other: Soldier, reach: number): boolean {
  if (other.direction === man.direction || Math.abs(other.lane - man.lane) > 1) return false
  return isAhead(man, other) && Math.abs(other.x - man.x) <= reach + TINY
}

/** Whether a man can shoot an enemy now. */
export const canReach = (man: Soldier, other: Soldier, reach: number): boolean =>
  !other.squad.entering && isNear(man, other, reach)

/** How far each man of a squad shoots, with some extra once it has stopped. A waiting squad may hold its fire until an enemy is close. */
export function reachIn(world: World, squad: Squad, extra: number): (man: Soldier) => number {
  const { waitingHoldsFire, waitingRange } = world.rules
  const most = waitingHoldsFire && isWaiting(world, squad) ? waitingRange : Infinity
  return ({ unit }) => Math.min(most, unit.weapon.range + extra)
}

/**
 * Whether an enemy is worth stopping and raising weapons for. That includes a squad still walking
 * onto the map, so it does not get the first shots, but not one still waiting off screen.
 */
export function isThreat(world: World, man: Soldier, other: Soldier, reach: number): boolean {
  if (other.squad.entering && (man.squad.entering || !onMap(world, other.squad.men[0]))) return false
  return isNear(man, other, reach)
}

export const isAhead = (man: Soldier, other: Soldier): boolean => (other.x - man.x) * man.direction >= 0

/** Each man keeps his target while he can. The rest then spread over the enemies in reach. */
export function chooseTargets(world: World, squad: Squad): void {
  if (!squad.halted) {
    for (const man of squad.men) man.target = undefined
    return
  }
  const aimedAt = new Map<Soldier, number>()
  const aim = (man: Soldier, target: Soldier) => {
    man.target = target
    aimedAt.set(target, (aimedAt.get(target) ?? 0) + 1)
  }
  const { extraReach } = world.rules
  if (squad.crew) {
    const { gunner } = squad.crew
    aimTeam(world, gunner, squad.men, reachIn(world, squad, extraReach)(gunner))
    return
  }
  const choosing: { man: Soldier; choices: Soldier[] }[] = []
  const reachOf = reachIn(world, squad, extraReach)
  for (const man of squad.men) {
    const reach = reachOf(man)
    const choices = world.soldiers.filter((other) => canReach(man, other, reach))
    if (man.target && choices.includes(man.target)) aim(man, man.target)
    else choosing.push({ man, choices })
  }
  for (const { man, choices } of choosing) {
    man.target = undefined
    const best = pick(world, man, choices, aimedAt)
    if (best) aim(man, best)
  }
}

/** Whether a gunner would fire down his own lane past friends who are close to his target. */
function endangersFriends(world: World, gunner: Soldier, target: Soldier): boolean {
  const near = gunner.unit.weapon.team!.holdFireNear
  const isInTheWay = (man: Soldier) =>
    man.direction === gunner.direction && man.lane === gunner.lane && man.squad !== gunner.squad && isAhead(gunner, man) && Math.abs(man.x - target.x) < near
  return target.lane === gunner.lane && world.soldiers.some(isInTheWay)
}

/** Only the gunner aims. He keeps his target during a burst, and picks the nearest again before the next. */
function aimTeam(world: World, gunner: Soldier, men: Soldier[], reach: number): void {
  for (const man of men) if (man !== gunner) man.target = undefined
  const choices = world.soldiers.filter((other) => canReach(gunner, other, reach) && !endangersFriends(world, gunner, other))
  if (gunner.burst > 0 && gunner.target && choices.includes(gunner.target)) return
  gunner.target = pick(world, gunner, choices, new Map())
}

/** The nearest enemy who still has room for another shooter, or else the one with the fewest. His own lane wins a tie. */
function pick(
  world: World,
  man: Soldier,
  choices: Soldier[],
  aimedAt: ReadonlyMap<Soldier, number>,
): Soldier | undefined {
  const crowd = (other: Soldier) => {
    const count = aimedAt.get(other) ?? 0
    return count < world.rules.menPerTarget ? 0 : count
  }
  const distance = (other: Soldier) => Math.abs(other.x - man.x)
  const lanesAway = (other: Soldier) => Math.abs(other.lane - man.lane)
  const [best] = choices.toSorted(
    (a, b) => crowd(a) - crowd(b) || distance(a) - distance(b) || lanesAway(a) - lanesAway(b),
  )
  return best
}
