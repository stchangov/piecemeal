import type { GrenadeDef } from '../data/types.ts'
import { climbing } from './line.ts'
import { frontOf, type Wall } from './walls.ts'
import { cutBurst, type Direction, type Soldier, type Squad, type World } from './world.ts'

// A squad with grenades throws one on its way to a wall the enemy holds. It lies there for a moment before it goes off.

/** A man who is about to throw. */
export interface Throwing {
  man: Soldier
  wall: Wall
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
  /** The wall it was thrown at, and whether it falls short of it. */
  wall: Wall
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

/** The nearest wall ahead of a squad, if the enemy is in place on it and it is close enough to throw. */
function wallToThrowAt(world: World, squad: Squad, within: number): Wall | undefined {
  const front = frontOf(squad)
  return world.walls.filter((wall) => {
    const away = wall.x * squad.direction - front
    return wall.lane === squad.lane && isHeldAgainst(squad, wall) && away > 0 && away <= within
  }).sort((a, b) => (a.x - b.x) * squad.direction)[0]
}

/** Whether the enemy of a squad is in place on a wall. */
const isHeldAgainst = ({ direction }: Squad, { holder }: Wall): boolean => holder !== undefined && holder.direction !== direction && holder.settled

const between = (world: World, least: number, most: number): number => least + world.random() * (most - least)

/** The men behind a wall he aims at: those at the top, in the middle or at the bottom of it, wherever most are. */
export function groupToHit(world: World, wall: Wall, { spots }: GrenadeDef['aim']): Soldier[] {
  const groups = spots.map((): Soldier[] => [])
  for (const man of wall.holder?.men ?? []) {
    const away = spots.map((spot) => Math.abs(man.across - spot))
    groups[away.indexOf(Math.min(...away))].push(man)
  }
  const most = Math.max(...groups.map((group) => group.length))
  if (most === 0) return []
  const best = groups.filter((group) => group.length === most)
  return best[Math.floor(world.random() * best.length)]
}

const mean = (values: number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length

/** Where a throw comes down. Now and then that is in front of the wall. */
function landingOf(world: World, wall: Wall, direction: Direction, { aim }: GrenadeDef): { to: Spot; short: boolean } {
  const men = groupToHit(world, wall, aim)
  const { scatter, closest, edge } = aim
  const middle = men.length > 0 ? mean(men.map((man) => man.across)) : 0
  const across = Math.min(edge, Math.max(-edge, middle + between(world, -scatter.across, scatter.across)))
  const short = world.random() < aim.short.chance
  const aimed = men.length > 0 ? mean(men.map((man) => beyond(world, wall, man, direction))) : closest
  const past = short ? -between(world, ...aim.short.before) : Math.max(closest, aimed + between(world, -scatter.along, scatter.along))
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
  const { grenade: def } = squad.men[0].unit
  if (!def) return
  const { throwing } = squad
  if (throwing) {
    throwing.time += dt
    if (!squad.men.includes(throwing.man)) squad.throwing = undefined
    else if (!throwing.released && !isHeldAgainst(squad, throwing.wall)) keep(squad, throwing, def)
    else if (!throwing.released && throwing.time >= def.release) release(world, squad, throwing, def)
    else if (throwing.time >= def.throwTime) squad.throwing = undefined
    return
  }
  if (squad.grenades <= 0 || squad.entering || squad.men.some((man) => climbing(world, man) || man.setOff > 0)) return
  const wall = wallToThrowAt(world, squad, def.within)
  const man = wall && squad.men.find((one) => one.shaken === 0 && one.reload === undefined)
  if (!man) return
  cutBurst(man, world.random)
  squad.throwing = { man, wall, time: 0, released: false }
}

/** With nobody left to throw it at he keeps it, and needs a moment to get his hand back on his weapon. */
function keep(squad: Squad, { man, time }: Throwing, { putsBack }: GrenadeDef): void {
  squad.throwing = undefined
  man.cooldown = Math.max(man.cooldown, time / putsBack)
}

function release(world: World, squad: Squad, throwing: Throwing, def: GrenadeDef): void {
  const { man, wall } = throwing
  throwing.released = true
  squad.grenades--
  const { to, short } = landingOf(world, wall, squad.direction, def)
  const flight = def.flight.least + Math.abs(to.x - man.x) * def.flight.perPixel
  world.grenades.push({
    def, thrower: man, lane: squad.lane, direction: squad.direction, from: { x: man.x, across: man.across }, to, wall, short,
    time: 0, flight, bang: flight + def.fuse,
  })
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
