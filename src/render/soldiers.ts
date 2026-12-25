import { climbing as climbLook, crouching, fallDeath, headshotDeath, jogging, laneAim, smallArms, type Death, type Range } from '../data/effects.ts'
import { climbing } from '../game/line.ts'
import { brakeRoom } from '../game/pace.ts'
import { takeEvents, type GameEvent, type Soldier, type World } from '../game/world.ts'
import { nearestBlocks, type HitArea } from './blocks.ts'
import { createCasings } from './casings.ts'
import { createDebris } from './debris.ts'
import { createDroppedGuns } from './droppedGuns.ts'
import { drawFallen, isGone, stepFallen, type Fallen } from './fallen.ts'
import { drawFigure, locate, looseEmpty, onWeapon, STANDING, type Place, type Pose } from './figure.ts'
import { between, ease, wholeBetween } from './random.ts'
import { cycleLength, mixGaits, type Braking } from './walk.ts'
import { wallPieces } from './walls.ts'

/** What the drawing remembers about one soldier. The rules know nothing of this. */
interface Look {
  lastX: number
  lastAcross: number
  /** How long he has been waiting behind a friend's wall, in seconds, and how low he has crouched. */
  waiting: number
  crouch: number
  /** How high up on a wall he is, from 0 to 1, and where his hand goes. */
  climb: number
  /** How far that lifts him off the ground, in figure units. */
  up: number
  hold: { x: number; y: number }
  /** Position in the walk cycle, counted in whole cycles. */
  phase: number
  /** 0 walking, 1 jogging. Changes at a steady rate. */
  jog: number
  /** Set while he brakes to a stop from a jog, with the speed he had when he started. */
  braking?: Braking & { from: number }
  /** 0 feet moving, 1 feet settled. Changes at a steady rate. */
  settled: number
  sinceShot: number
  /** How far the weapon is turned toward a neighboring lane. -1 up, 1 down. */
  laneAim: number
  /** 1 right after a hit, fading to 0. */
  flinch: number
  /** Seconds left of the flash from a hit. */
  flash: number
  /** Blocks he has lost. They stay lost. */
  missing: Set<number>
}

