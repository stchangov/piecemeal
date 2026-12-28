import type { MapDef, UnitDef } from '../data/types.ts'
import { garrison } from './garrison.ts'
import { isLaneFull, orderAdvance, squadsToSend } from './orders.ts'
import { frontOf, tenantsOf, waitsBehind, wallsAhead } from './walls.ts'
import { addSquad, createWorld, stepWorld, type Squad, type World } from './world.ts'

/** One unit on the player's bar. */
export interface Card {
  unit: UnitDef
  /** Seconds until it can be used. 0 is ready. */
  wait: number
}

/** A fight on one map: the world, the player's cards and the enemy squads still to come. */
export interface Battle {
  world: World
  cards: Card[]
  untilWave: number
  /** Lanes the next enemy squads take. Refilled with every lane once empty. */
  laneOrder: number[]
  /** Seconds each enemy squad that should go on has waited for its order. */
  waited: Map<Squad, number>
  /** What is left of the enemy's pile of squads, and how many it has sent. */
  pile: UnitDef[]
  wavesSent: number
  /** The lane of its next big attack, and the squads that take part in one and have not been sent yet. */
  focus: number
  attacking: Set<Squad>
}

export function createBattle(map: MapDef, random?: () => number): Battle {
  const world = createWorld(map, random)
  for (const { unit, lane } of map.enemyHolds) garrison(world, unit, lane, -1)
  return {
    world,
    cards: map.cards.map((unit) => ({ unit, wait: 0 })),
    untilWave: map.waves.first,
    laneOrder: [],
    waited: new Map(),
    pile: [],
    wavesSent: 0,
    focus: Math.floor(world.random() * map.lanes.length),
    attacking: new Set(),
  }
}

/** Sends in the card's squad and starts its cooldown. Returns false if it is not ready or the lane is full. */
export function deploy({ world }: Battle, card: Card, lane: number): boolean {
  if (card.wait > 0 || isLaneFull(world, lane, 1)) return false
  addSquad(world, card.unit, lane, 1)
  card.wait = card.unit.cooldown
  return true
}

export function stepBattle(battle: Battle, dt: number): void {
  const { world, cards } = battle
  for (const card of cards) card.wait = Math.max(0, card.wait - dt)
  battle.untilWave -= dt
  if (battle.untilWave <= 0) sendWave(battle)
  orderEnemy(battle, dt)
  stepWorld(world, dt)
}

/** Sends in the next enemy squad when a lane has room. */
function sendWave(battle: Battle): void {
  const { world } = battle
  const { interval, intervalSpread, focus } = world.map.waves
  const isForAttack = focus !== undefined && battle.wavesSent % focus === 0 && !isLaneFull(world, battle.focus, -1)
  const next = isForAttack ? battle.focus : nextLane(battle)
  if (next === undefined) {
    battle.untilWave = 0
    return
  }
  const { unit, lane } = drawSquad(battle, next)
  addSquad(world, unit, lane, -1)
  battle.wavesSent++
  battle.untilWave += interval + (world.random() * 2 - 1) * intervalSpread
}

/** The next squad off the pile, and its lane. A heavy weapon goes to a lane where its side has none, and if there is none it goes back. */
function drawSquad({ world, pile }: Battle, lane: number): { unit: UnitDef; lane: number } {
  const all = world.map.waves.pile
  const isHeavy = (unit: UnitDef) => unit.weapon.team !== undefined
  const without = [...world.map.lanes.keys()].filter((one) => !isLaneFull(world, one, -1) && !world.squads.some((squad) => squad.lane === one && squad.direction === -1 && squad.crew))
  const back: UnitDef[] = []
  // With nothing but heavy weapons there is nobody else to send.
  const mayGo = (unit: UnitDef) => !isHeavy(unit) || without.length > 0 || all.every(isHeavy)
  for (;;) {
    if (pile.length === 0) {
      // Those that found no lane are in the new pile again, so they don't add up.
      pile.push(...all)
      back.length = 0
    }
    const [unit] = pile.splice(Math.floor(world.random() * pile.length), 1)
    if (mayGo(unit)) {
      pile.push(...back)
      return { unit, lane: isHeavy(unit) && without.length > 0 ? pick(without, world.random) : lane }
    }
    back.push(unit)
  }
}

const pick = <T>(from: readonly T[], random: () => number): T => from[Math.floor(random() * from.length)]

