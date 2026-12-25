import { climbing, nextClimb, TINY } from './line.ts'
import { brakeRoom } from './pace.ts'
import { isInsideFriends } from './spacing.ts'
import { returnToWall } from './walls.ts'
import type { Shot, Squad, World } from './world.ts'

// Heavy fire pins squads. It builds up round by round, and a squad is pinned as a whole.

export interface Pin {
  /** How close it is to being pinned, from 0 to 1. */
  pressure: number
  /** Seconds since the last round that counted. */
  quiet: number
  pinned: boolean
}

export const createPin = (): Pin => ({ pressure: 0, quiet: Infinity, pinned: false })

export const isPinned = ({ pin }: Squad): boolean => pin.pinned

/** Nobody is held on top of a wall, or inside friends he is walking past. The pin takes hold as soon as he is clear. */
function canStopHere(world: World, squad: Squad): boolean {
  const { passingTo, men } = squad
  if (passingTo !== undefined || men.some((man) => climbing(world, man)) || isInsideFriends(world, squad)) return false
  // A front man too fast to stop before a wall would end up over it alone.
  const climb = nextClimb(world, men[0])
  return !climb || climb.start >= brakeRoom(world, men[0]) - TINY
}

/** Starts and ends pins, and lets the pressure fade once the fire has stopped. */
export function stepPins(world: World, dt: number): void {
  const { pinTime, pinFade, pinFadeAfter } = world.rules
  for (const squad of world.squads) {
    const { pin } = squad
    pin.quiet += dt
    if (pin.pinned) {
      if (pin.quiet >= pinTime - TINY) Object.assign(pin, { pinned: false, pressure: 0 })
      continue
    }
    if (pin.quiet > pinFadeAfter) pin.pressure = Math.max(0, pin.pressure - dt / pinFade)
    if (pin.pressure < 1 - TINY || !canStopHere(world, squad)) continue
    pin.pinned = true
    // Just sent off its wall, it would lie right behind it without cover.
    returnToWall(world, squad)
  }
}

/** Counts rounds against every squad close to their targets, whether they hit or not. */
export function press(world: World, shots: readonly Shot[]): void {
  for (const { shooter, target } of shots) {
    const { pins } = shooter.unit.weapon
    if (!pins) continue
    for (const { lane, direction, entering, men, pin } of world.squads) {
      if (entering || lane !== target.lane || direction !== target.direction) continue
      if (!men.some(({ x }) => Math.abs(x - target.x) <= pins.area)) continue
      if (men.some(({ x }) => Math.abs(x - shooter.x) < pins.tooClose)) continue
      pin.quiet = 0
      pin.pressure = Math.min(1, pin.pressure + (lane === shooter.lane ? 1 : pins.sideShare) / pins.rounds)
    }
  }
}
