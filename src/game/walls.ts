import type { MapDef } from '../data/types.ts'
import { climbing, formLine, isBehindOldWall, landingOf, lineDepth, lineSpan, nextClimb, placeOf, slotFor, TINY } from './line.ts'
import { brakeRoom } from './pace.ts'
import type { Direction, Soldier, Squad, World } from './world.ts'

/** A piece of cover across a lane. One squad of either side can hold it. */
export interface Wall {
  lane: number
  /** The middle of it. */
  x: number
  /** How far back from it a full line starts and ends. */
  depth: { nearest: number; furthest: number }
  holder?: Squad
  /** The second occupant when infantry share the wall with a heavy weapon team. */
  guest?: Squad
  /** Two enemy squads who reached it in the same moment. Neither gets it until one is dead. */
  rivals?: [Squad, Squad]
}

// Places along a lane are measured in the walking direction of the squad, so further is always more.

export function createWalls({ lanes, cover }: MapDef): Wall[] {
  const depth = lineDepth(cover)
  return lanes.flatMap(({ walls }, lane) => walls.map((x) => ({ lane, x, depth })))
}

/** The man furthest forward. In a line behind a wall that need not be the first one. */
export const frontOf = ({ men, direction }: Squad): number =>
  men.reduce((front, man) => Math.max(front, man.x * direction), -Infinity)

/** Where a squad coming from its own side is close enough to have a wall. */
const reachOf = ({ map }: World, wall: Wall, direction: Direction): number => wall.x * direction - map.cover.reach

export const tenantsOf = ({ holder, guest }: Wall): Squad[] =>
  [holder, guest].filter((squad) => squad !== undefined)

export const besideOf = (squad: Squad): Squad | undefined =>
  squad.wall && (squad.wall.guest === squad ? squad.wall.holder : squad.wall.guest)

/** The other occupant keeps the wall after a departure or a loss. */
export function leaveWall(wall: Wall, squad: Squad): void {
  if (wall.holder === squad) {
    wall.holder = wall.guest
    wall.guest = undefined
  } else if (wall.guest === squad) wall.guest = undefined
}

/** Where the front man of a waiting squad stops, one gap behind his friends' line, or a helper further back. */
const waitingSpot = (world: World, wall: Wall, direction: Direction): number =>
  Math.min(lineSpan(wall, direction).rear, ...tenantsOf(wall).flatMap(({ men }) => men.map((man) => slotFor(world, wall, man)))) - world.rules.gap

/** The first wall a side comes to in a lane. */
export function firstWall({ walls }: World, lane: number, direction: Direction): Wall | undefined {
  return walls.filter((wall) => wall.lane === lane).sort((a, b) => (a.x - b.x) * direction)[0]
}

/** The walls a squad can still stop at, nearest first. Leaves out the one it was told to leave. */
export function wallsAhead(world: World, squad: Squad): Wall[] {
  const front = frontOf(squad)
  return world.walls
    .filter((wall) => wall.lane === squad.lane && wall !== squad.leaving && front < lineSpan(wall, squad.direction).rear)
    .sort((a, b) => (a.x - b.x) * squad.direction)
}

/** A squad that has never held a wall or had an order. */
export const isNew = ({ ordered, wall }: Squad): boolean => !ordered && !wall

const heldByFriend = ({ holder }: Wall, { direction }: Squad): boolean => holder?.direction === direction

/** Where a squad without an order waits: behind which of its friends' walls, and where its front man stops. */
interface Wait {
  wall: Wall
  spot: number
}

/**
 * The friends' wall a squad without an order stops behind, if any: the last one before a wall the enemy holds or
 * fights for, or the last one of all. It goes on by itself to a free wall, and wherever no friends hold a wall before the enemy's.
 */
export function waitsBehind(world: World, squad: Squad): Wall | undefined {
  const { climbsPastFriends, attackNeedsOrder, squadsPerWall } = world.rules
  if (!isNew(squad) || squad.contesting || (climbsPastFriends && !attackNeedsOrder)) return undefined
  const ahead = wallsAhead(world, squad)
  if (!climbsPastFriends) return ahead[0] && heldByFriend(ahead[0], squad) ? ahead[0] : undefined
  // An incoming squad can brake and step back into the queue if the next wall fell just before it reached its friends.
  // A squad already climbing must clear the wall.
  const climb = squadsPerWall > 0 ? nextClimb(world, squad.men[0]) : undefined
  if (climb && !ahead.includes(climb.wall) && heldByFriend(climb.wall, squad)) ahead.unshift(climb.wall)
  const next = ahead.findIndex((wall) => !heldByFriend(wall, squad))
  if (next !== -1 && !ahead[next].holder && !ahead[next].rivals) return undefined
  const wall = next === -1 ? ahead.at(-1) : ahead[next - 1]
  // A late arrival can still queue in capacity mode if it has yet to start climbing.
  return wall && (climb?.wall === wall || canStopBy(world, squad, waitingSpot(world, wall, squad.direction))) ? wall : undefined
}

