import type { MapDef, UnitDef } from '../data/types.ts'
import { garrison } from './garrison.ts'
import { isLaneFull, orderAdvance, squadsToSend } from './orders.ts'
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

/** Sends in the next enemy squad. If every lane is full it waits off the map, and the ones after it wait too. */
function sendWave(battle: Battle): void {
  const { world } = battle
  const lane = nextLane(battle)
  if (lane === undefined) {
    battle.untilWave = 0
    return
  }
  const { unit, interval, intervalSpread } = world.map.waves
  addSquad(world, unit, lane, -1)
  battle.untilWave += interval + (world.random() * 2 - 1) * intervalSpread
}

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

/** The enemy gives the same order as the player, after a short wait. It leaves its heavy weapons where they are. */
function orderEnemy(battle: Battle, dt: number): void {
  const { world, waited } = battle
  const ready = squadsToSend(world, -1).filter(({ crew }) => !crew)
  for (const squad of waited.keys()) if (!ready.includes(squad)) waited.delete(squad)
  for (const squad of ready) {
    const time = (waited.get(squad) ?? 0) + dt
    waited.set(squad, time)
    if (time >= world.map.waves.orderDelay) orderAdvance(world, squad)
  }
}
