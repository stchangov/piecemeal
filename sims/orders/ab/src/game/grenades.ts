import type { GrenadeDef } from '../data/types.ts'
import { climbing } from './line.ts'
import { canReach } from './targets.ts'
import { frontOf, goalOf, type Wall } from './walls.ts'
import { cutBurst, type Direction, type Soldier, type Squad, type World } from './world.ts'

// A squad with grenades throws one whenever enough enemies stand close together, close enough. It lies there for a moment before it goes off.

/** A man who is about to throw. */
export interface Throwing {
  man: Soldier
  /** Seconds since he let go of his weapon's grip. */
  time: number
  /** Whether it has left his hand. */
  released: boolean
}

export interface Spot {
  x: number
  /** Down the screen from the lane's line. */
  across: number
}

/** A grenade in the air or on the ground. */
export interface Grenade {
  def: GrenadeDef
  thrower: Soldier
  lane: number
  /** Which way it was thrown. */
  direction: Direction
  from: Spot
  to: Spot
  /** The wall it was thrown at, if any, and whether it falls short. */
  wall?: Wall
  short: boolean
  /** Seconds since it left his hand, how many of them it flies, and when it goes off. */
  time: number
  flight: number
  bang: number
  /** The man it landed next to. He sees it, stays there and does nothing else any more. */
  seenBy?: Soldier
}

/** How far a spot is past the middle of a wall, seen from whoever goes in a direction. A wall leans, so it depends on how far across it is. */
const beyond = ({ map }: World, wall: Wall, { x, across }: Spot, direction: Direction): number =>
  (x - (wall.x - across * map.cover.slant)) * direction

const between = (world: World, least: number, most: number): number => least + world.random() * (most - least)

const flightTo = ({ flight }: GrenadeDef, away: number): number => flight.least + Math.abs(away) * flight.perPixel

/** How far away it still kills a man who is not hurt. */
const killsWithin = ({ damage, full, reach }: GrenadeDef, health: number): number => reach - ((reach - full) * health) / damage

const isBehindWall = ({ squad, inLine }: Soldier): boolean => squad.wall !== undefined && squad.settled && inLine

/** Where a man will be in some seconds if he goes on like this. Never past where he is heading, or closer to the thrower's squad than enemies stop. */
function laterAt(world: World, man: Soldier, seconds: number, thrower: Squad): number {
  const { squad, x, direction, speed } = man
  if (squad.settled || squad.halted || speed <= 0) return x
  const behind = world.rules.gap * squad.men.indexOf(man)
  const goal = goalOf(world, squad) - behind
  const meets = -frontOf(thrower) - world.rules.closest - behind
  return Math.max(x * direction, Math.min(x * direction + speed * seconds, goal, meets)) * direction
}

/** A spot worth a grenade, how many men are close to it, and the wall they are behind. */
interface Aim extends Spot {
  caught: number
  wall?: Wall
}

/**
 * Where a squad would throw now: at the man with the most others around him, if there are enough. Wait is how long
 * until it leaves his hand, and further how much further away than usual it may be.
 */
