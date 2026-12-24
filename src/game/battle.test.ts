import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from './battle.ts'
import { STEP } from './clock.ts'
import { fakeMap } from './testMap.ts'
import { addSquad, createWorld, stepWorld, type Squad, type World } from './world.ts'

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

describe('the real data', () => {
  it('lets the last man of every squad reach whatever the front man can', () => {
    for (const { squadSize } of [...testMap.cards, testMap.waves.unit]) {
      expect(squadRules.extraReach).toBeGreaterThanOrEqual(squadRules.gap * (squadSize - 1))
    }
  })

  it.each([1, -1] as const)('never freezes a new squad inside a friend at the edge, moving %i', (direction) => {
    const [rifle] = testMap.cards
    const harmless = { ...rifle, weapon: { ...rifle.weapon, hitChance: 0 } }
    const lone = { ...harmless, squadSize: 1 }
    const world = createWorld(testMap, () => 0.5)
    const fromEdge = (x: number) => (direction === 1 ? x : testMap.width - x)
    const enemy = addSquad(world, lone, 0, -direction as 1 | -1)
    const friend = addSquad(world, lone, 0, direction)
    enemy.men[0].x = fromEdge(115)
    friend.men[0].x = fromEdge(30)
    enemy.entering = friend.entering = false
    const fresh = addSquad(world, harmless, 0, direction)
    for (let i = 0; i < 10 / STEP; i++) stepWorld(world, STEP)
    enemy.men[0].health = 0
    for (let i = 0; i < 10 / STEP; i++) stepWorld(world, STEP)
    const apart = (a: Squad, b: Squad) => (a.men[a.men.length - 1].x - b.men[0].x) * direction
    expect(Math.max(apart(friend, fresh), apart(fresh, friend))).toBeGreaterThan(squadRules.gap - 1)
    expect(world.squads.every((squad) => squad.men[0].state === 'walking')).toBe(true)
  })
})

describe('a long battle with the real data', () => {
  /** Whether a squad has anywhere to go: nobody close ahead on either side, and not at the end. */
  function hasRoom({ squads, map }: World, squad: Squad): boolean {
    const front = squad.men[0].x
    const stop = squad.direction === 1 ? map.player.stop : map.enemy.stop
    const ahead = squads.flatMap((other) => (other === squad || other.lane !== squad.lane ? [] : other.men))
    return (
      Math.abs(stop - front) > 1 &&
      ahead.every(({ x }) => (x - front) * squad.direction < 0 || Math.abs(x - front) > squadRules.closest + 1)
    )
  }

  it.each([1, 2, 3])('never leaves a squad stuck, crossed or inside another, run %i', (seed) => {
    const random = seeded(seed)
    const battle = createBattle(testMap, random)
    const { world } = battle
    const stuck = new Map<Squad, { x: number; since: number }>()
    // Checking every step is slow and finds nothing more.
    const every = 20
    for (let step = 0; step < 600 / STEP; step++) {
      deploy(battle, battle.cards[0], Math.floor(random() * 3))
      stepBattle(battle, STEP)
      if (step % every > 0) continue
      // Fails at once if cards stop waiting, instead of filling the lanes forever.
      expect(world.squads.length).toBeLessThan(200)
      for (const squad of world.squads) {
        squad.men.forEach((man, place) => {
          const ahead = squad.men[place - 1]
          if (ahead) expect((ahead.x - man.x) * man.direction).toBeGreaterThan(squadRules.gap - 0.01)
        })
        for (const other of world.squads) {
          if (other === squad || other.lane !== squad.lane) continue
          if (other.direction !== squad.direction) {
            const apart = (other.men[0].x - squad.men[0].x) * squad.direction
            expect(apart).toBeGreaterThanOrEqual(squadRules.closestEntering - 0.01)
          } else if (squad.halted && other.halted) {
            const closest = Math.min(...squad.men.flatMap((a) => other.men.map((b) => Math.abs(a.x - b.x))))
            expect(closest).toBeGreaterThan(squadRules.gap - 1)
          }
        }
        const last = stuck.get(squad)
        const free = !squad.halted && hasRoom(world, squad)
        if (!last || !free || last.x !== squad.men[0].x) stuck.set(squad, { x: squad.men[0].x, since: step })
        else expect((step - last.since) * STEP).toBeLessThan(6)
      }
    }
  }, 60_000)
})
