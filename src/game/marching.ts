import { climbing, isBehindOldWall } from './line.ts'
import { isDucked } from './suppression.ts'
import { canReach } from './targets.ts'
import { countBurst, type Soldier, type World } from './world.ts'

// Some weapons can fire short, weak bursts on the move or when the enemy is too far for aimed fire.

/** Weak bursts favor enemies ahead in the same lane. Only stationary men can use them from the side. */
export function marchTarget(world: World, man: Soldier, stationary: boolean): Soldier | undefined {
  const { marching } = man.unit.weapon
  const { entering, queued, settled, throwing, wall } = man.squad
  // With his head down he only goes on.
  if (!marching || isDucked(man) || entering || throwing?.man === man || climbing(world, man)) return undefined
  if (world.rules.waitingHoldsFire && !wall && (settled || queued)) return undefined
  const sideways = stationary && !isBehindOldWall(world, man) && (!wall || (settled && man.inLine))
  let nearest: Soldier | undefined
  for (const other of world.soldiers) {
    const sameLane = other.lane === man.lane
    if ((!sideways && !sameLane) || !canReach(man, other, marching.range)) continue
    if (nearest && sameLane !== (nearest.lane === man.lane)) {
      if (sameLane) nearest = other
      continue
    }
    if (!nearest || Math.abs(other.x - man.x) < Math.abs(nearest.x - man.x)) nearest = other
  }
  return nearest
}

/** Holds his weapon up as he goes. Returns true when he fires. */
export function fireOnTheMove(world: World, man: Soldier, dt: number): boolean {
  const { weapon } = man.unit
  const { burst } = weapon.marching!
  // So a squad does not fire all together.
  if (man.raised === 0) man.cooldown = Math.max(man.cooldown, weapon.raiseTime + world.random() * burst.pauseMax)
  man.raised = Math.min(1, man.raised + dt / weapon.raiseTime)
  if (man.raised < 1 || man.cooldown > 0 || man.reload !== undefined || man.shaken > 0) return false
  man.cooldown = weapon.interval
  man.rounds--
  countBurst(man, burst, world.random)
  if (man.rounds <= 0) {
    man.reload = 0
    man.burst = 0
  }
  return true
}
