import type { TeamTime } from '../data/types.ts'
import { isBehindOldWall } from './line.ts'
import { isPinned } from './pin.ts'
import type { Soldier, Squad, World } from './world.ts'

// How a gunner and his helper work a heavy weapon: they set it up where they stop, and start over once they move.

export interface Crew {
  /** The one who fires. The helper takes his place if he dies. */
  gunner: Soldier
  /** How far the weapon is loaded since they last moved, from 0 to 1. It can only fire at 1. */
  loaded: number
  /** Seconds until a helper who has taken over is at the weapon. */
  takeOver: number
}

/** Only for squads whose weapon takes a team. */
export const createCrew = ({ men }: Squad): Crew | undefined =>
  men[0].unit.weapon.team && { gunner: men[0], loaded: 0, takeOver: 0 }

export const isGunner = (man: Soldier): boolean => man.squad.crew?.gunner === man

/** Whether the weapon rests on a wall. */
const isOnWall = ({ wall, settled }: Squad, gunner: Soldier): boolean => wall !== undefined && settled && gunner.inLine

/** Whether a man kneels at a weapon that rests on a wall. He does as long as they hold it, with or without an enemy. */
export const kneelsAtWeapon = (man: Soldier): boolean => isGunner(man) && isOnWall(man.squad, man)

/** Whether a man lies down to fight: a gunner with no wall to rest his weapon on, or to climb over first. */
export const liesDown = (world: World, man: Soldier): boolean =>
  isGunner(man) && !isOnWall(man.squad, man) && !isBehindOldWall(world, man)

/** Whether a man's weapon is ready, apart from reloads. Always true if it takes no team. He never fires it while he is still getting down. */
export function canFire(man: Soldier): boolean {
  const { crew } = man.squad
  if (!crew) return true
  if (isPinned(man.squad)) return false
  return crew.gunner === man && crew.loaded === 1 && crew.takeOver === 0 && (man.prone === 1 || (man.kneel === 1 && isOnWall(man.squad, man)))
}

const timeFor = ({ men }: Squad, { helped, alone }: TeamTime): number => (men.length > 1 ? helped : alone)

/** Seconds a whole reload takes as things are now. It stands still while a helper takes over or they are pinned. */
export function reloadTimeOf({ squad, unit: { weapon } }: Soldier): number {
  if (!squad.crew || !weapon.team) return weapon.reloadTime
  return squad.crew.takeOver > 0 || isPinned(squad) ? Infinity : timeFor(squad, { helped: weapon.reloadTime, alone: weapon.team.reloadAlone })
}

/** Takes the weapon down, so it has to be loaded again. */
export function unload({ crew }: Squad): void {
  if (!crew) return
  crew.loaded = 0
  crew.gunner.reload = undefined
}

/** Gets the weapon ready while the gunner is down or at a wall. Once he is back on his feet, it has to be loaded again. */
export function stepCrew(squad: Squad, dt: number): void {
  const { crew } = squad
  if (!crew) return
  const { gunner } = crew
  const { team, magazine } = gunner.unit.weapon
  // Pinned men do nothing at the weapon.
  const pinned = isPinned(squad)
  if (!pinned) crew.takeOver = Math.max(0, crew.takeOver - dt)
  const onWall = isOnWall(squad, gunner)
  if (!onWall && (gunner.stepping || (gunner.state !== 'fighting' && gunner.prone === 0))) {
    unload(squad)
    return
  }
  if (pinned || crew.loaded === 1 || crew.takeOver > 0 || !(onWall || gunner.prone === 1)) return
  crew.loaded = Math.min(1, crew.loaded + dt / timeFor(squad, onWall ? team!.loadOnWall : team!.loadInOpen))
  if (crew.loaded === 1) gunner.rounds = magazine
}

/** Lets the helper take over the weapon as it is if the gunner has died. */
export function handOver({ crew, men: [next] }: Squad): void {
  if (!crew || !next || crew.gunner.health > 0) return
  const { rounds, reload, unit } = crew.gunner
  Object.assign(next, { rounds, reload })
  crew.gunner = next
  crew.takeOver = unit.weapon.team!.takeOverTime
}
