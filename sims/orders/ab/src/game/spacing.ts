import { climbing, landingOf, lineSpan, nextClimb, slotFor, TINY } from './line.ts'
import { brakeRoom } from './pace.ts'
import { frontOf, goalOf, laneEnd, wallsAhead } from './walls.ts'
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
 * taking a wall. In place on a wall it keeps the whole line, as men step back when they close up, and a team always
 * keeps the place of its helper. Whoever is on the move into a gap there does not count, as he only comes from the
 * squad behind.
 */
function claimOf(world: World, squad: Squad): Span {
  const { men, wall, crew, direction, settled } = squad
  const { front } = spanOf(squad)
  const rear = men.reduce((last, man) => (man.filling && man.state === 'walking' ? last : Math.min(last, man.x * direction)), Infinity)
  const line = wall ? lineSpan(wall, direction) : { rear, front }
  // The helper of a team stands further back than any line, and can still have to step back to his place there.
  const helper = wall && crew ? Math.min(...men.map((man) => slotFor(world, wall, man))) : Infinity
  return { rear: Math.min(rear, helper, settled ? line.rear : Infinity), front: Math.max(front, line.front, squad.passingTo ?? front) }
}

/** How far the front man still goes until the last one is on the map. */
export function leftToComeIn({ map }: World, squad: Squad): number {
  const { rear } = spanOf(squad)
  return Math.max(0, (squad.direction === 1 ? 0 : -map.width) - rear)
}

/** Whether a squad coming in will be so close to an enemy by then that it has to stop. */
export const crowdsEnemy = (world: World, squad: Squad): boolean =>
  spanOf(squad).front + leftToComeIn(world, squad) + brakeRoom(world, squad.men[0]) > furthest(world, squad, world.rules.closest)

/**
 * Whether a squad that is braking can still go on by some distance: nobody stands there and the lane goes on.
 * Spots that others only head for do not count, because they left room for it to stop.
 */
export function isRoomFor(world: World, squad: Squad, distance: number): boolean {
  const { rear, front } = spanOf(squad)
  if (front + distance > Math.min(goalOf(world, { ...squad, wall: undefined, ordered: true, leaving: squad.wall }), furthest(world, squad, world.rules.closestEntering))) return false
  const next = { rear: rear + distance, front: front + distance }
  return !friendsOf(world, squad).some((other) => spanOf(other).front > front && overlaps(world, next, other.settled ? claimOf(world, other) : spanOf(other)))
}

/** How far a man on his way to his squad's wall can go on until he is too close to a friend who still stands there. */
export function roomBehindFriends(world: World, man: Soldier): number {
  const { wall, direction } = man.squad
  const from = wall ? lineSpan(wall, direction).rear : -Infinity
  let room = Infinity
  for (const other of friendsOf(world, man.squad)) {
    // Whoever was sent off this wall can still be behind it. That counts if either squad has a helper, who stands further back than the line.
    const isLeaving = wall !== undefined && other.leaving === wall && (other.crew ?? man.squad.crew) !== undefined
    for (const { x, state } of other.men) {
      const ahead = (x - man.x) * direction
      // Others he passes further back than the line are still coming in and go on by themselves.
      const isInTheWay = x * direction >= from ? state !== 'walking' : isLeaving
      if (ahead > 0 && isInTheWay) room = Math.min(room, ahead - world.rules.gap)
    }
  }
  return Math.max(0, room)
}

/** How far a squad out in the open still goes if it brakes now. For one heading for a free spot, how far past that. */
function stoppingRoom(world: World, squad: Squad): number {
  const { men, wall, passingTo } = squad
  if (wall) return 0
  const room = brakeRoom(world, men[0])
  return passingTo === undefined ? room : Math.max(0, frontOf(squad) + room - passingTo)
}

/** Where the last man of a squad on its way to a free spot will stand. */
const restOf = (world: World, { men, passingTo }: Squad): number => passingTo! - (men.length - 1) * world.rules.gap

/** Whether another friend stands so close past the free spot a squad is heading for that it has to stop right on it. */
export function isTightSpot(world: World, squad: Squad, passingTo: number): boolean {
  const room = world.rules.gap + brakeRoom(world, squad.men[0], squad.men[0].unit.jogSpeed)
  return friendsOf(world, squad).some((other) => {
    const isPassing = other.passingTo !== undefined && other.passingTo > passingTo
    const rear = isPassing ? restOf(world, other) : claimOf(world, other).rear
    return rear >= passingTo && rear < passingTo + room
  })
}

/** What a squad has to get past to be clear of a friend. If he holds a wall, that is the wall too. */
function obstacleOf(world: World, squad: Squad): Span {
  const { map, rules } = world
  const { rear, front } = claimOf(world, squad)
  if (!squad.wall) {
    // Men on top of a wall still come down, even if their squad stops now.
    const landings = squad.men.map((man) => man.x * man.direction + (climbing(world, man)?.left ?? 0))
    return { rear, front: Math.max(front + stoppingRoom(world, squad), ...landings) }
  }
  return { rear, front: Math.max(front + stoppingRoom(world, squad), squad.wall.x * squad.direction + landingOf(map) - rules.gap) }
}

/** Lets a squad walking exactly one gap behind another keep up, despite rounding. */
const SLACK = 0.5

