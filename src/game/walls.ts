import type { MapDef } from '../data/types.ts'
import type { Direction, Soldier, Squad, World } from './world.ts'

/** A piece of cover in a lane. One squad of either side can hold it. */
export interface Wall {
  lane: number
  /** The middle of it. */
  x: number
  width: number
  holder?: Squad
  /** Two enemy squads who touched it in the same moment. Neither gets it until one is dead. */
  rivals?: [Squad, Squad]
}

// Places along a lane are measured in the walking direction of the squad, so further is always more.

export const createWalls = (map: MapDef): Wall[] =>
  map.lanes.flatMap(({ walls }, lane) => walls.map((x) => ({ lane, x, width: map.cover.width })))

/** Rounding errors smaller than this do not count. */
export const TINY = 1e-6

const frontOf = ({ men, direction }: Squad): number => men[0].x * direction

/** Where a squad coming from its own side first touches a wall. */
const edgeOf = (wall: Wall, direction: Direction): number => wall.x * direction - wall.width / 2

/** Where the front man stands, so that a full squad is centered behind the wall. */
export const slotOf = (wall: Wall, { direction, length }: Squad): number => wall.x * direction + length / 2

/** The first wall a side comes to in a lane. */
export function firstWall({ walls }: World, lane: number, direction: Direction): Wall | undefined {
  return walls.filter((wall) => wall.lane === lane).sort((a, b) => (a.x - b.x) * direction)[0]
}

/** The walls a squad has not reached the end of yet, nearest first. Leaves out the one it was told to leave. */
export function wallsAhead({ walls }: World, squad: Squad): Wall[] {
  return walls
    .filter((wall) => wall.lane === squad.lane && wall !== squad.leaving && frontOf(squad) < slotOf(wall, squad))
    .sort((a, b) => (a.x - b.x) * squad.direction)
}

/** A squad that has never held a wall or had an order. It stops at the first wall whoever has it. */
export const isNew = ({ ordered, wall }: Squad): boolean => !ordered && !wall

const heldByFriend = ({ holder }: Wall, { direction }: Squad): boolean => holder?.direction === direction

/** How far a squad wants to go: into place at a wall, to a waiting spot behind one, or to the end of the lane. */
export function goalOf(world: World, squad: Squad): number {
  if (squad.wall) return slotOf(squad.wall, squad)
  for (const wall of wallsAhead(world, squad)) {
    if (wall.rivals) return edgeOf(wall, squad.direction)
    if (!wall.holder) return slotOf(wall, squad)
    if (isNew(squad) && heldByFriend(wall, squad)) return edgeOf(wall, squad.direction) - world.rules.gap
  }
  const { player, enemy } = world.map
  return (squad.direction === 1 ? player.stop : enemy.stop) * squad.direction
}

/** Whether a squad goes on without stopping to shoot: under orders, or on its way to a wall it can have. */
export function isRushing(world: World, squad: Squad): boolean {
  if (squad.settled) return false
  if (squad.ordered || squad.wall) return true
  const [next] = wallsAhead(world, squad)
  return next !== undefined && !next.holder
}

/** Gives each free wall to the squad that touches it first. */
export function claimWalls(world: World): void {
  for (const wall of world.walls) {
    if (wall.holder || wall.rivals) continue
    const touching = (direction: Direction) =>
      world.squads
        .filter((squad) => squad.direction === direction && !squad.wall && wallsAhead(world, squad).includes(wall))
        .filter((squad) => frontOf(squad) >= edgeOf(wall, direction))
        .sort((a, b) => frontOf(b) - frontOf(a))[0]
    const right = touching(1)
    const left = touching(-1)
    if (right && left) {
      wall.rivals = [right, left]
      right.contesting = left.contesting = wall
    }
    else if (right ?? left) take(wall, (right ?? left)!)
  }
}

function take(wall: Wall, squad: Squad): void {
  wall.holder = squad
  squad.wall = wall
  squad.ordered = false
  squad.settled = false
  squad.leaving = undefined
  squad.passingTo = undefined
}

/** Notes when a squad is in place, or when the wall it was waiting for is no longer a friend's. */
export function settle(world: World, squad: Squad): void {
  if (squad.settled && squad.wall) return
  const inPlace = frontOf(squad) >= goalOf(world, squad) - TINY
  if (squad.wall) squad.settled = inPlace
  else {
    const [next] = isNew(squad) ? wallsAhead(world, squad) : []
    const waiting = next !== undefined && heldByFriend(next, squad)
    // If an enemy stopped it a little short of the waiting spot, it waits there instead.
    squad.settled = waiting && (squad.halted || inPlace)
  }
}

/** Notes enemy squads in one lane who have come face to face. */
export function meetFaceToFace({ squads, rules }: World): void {
  for (const squad of squads) {
    for (const other of squads) {
      if (squad.direction !== 1 || other.direction !== -1 || squad.lane !== other.lane) continue
      if (Math.abs(other.men[0].x - squad.men[0].x) > rules.faceToFace) continue
      squad.faced.add(other)
      other.faced.add(squad)
    }
  }
}

/** How often a shot hits because of cover, compared with a man in the open. */
export function coverShare({ map }: World, shooter: Soldier, target: Soldier): number {
  const { wall, faced } = target.squad
  if (!wall || Math.abs(target.x - wall.x) > wall.width / 2 || faced.has(shooter.squad)) return 1
  const { front, side } = map.cover.hitShare
  return shooter.lane === target.lane ? front : side
}

/** Frees the walls of squads that are gone. */
export function freeWalls({ walls }: World): void {
  for (const wall of walls) {
    if (wall.holder?.men.length === 0) wall.holder = undefined
    if (wall.rivals?.some(({ men }) => men.length === 0)) {
      for (const squad of wall.rivals) squad.contesting = undefined
      wall.rivals = undefined
    }
  }
}
