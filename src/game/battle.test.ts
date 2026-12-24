import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { fakeMap } from './testMap.ts'

describe('cards', () => {
  it('sends a squad to the chosen lane, then makes the card wait', () => {
    const battle = createBattle(fakeMap)
    const [card] = battle.cards
    expect(deploy(battle, card, 2)).toBe(true)
    expect(battle.world.squads).toMatchObject([{ lane: 2, direction: 1 }])
    expect(deploy(battle, card, 0)).toBe(false)
    expect(battle.world.squads).toHaveLength(1)
    for (let i = 0; i < 5.1 / STEP; i++) stepBattle(battle, STEP)
    expect(card.wait).toBe(0)
  })
})

describe('waves', () => {
  it('come on time and visit every lane before repeating one', () => {
    const battle = createBattle(fakeMap)
    const lanes = new Map<object, number>()
    const times: number[] = []
    for (let step = 1; step * STEP < 18; step++) {
      stepBattle(battle, STEP)
      for (const squad of battle.world.squads) {
        if (lanes.has(squad)) continue
        lanes.set(squad, squad.lane)
        times.push(Math.round(step * STEP))
      }
    }
    expect(times).toEqual([2, 5, 8, 11, 14, 17])
    const order = [...lanes.values()]
    expect(order.slice(0, 3).sort()).toEqual([0, 1, 2])
    expect(order.slice(3).sort()).toEqual([0, 1, 2])
  })
})

/** The same numbers on every run, so a failure can be repeated. */
function seeded(seed: number): () => number {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

it('keeps a long battle with real data moving, with nobody inside anybody else', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const random = seeded(seed)
    const battle = createBattle(testMap, random)
    const { world } = battle
    let sinceChange = 0
    let longest = 0
    for (let step = 0; step < 600 / STEP; step++) {
      const lane = Math.floor(random() * 3)
      deploy(battle, battle.cards[0], lane)
      stepBattle(battle, STEP)
      const busy = world.soldiers.some((man) => man.state !== 'standing') || world.squads.length === 0
      sinceChange = busy ? 0 : sinceChange + STEP
      longest = Math.max(longest, sinceChange)
      // Checking every step is slow and finds nothing more.
      if (step % 20 > 0) continue
      for (const squad of world.squads) {
        squad.men.forEach((man, place) => {
          const ahead = squad.men[place - 1]
          if (ahead) expect((ahead.x - man.x) * man.direction).toBeGreaterThan(squadRules.gap - 0.01)
        })
        if (!squad.halted) continue
        for (const other of world.squads) {
          if (other === squad || !other.halted || other.lane !== squad.lane || other.direction !== squad.direction) continue
          const closest = Math.min(...squad.men.flatMap((a) => other.men.map((b) => Math.abs(a.x - b.x))))
          expect(closest).toBeGreaterThan(squadRules.gap - 1)
        }
      }
    }
    expect(longest).toBeLessThan(30)
  }
}, 60_000)
