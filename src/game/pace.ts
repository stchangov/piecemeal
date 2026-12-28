import { climbing, isCrossingWall, nextClimb, slotFor, TINY } from './line.ts'
import { crowdsEnemy, isRoomFor, isTightSpot, leftToComeIn, lookAhead, nextStep, roomBehindFriends, friendsAhead } from './spacing.ts'
import { goalOf, isRushing } from './walls.ts'
import type { Soldier, Squad, World } from './world.ts'

// How fast men move: they walk short stretches and jog across open ground, and brake so that they stop on the right spot.

/** How fast a man jogs: with his squad as fast as its slowest man, and at his own speed once it is on a wall and he goes to his place there. */
export function jogOf({ unit, squad }: Soldier): number {
  return squad.settled ? unit.jogSpeed : squad.men.reduce((least, man) => Math.min(least, man.unit.jogSpeed), unit.jogSpeed)
}

/** Speed a jogging man loses in a second of braking. He gets up to speed just as fast. */
function brakesOf(world: World, man: Soldier): number {
  return world.rules.brakeTime > 0 ? jogOf(man) / world.rules.brakeTime : Infinity
}

/** How far a man still moves if he starts to brake now. A walking man stops at once. */
export function brakeRoom(world: World, man: Soldier, speed = man.speed): number {
  return man.jogs && speed > 0 ? speed ** 2 / (2 * brakesOf(world, man)) : 0
}

/** The most speed for one step at which a man can still slow down to the end speed within the room he has. */
function speedInto(world: World, man: Soldier, room: number, end: number, dt: number): number {
  const brakes = brakesOf(world, man)
  if (brakes === Infinity) return Infinity
  const lost = brakes * dt
  return Math.sqrt(lost ** 2 + end ** 2 + 2 * brakes * Math.max(0, room)) - lost
}

/**
 * Decides who jogs. Everybody walks while anyone of his squad is on his way over a wall, so the row
 * stays together. A man who jogs goes on until he stands, and only sets off at a jog if it is far enough.
 */
export function chooseGait(world: World, squad: Squad): void {
  const isCrossing = isCrossingWall(world, squad)
  const { jogFrom } = world.rules
  squad.men.forEach((man, place) => {
    // Called off the wall while he still brakes for his place there, he finishes that first.
    const isBraking = man.setOff > 0 && man.jogs && man.speed > 0
    if ((isCrossing && !isBraking) || man.inLine) man.jogs = false
    else if (man.jogs && man.speed > 0) return
    // He sets off for his place in the line even if the squad there is fighting.
    else if (squad.halted && !man.filling) man.jogs = false
    else if (squad.wall && squad.settled) man.jogs = slotFor(world, squad.wall, man) - man.x * man.direction >= jogFrom
    else if (place > 0) man.jogs = squad.men[place - 1].jogs
    else man.jogs = goalOf(world, squad) - man.x * man.direction >= jogFrom
  })
}

/** How fast the front man takes his next step, if he may. isFightAhead says whether he has an enemy in reach, or will by the time he has stopped. */
export function leadSpeed(world: World, squad: Squad, isFightAhead: boolean, dt: number): number {
  const [man] = squad.men
  const { walkSpeed } = man.unit
  const jogSpeed = jogOf(man)
  // Men still on their way to their places behind a wall go on, even if the squad has started to fight.
  if (!man.jogs || (squad.halted && !squad.wall)) return walkSpeed
  const at = man.x * man.direction
  const last = squad.men[squad.men.length - 1]
  const isStretched = !squad.wall && at - last.x * man.direction > (squad.men.length - 1) * world.rules.gap + 0.1
  const top = jogSpeed * (isStretched ? world.rules.holdBack : 1)
  const gain = brakesOf(world, man) * dt
  let speed = Math.min(Math.max(top, man.speed - gain), man.speed + gain, speedInto(world, man, goalOf(world, squad) - at, 0, dt), climbSpeed(world, man, dt))
  if (squad.passingTo !== undefined) {
    // The free spot is where he has to stop. A little speed is left, in case he is not clear of his friends there yet.
    const toSpot = Math.max(walkSpeed * world.rules.creep, speedInto(world, man, squad.passingTo - at, 0, dt))
    if (isTightSpot(world, squad, squad.passingTo)) return Math.min(speed, toSpot)
    // An enemy can turn up too late to stop right on it. Then he stops a little further on.
    return isFightAhead ? Math.min(speed, Math.max(toSpot, man.speed - gain)) : speed
  }
  if (squad.halted || squad.settled) return speed
  // It can only stop to fight once its last man is on the map, so it comes in just that far.
  if (squad.entering && (isRushing(world, squad) ? crowdsEnemy(world, squad) : isFightAhead)) {
    speed = Math.min(speed, Math.max(walkSpeed * world.rules.creep, man.speed - gain, speedInto(world, man, leftToComeIn(world, squad), 0, dt)))
  }
  // He starts to brake while there is still room to stop in front of whoever is in the way.
  const ahead = lookAhead(world, squad, nextStep(world, squad, speed * dt + brakeRoom(world, man, speed)))
  if (ahead !== 'wait' && ahead !== 'blocked') return speed
  return Math.min(speed, Math.max(0, man.speed - gain, paceBehindFriends(world, squad, dt)?.now ?? 0))
}