export function bestAim(world: World, squad: Squad, def: GrenadeDef, wait: number, further = 0): Aim | undefined {
  const { direction, lane } = squad
  const { within, aim } = def
  const openWithin = squad.ordered ? within.ordered : within.open
  const front = frontOf(squad)
  const enemies = world.soldiers.filter((man) => man.lane === lane && man.direction !== direction && !man.squad.entering && man.x * direction > front)
  if (enemies.length === 0) return undefined
  const walls = world.walls.filter((wall) => wall.lane === lane)
  // Whoever a friend's grenade is about to get is not worth a second one. That one goes off sooner, so what counts is where he is by then.
  const isTaken = (man: Soldier) =>
    world.grenades.some(({ lane: at, direction: way, to, def: other, bang, time }) =>
      at === lane && way === direction && Math.hypot(to.x - laterAt(world, man, bang - time, squad), to.across - man.across) <= killsWithin(other, man.unit.health))
  const targets = enemies
    .map((man) => ({ man, across: man.across, x: laterAt(world, man, wait + flightTo(def, man.x - front * direction) + def.fuse, squad) }))
    .filter(({ man }) => !isTaken(man))
  // Men in the open whom plenty of friends can shoot at are dead before it goes off.
  const isDoomed = (man: Soldier) => {
    const around = enemies.filter((one) => !isBehindWall(one) && Math.abs(one.x - man.x) <= def.shakes).length
    return world.soldiers.filter((one) => one.direction === direction && canReach(one, man, one.unit.weapon.range)).length >= around * aim.doomed
  }
  const isOnSameSide = (one: Spot, other: Spot) => walls.every((wall) => beyond(world, wall, one, direction) < 0 === beyond(world, wall, other, direction) < 0)
  let best: (Aim & { man: Soldier })[] = []
  for (const { man, x, across } of targets) {
    const away = x * direction - front
    const isCovered = isBehindWall(man)
    if (away < within.least || away > (isCovered ? within.wall : openWithin) + further || (!isCovered && isDoomed(man))) continue
    const caught = targets.filter((other) => Math.hypot(other.x - x, other.across - across) <= aim.catches && isOnSameSide(other, { x, across })).length
    if (best.length > 0 && caught < best[0].caught) continue
    if (best.length > 0 && caught > best[0].caught) best = []
    best.push({ man, x, across, caught, wall: isCovered ? man.squad.wall : undefined })
  }
  const gunner = best.find(({ man }) => man.squad.crew?.gunner === man)
  if (gunner) return gunner
  return best.length > 0 && best[0].caught >= aim.least ? best[Math.floor(world.random() * best.length)] : undefined
}

/** Where a throw from here comes down. Now and then that is short, and in the open a far one is often way off. Behind a wall it never lands on top of it. */
function landingOf(world: World, from: number, target: Aim, direction: Direction, { aim }: GrenadeDef): { to: Spot; short: boolean } {
  const { scatter, wild, closest, edge } = aim
  const { wall } = target
  const wildness = wall ? 0 : Math.min(1, Math.max(0, (Math.abs(target.x - from) - wild.from) / (wild.to - wild.from)))
  const along = scatter.along + (wild.along - scatter.along) * wildness
  const across = Math.min(edge, Math.max(-edge, target.across + between(world, -scatter.across, scatter.across)))
  const short = world.random() < aim.short.chance
  const off = short ? -between(world, ...aim.short.before) : between(world, -along, along)
  if (!wall) return { to: { x: target.x + off * direction, across }, short }
  const past = short ? off : Math.max(closest, beyond(world, wall, target, direction) + off)
  return { to: { x: wall.x - across * world.map.cover.slant + past * direction, across }, short }
}

/** Starts and finishes throws, and moves on what is in the air or lies there. Returns the men killed by each blast. */
export function stepGrenades(world: World, dt: number): Map<Soldier, Grenade> {
  for (const squad of world.squads) stepThrow(world, squad, dt)
  const killed = new Map<Soldier, Grenade>()
  for (const grenade of world.grenades) {
    const hasLanded = grenade.time >= grenade.flight
    grenade.time += dt
    if (!hasLanded && grenade.time >= grenade.flight) alarm(world, grenade)
    if (grenade.time >= grenade.bang) for (const man of goOff(world, grenade)) killed.set(man, grenade)
  }
  world.grenades = world.grenades.filter(({ time, bang }) => time < bang)
  return killed
}