/** Random, but every lane gets one squad before any lane gets another, unless it is full. */
function nextLane({ world, laneOrder }: Battle): number | undefined {
  const open = [...world.map.lanes.keys()].filter((lane) => !isLaneFull(world, lane, -1))
  if (open.length === 0) return undefined
  if (laneOrder.length === 0) laneOrder.push(...world.map.lanes.keys())
  const due = laneOrder.filter((lane) => open.includes(lane))
  const choices = due.length > 0 ? due : open
  const lane = choices[Math.floor(world.random() * choices.length)]
  if (due.length > 0) laneOrder.splice(laneOrder.indexOf(lane), 1)
  return lane
}

/** The enemy gives the same order as the player: to squads that wait for an attack once enough have gathered, and to others after a short wait. It leaves its heavy weapons where they are. */
function orderEnemy(battle: Battle, dt: number): void {
  const { world, waited } = battle
  const { gathers, orderDelay } = world.map.waves
  const ready = squadsToSend(world, -1).filter((squad) => !squad.crew && !(gathers && isGathering(world, squad)))
  for (const squad of waited.keys()) if (!ready.includes(squad)) waited.delete(squad)
  for (const squad of ready) {
    const time = (waited.get(squad) ?? 0) + dt
    waited.set(squad, time)
    if (time >= orderDelay) orderAdvance(world, squad)
  }
  if (gathers && world.rules.squadsPerWall > 0) attackAsPair(battle)
  else if (gathers) attackTogether(battle, gathers)
}

/** Whether a squad waits behind its friends in a lane where the player holds a wall. */
const isGathering = (world: World, squad: Squad): boolean =>
  waitsBehind(world, squad) !== undefined && world.walls.some(({ lane, holder }) => lane === squad.lane && holder?.direction === -squad.direction)

/** The waiting squad goes first so that it passes the holder before the holder leaves the wall. */
function attackAsPair(battle: Battle): void {
  const { world, attacking } = battle
  for (const squad of attacking) {
    if (!world.squads.includes(squad) || squad.ordered) {
      attacking.delete(squad)
      continue
    }
    const { wall } = squad
    if (wall && world.squads.some((other) =>
      other !== squad && other.direction === squad.direction && other.lane === squad.lane &&
      ((attacking.has(other) && !other.wall) || (other.ordered && wallsAhead(world, other).includes(wall))),
    )) continue
    if (orderAdvance(world, squad)) attacking.delete(squad)
  }
  for (const lane of world.map.lanes.keys()) {
    if ([...attacking].some((squad) => squad.lane === lane)) continue
    const waiting = world.squads.find((squad) => squad.lane === lane && squad.direction === -1 && squad.queued && isGathering(world, squad))
    if (!waiting) continue
    const wall = waitsBehind(world, waiting)
    if (!wall) continue
    const settled = tenantsOf(wall).filter((squad) => squad.settled)
    if (settled.length === 0) continue
    const holder = settled.find((squad) => !squad.crew)
    const group = [waiting, holder].filter((squad): squad is Squad => !!squad && !squad.crew)
    if (group.length === 0) continue
    for (const squad of group) attacking.add(squad)
    if (lane === battle.focus) battle.focus = pick([...world.map.lanes.keys()].filter((other) => other !== lane), world.random) ?? lane
  }
}

/**
 * Sends all squads that wait in a lane at once, as soon as there are enough. Whoever has no room to go yet goes once he
 * has. If a heavy weapon is the first in the queue, the squad on the wall goes with them and leaves it the wall.
 * Further back it would not get it, as one of the others would take the wall on the way.
 */
function attackTogether(battle: Battle, { squads, withoutGrenades }: NonNullable<MapDef['waves']['gathers']>): void {
  const { world, attacking } = battle
  for (const squad of attacking) if (!world.squads.includes(squad) || squad.ordered || orderAdvance(world, squad)) attacking.delete(squad)
  for (const lane of world.map.lanes.keys()) {
    const here = world.squads.filter((squad) => squad.lane === lane && squad.direction === -1 && !attacking.has(squad))
    const waiting = here.filter((squad) => squad.queued)
    const fighters = waiting.filter((squad) => !squad.crew && isGathering(world, squad))
    const hasGrenades = fighters.some(({ men }) => men.some(({ unit }) => unit.grenade))
    if (fighters.length < (hasGrenades ? squads : withoutGrenades)) continue
    for (const squad of fighters) attacking.add(squad)
    const [first] = waiting.sort((a, b) => frontOf(b) - frontOf(a))
    if (first.crew) for (const squad of here) if (squad.wall && squad.settled && !squad.crew) attacking.add(squad)
    if (lane === battle.focus) battle.focus = pick([...world.map.lanes.keys()].filter((other) => other !== lane), world.random) ?? lane
  }
}
