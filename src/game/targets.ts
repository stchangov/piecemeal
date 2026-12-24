import { onMap } from './spacing.ts'
import type { Soldier, Squad, World } from './world.ts'

/** Whether an enemy is ahead, in this lane or a neighboring one, and close enough to shoot. */
export function canReach(world: World, man: Soldier, other: Soldier, extra: number): boolean {
  if (other.direction === man.direction || Math.abs(other.lane - man.lane) > 1) return false
  const distance = (other.x - man.x) * man.direction
  return distance >= 0 && distance <= man.unit.weapon.range + extra && onMap(world, other)
}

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
  const choosing: { man: Soldier; choices: Soldier[] }[] = []
  for (const man of squad.men) {
    const reachable = world.soldiers.filter((other) => canReach(world, man, other, world.rules.extraReach))
    const sameLane = reachable.filter((other) => other.lane === man.lane)
    // Enemies in his own lane always come first.
    const choices = sameLane.length > 0 ? sameLane : reachable
    if (man.target && choices.includes(man.target)) aim(man, man.target)
    else choosing.push({ man, choices })
  }
  for (const { man, choices } of choosing) {
    man.target = undefined
    const best = pick(world, man, choices, aimedAt)
    if (best) aim(man, best)
  }
}

/** The nearest enemy who still has room for another shooter, or else the one with the fewest. */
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
  let best: Soldier | undefined
  for (const other of choices) {
    const better = best && (crowd(other) - crowd(best) || distance(other) - distance(best))
    if (better === undefined || better < 0) best = other
  }
  return best
}
