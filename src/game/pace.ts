import { climbing, isCrossingWall, nextClimb, slotFor, TINY } from './line.ts'
import { isTightSpot, lookAhead, nextStep } from './spacing.ts'
import { goalOf } from './walls.ts'
import type { Soldier, Squad, World } from './world.ts'

// How fast men move: they walk short stretches and jog across open ground, and brake so that they stop on the right spot.

/** Speed a jogging man loses in a second of braking. He gets up to speed just as fast. */
function brakesOf(world: World, { unit }: Soldier): number {
  return world.rules.brakeTime > 0 ? unit.jogSpeed / world.rules.brakeTime : Infinity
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
    if (isCrossing || man.inLine) man.jogs = false
    else if (man.jogs && man.speed > 0) return
    else if (squad.halted) man.jogs = false
    else if (squad.wall && squad.settled) man.jogs = slotFor(world, squad.wall, man) - man.x * man.direction >= jogFrom
    else if (place > 0) man.jogs = squad.men[place - 1].jogs
    else man.jogs = goalOf(world, squad) - man.x * man.direction >= jogFrom
  })
}

/** How fast the front man takes his next step, if he may. Brake is where he should be able to stop if he is walking past friends to a fight. */
export function leadSpeed(world: World, squad: Squad, isFightAhead: boolean, dt: number): number {
  const [man] = squad.men
  const { walkSpeed, jogSpeed } = man.unit
  if (squad.halted || !man.jogs) return walkSpeed
  const at = man.x * man.direction
  const last = squad.men[squad.men.length - 1]
  const isStretched = !squad.wall && at - last.x * man.direction > (squad.men.length - 1) * world.rules.gap + 0.1
  const top = jogSpeed * (isStretched ? world.rules.holdBack : 1)
  const gain = brakesOf(world, man) * dt
  let speed = Math.min(Math.max(top, man.speed - gain), man.speed + gain, speedInto(world, man, goalOf(world, squad) - at, 0, dt), climbSpeed(world, man, dt))
  if (squad.passingTo !== undefined) {
    // The free spot is where he has to stop. A little speed is left, in case he is not clear of his friends there yet.
    if (isFightAhead || isTightSpot(world, squad, squad.passingTo)) speed = Math.min(speed, Math.max(walkSpeed / 4, speedInto(world, man, squad.passingTo - at, 0, dt)))
    return speed
  }
  // He starts to brake while there is still room to stop in front of whoever is in the way.
  const ahead = lookAhead(world, squad, nextStep(world, squad, speed * dt + brakeRoom(world, man, speed)))
  return ahead === 'wait' || ahead === 'blocked' ? Math.min(speed, Math.max(0, man.speed - gain)) : speed
}

/** Slows down to a walk by the time he starts to climb a wall. */
function climbSpeed(world: World, man: Soldier, dt: number): number {
  const climb = nextClimb(world, man)
  return climb ? speedInto(world, man, climb.start, man.unit.walkSpeed, dt) : Infinity
}

/** How fast a man moves toward his next stop, which is some room away. Lining says whether that is his place behind a wall. Lead is how fast the front man goes. */
export function speedOf(world: World, man: Soldier, room: number, lining: boolean, lead: number, dt: number): number {
  const { rules } = world
  const { walkSpeed, jogSpeed } = man.unit
  const { men } = man.squad
  const walk = walkSpeed * man.pace * (man.fallingIn ? rules.fallInSpeed : 1)
  const brakes = brakesOf(world, man)
  if (!man.jogs) return climbing(world, man) || man.speed <= walk ? walk : Math.max(walk, man.speed - brakes * dt)
  const before = men[men.indexOf(man) - 1]
  if (!before) return lead
  const speed = Math.min(jogSpeed, man.speed + brakes * dt, climbSpeed(world, man, dt))
  if (lining) return Math.min(speed, speedInto(world, man, room, 0, dt))
  const apart = (before.x - man.x) * man.direction - rules.gap
  // Still too close behind the man in front: he holds back until there is a gap between them, and is as fast by then.
  if (man.fallingIn) {
    const holdBack = brakes === Infinity ? Infinity : Math.sqrt(2 * brakes * Math.max(0, -apart))
    return Math.min(speed, Math.max(walk, before.speed - holdBack))
  }
  // If something else than the man in front is what stops him, he has to stop there.
  return Math.min(speed, speedInto(world, man, room, room < apart - TINY ? 0 : before.speed, dt))
}

/** Whether a jogging man slows down to stop, and not only for a wall he is about to climb or a man in front who slows down for one. */
export function isStopping(world: World, man: Soldier, speed: number, lining: boolean, dt: number): boolean {
  if (speed > man.speed - TINY) return false
  if (speed === climbSpeed(world, man, dt)) return false
  const { men } = man.squad
  const before = men[men.indexOf(man) - 1]
  return lining || !before || before.stopping || !before.jogs
}

/** Brakes a jogging man whose squad has stopped to fight. Returns how far he still moves in this step. */
export function brake(world: World, man: Soldier, dt: number): number {
  const brakes = brakesOf(world, man)
  const slower = Math.max(0, man.speed - brakes * dt)
  const step = brakes === Infinity ? 0 : ((man.speed + slower) / 2) * dt
  const { men } = man.squad
  const before = men[men.indexOf(man) - 1]
  const isFree = before ? (before.x - man.x) * man.direction - step >= world.rules.gap - TINY : lookAhead(world, man.squad, step) === 'clear'
  // Somebody got in the way too late to brake for him.
  if (!isFree) {
    man.speed = 0
    man.jogs = false
    return 0
  }
  man.speed = slower
  man.jogs = slower > 0
  return step
}