/**
 * How fast the front man goes behind friends who keep going at their own pace, now and once he has caught up with
 * them. He stays far enough back to brake if they stop. Undefined if there are none, or a wall to climb comes first.
 */
function paceBehindFriends(world: World, squad: Squad, dt: number): { now: number; then: number } | undefined {
  const [man] = squad.men
  const jogSpeed = jogOf(man)
  // One step more than he needs, as they may already have moved on in this step.
  const distance = 2 * jogSpeed * dt + brakeRoom(world, man, jogSpeed)
  if (nextStep(world, squad, distance) > distance) return undefined
  const friends = friendsAhead(world, squad, distance)
  if (!friends) return undefined
  const { room, speed } = friends
  const spare = room - brakeRoom(world, man, speed)
  // Closer than he could brake if they stopped right now, he is slower than they are until he is not.
  return { now: spare >= 0 ? speedInto(world, man, spare, speed, dt) : speedInto(world, man, room, 0, dt), then: speed }
}

/** Slows down to a walk by the time he starts to climb a wall. */
function climbSpeed(world: World, man: Soldier, dt: number): number {
  const climb = nextClimb(world, man)
  return climb ? speedInto(world, man, climb.start, man.unit.walkSpeed, dt) : Infinity
}

/** How fast a man moves toward his next stop, which is some room away. Lining says whether that is his place behind a wall. Lead is how fast the front man goes. */
export function speedOf(world: World, man: Soldier, room: number, lining: boolean, lead: number, dt: number): number {
  const { rules } = world
  const { walkSpeed } = man.unit
  const jogSpeed = jogOf(man)
  const { men, settled, crew } = man.squad
  const walk = walkSpeed * man.pace * (man.fallingIn ? rules.fallInSpeed : 1)
  const brakes = brakesOf(world, man)
  // Friends can still stand where his place is, if they have no way on from the wall either.
  const beside = lining && !settled ? Math.min(room, roomBehindFriends(world, man)) : room
  // A helper does not walk into his gunner, who may be waiting for them short of his own place.
  const free = crew && lining && man !== men[0] && !men[0].inLine ? Math.min(beside, (men[0].x - man.x) * man.direction - rules.gap) : beside
  // A team takes up more room than the line, so it waits until they are gone.
  if (crew && lining && room > 0 && free <= TINY && (!man.jogs || man.speed === 0)) return 0
  if (!man.jogs) return climbing(world, man) || man.speed <= walk ? walk : Math.max(walk, man.speed - brakes * dt)
  const before = men[men.indexOf(man) - 1]
  if (!before) return lining ? Math.min(lead, speedInto(world, man, crew ? free : room, 0, dt)) : lead
  const speed = Math.min(jogSpeed, man.speed + brakes * dt, climbSpeed(world, man, dt))
  if (lining) return Math.min(speed, speedInto(world, man, free, 0, dt))
  const apart = (before.x - man.x) * man.direction - rules.gap
  // Still too close behind the man in front, who has already moved in this step: he holds back until there is a gap between them, and is as fast by then.
  if (man.fallingIn) {
    const holdBack = brakes === Infinity ? Infinity : Math.sqrt(2 * brakes * Math.max(0, before.speed * dt - apart))
    return Math.min(speed, Math.max(walk, before.speed - holdBack))
  }
  // If something else than the man in front is what stops him, he has to stop there.
  return Math.min(speed, speedInto(world, man, room, room < apart - TINY ? 0 : before.speed, dt))
}

