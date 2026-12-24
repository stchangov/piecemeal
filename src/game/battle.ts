import type { MapDef, UnitDef } from '../data/types.ts'
import { addSquad, createWorld, stepWorld, type World } from './world.ts'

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
}

export function createBattle(map: MapDef, random?: () => number): Battle {
  return {
    world: createWorld(map, random),
    cards: map.cards.map((unit) => ({ unit, wait: 0 })),
    untilWave: map.waves.first,
    laneOrder: [],
  }
}

/** Sends in the card's squad and starts its cooldown. Returns false if it is not ready. */
export function deploy({ world }: Battle, card: Card, lane: number): boolean {
  if (card.wait > 0) return false
  addSquad(world, card.unit, lane, 1)
  card.wait = card.unit.cooldown
  return true
}

export function stepBattle(battle: Battle, dt: number): void {
  const { world, cards } = battle
  for (const card of cards) card.wait = Math.max(0, card.wait - dt)
  battle.untilWave -= dt
  if (battle.untilWave <= 0) {
    const { unit, interval, intervalSpread } = world.map.waves
    addSquad(world, unit, nextLane(battle), -1)
    battle.untilWave += interval + (world.random() * 2 - 1) * intervalSpread
  }
  stepWorld(world, dt)
}

/** Random, but every lane gets one squad before any lane gets another. */
function nextLane({ world, laneOrder }: Battle): number {
  if (laneOrder.length === 0) laneOrder.push(...world.map.lanes.keys())
  return laneOrder.splice(Math.floor(world.random() * laneOrder.length), 1)[0]
}
