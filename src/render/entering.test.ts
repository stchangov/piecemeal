import { expect, it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../game/battle.ts'
import { STEP } from '../game/clock.ts'
import { seeded, withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Soldier } from '../game/world.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

const units = [...new Set([...testMap.cards, ...testMap.waves.pile, ...testMap.enemyHolds.map(({ unit }) => unit)])]

it.each(units.flatMap((unit) => ([1, -1] as const).map((direction) => [unit.id, direction, unit] as const)))('a new squad starts outside the picture and jogs in: %s, facing %d', (_, direction, unit) => {
  const world = createWorld(withoutWalls(testMap), seeded(5))
  const squad = addSquad(world, unit, 1, direction)
  const view = createSoldierView()
  /** How far the picture of the squad reaches into the map, or below 0 how far it is still outside. */
  const reach = () => {
    const { ctx, rects } = testCanvas()
    view.draw(ctx, world)
    // Never less than it really is, however a part is turned. The walls are gone, so it is all theirs.
    const edges = rects.map(({ x, w, h }) => (direction === 1 ? x : testMap.width - x) + Math.hypot(w, h) / 2)
    return Math.max(...edges)
  }
  const step = () => {
    stepWorld(world, STEP)
    view.step(world, STEP)
  }
  step()
  expect(reach()).toBeLessThan(0)
  for (let i = 0; i < 1.5 / STEP; i++) {
    step()
    expect(squad.men.every(({ jogs }) => jogs)).toBe(true)
  }
  expect(reach()).toBeGreaterThan(20)
})

it('nobody shoots or is shot at before his whole squad is on the map, in a real battle', () => {
  const battle = createBattle(testMap, seeded(11))
  const { world } = battle
  const isOff = ({ x }: Soldier) => x < 0 || x > testMap.width
  let shots = 0
  let coming = 0
  for (let i = 0; i < 90 / STEP; i++) {
    for (const card of battle.cards) deploy(battle, card, i % 3)
    stepBattle(battle, STEP)
    if (world.soldiers.some(isOff)) coming++
    for (const event of takeEvents(world)) {
      if (event.type !== 'shot') continue
      shots++
      for (const man of [event.soldier, event.target]) expect(man.squad.men.some(isOff)).toBe(false)
    }
  }
  expect(shots).toBeGreaterThan(100)
  expect(coming).toBeGreaterThan(100)
}, 30_000)
