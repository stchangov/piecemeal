import { seesGrenade } from './grenades.ts'
import { climbing, closeUp, slotFor } from './line.ts'
import { brakeRoom } from './pace.ts'
import { frontOf, goalOf, isWaiting, takeBeside, tenantsOf, wallsAhead } from './walls.ts'
import { isFacing, type Soldier, type Squad, type World } from './world.ts'

// Filling gaps: when a squad comes past friends on a wall who have lost men, its front men stay there until it is full, and whoever doesn't fit goes on.
// So a squad on a wall can be a mixed one. Everybody keeps his own weapon and speed.

export const isMixed = ({ men }: Squad): boolean => men.some(({ unit }) => unit !== men[0].unit)

/** Sends men into the empty places of every squad on a wall, from friends who come past it or wait behind it, the front ones first. */
export function fillGaps(world: World): void {
  if (!world.rules.fillsGaps) return
  if (world.rules.sharesWalls) return shareWalls(world)
  for (const { holder } of world.walls) {
    if (!holder || !holder.settled || holder.crew || isFacing(holder) || holder.men.length >= holder.size) continue
    const coming = world.squads.filter((squad) => isComingPast(world, squad, holder)).sort((a, b) => frontOf(b) - frontOf(a))
    for (const squad of coming) join(world, squad, holder)
    // If all its men stay there, nothing is left of a squad.
    world.squads = world.squads.filter(({ men }) => men.length > 0)
  }
}

/** Whether a squad has come close behind friends on a wall, or is already on its way over it. Who of them can still stay is up to canStopAt. */
function isComingPast(world: World, squad: Squad, { lane, direction, wall }: Squad, teams = false): boolean {
  if (squad.lane !== lane || squad.direction !== direction || squad.wall || squad.leaving === wall) return false
  if (squad.entering || (squad.crew && !teams) || squad.contesting || isFacing(squad)) return false
  // Whoever already stands in his place behind that wall can come from further back, past a gun team that waits in front of him.
  if (squad.settled && isWaiting(world, squad) && wallsAhead(world, squad)[0] === wall && frontOf(squad) >= goalOf(world, squad) - world.rules.gap) return true
  return frontOf(squad) - wall!.x * direction >= -world.map.cover.reach
}

/** Moves men over to a squad on a wall, the front ones first, each to the free place closest to the middle. Whoever is too close to stop there without turning back, or already climbs, goes on, and one with a grenade at his feet takes no place. */
function join(world: World, squad: Squad, holder: Squad, most = holder.size): void {
  while (holder.men.length < most) {
    const place = freePlace(holder, most < 5 && world.rules.sharesWalls ? 1 : 0)
    const man = squad.men.find((one) => !seesGrenade(world, one) && !climbing(world, one) && canStopAt(world, one, holder, place))
    if (!man) return
    squad.men.splice(squad.men.indexOf(man), 1)
    bringGrenades(man, squad, holder)
    Object.assign(man, { squad: holder, place, filling: true, fallingIn: false, setOff: 0, climbsFrom: undefined, shift: undefined, target: undefined })
    holder.men.push(man)
  }
}

function freePlace({ men }: Squad, from = 0): number {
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

/** TRIAL S. The same, with a team with a heavy weapon and other men on one wall. Whoever comes first takes the places. */
function shareWalls(world: World): void {
  for (const wall of world.walls) {
    const { holder } = wall
    if (!holder || !holder.settled || tenantsOf(wall).some(isFacing)) continue
    const coming = world.squads.filter((squad) => isComingPast(world, squad, holder, true)).sort((a, b) => frontOf(b) - frontOf(a))
    for (const squad of coming) {
      const team = tenantsOf(wall).find(({ crew }) => crew)
      const others = tenantsOf(wall).find(({ crew }) => !crew)
      if (squad.crew) {
        // It gets the middle, and whoever stands there makes room.
        if (team || !others || others.men.length > world.rules.manyBeside || others.men.some(({ filling }) => filling) || !canStopAt(world, squad.men[0], holder, 0)) continue
        takeBeside(wall, squad)
        closeUp(world, others)
      } else if (others) join(world, squad, others, team ? world.rules.manyBeside : others.size)
      else {
        const beside: Squad = { ...squad, men: [], wall, settled: true, queued: false, halted: false, ordered: false, leaving: undefined, passingTo: undefined, throwing: undefined, crew: undefined, stoodFor: 0, edged: 0, faced: new Set(), suppression: { ...holder.suppression } }
        join(world, squad, beside, world.rules.manyBeside)
        if (beside.men.length === 0) continue
        wall.guest = beside
        world.squads.push(beside)
      }
    }
    world.squads = world.squads.filter(({ men }) => men.length > 0)
  }
}