/** Whether a jogging man slows down to stop, and not only for a wall he is about to climb, a man in front who slows down for one, or slower friends ahead. */
export function isStopping(world: World, man: Soldier, speed: number, lining: boolean, dt: number): boolean {
  if (speed > man.speed - TINY) return false
  if (speed === climbSpeed(world, man, dt)) return false
  const { men } = man.squad
  const before = men[men.indexOf(man) - 1]
  if (lining) return true
  if (before) return before.stopping || !before.jogs
  const friends = paceBehindFriends(world, man.squad, dt)
  return !friends || speed < Math.min(friends.now, friends.then) - TINY
}

/** Whether a jogging man would have to lose more speed than he can to be this slow. */
export const isTooSudden = (world: World, man: Soldier, speed: number, dt: number): boolean =>
  man.jogs && speed < man.speed - brakesOf(world, man) * dt * 1.01

/** How far a braking man moves in this step. */
function coastOf(world: World, man: Soldier, dt: number): { step: number; speed: number } {
  const brakes = brakesOf(world, man)
  const speed = Math.max(0, man.speed - brakes * dt)
  return { step: brakes === Infinity ? 0 : ((man.speed + speed) / 2) * dt, speed }
}

/** Whether nobody is in the way of a man who brakes. Lining says whether he is on his way to his place behind a wall. */
export function canBrake(world: World, man: Soldier, lining: boolean, dt: number): boolean {
  const { men, wall } = man.squad
  // On his way to or from a wall he is not in a row. He may go a little past his place there and step back, if
  // somebody fell and he has to stop sooner than he could know.
  if (man.setOff > 0 || lining) return true
  const { step } = coastOf(world, man, dt)
  // A new queue can appear inside the braking distance. Coast before stepping back if the wall and soldiers are clear.
  if (world.rules.squadsPerWall > 0 && man.squad.queued && !wall) {
    const climb = nextClimb(world, man)
    const clear = world.soldiers.every((other) => {
      if (other === man || other.lane !== man.lane) return true
      const ahead = (other.x - man.x) * man.direction
      const gap = other.squad === man.squad ? world.rules.gap / 2 : world.rules.gap - world.rules.pastSpot
      return ahead < 0 || ahead - step >= gap
    })
    if (clear && (!climb || climb.start >= step)) return true
  }
  if (wall && man.place !== undefined) return Math.min(slotFor(world, wall, man) - man.x * man.direction, roomBehindFriends(world, man)) >= step || isRoomFor(world, man.squad, step)
  const before = men[men.indexOf(man) - 1]
  if (!before) return isRoomFor(world, man.squad, step)
  // A grenade can stop the lead soldier in one frame. The rest can brake into the spare space in their row.
  const checksBlast = before.shaken > 0 || (before.stopping && men.some((mate) => mate.shaken > 0))
  const gap = checksBlast ? world.rules.gap / 2 : world.rules.gap
  return (before.x - man.x) * man.direction - step >= gap - TINY
}

/** Brakes a jogging man whose squad has stopped to fight or has no way on. Returns how far he still moves in this step. */
export function brake(world: World, man: Soldier, lining: boolean, dt: number): number {
  // Somebody got in the way too late to brake for him.
  const { step, speed } = canBrake(world, man, lining, dt) ? coastOf(world, man, dt) : { step: 0, speed: 0 }
  const before = man.squad.men[man.squad.men.indexOf(man) - 1]
  if (!lining && step > 0 && before && (before.x - man.x) * man.direction - step < world.rules.gap - TINY) man.fallingIn = true
  man.speed = speed
  man.jogs = speed > 0
  return step
}
