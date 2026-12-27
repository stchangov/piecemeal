import { TINY } from './line.ts'
import type { Shot, Soldier, Squad, World } from './world.ts'

// Heavy fire suppresses squads. It builds up round by round and eases as soon as the fire pauses, for a squad as a whole.
// Suppressed men do everything they usually do, but hit less often. It never stops or turns a squad: with enough of it
// men on their way duck, and go on.

export interface Suppression {
  /** From 0, not at all, to 1. */
  level: number
  /** Seconds since the last round that counted. */
  quiet: number
  /** Whether it is enough for men on their way to duck. */
  ducks: boolean
}

export const createSuppression = (): Suppression => ({ level: 0, quiet: Infinity, ducks: false })

/** Whether a man is on his way with his head down. Once he is in his place behind a wall he fights on, and so does a squad that waits behind one. */
export const isDucked = ({ squad: { suppression, settled, wall }, inLine }: Soldier): boolean => suppression.ducks && !(settled && (!wall || inLine))

/** How often a man hits as things are now, compared with one nobody fires at. */
export const aimUnderFire = ({ rules }: World, { squad }: Soldier): number => 1 - (1 - rules.suppressed.aim) * squad.suppression.level

/** Lets it ease wherever the fire has paused, and has men duck or get up. */
export const stepSuppression = (world: World, dt: number): void => easeSuppression(world, world.squads, dt)

export function easeSuppression({ rules }: World, squads: readonly Squad[], dt: number): void {
  const { easeAfter, easeTime, duckAt, upAt } = rules.suppressed
  for (const { suppression } of squads) {
    suppression.quiet += dt
    if (suppression.quiet > easeAfter) suppression.level = Math.max(0, suppression.level - dt / easeTime)
    suppression.ducks = suppression.level >= (suppression.ducks ? upAt + TINY : duckAt - TINY)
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
      // Light fire does nothing to a squad under heavier fire than it can add up to.
      if (suppression.level > most) continue
      if (lane !== shooter.lane && suppresses.sideShare === 0) continue
      suppression.quiet = 0
      const more = suppression.level + (lane === shooter.lane ? 1 : suppresses.sideShare) / suppresses.rounds
      suppression.level = Math.min(most, more)
    }
  }
}