/** Where a squad waits, if it does. Squads queue one gap behind each other, the front one first, and never across a wall. */
function waitOf(world: World, squad: Squad): Wait | undefined {
  const wall = waitsBehind(world, squad)
  if (!wall) return undefined
  const { lane, direction, men: [first] } = squad
  const front = frontOf(squad)
  const isBefore = (other: Squad) => frontOf(other) > front || (frontOf(other) === front && other.men[0].id < first.id)
  const before = world.squads
    .filter((other) => other !== squad && other.lane === lane && other.direction === direction && !other.wall && isBefore(other) && waitsBehind(world, other) === wall)
    .sort((a, b) => frontOf(b) - frontOf(a) || a.men[0].id - b.men[0].id)
  const between = world.walls
    .filter((other) => other.lane === lane && other.x * direction < wall.x * direction)
    .sort((a, b) => (b.x - a.x) * direction)
    .map((other) => ({ landing: other.x * direction + landingOf(world.map), behind: waitingSpot(world, other, direction) }))
  const lengthOf = ({ men }: Squad) => (men.length - 1) * world.rules.gap
  /** The first place from some spot back where a whole squad stands clear of a wall further back. */
  const fit = (from: number, length: number): number =>
    between.reduce((spot, { landing, behind }) => (spot - length < landing && spot > behind ? behind : spot), from)
  let spot = waitingSpot(world, wall, direction)
  for (const other of before) spot = fit(spot, lengthOf(other)) - lengthOf(other) - world.rules.gap
  return { wall, spot: fit(spot, lengthOf(squad)) }
}

/** Whether a squad that waits is already past its place in the queue, and where that is. It steps back there. */
export function stepsBackTo(world: World, squad: Squad): number | undefined {
  if (!squad.settled || squad.wall) return undefined
  const spot = waitOf(world, squad)?.spot
  if (spot === undefined) return undefined
  // Once he has started, he goes all the way.
  const give = squad.men[0].state === 'walking' ? TINY : world.rules.pastSpot
  if (world.rules.squadsPerWall === 0) return frontOf(squad) > spot + give ? spot : undefined
  return squad.men.some((man, index) =>
    man.x * squad.direction > spot - index * world.rules.gap + give,
  ) ? spot : undefined
}

/** Where a squad stops behind friends who were sent off a wall and still stand behind it. Undefined once the last of them climbs. */
function spotBehindLeaving(world: World, wall: Wall, direction: Direction): number | undefined {
  let last = Infinity
  for (const squad of world.squads) {
    if (squad.leaving !== wall || squad.direction !== direction) continue
    for (const man of squad.men) if (isBehindOldWall(world, man) && !climbing(world, man)) last = Math.min(last, man.x * direction)
  }
  return last === Infinity ? undefined : last - world.rules.gap
}

/** Departing soldiers keep the line reserved until they have physically crossed the wall. */
export const hasDepartures = (world: World, wall: Wall, direction: Direction): boolean =>
  world.squads.some((squad) => squad.leaving === wall && squad.direction === direction && squad.men.some((man) => isBehindOldWall(world, man)))

/** A guest gun team waits behind the infantry while they move out of its center positions. */
function spotBehindCenter(world: World, squad: Squad, wall: Wall): number | undefined {
  if (!squad.crew) return undefined
  const infantry = besideOf(squad)
  if (!infantry) return undefined
  const center = placeOf(world, squad.men[0]).across
  const clearing = infantry.men.filter((man) => Math.abs(man.across - center) < world.rules.sideBySide)
  if (clearing.length === 0) return undefined
  return Math.min(lineSpan(wall, squad.direction).rear, ...clearing.map((man) => man.x * squad.direction)) - world.rules.gap
}

/** Whether a squad comes to a stop at a spot, or close enough to it, if it brakes now. */
const canStopBy = (world: World, squad: Squad, spot: number): boolean => frontOf(squad) + brakeRoom(world, squad.men[0]) <= spot + world.rules.pastSpot

/** Whether friends who were sent off the wall a squad has just taken are still behind it. It stays back until they climb. */
export const keepsBack = (world: World, squad: Squad): boolean => {
  const { wall, settled, direction } = squad
  return !!wall && !settled && (hasDepartures(world, wall, direction) || spotBehindCenter(world, squad, wall) !== undefined)
}

