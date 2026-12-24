import { fallDeath, headshotDeath, laneAim, smallArms, type Death, type Range } from '../data/effects.ts'
import { lineUp } from '../data/rules.ts'
import { takeEvents, type GameEvent, type Soldier, type World } from '../game/world.ts'
import { nearestBlocks, type HitArea } from './blocks.ts'
import { createDebris } from './debris.ts'
import { drawFallen, isGone, stepFallen, type Fallen } from './fallen.ts'
import { drawFigure, locate, looseEmpty, STANDING, type Place, type Pose } from './figure.ts'
import { between, ease, wholeBetween } from './random.ts'
import { cycleLength } from './walk.ts'
import { drawWalls } from './walls.ts'

/** What the drawing remembers about one soldier. The rules know nothing of this. */
interface Look {
  lastX: number
  /** Position in the walk cycle, counted in whole cycles. */
  phase: number
  /** 0 feet walking, 1 feet settled. Changes at a steady rate. */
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

  function lookOf(soldier: Soldier): Look {
    let look = looks.get(soldier.id)
    if (!look) {
      look = {
        lastX: soldier.x, phase: startingPhase(soldier), settled: 0,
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
      look.phase += Math.abs(soldier.x - look.lastX) / cycleLength(soldier.unit)
      look.lastX = soldier.x
      look.laneAim = toward(look.laneAim, laneSide(soldier), dt / laneAim.time)
      const settling = (soldier.state === 'fighting' && !soldier.stepping) || soldier.state === 'standing'
      look.settled = toward(look.settled, settling ? 1 : 0, dt / soldier.unit.walk.settleTime)
    }
    for (const { body, look } of fallen) {
      age(look, dt)
      stepFallen(body, livingPose(body.soldier, look), debris, dt)
    }
    fallen = fallen.filter(({ body }) => !isGone(body))
    debris.step(dt)
    for (const event of takeEvents(world)) show(event, world)
  }

  function show(event: GameEvent, world: World): void {
    const { soldier } = event
    const look = lookOf(soldier)
    if (event.type === 'shot') look.sinceShot = 0
    if (event.type === 'hit') {
      look.flinch = 1
      look.flash = smallArms.flashTime
      // The death decides what the killing hit breaks off.
      if (!event.fatal) breakOff(soldier, look, world, 'torso', smallArms.blocksPerHit, smallArms.hitHeight)
    }
    if (event.type === 'died') die(soldier, look, world, event.headshot ? headshotDeath : fallDeath)
  }

  function die(soldier: Soldier, look: Look, world: World, death: Death): void {
    look.flinch = death.flinch
    breakOff(soldier, look, world, death.blocksFrom, death.blocks, death.hitHeight)
    looks.delete(soldier.id)
    const place = placeOf(soldier, world)
    const empty = looseEmpty(soldier.unit, place, livingPose(soldier, look))
    if (empty) debris.add({ ...empty, lane: soldier.lane, groundY: place.groundY, scale: soldier.unit.height / soldier.unit.figure.height })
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
        lane: soldier.lane,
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
    world.map.lanes.forEach((_, lane) => {
      for (const { body } of fallen) if (body.soldier.lane === lane) drawFallen(ctx, body)
      const men = world.soldiers.filter((soldier) => soldier.lane === lane)
      // Lower rows are drawn in front.
      men.sort((a, b) => rowOf(a) - rowOf(b))
      for (const soldier of men) {
        const look = lookOf(soldier)
        drawFigure(ctx, soldier.unit, placeOf(soldier, world), livingPose(soldier, look), look.missing)
      }
      debris.draw(ctx, lane)
      drawWalls(ctx, world.map, lane)
    })
  }

  return { step, draw }
}

/** A different point in the walk for each man of a squad, so they never march in time. */
const startingPhase = ({ rank }: Soldier): number => rank * 0.38 + Math.random() * 0.15

/** How far below his lane's line a soldier is drawn. The same man always gets the same place. */
export function rowOf({ rank, id }: Pick<Soldier, 'rank' | 'id'>): number {
  const spread = ((id * 0.618) % 1) * 2 - 1
  return lineUp.rows[rank % lineUp.rows.length] + spread * lineUp.jitter
}

/** Which way his target's lane is drawn from his own. -1 above, 0 the same, 1 below. */
const laneSide = ({ lane, target }: Soldier): number => (target ? Math.sign(target.lane - lane) : 0)

/** Moves a value toward a goal by at most one step. */
const toward = (value: number, goal: number, step: number): number =>
  value + Math.min(step, Math.max(-step, goal - value))

function age(look: Look, dt: number): void {
  look.sinceShot += dt
  look.flash -= dt
  look.flinch *= smallArms.flinchDecay ** dt
}

const placeOf = (soldier: Soldier, world: World): Place => ({
  x: soldier.x,
  groundY: world.map.lanes[soldier.lane].groundY + rowOf(soldier),
  direction: soldier.direction,
})

function livingPose(soldier: Soldier, look: Look): Pose {
  return {
    ...STANDING,
    phase: look.phase,
    stand: ease(look.settled, 0, 1),
    aim: ease(soldier.raised, 0, 1),
    kneel: ease(soldier.kneel, 0, 1),
    reload: soldier.reload,
    laneAim: look.laneAim * laneAim.angle,
    sinceShot: look.sinceShot,
    lean: look.flinch * smallArms.flinchAngle,
    flash: look.flash > 0,
  }
}
