import { climbing } from './line.ts'
import { isDucked } from './suppression.ts'
import { canReach } from './targets.ts'
import { countBurst, type Soldier, type World } from './world.ts'

// Some weapons can be fired on the move: short bursts that hit little, but keep the enemy's heads down.

/** The nearest enemy down his own lane that a man on the move fires at, if he can. */
export function marchTarget(world: World, man: Soldier): Soldier | undefined {
  const { marching } = man.unit.weapon
  const { entering, throwing } = man.squad
  // With his head down he only goes on.
  if (!marching || isDucked(man) || entering || throwing?.man === man || climbing(world, man)) return undefined
  const { waitingStaysDown, burstsSideways } = world.rules
  const { settled, queued, wall, halted } = man.squad
  const waits = !wall && (settled || queued)
  if (waitingStaysDown && waits) return undefined
  const sideways = burstsSideways && !waits && (wall ? settled && man.inLine : halted || man.state === 'standing')
  let nearest: Soldier | undefined
  for (const other of world.soldiers) {
    if ((other.lane !== man.lane && !sideways) || !canReach(man, other, marching.range)) continue
    // Whoever is in his own lane comes first.
    if (nearest && (nearest.lane === man.lane) !== (other.lane === man.lane)) {
      if (other.lane === man.lane) nearest = other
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