/** How far a squad wants to go: into place at a wall, to a waiting spot behind one, or to the end of the lane. */
export function goalOf(world: World, squad: Squad): number {
  if (squad.wall) {
    const { wall, direction } = squad
    const behind = keepsBack(world, squad)
      ? Math.min(spotBehindLeaving(world, wall, direction) ?? waitingSpot(world, wall, direction), spotBehindCenter(world, squad, wall) ?? Infinity)
      : Infinity
    return Math.min(slotFor(world, wall, squad.men[0]), behind)
  }
  const waits = waitOf(world, squad)
  if (waits) return waits.spot
  for (const wall of wallsAhead(world, squad)) {
    if (wall.rivals) return reachOf(world, wall, squad.direction)
    if (!wall.holder) {
      const spot = spotBehindLeaving(world, wall, squad.direction)
      if (spot === undefined) return lineSpan(wall, squad.direction).rear
      // If it is too late to stop behind them, it goes on over the wall.
      if (canStopBy(world, squad, spot)) return spot
    }
  }
  return laneEnd(world, squad.direction) + (world.rules.breaksThrough ? world.rules.runOut : 0)
}

/** Where a side's lanes end. */
export const laneEnd = ({ map }: World, direction: Direction): number => (direction === 1 ? map.player.stop : map.enemy.stop) * direction

/** Whether a squad is waiting behind friends, or on its way there with no wall left to climb before that. */
export function isWaiting(world: World, squad: Squad): boolean {
  const wall = waitsBehind(world, squad)
  if (!wall) return false
  const [next] = wallsAhead(world, squad)
  return !next || next === wall || waitOf(world, squad)!.spot < next.x * squad.direction
}

/** Where a squad sent in now would go, as things stand. It decides again when it gets there. */
export interface Route {
  /** The friends' walls it would climb over, nearest first. */
  over: Wall[]
  /** The wall it would end up at, if none of the enemy is in the way. */
  to?: Wall
  /** Or the friends' wall it would wait behind for an order. */
  waits?: Wall
}

export function routeOf(world: World, lane: number, direction: Direction): Route {
  const walls = world.walls.filter((wall) => wall.lane === lane).sort((a, b) => (a.x - b.x) * direction)
  if (!world.rules.climbsPastFriends) return { over: [], to: walls[0]?.holder?.direction === -direction ? undefined : walls[0] }
  const isFriends = (wall: Wall) => wall.holder?.direction === direction || taken.has(wall)
  const isFree = (wall: Wall) => !wall.holder && !wall.rivals && !taken.has(wall)
  // Friends who are already on their way get there first.
  const taken = new Set<Wall>()
  const onTheWay = world.squads
    .filter((squad) => squad.lane === lane && squad.direction === direction && !squad.wall && !squad.contesting)
    .sort((a, b) => frontOf(b) - frontOf(a))
  for (const squad of onTheWay) {
    const next = wallsAhead(world, squad).find((wall) => !isFriends(wall))
    if (next && isFree(next)) taken.add(next)
  }
  const next = walls.find((wall) => !isFriends(wall))
  const over = next ? walls.slice(0, walls.indexOf(next)) : walls
  if (next && isFree(next)) return { over, to: next }
  if (!world.rules.attackNeedsOrder || over.length === 0) return { over }
  return { over: over.slice(0, -1), waits: over.at(-1) }
}

/**
 * Whether a squad sent in now can count on stopping where its route ends. Nothing stops it short of
 * its first wall but an enemy in the open there, who may fight it for the wall. Once it has climbed over
 * friends, any enemy who can shoot that far from this lane or the next is likely to stop it on the way to a free wall.
 * On its way to wait behind friends it hardly stops for anybody.
 */
export function willStop(world: World, { over, to, waits }: Route, direction: Direction): boolean {
  const end = to ?? waits
  if (!end) return false
  return !world.squads.some((squad) => {
    if (squad.direction === direction || Math.abs(squad.lane - end.lane) > 1) return false
    const isInWay = (over.length > 0 && !waits) || (squad.lane === end.lane && !(squad.wall && squad.settled))
    return isInWay && squad.men.some((man) => Math.abs(man.x - end.x) <= (waits ? world.rules.waitingRange : man.unit.weapon.range))
  })
}

/** Whether a squad goes on without stopping to shoot: under orders, on its way to a wall it can have, or about to climb past friends. */
export function isRushing(world: World, squad: Squad): boolean {
  if (squad.settled) return false
  if (squad.ordered || squad.wall) return true
  const [next] = wallsAhead(world, squad)
  return next !== undefined && (!next.holder || (heldByFriend(next, squad) && !isWaiting(world, squad)))
}

