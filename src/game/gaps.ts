import { seesGrenade } from './grenades.ts'
import { climbing, closeUp, isBehindOldWall, isInPlace, slotFor } from './line.ts'
import { brakeRoom } from './pace.ts'
import { frontOf, goalOf, hasDepartures, isWaiting, take, tenantsOf, wallsAhead } from './walls.ts'
import { isFacing, type Soldier, type Squad, type World } from './world.ts'

// Filling gaps: when a squad comes past friends on a wall who have lost men, its front men stay there until it is full, and whoever doesn't fit goes on.
// So a squad on a wall can be a mixed one. Everybody keeps his own weapon and speed.

export const isMixed = ({ men }: Squad): boolean => men.some(({ unit }) => unit !== men[0].unit)

/** Sends men into the empty places of every squad on a wall, from friends who come past it or wait behind it, the front ones first. */
export function fillGaps(world: World): void {
  if (!world.rules.fillsGaps) return
  for (const wall of world.walls) {
    const { holder } = wall
    if (!holder?.settled || hasDepartures(world, wall, holder.direction) || tenantsOf(wall).some(isFacing)) continue
    const coming = world.squads.filter((squad) => isComingPast(world, squad, holder)).sort((a, b) => frontOf(b) - frontOf(a))
    for (const squad of coming) {
      const tenants = tenantsOf(wall)
      const team = tenants.find((other) => other.crew)
      const infantry = tenants.find((other) => !other.crew)
      const beside = Math.min(world.rules.infantryBesideTeam, world.map.cover.line.length - 1)
      if (squad.crew) {
        // Keep the middle for the team, and let the line clear it before the crew moves in.
        if (team || !infantry || infantry.men.length > beside || !infantry.men.every((man) => isInPlace(world, man) && !man.shift)) continue
        if (!canStopAt(world, squad.men[0], holder, 0)) continue
        take(wall, squad, true)
        closeUp(world, infantry)
      } else if (infantry) {
        join(world, squad, infantry, team ? Math.min(beside, infantry.size) : infantry.size, team ? 1 : 0)
      } else if (beside > 0 && team?.settled) {
        const guest: Squad = {
          lane: squad.lane, direction: squad.direction, men: [], size: squad.size,
          wall, settled: true, entering: false, queued: false, halted: false, ordered: false,
          reached: frontOf(squad), stoodFor: 0, edged: 0, faced: new Set(),
          suppression: { ...holder.suppression }, untilGrenade: squad.untilGrenade,
        }
        join(world, squad, guest, Math.min(beside, guest.size), 1)
        if (guest.men.length > 0) {
          wall.guest = guest
          world.squads.push(guest)
        }
      }
    }
    // If all its men stay there, nothing is left of a squad.
    world.squads = world.squads.filter(({ men }) => men.length > 0)
  }
}

/** Whether a squad has come close behind friends on a wall, or is already on its way over it. Who of them can still stay is up to canStopAt. */
function isComingPast(world: World, squad: Squad, { lane, direction, wall }: Squad): boolean {
  if (squad.lane !== lane || squad.direction !== direction || squad.wall || squad.leaving === wall) return false
  if (squad.entering || squad.contesting || isFacing(squad)) return false
  if (squad.leaving && squad.men.some((man) => isBehindOldWall(world, man))) return false
  // Whoever already stands in his place behind that wall can come from further back, past a gun team that waits in front of him.
  if (squad.settled && isWaiting(world, squad) && wallsAhead(world, squad)[0] === wall && frontOf(squad) >= goalOf(world, squad) - world.rules.gap) return true
  return frontOf(squad) - wall!.x * direction >= -world.map.cover.reach
}

/** Moves men over to a squad on a wall, the front ones first, each to the free place closest to the middle. Whoever is too close to stop there without turning back, or already climbs, goes on, and one with a grenade at his feet takes no place. */
function join(world: World, squad: Squad, holder: Squad, capacity: number, first: number): void {
  while (holder.men.length < Math.min(capacity, world.map.cover.line.length - first)) {
    const place = freePlace(holder, first)
    // A survivor can still be stepping out of the gap it was reassigned from.
    const across = world.map.cover.line[place].across
    if (holder.men.some((man) => man.inLine && Math.abs(man.across - across) < world.rules.sideBySide)) return
    const man = squad.men.find((one) => !seesGrenade(world, one) && !climbing(world, one) && canStopAt(world, one, holder, place))
    if (!man) return
    squad.men.splice(squad.men.indexOf(man), 1)
    bringGrenades(man, squad, holder)
    Object.assign(man, { squad: holder, place, filling: true, fallingIn: false, setOff: 0, climbsFrom: undefined, shift: undefined, target: undefined })
    holder.men.push(man)
  }
}

function freePlace({ men }: Squad, from: number): number {
  let place = from
  while (men.some((man) => man.place === place)) place++
  return place
}

const canStopAt = (world: World, man: Soldier, { wall }: Squad, place: number): boolean =>
  slotFor(world, wall!, { ...man, place }) - man.x * man.direction >= brakeRoom(world, man)

/** Goes on with the throw he has started, unless somebody there is throwing too. The first man with grenades also brings how long his squad still has to wait for the next one. */
function bringGrenades(man: Soldier, from: Squad, to: Squad): void {
  if (man.unit.grenade && !to.men.some(({ unit }) => unit.grenade)) to.untilGrenade = from.untilGrenade
  if (from.throwing?.man !== man) return
  to.throwing ??= from.throwing
  from.throwing = undefined
}
