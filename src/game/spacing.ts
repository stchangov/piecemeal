import { climbing, landingOf, lineSpan, nextClimb, TINY } from './line.ts'
import { brakeRoom } from './pace.ts'
import { frontOf, goalOf, wallsAhead } from './walls.ts'
import type { Soldier, Squad, World } from './world.ts'

/** Whether a soldier has walked in from off screen. */
export const onMap = (world: World, { x }: Soldier): boolean => x >= 0 && x <= world.map.width

/** A stretch of lane, measured in the walking direction of the squad it belongs to. */
interface Span {
  rear: number
  front: number
}

function spanOf(squad: Squad): Span {
  const rear = squad.men.reduce((last, man) => Math.min(last, man.x * squad.direction), Infinity)
  return { rear, front: frontOf(squad) }
}

/**
 * The stretch a squad stands in, and also the free spot it is heading for if it is passing someone or
 * taking a wall. In place on a wall it keeps the whole line, as men step back when they close up.
 */
function claimOf(squad: Squad): Span {
  const { rear, front } = spanOf(squad)
  const line = squad.wall ? lineSpan(squad.wall, squad.direction) : { rear, front }
  return { rear: squad.settled ? Math.min(rear, line.rear) : rear, front: Math.max(front, line.front, squad.passingTo ?? front) }
}

/** How far a squad out in the open still goes if it brakes now. One heading for a spot stops there. */
const stoppingRoom = (world: World, { men, wall, passingTo }: Squad): number => (wall || passingTo !== undefined ? 0 : brakeRoom(world, men[0]))

/** Whether another friend stands so close past the free spot a squad is heading for that it has to stop right on it. */
export function isTightSpot(world: World, squad: Squad, passingTo: number): boolean {
  const room = world.rules.gap + brakeRoom(world, squad.men[0], squad.men[0].unit.jogSpeed)
  return friendsOf(world, squad).some((other) => {
    const { rear } = claimOf(other)
    return rear >= passingTo && rear < passingTo + room
  })
}

