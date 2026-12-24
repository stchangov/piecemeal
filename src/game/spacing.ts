import type { Soldier, Squad, World } from './world.ts'

/** Whether a soldier has walked in from off screen. */
export const onMap = (world: World, { x }: Soldier): boolean => x >= 0 && x <= world.map.width

/** A stretch of lane, measured in the walking direction of the squad it belongs to. */
interface Span {
  rear: number
  front: number
}

function spanOf({ men, direction }: Squad): Span {
  return { rear: men[men.length - 1].x * direction, front: men[0].x * direction }
}

/** The stretch a squad stands in, and also the free spot it is heading for if it is passing someone. */
function claimOf(squad: Squad): Span {
  const { rear, front } = spanOf(squad)
  return { rear, front: Math.max(front, squad.passingTo ?? front) }
}

/** Lets a squad walking exactly one gap behind another keep up, despite rounding. */
const SLACK = 0.5

/** Whether two stretches are too close for two squads to stand in them. */
const overlaps = (world: World, a: Span, b: Span): boolean =>
  a.rear - b.front < world.rules.gap - SLACK && b.rear - a.front < world.rules.gap - SLACK

const friendsOf = (world: World, squad: Squad): Squad[] =>
  world.squads.filter(
    (other) => other !== squad && other.lane === squad.lane && other.direction === squad.direction,
  )

/** Ends a squad's walk past its friends once it is clear of them all. */
export function finishPassing(world: World, squad: Squad): void {
  if (squad.passingTo === undefined) return
  const mine = spanOf(squad)
  if (!friendsOf(world, squad).some((other) => overlaps(world, mine, spanOf(other)))) squad.passingTo = undefined
}

/**
 * Whether the front man may take his next step. Also starts walking past a squad that is
 * fighting, which needs a free spot on the far side. That spot is then kept free by both sides.
 */
export function mayAdvance(world: World, squad: Squad, dt: number): boolean {
  const step = squad.men[0].unit.walkSpeed * dt
  const { rear, front } = spanOf(squad)
  if (squad.passingTo !== undefined) {
    // The spot was far enough from the enemy when it was picked, so only a real squeeze stops him now.
    if (front + step <= furthest(world, squad, world.rules.closestEntering)) return true
    // The far side is no longer free. Fight from here instead of walking into the enemy.
    squad.passingTo = undefined
    return false
  }
  const friends = friendsOf(world, squad)
  // A squad still coming onto the map may get closer, so its last men are not left outside.
  const isIn = squad.men.every((man) => onMap(world, man))
  if (front + step > furthest(world, squad, isIn ? world.rules.closest : world.rules.closestEntering)) return false

  const next = { rear: rear + step, front: front + step }
  const inTheWay = friends.filter((other) => overlaps(world, next, claimOf(other)) && !leads(world, squad, other))
  if (inTheWay.length === 0) return true
  // Anyone who is walking past goes first. A squad that is itself fighting only steps forward.
  if (squad.halted || !inTheWay.every((other) => other.halted)) return false
  const landing = nextFreeFront(world, squad, friends)
  if (landing > Math.min(endOf(world, squad), furthest(world, squad, world.rules.closest))) return false
  squad.passingTo = landing
  return true
}

/** Whether two squads stand inside each other and this is the front one. It walks on, so they never both wait. */
function leads(world: World, squad: Squad, other: Squad): boolean {
  if (other.passingTo !== undefined || !overlaps(world, spanOf(squad), spanOf(other))) return false
  const lead = spanOf(squad).front - spanOf(other).front
  return lead > 0 || (lead === 0 && squad.men[0].id < other.men[0].id)
}

const endOf = ({ map }: World, { direction }: Squad): number =>
  (direction === 1 ? map.player.stop : map.enemy.stop) * direction

/** How far the front man may go and still keep his distance from every enemy squad ahead, and from the spot it is heading for. */
function furthest(world: World, squad: Squad, distance: number): number {
  const { rear } = spanOf(squad)
  let limit = Infinity
  for (const other of world.squads) {
    if (other.direction === squad.direction || other.lane !== squad.lane) continue
    if (-spanOf(other).rear < rear) continue
    limit = Math.min(limit, -claimOf(other).front - distance)
  }
  return limit
}

/** Where the front man would be once the whole squad is clear of the friends ahead. */
function nextFreeFront(world: World, squad: Squad, friends: Squad[]): number {
  const { rear, front } = spanOf(squad)
  const { gap } = world.rules
  let free = front
  const ahead = friends.map(claimOf).filter((other) => other.front >= rear).sort((a, b) => a.rear - b.rear)
  for (const other of ahead) {
    if (other.rear - free < gap) free = Math.max(free, other.front + gap + front - rear)
  }
  return free
}
