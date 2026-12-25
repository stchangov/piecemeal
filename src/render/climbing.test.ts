import { expect, it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { orderAdvance } from '../game/orders.ts'
import { garrison } from '../game/testMap.ts'
import { createWorld, stepWorld, type Soldier } from '../game/world.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

const HELMET = rifleman.figure.parts.find((part) => part.kind === 'helmet')!
const SCALE = rifleman.height / rifleman.figure.height

/** Orders a full squad off its wall and follows how high every man's helmet is above his own ground, step by step. */
function helmets(direction: 1 | -1): number[][] {
  const world = createWorld(testMap, () => 0.5)
  const view = createSoldierView()
  const squad = garrison(world, rifleman, 0, direction)
  view.step(world, STEP)
  orderAdvance(world, squad)
  const men = [...squad.men]
  const heights = men.map((): number[] => [])
  const heightOf = (man: Soldier) => {
    const canvas = testCanvas()
    world.soldiers = [man]
    view.draw(canvas.ctx, world)
    world.soldiers = men
    const helmet = canvas.rects.find(({ color, w }) => color === HELMET.color && Math.abs(w - HELMET.w * SCALE) < 0.01)!
    return world.map.lanes[0].groundY + man.across - helmet.y
  }
  for (let time = 0; time < 5; time += STEP) {
    men.forEach((man, index) => heights[index].push(heightOf(man)))
    stepWorld(world, STEP)
    view.step(world, STEP)
  }
  return heights
}

it.each([1, -1] as const)('lifts every man smoothly onto the wall, moving %i', (direction) => {
  for (const heights of helmets(direction)) {
    const steps = heights.slice(1).map((height, index) => Math.abs(height - heights[index]))
    // He does go up, but never by more than about a pixel at once.
    expect(Math.max(...heights) - heights[0]).toBeGreaterThan(6)
    expect(Math.max(...steps)).toBeLessThan(1.3)
  }
})
