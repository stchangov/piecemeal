import { unload } from './crew.ts'
import { breakLine, TINY } from './line.ts'
import { hasRoomOver } from './spacing.ts'
import { besideOf, firstWall, frontOf, leaveWall, wallsAhead } from './walls.ts'
import { isFacing, type Direction, type Squad, type World } from './world.ts'

/**
 * Whether a squad can be told to advance, and from where: its post at or behind a wall, also while it moves up there, or a
 * fight in the open. Other squads on the move, under orders, face to face with an enemy
 * or fighting over a wall cannot.
 */
export function readyFor({ ordered, entering, passingTo, settled, queued, halted, wall }: Squad): 'post' | 'open' | undefined {
  if (ordered || entering || passingTo !== undefined) return undefined
  if (settled || queued) return 'post'
  return halted && !wall ? 'open' : undefined
}

/** Whether a squad takes an order, standing as it does now, however much fire it is under. It takes none to go over a wall with no room to land behind it, or it would lose its cover for nothing, and none while men from another squad are on their way into its gaps. */
export function canOrder(world: World, squad: Squad): boolean {
  const ready = readyFor(squad)
  if (!ready || isFacing(squad) || squad.contesting) return false
  // Whoever comes to fill its gaps first gets to his place.
  if (squad.men.some((man) => man.filling)) return false
  if (squad.crew && besideOf(squad)) return false
  return ready === 'open' || hasRoomOver(world, squad)
}

/** Sends a squad on, leaving its wall free. Returns false if it takes no orders now. */
export function orderAdvance(world: World, squad: Squad): boolean {
  if (!canOrder(world, squad)) return false
  if (squad.wall) {
    leaveWall(squad.wall, squad)
    breakLine(world, squad)
    unload(squad)
  }
  squad.leaving = squad.wall
  squad.wall = undefined
  squad.ordered = true
  squad.settled = squad.queued = false
  return true
}

/**
 * Whether one side can send no more squads into a lane. If new squads wait behind their friends, that
 * is once its first wall and the place behind it are both spoken for. If they climb past, there is
 * only a limit when it is turned on, and squads sent forward do not count until they hold a wall.
 */
export function isLaneFull(world: World, lane: number, direction: Direction): boolean {
  const { climbsPastFriends, limitsLanes, squadsPerLane, squadsPerWall } = world.rules
  if (!climbsPastFriends) return isCrowded(world, lane, direction)
  const here = world.squads.filter((squad) => squad.lane === lane && squad.direction === direction && !squad.ordered)
  if (limitsLanes) return here.length >= squadsPerLane
  if (squadsPerWall === 0) return false
  const walls = world.walls.filter((wall) => wall.lane === lane).sort((a, b) => (a.x - b.x) * direction)
  const next = walls.findIndex((wall) => wall.holder?.direction !== direction)
  const ahead = walls[next]
  const destination = next === -1 ? walls.at(-1) :
    !ahead.holder && !ahead.rivals ? ahead : walls[Math.max(0, next - 1)]
  if (!destination) return false
  const atDestination = here.filter((squad) => squad.wall
    ? squad.wall === destination && squad !== destination.guest
    : frontOf(squad) < destination.x * direction)
  return atDestination.length >= squadsPerWall
}

/** Whether as many squads as fit are at or in front of a side's first wall. */
const isCrowded = (world: World, lane: number, direction: Direction): boolean =>
  upToWall(world, lane, direction).length >= world.rules.squadsBeforeFull

/** One side's squads that are not past its first wall in a lane, front one first. */
function upToWall(world: World, lane: number, direction: Direction): Squad[] {
  const wall = firstWall(world, lane, direction)
  if (!wall) return []
  return world.squads
    .filter(
      (squad) =>
        squad.lane === lane &&
        squad.direction === direction &&
        squad.leaving !== wall &&
        // Once its front man is over the wall it never counts again, even if it loses him.
        (squad.wall === wall || squad.reached < wall.x * direction + world.map.cover.climb.to - TINY),
    )
    .sort((a, b) => (b.men[0].x - a.men[0].x) * direction)
}

/**
 * The squads one side would send on now. A second squad goes past the one on the wall. A squad on
 * a wall only goes itself if nobody waits behind it and the next wall is empty, with no friend on
 * the way there. When an enemy has the first wall and two squads are held up in front of it,
 * the front one goes and the other stays and fires. Nobody else is sent until that one has the
 * wall or is dead, and nobody at all if the front one takes no orders now.
 */
export function squadsToSend(world: World, direction: Direction): Squad[] {
  return world.map.lanes.flatMap((_, lane) => {
    const mine = world.squads
      .filter((squad) => squad.lane === lane && squad.direction === direction)
      .sort((a, b) => (b.men[0].x - a.men[0].x) * direction)
    const isReady = (squad: Squad) => canOrder(world, squad)
    const behindWall = mine.filter((squad) => squad.queued)
    if (behindWall.length > 0) return behindWall.filter(isReady)
    // Once friends hold the first wall there is nothing to win back, so squads fighting past it change nothing.
    const isHeld = firstWall(world, lane, direction)?.holder?.direction === direction
    if (!isHeld && mine.some((squad) => !squad.wall && isReady(squad))) {
      // While the front one is on its way it takes no orders, so nobody follows it.
      return isCrowded(world, lane, direction) ? upToWall(world, lane, direction).slice(0, 1).filter(isReady) : []
    }
    return mine.filter((squad) => {
      if (!squad.wall || !isReady(squad)) return false
      const [next] = wallsAhead(world, squad).filter((wall) => wall !== squad.wall)
      const isGoing = (other: Squad) => other !== squad && !other.wall && (other.ordered || frontOf(other) > frontOf(squad))
      return next && !next.holder && !next.rivals && !mine.some((other) => isGoing(other) && wallsAhead(world, other).includes(next))
    })
  })
}