/** Whether two stretches are too close for two squads to stand in them. */
const overlaps = (world: World, a: Span, b: Span): boolean =>
  a.rear - b.front < world.rules.gap - SLACK && b.rear - a.front < world.rules.gap - SLACK

/** TRIAL S. Whether two squads share a wall, or one of them goes off the wall where the other's heavy weapon stays. */
const isBeside = (one: Squad, other: Squad): boolean =>
  (one.wall !== undefined && one.wall === other.wall) || (other.crew !== undefined && other.settled && other.wall !== undefined && one.leaving === other.wall) || (one.crew !== undefined && one.settled && one.wall !== undefined && other.leaving === one.wall && !other.halted)

const friendsOf = (world: World, squad: Squad): Squad[] =>
  world.squads.filter(
    (other) => other !== squad && other.lane === squad.lane && other.direction === squad.direction && !(world.rules.sharesWalls && isBeside(squad, other)),
  )

/** Ends a squad's way past its friends once it is clear of them all. */
export function finishPassing(world: World, squad: Squad): void {
  if (squad.passingTo === undefined) return
  const { rear, front } = spanOf(squad)
  // On its free spot it need not wait for others who are only passing through to a spot further on.
  const { passingTo } = squad
  const isThere = front >= passingTo - SLACK
  // Before that, friends it would run into while braking are still to be passed.
  // Friends beyond a wall still count while it is on top of that wall, or too close to stop before it.
  const landings = squad.men.map((man) => man.x * man.direction + (climbing(world, man)?.left ?? 0))
  const mine = { rear, front: isThere ? front : Math.max(front + nextStep(world, squad, brakeRoom(world, squad.men[0])), ...landings) }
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
  const inTheWay = friends.filter((other) => overlaps(world, next, claimOf(world, other)) && !leads(world, squad, other) && !landsBeyond(world, squad, other))
  if (inTheWay.length === 0) return 'clear'
  // Anyone who is walking past goes first.
  if (!inTheWay.every(isStaying)) return inTheWay.some(isStaying) ? 'blocked' : 'wait'
  const landing = nextFreeFront(world, squad, friends, step)
  if (landing > Math.min(goal, laneEnd(world, squad.direction), furthest(world, squad, world.rules.closest))) return 'blocked'
  return { passTo: landing }
}

/** The friends in the way of a squad if it goes on by some distance: how fast they go, and how far it is until they are too close. Undefined if nobody is, or if any of them stops or stands. */
export function friendsAhead(world: World, squad: Squad, distance: number): { speed: number; room: number } | undefined {
  if (lookAhead(world, squad, distance) !== 'wait') return undefined
  const { rear, front } = spanOf(squad)
  const next = { rear: rear + distance, front: front + distance }
  const others = friendsOf(world, squad).filter((other) => frontOf(other) > front && overlaps(world, next, claimOf(world, other)))
  const speed = Math.min(...others.flatMap(({ men }) => men.map((man) => (man.stopping ? 0 : man.speed))))
  if (speed === 0 || others.length === 0) return undefined
  return { speed, room: Math.min(...others.map((other) => spanOf(other).rear)) - front - world.rules.gap + SLACK }
}

/**
 * Whether a squad on a wall, or waiting behind one, would have room to land on the far side if it
 * were sent on. A friend who is walking on ahead, or has just been sent on himself, is soon out of the way, so he
 * does not count, but one who only stands there does.
 */
export function hasRoomOver(world: World, squad: Squad): boolean {
  const wall = squad.wall ?? wallsAhead(world, squad)[0]
  if (!wall) return true
  const sent: Squad = { ...squad, wall: undefined, leaving: squad.wall, ordered: true }
  const friends = friendsOf(world, squad)
  const isGoing = (other: Squad) => other.ordered && !other.halted && other.stoodFor < world.rules.patience && friends.includes(other)
  const others = { ...world, squads: world.squads.filter((other) => other !== squad && !isGoing(other)) }
  const front = frontOf(squad)
  const landing = wall.x * squad.direction + landingOf(world.map)
  const ahead = lookAhead(others, sent, landing - front)
  if (ahead !== 'wait') return ahead !== 'blocked'
  const stretch = { rear: front, front: landing }
  return !friends.some((other) => other.stoodFor >= world.rules.patience && overlaps(world, stretch, spanOf(other)))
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
  let ahead = lookAhead(world, squad, step)
  if (ahead === 'clear' && !squad.halted) {
    // At a jog he takes the spot while he could still brake, so nobody can take it when it is too late for that.
    const soon = lookAhead(world, squad, nextStep(world, squad, distance + brakeRoom(world, squad.men[0])))
    if (typeof soon !== 'string') ahead = soon
  }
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
function landsBeyond(world: World, squad: Squad, other: Squad): boolean {
  if (!squad.wall || other.passingTo === undefined) return false
  return restOf(world, other) - lineSpan(squad.wall, squad.direction).front >= world.rules.gap - SLACK
}

/** How far the front man may go and still keep his distance from every enemy squad ahead, and from the spot it is heading for. */
function furthest(world: World, squad: Squad, distance: number): number {
  const { rear } = spanOf(squad)
  let limit = Infinity
  for (const other of world.squads) {
    if (other.direction === squad.direction || other.lane !== squad.lane) continue
    if (-spanOf(other).rear < rear) continue
    limit = Math.min(limit, -claimOf(world, other).front - stoppingRoom(world, other) - distance)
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