function stepThrow(world: World, squad: Squad, dt: number): void {
  squad.untilGrenade = Math.max(0, squad.untilGrenade - dt)
  const { throwing } = squad
  if (throwing) {
    const def = throwing.man.unit.grenade!
    throwing.time += dt
    // With one at his own feet he does nothing else any more.
    if (!squad.men.includes(throwing.man) || (!throwing.released && seesGrenade(world, throwing.man))) squad.throwing = undefined
    else if (!throwing.released && throwing.time >= def.release) letGo(world, squad, throwing, def)
    else if (throwing.time >= def.throwTime) squad.throwing = undefined
    return
  }
  if (squad.untilGrenade > 0 || squad.entering || squad.men.some((man) => climbing(world, man) || man.setOff > 0)) return
  // One who fills a gap is still behind the line that throws are measured from.
  const man = squad.men.find((one) => one.unit.grenade && !one.filling && one.shaken === 0 && one.reload === undefined && !seesGrenade(world, one))
  if (!man || !bestAim(world, squad, man.unit.grenade!, man.unit.grenade!.release)) return
  cutBurst(man, world.random)
  squad.throwing = { man, time: 0, released: false }
}

/** He looks once more where to throw. With nobody left who is worth it he keeps it, and needs a moment to get his hand back on his weapon. */
function letGo(world: World, squad: Squad, throwing: Throwing, def: GrenadeDef): void {
  const { man, time } = throwing
  const { direction, lane } = squad
  const target = bestAim(world, squad, def, 0, def.further)
  if (!target) {
    squad.throwing = undefined
    man.cooldown = Math.max(man.cooldown, time / def.putsBack)
    return
  }
  throwing.released = true
  squad.untilGrenade = def.cooldown
  const { to, short } = landingOf(world, man.x, target, direction, def)
  const flight = flightTo(def, to.x - man.x)
  world.grenades.push({ def, thrower: man, lane, direction, from: { x: man.x, across: man.across }, to, wall: target.wall, short, time: 0, flight, bang: flight + def.fuse })
}

/** Whether a wall stands between a blast and a man. */
const isShielded = (world: World, { lane, to, direction }: Grenade, man: Soldier): boolean =>
  world.walls.some((wall) => wall.lane === lane && beyond(world, wall, to, direction) < 0 !== beyond(world, wall, man, direction) < 0)

/** Every enemy it can hurt or shake where it is, and how far away he is. */
const inReach = (world: World, grenade: Grenade): { man: Soldier; away: number }[] =>
  world.soldiers
    .filter((man) => man.lane === grenade.lane && man.direction !== grenade.direction && man.health > 0 && !man.squad.entering)
    .map((man) => ({ man, away: Math.hypot(man.x - grenade.to.x, man.across - grenade.to.across) }))
    .filter(({ man, away }) => away <= grenade.def.shakes && !isShielded(world, grenade, man))

const damageAt = ({ damage, full, reach }: GrenadeDef, away: number): number => damage * Math.min(1, Math.max(0, (reach - away) / (reach - full)))

/** Whether a man has a grenade at his feet. He stays where he is until it goes off. */
export const seesGrenade = ({ grenades }: World, man: Soldier): boolean => grenades.some(({ seenBy }) => seenBy === man)

/** The closest man sees it land, if it is going to kill him. Nobody stops on top of a wall for it. */
function alarm(world: World, grenade: Grenade): void {
  const [closest] = inReach(world, grenade).filter(({ man }) => !climbing(world, man)).sort((a, b) => a.away - b.away)
  if (!closest || damageAt(grenade.def, closest.away) < closest.man.health) return
  grenade.seenBy = closest.man
  cutBurst(closest.man, world.random)
  closest.man.shaken = Math.max(closest.man.shaken, grenade.def.fuse)
  Object.assign(closest.man, { speed: 0, stepping: false, stopping: false, shift: undefined })
}

/** Hurts and shakes the enemies close to it, but no friends. Returns the men it kills. */
function goOff(world: World, grenade: Grenade): Soldier[] {
  world.events.push({ type: 'blast', soldier: grenade.thrower, grenade })
  const killed: Soldier[] = []
  for (const { man, away } of inReach(world, grenade)) {
    cutBurst(man, world.random)
    man.shaken = grenade.def.shaken
    man.health -= damageAt(grenade.def, away)
    if (man.health <= 0) killed.push(man)
  }
  return killed
}
