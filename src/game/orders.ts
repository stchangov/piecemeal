import { firstWall, slotOf, TINY, wallsAhead } from './walls.ts'
import { isFacing, type Direction, type Squad, type World } from './world.ts'

/**
 * Whether a squad can be told to advance, and from where: its post at or behind a wall, or a
 * fight in the open. Squads on the move, under orders, face to face with an enemy
 * or fighting over a wall cannot.
 */
export function readyFor({ ordered, entering, passingTo, settled, halted, wall }: Squad): 'post' | 'open' | undefined {
  if (ordered || entering || passingTo !== undefined) return undefined
  if (settled) return 'post'
  return halted && !wall ? 'open' : undefined
}

export const canOrder = (squad: Squad): boolean => readyFor(squad) !== undefined && !isFacing(squad) && !squad.contesting

/** Sends a squad on, leaving its wall free. Returns false if it takes no orders now. */
export function orderAdvance(squad: Squad): boolean {
  if (!canOrder(squad)) return false
  if (squad.wall) squad.wall.holder = undefined
  squad.leaving = squad.wall
  squad.wall = undefined
  squad.ordered = true
  squad.settled = false
  return true
}

/** Whether one side has no room for another squad: its first wall and the place behind it are both spoken for. */
export function isLaneFull(world: World, lane: number, direction: Direction): boolean {
  const wall = firstWall(world, lane, direction)
  if (!wall) return false
  const upToWall = world.squads.filter(
    (squad) =>
      squad.lane === lane &&
      squad.direction === direction &&
      // Once past the wall it never counts again, even if it loses its front man.
      (squad.wall === wall || squad.reached < slotOf(wall, squad) - TINY),
  )
  return upToWall.length >= world.rules.squadsBeforeFull
}

/**
 * The squads one side would send on now. A second squad goes past the one on the wall. A squad on
 * a wall only goes itself if nobody waits behind it and the next wall is empty, with no friend on
 * the way there. When an enemy has the first wall and two squads are held up in front of it,
 * the front one goes.
 */
export function squadsToSend(world: World, direction: Direction): Squad[] {
  return world.map.lanes.flatMap((_, lane) => {
    const mine = world.squads
      .filter((squad) => squad.lane === lane && squad.direction === direction)
      .sort((a, b) => (b.men[0].x - a.men[0].x) * direction)
    const waiting = mine.filter((squad) => canOrder(squad) && !squad.wall)
    const behindWall = waiting.filter((squad) => squad.settled)
    if (behindWall.length > 0) return behindWall
    if (waiting.length > 0) return isLaneFull(world, lane, direction) ? waiting.slice(0, 1) : []
    return mine.filter((squad) => {
      if (!squad.wall || !canOrder(squad)) return false
      const [next] = wallsAhead(world, squad).filter((wall) => wall !== squad.wall)
      return next && !next.holder && !next.rivals && !mine.some((other) => other.ordered && wallsAhead(world, other).includes(next))
    })
  })
}
