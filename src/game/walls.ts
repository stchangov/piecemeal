import type { MapDef } from '../data/types.ts'
import { formLine, lineDepth, lineSpan, slotFor, TINY } from './line.ts'
import type { Direction, Soldier, Squad, World } from './world.ts'

/** A piece of cover across a lane. One squad of either side can hold it. */
export interface Wall {
  lane: number
  /** The middle of it. */
  x: number
  /** How far back from it a full line starts and ends. */
  depth: { nearest: number; furthest: number }
  holder?: Squad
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

/** Where the front man of a waiting squad stops, one gap behind his friends' line. */
const waitingSpot = ({ rules }: World, wall: Wall, direction: Direction): number =>
  lineSpan(wall, direction).rear - rules.gap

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

/** A squad that has never held a wall or had an order. It stops at the first wall whoever has it. */
export const isNew = ({ ordered, wall }: Squad): boolean => !ordered && !wall

const heldByFriend = ({ holder }: Wall, { direction }: Squad): boolean => holder?.direction === direction

/** How far a squad wants to go: into place at a wall, to a waiting spot behind one, or to the end of the lane. */
export function goalOf(world: World, squad: Squad): number {
  if (squad.wall) return slotFor(world, squad.wall, squad.men[0])
  for (const wall of wallsAhead(world, squad)) {
    if (wall.rivals) return reachOf(world, wall, squad.direction)
    if (!wall.holder) return lineSpan(wall, squad.direction).rear
    if (isNew(squad) && heldByFriend(wall, squad)) return waitingSpot(world, wall, squad.direction)
  }
  const { player, enemy } = world.map
  return (squad.direction === 1 ? player.stop : enemy.stop) * squad.direction
}

/** Whether a squad is waiting behind a friend's wall, or on its way there. */
export function isWaiting(world: World, squad: Squad): boolean {
  if (!isNew(squad)) return false
  const [next] = wallsAhead(world, squad)
  return next !== undefined && heldByFriend(next, squad)
}

/** Whether a squad goes on without stopping to shoot: under orders, or on its way to a wall it can have. */
export function isRushing(world: World, squad: Squad): boolean {
  if (squad.settled) return false
  if (squad.ordered || squad.wall) return true
  const [next] = wallsAhead(world, squad)
  return next !== undefined && !next.holder
}

/** Gives each free wall to the squad that reaches it first. */
export function claimWalls(world: World): void {
  for (const wall of world.walls) {
    if (wall.holder || wall.rivals) continue
    const touching = (direction: Direction) =>
      world.squads
        .filter((squad) => squad.direction === direction && !squad.wall && wallsAhead(world, squad).includes(wall))
        .filter((squad) => frontOf(squad) >= reachOf(world, wall, direction))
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
  formLine(squad)
}

/** Notes when a squad is in place, or when the wall it was waiting for is no longer a friend's. */
export function settle(world: World, squad: Squad): void {
  if (squad.settled && squad.wall) return
  const [first] = squad.men
  const inPlace = first.x * first.direction >= goalOf(world, squad) - TINY
  if (squad.wall) squad.settled = inPlace || squad.men.some((man) => man.inLine)
  // If an enemy stopped it a little short of the waiting spot, it waits there instead.
  else squad.settled = isWaiting(world, squad) && (squad.halted || inPlace)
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

/** How often a shot hits because of cover, compared with a man in the open. Covers everybody in place in the line. */
export function coverShare({ map }: World, shooter: Soldier, target: Soldier): number {
  const { wall, faced } = target.squad
  if (!wall || !target.inLine || faced.has(shooter.squad)) return 1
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