/** Shows all soldiers, living and dead, and the pieces that break off them. */
export function createSoldierView() {
  const looks = new Map<number, Look>()
  let fallen: { body: Fallen; look: Look }[] = []
  const debris = createDebris()
  const guns = createDroppedGuns()
  const casings = createCasings()

  function lookOf(soldier: Soldier): Look {
    let look = looks.get(soldier.id)
    if (!look) {
      look = {
        lastX: soldier.x, lastAcross: soldier.across, waiting: 0, crouch: 0, climb: 0, up: 0, hold: { x: 0, y: 0 }, phase: startingPhase(soldier), jog: soldier.jogs ? 1 : 0, settled: 0,
        sinceShot: Infinity, laneAim: 0, flinch: 0, flash: 0, missing: new Set(),
      }
      looks.set(soldier.id, look)
    }
    return look
  }

  /** Call once after every rules step. */
  function step(world: World, dt: number): void {
    for (const soldier of world.soldiers) {
      const look = lookOf(soldier)
      age(look, dt)
      look.jog = toward(look.jog, soldier.jogs ? 1 : 0, dt / jogging.changeTime)
      const { gaits } = soldier.unit
      const gait = mixGaits(gaits.walk, gaits.jog, look.jog)
      look.phase += Math.hypot(soldier.x - look.lastX, soldier.across - look.lastAcross) / cycleLength(soldier.unit, gait)
      stop(look, soldier, world, dt)
      look.lastX = soldier.x
      look.lastAcross = soldier.across
      crouch(look, soldier, dt)
      climb(look, soldier, world)
      look.laneAim = toward(look.laneAim, laneSide(soldier), dt / laneAim.time)
      const settling = (soldier.state === 'fighting' && !soldier.stepping) || soldier.state === 'standing'
      look.settled = toward(look.settled, settling ? 1 : 0, dt / soldier.unit.settleTime)
    }
    for (const { body, look } of fallen) {
      age(look, dt)
      stepFallen(body, livingPose(body.soldier, look), debris, guns, dt)
    }
    fallen = fallen.filter(({ body }) => !isGone(body))
    debris.step(dt)
    guns.step(dt)
    casings.step(dt)
    for (const event of takeEvents(world)) show(event, world)
  }

  function show(event: GameEvent, world: World): void {
    const { soldier } = event
    const look = lookOf(soldier)
    if (event.type === 'shot') {
      look.sinceShot = 0
      throwCasing(soldier, look, world)
    }
    if (event.type === 'hit') {
      look.flinch = 1
      look.flash = smallArms.flashTime
      // The death decides what the killing hit breaks off.
      if (!event.fatal) breakOff(soldier, look, world, 'torso', smallArms.blocksPerHit, smallArms.hitHeight)
    }
    if (event.type === 'died') die(soldier, look, world, event.headshot ? headshotDeath : fallDeath)
  }

  function throwCasing(soldier: Soldier, look: Look, world: World): void {
    const { unit, direction } = soldier
    const { casing } = unit.weapon
    if (!casing) return
    const place = placeOf(soldier, world)
    const { x, y } = onWeapon(unit, place, livingPose(soldier, look), casing.x, casing.y)
    const around = (speed: number, spread: number) => speed + between([-spread / 2, spread / 2])
    casings.add({
      x, y, groundY: place.groundY, scale: unit.height / unit.figure.height, w: casing.w, h: casing.h,
      vx: around(casing.ahead, casing.aheadSpread) * direction,
      vy: -around(casing.up, casing.upSpread),
    })
  }

  function die(soldier: Soldier, look: Look, world: World, death: Death): void {
    look.flinch = death.flinch
    breakOff(soldier, look, world, death.blocksFrom, death.blocks, death.hitHeight)
    looks.delete(soldier.id)
    const place = placeOf(soldier, world)
    const empty = looseEmpty(soldier.unit, place, livingPose(soldier, look))
    if (empty) debris.add({ ...empty, groundY: place.groundY, scale: soldier.unit.height / soldier.unit.figure.height })
    const body: Fallen = {
      soldier, death, place, pose: livingPose(soldier, look), missing: look.missing,
      age: 0, droppedWeapon: false, lostHelmet: false, landed: false,
    }
    fallen.push({ body, look })
  }

  function breakOff(soldier: Soldier, look: Look, world: World, area: HitArea, count: Range, height: Range): void {
    const { unit } = soldier
    const place = placeOf(soldier, world)
    const pose = livingPose(soldier, look)
    const hit = -between(height)
    for (const block of nearestBlocks(unit.figure, area, look.missing, smallArms.hitX, hit, wholeBetween(count))) {
      look.missing.add(block.id)
      debris.add({
        ...locate(unit, place, pose, block.part, block.x + block.w / 2, block.y + block.h / 2),
        groundY: place.groundY,
        scale: unit.height / unit.figure.height,
        vx: -soldier.direction * between(smallArms.blockSpeed),
        vy: -between(smallArms.blockRise),
        spin: between([-smallArms.blockSpin, smallArms.blockSpin]),
        w: block.w,
        h: block.h,
        color: block.part.color,
        hot: smallArms.blockHot,
      })
    }
  }

  function draw(ctx: CanvasRenderingContext2D, world: World): void {
    const men = world.soldiers.map((soldier) => {
      const place = placeOf(soldier, world)
      const look = lookOf(soldier)
      return { y: place.groundY, draw: () => drawFigure(ctx, soldier.unit, place, livingPose(soldier, look), look.missing) }
    })
    // Everything goes in one order, from the top of the screen to the bottom, so whatever is nearer is in front.
    const layers = [
      ...fallen.map(({ body }) => ({ y: body.place.groundY, draw: () => drawFallen(ctx, body) })),
      ...men,
      ...world.map.lanes.flatMap((_, lane) => wallPieces(world.map, lane)),
      ...debris.layers(),
      ...guns.layers(debris.lowestNear),
      ...casings.layers(),
    ]
    for (const { draw } of layers.sort((a, b) => a.y - b.y)) draw(ctx)
  }

  return { step, draw, casings: () => casings.all().length }
}