const isStanding = ({ settled, halted }: Squad): boolean => settled || halted

/** Gives each free wall to the squad that reaches it first, or that waits behind it. */
export function claimWalls(world: World): void {
  for (const wall of world.walls) {
    if (wall.holder || wall.rivals) continue
    const touching = (direction: Direction) => {
      const spot = spotBehindLeaving(world, wall, direction)
      return world.squads
        .filter((squad) => squad.direction === direction && !squad.wall && wallsAhead(world, squad).includes(wall))
        .filter((squad) => !squad.leaving || !squad.men.some((man) => isBehindOldWall(world, man)))
        .filter((squad) => frontOf(squad) >= reachOf(world, wall, direction))
        .filter((squad) => spot === undefined || canStopBy(world, squad, spot))
        // Whoever already stands there comes before others who only pass.
        .sort((a, b) => Number(isStanding(b)) - Number(isStanding(a)) || frontOf(b) - frontOf(a))[0]
    }
    const right = touching(1)
    const left = touching(-1)
    if (right && left) {
      wall.rivals = [right, left]
      right.contesting = left.contesting = wall
    }
    else if (right ?? left) take(wall, (right ?? left)!)
  }
}

export function take(wall: Wall, squad: Squad, beside = false): void {
  if (beside) wall.guest = squad
  else wall.holder = squad
  squad.wall = wall
  squad.ordered = false
  squad.settled = squad.queued = false
  squad.leaving = undefined
  squad.passingTo = undefined
  formLine(squad)
}

/** Notes when a squad is in place, or when the wall it was waiting for is no longer a friend's. */
export function settle(world: World, squad: Squad): void {
  if (squad.settled && squad.wall) return
  // Whoever gets there first counts. If only the front man did, the squad could stand still just short of its places.
  const inPlace = frontOf(squad) >= goalOf(world, squad) - TINY
  if (squad.wall) squad.settled = !keepsBack(world, squad) && (inPlace || squad.men.some((man) => man.inLine))
  // If an enemy stopped it a little short of the waiting spot, or friends hold it up, it waits there instead.
  else {
    const waits = isWaiting(world, squad)
    squad.settled = waits && (squad.halted || inPlace || squad.stoodFor > world.rules.patience)
    squad.queued = waits && (squad.queued || squad.settled)
  }
}

/** The front of a squad, or of the line it holds even if the men in front are dead. Enemies stop short of that. */
const faceOf = (squad: Squad): number =>
  Math.max(frontOf(squad), squad.wall && squad.settled ? lineSpan(squad.wall, squad.direction).front : -Infinity)

/** Notes enemy squads in one lane who have come face to face. */
export function meetFaceToFace({ squads, rules }: World): void {
  for (const squad of squads) {
    for (const other of squads) {
      if (squad.direction !== 1 || other.direction !== -1 || squad.lane !== other.lane) continue
      if (Math.abs(-faceOf(other) - faceOf(squad)) > rules.faceToFace) continue
      squad.faced.add(other)
      other.faced.add(squad)
    }
  }
}

/**
 * How often a shot hits because of cover, compared with a man in the open. A wall covers everybody in
 * place in the line. Men under heavy fire keep low, which only helps against shots from far away in front. A team with a heavy weapon is harder to hit, there and once its gunner lies down.
 */
export function coverShare({ map, rules }: World, shooter: Soldier, target: Soldier): number {
  const { wall, faced, crew } = target.squad
  if (faced.has(shooter.squad)) return 1
  const from = shooter.lane === target.lane ? 'front' : 'side'
  const team = target.unit.weapon.team?.hitShare
  const { hit, far } = rules.suppressed
  const isLow = from === 'front' && Math.abs(shooter.x - target.x) > far
  const low = (share: number) => (isLow ? 1 - (1 - share) * target.squad.suppression.level : 1)
  if (wall && target.inLine) return low(hit.covered) * map.cover.hitShare[from] * (team?.onWall[from] ?? 1)
  return low(hit.open) * (team && crew?.gunner.prone === 1 ? team.prone[from] : 1)
}

/** Frees the walls of squads that are gone. */
export function freeWalls({ walls }: World): void {
  for (const wall of walls) {
    for (const squad of tenantsOf(wall)) if (squad.men.length === 0) leaveWall(wall, squad)
    if (wall.rivals?.some(({ men }) => men.length === 0)) {
      for (const squad of wall.rivals) squad.contesting = undefined
      wall.rivals = undefined
    }
  }
}