/** What a squad has to get past to be clear of a friend. If he holds a wall, that is the wall too. */
function obstacleOf(world: World, squad: Squad): Span {
  const { map, rules } = world
  const { rear, front } = claimOf(squad)
  if (!squad.wall) return { rear, front: front + stoppingRoom(world, squad) }
  return { rear, front: Math.max(front + stoppingRoom(world, squad), squad.wall.x * squad.direction + landingOf(map) - rules.gap) }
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

/** Ends a squad's way past its friends once it is clear of them all. */
export function finishPassing(world: World, squad: Squad): void {
  if (squad.passingTo === undefined) return
  const mine = spanOf(squad)
  // On its free spot it need not wait for others who are only passing through to a spot further on.
  const { passingTo } = squad
  const isThere = mine.front >= passingTo - SLACK
  const inTheWay = friendsOf(world, squad).filter((other) => !(isThere && other.passingTo !== undefined && other.passingTo > passingTo))
  if (!inTheWay.some((other) => overlaps(world, mine, other.settled ? obstacleOf(world, other) : spanOf(other)))) squad.passingTo = undefined
}

/** Friends a squad may walk past: those who have stopped to fight, or are in place at a wall. */
const isStaying = (squad: Squad): boolean => squad.halted || squad.settled

/**
 * What a squad finds if it goes on by some distance: nothing, a squad to walk past to a free spot
 * on the far side, a friend who will soon be out of the way, or no way on for now.
 */
export function lookAhead(world: World, squad: Squad, distance: number): 'clear' | 'wait' | 'blocked' | { passTo: number } {
  const { rear, front } = spanOf(squad)
  const goal = goalOf(world, squad)
  const step = Math.min(distance, goal - front)
  if (step <= TINY) return 'blocked'
  // A squad still coming onto the map may get closer, so its last men are not left outside.
  const isIn = squad.men.every((man) => onMap(world, man))
  if (front + step > furthest(world, squad, isIn ? world.rules.closest : world.rules.closestEntering)) return 'blocked'

  const friends = friendsOf(world, squad)
  const next = { rear: rear + step, front: front + step }
  const inTheWay = friends.filter((other) => overlaps(world, next, claimOf(other)) && !leads(world, squad, other) && !landsBeyond(world, squad, other))
  if (inTheWay.length === 0) return 'clear'
  // Anyone who is walking past goes first.
  if (!inTheWay.every(isStaying)) return inTheWay.some(isStaying) ? 'blocked' : 'wait'
  const landing = nextFreeFront(world, squad, friends, step)
  if (landing > Math.min(goal, furthest(world, squad, world.rules.closest))) return 'blocked'
  return { passTo: landing }
}

/**
 * Whether a squad on a wall, or waiting behind one, would have room to land on the far side if it
 * were sent on. A friend who is walking on ahead is soon out of the way, so he does not count, but
 * one who only stands there does.
 */
export function hasRoomOver(world: World, squad: Squad): boolean {
  const wall = squad.wall ?? wallsAhead(world, squad)[0]
  if (!wall) return true
  const sent: Squad = { ...squad, wall: undefined, leaving: squad.wall, ordered: true }
  const others = { ...world, squads: world.squads.filter((other) => other !== squad) }
  const front = frontOf(squad)
  const landing = wall.x * squad.direction + landingOf(world.map)
  const ahead = lookAhead(others, sent, landing - front)
  if (ahead !== 'wait') return ahead !== 'blocked'
  const stretch = { rear: front, front: landing }
  return !friendsOf(world, squad).some((other) => other.stoodFor >= world.rules.patience && overlaps(world, stretch, spanOf(other)))
}

/** How far the front man's next step takes him, if it is this long. He only starts climbing a wall if there is room for his squad to get down on the far side. */
export function nextStep(world: World, squad: Squad, step: number): number {
  const [first] = squad.men
  const climb = nextClimb(world, first)
  // Measured from the man furthest ahead, the same as when the order was given.
  return climb && climb.start < step ? Math.max(step, climb.wall.x * first.direction + landingOf(world.map) - frontOf(squad)) : step
}

/**
 * Whether the front man may take his next step. Also starts walking past friends who are staying
 * where they are, which needs a free spot on the far side. That spot is then kept free by both sides.
 */
export function mayAdvance(world: World, squad: Squad, distance: number): boolean {
  // Nobody stops on top of a wall.
  if (climbing(world, squad.men[0])) return true
  const step = nextStep(world, squad, distance)
  if (squad.passingTo !== undefined) {
    const { front } = spanOf(squad)
    // The spot was far enough from the enemy when it was picked, so only a real squeeze stops him now.
    const squeezed = front + step > furthest(world, squad, world.rules.closestEntering)
    if (!squeezed && front < goalOf(world, squad) - TINY) return true
    // The far side is no longer free, or there is a wall to stop at. Fight from here.
    squad.passingTo = undefined
    return false
  }
  const ahead = lookAhead(world, squad, step)
  if (typeof ahead === 'string') return ahead === 'clear'
  // A squad that is itself fighting only steps forward.
  if (squad.halted) return false
  squad.passingTo = ahead.passTo
  return true
}

/**
 * Whether this is the front one of two squads who stand inside each other, or of two where the
 * rear one is moving up to a wall. It walks on, so they never both wait.
 */
function leads(world: World, squad: Squad, other: Squad): boolean {
  if (other.passingTo !== undefined) return false
  const movingUp = other.wall !== undefined && !other.settled
  if (!movingUp && !overlaps(world, spanOf(squad), spanOf(other))) return false
  const lead = spanOf(squad).front - spanOf(other).front
  return lead > 0 || (lead === 0 && squad.men[0].id < other.men[0].id)
}

/** Whether a friend is only passing the wall this squad is moving up to, and comes down clear of its line. */
function landsBeyond({ rules }: World, squad: Squad, other: Squad): boolean {
  if (!squad.wall || other.passingTo === undefined) return false
  const rear = other.passingTo - (other.men.length - 1) * rules.gap
  return rear - lineSpan(squad.wall, squad.direction).front >= rules.gap - SLACK
}

/** How far the front man may go and still keep his distance from every enemy squad ahead, and from the spot it is heading for. */
function furthest(world: World, squad: Squad, distance: number): number {
  const { rear } = spanOf(squad)
  let limit = Infinity
  for (const other of world.squads) {
    if (other.direction === squad.direction || other.lane !== squad.lane) continue
    if (-spanOf(other).rear < rear) continue
    limit = Math.min(limit, -claimOf(other).front - stoppingRoom(world, other) - distance)
  }
  return limit
}

/** Where the front man would be once the whole squad is clear of the friends in the way of its next step. */
function nextFreeFront(world: World, squad: Squad, friends: Squad[], step: number): number {
  const { rear, front } = spanOf(squad)
  const { gap } = world.rules
  // Long enough for the row, even if the squad is still in a line behind a wall.
  const length = Math.max(front - rear, (squad.men.length - 1) * gap)
  let free = front + step
  const ahead = friends.map((friend) => obstacleOf(world, friend)).filter((other) => other.front >= rear).sort((a, b) => a.rear - b.rear)
  for (const other of ahead) {
    if (other.rear - free < gap) free = Math.max(free, other.front + gap + length)
  }
  return free
}