/** A different point in the walk for each man of a squad, so they never march in time. */
const startingPhase = ({ rank }: Soldier): number => rank * 0.38 + Math.random() * 0.15

/** Which way his target's lane is drawn from his own. -1 above, 0 the same, 1 below. */
const laneSide = ({ lane, target }: Soldier): number => (target ? Math.sign(target.lane - lane) : 0)

/** Moves a value toward a goal by at most one step. */
const toward = (value: number, goal: number, step: number): number =>
  value + Math.min(step, Math.max(-step, goal - value))

/** Goes low while his squad waits behind a friend's wall with nobody to fight. */
function crouch(look: Look, { squad, state, rank }: Soldier, dt: number): void {
  const waits = squad.settled && !squad.wall && !squad.halted && state === 'standing'
  look.waiting = waits ? look.waiting + dt : 0
  if (!waits) look.crouch = toward(look.crouch, 0, dt / crouching.upTime)
  else if (look.waiting > rank * crouching.apart) look.crouch = toward(look.crouch, 1, dt / crouching.downTime)
}

/** Plants his feet where he will stand while he brakes from a jog. If he jogs on after all, they take a moment to get going again. */
function stop(look: Look, soldier: Soldier, world: World, dt: number): void {
  const { unit, speed } = soldier
  if (soldier.stopping && speed > 0) {
    look.braking ??= { from: speed, go: 1, left: 0, nearFirst: look.phase - Math.floor(look.phase) >= 0.5 }
    look.braking.go = Math.min(1, speed / look.braking.from)
    look.braking.left = (brakeRoom(world, soldier) * unit.figure.height) / unit.height
  } else if (look.braking) {
    if (speed === 0) {
      // His feet are already where he stands.
      look.settled = 1
      look.braking = undefined
      look.jog = 0
    } else {
      look.braking.go += dt / world.rules.brakeTime
      if (look.braking.go >= 1) look.braking = undefined
    }
  }
}

function climb(look: Look, soldier: Soldier, world: World): void {
  const spot = climbing(world, soldier)
  const { hand, sinkIn, upBy } = climbLook
  look.climb = spot ? ease(spot.height, 0, 1) * ease(soldier.pace, 0, upBy) : 0
  const scale = soldier.unit.figure.height / soldier.unit.height
  const { height } = world.map.cover
  look.up = (height - sinkIn) * scale * look.climb
  if (!spot) return
  // The wall stays where it is while he is lifted.
  look.hold = { x: (hand.past - spot.past) * scale, y: look.up - (height + hand.above) * scale }
}

/** 0 most of the time, and up to 1 while a waiting man looks up. Each man has his own moment. */
function peekOf({ waiting }: Look, { id }: Soldier): number {
  const { after, every, time } = crouching.peek
  const at = (waiting + ((id * 0.618) % 1) * every) % every
  return waiting > after && at < time ? Math.sin((at / time) * Math.PI) ** 2 : 0
}

function age(look: Look, dt: number): void {
  look.sinceShot += dt
  look.flash -= dt
  look.flinch *= smallArms.flinchDecay ** dt
}

const placeOf = (soldier: Soldier, world: World): Place => ({
  x: soldier.x,
  groundY: world.map.lanes[soldier.lane].groundY + soldier.across,
  direction: soldier.direction,
})

function livingPose(soldier: Soldier, look: Look): Pose {
  const peek = peekOf(look, soldier)
  return {
    ...STANDING,
    phase: look.phase,
    jog: look.jog,
    braking: look.braking,
    stand: ease(look.settled, 0, 1),
    aim: ease(soldier.raised, 0, 1),
    kneel: ease(soldier.kneel, 0, 1),
    crouch: ease(look.crouch, 0, 1) * (1 - peek * crouching.peek.up),
    look: peek * crouching.peek.look,
    climb: look.climb,
    hold: look.hold,
    up: look.up,
    reload: soldier.reload,
    laneAim: look.laneAim * laneAim.angle,
    sinceShot: look.sinceShot,
    lean: look.flinch * smallArms.flinchAngle,
    flash: look.flash > 0,
  }
}
