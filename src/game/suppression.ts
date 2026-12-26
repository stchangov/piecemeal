import { climbing, nextClimb, TINY } from './line.ts'
import { brakeRoom } from './pace.ts'
import { isInsideFriends } from './spacing.ts'
import { returnToWall } from './walls.ts'
import type { Shot, Soldier, Squad, World } from './world.ts'

// Heavy fire suppresses squads. It builds up round by round and eases as soon as the fire pauses, for a squad as a whole.
// Suppressed men do everything they usually do, but hit less often. With enough of it their squad stops advancing.

export interface Suppression {
  /** From 0, not at all, to 1. */
  level: number
  /** Seconds since the last round that counted. */
  quiet: number
  /** Whether it keeps the squad from going on. */
  holds: boolean
}

export const createSuppression = (): Suppression => ({ level: 0, quiet: Infinity, holds: false })

/** Whether a squad is under too much fire to advance. */
export const isHeld = ({ suppression }: Squad): boolean => suppression.holds

/** How often a man hits as things are now, compared with one nobody fires at. */
export const aimUnderFire = ({ rules }: World, { squad }: Soldier): number => 1 - (1 - rules.suppressed.aim) * squad.suppression.level

/** Nobody is held on top of a wall, or inside friends he is walking past. It stops the squad as soon as he is clear. */
function canStopHere(world: World, squad: Squad): boolean {
  const { passingTo, men } = squad
  if (passingTo !== undefined || men.some((man) => climbing(world, man)) || isInsideFriends(world, squad)) return false
  // A front man too fast to stop before a wall would end up over it alone.
  const climb = nextClimb(world, men[0])
  return !climb || climb.start >= brakeRoom(world, men[0]) - TINY
}

/** Lets it ease wherever the fire has paused, and stops squads or lets them go on. */
export function stepSuppression(world: World, dt: number): void {
  const { easeAfter, easeTime, stopAt, goAt } = world.rules.suppressed
  for (const squad of world.squads) {
    const { suppression } = squad
    suppression.quiet += dt
    if (suppression.quiet > easeAfter) suppression.level = Math.max(0, suppression.level - dt / easeTime)
    if (suppression.holds) {
      if (suppression.level <= goAt) suppression.holds = false
      continue
    }
    if (suppression.level < stopAt - TINY || !canStopHere(world, squad)) continue
    suppression.holds = true
    // Just sent off its wall, it would stand right behind it without cover.
    returnToWall(world, squad)
  }
}

/** Counts rounds against every squad close to their targets, whether they hit or not. */
export function press(world: World, shots: readonly Shot[]): void {
  for (const { shooter, target, marching } of shots) {
    const { weapon } = shooter.unit
    const suppresses = marching ? weapon.marching!.suppresses : weapon.suppresses
    if (!suppresses) continue
    const most = suppresses.most ?? 1
    for (const { lane, direction, entering, men, suppression } of world.squads) {
      if (entering || lane !== target.lane || direction !== target.direction) continue
      if (!men.some(({ x }) => Math.abs(x - target.x) <= suppresses.area)) continue
      if (men.some(({ x }) => Math.abs(x - shooter.x) < suppresses.tooClose)) continue
      // Fire too light to stop a squad does not keep a stopped one there either.
      if (suppression.holds && most < world.rules.suppressed.stopAt) continue
      suppression.quiet = 0
      const more = suppression.level + (lane === shooter.lane ? 1 : suppresses.sideShare) / suppresses.rounds
      suppression.level = Math.max(suppression.level, Math.min(most, more))
    }
  }
}
