import { afterEach, expect, it, vi } from 'vitest'
import { fallDeath } from '../data/deaths.ts'
import { casing } from '../data/effects.ts'
import { rifleGun } from '../data/ww2/guns.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import { withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, type Direction } from '../game/world.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

const SCALE = rifleman.height / rifleman.figure.height

afterEach(() => vi.restoreAllMocks())

/** Two men, the second a little nearer and just far enough ahead for his cubes to land on the gun of the first. */
function twoMen(direction: Direction = 1) {
  const world = createWorld(withoutWalls(testMap), () => 0.5)
  const view = createSoldierView()
  const { men } = addSquad(world, { ...rifleman, squadSize: 2 }, 1, direction)
  men.forEach((man, index) => Object.assign(man, { x: 480 + index * 18, across: index * 8, state: 'standing', speed: 0, jogs: false }))
  view.step(world, STEP)
  const draw = () => {
    const canvas = testCanvas()
    view.draw(canvas.ctx, world)
    return canvas.rects
  }
  const wait = (seconds: number) => {
    for (let time = 0; time < seconds; time += STEP) view.step(world, STEP)
  }
  return { world, men, draw, wait }
}

it.each([1, -1] as const)('throws casings forward out of the gun, facing %i', (direction) => {
  const { world, men, draw, wait } = twoMen(direction)
  const spot = () => draw().find(({ color }) => (casing.colors as readonly string[]).includes(color))!.x
  world.events.push({ type: 'shot', soldier: men[0], target: men[0], hit: false })
  wait(STEP)
  const start = spot()
  expect((start - men[0].x) * direction).toBeGreaterThan(1.5)
  wait(0.2)
  expect((spot() - start) * direction).toBeGreaterThan(1)
})

it('drops every block of a dead man\'s gun, and draws it above the cubes around it', () => {
  // The blocks fly off slowly, so they come down near the guns.
  vi.spyOn(Math, 'random').mockReturnValue(0)
  const { world, men, draw, wait } = twoMen()
  for (const soldier of men) world.events.push({ type: 'died', soldier, headshot: false })
  world.soldiers = []
  wait(fallDeath.weaponAt + 1.5)
  const rects = draw()
  const lowest = testMap.lanes[1].groundY
  const isGun = (color: string) => rifleGun.some((part) => part.color === color)
  const guns = rects.flatMap((rect, index) => (isGun(rect.color) ? [{ ...rect, index }] : []))
  expect(guns).toHaveLength(2 * rifleGun.length)
  for (const { y } of guns) expect(y).toBeGreaterThan(lowest - 6)
  // A loose block is as big as it was on him. Those still on a body are drawn a hair larger.
  const torso = rifleman.figure.parts.find((part) => part.kind === 'body')!
  const cubes = rects.flatMap(({ color, w }, index) => (color === torso.color && Math.abs(w - 12 * SCALE) < 0.01 ? [index] : []))
  expect(cubes.length).toBeGreaterThan(3)
  expect(Math.min(...guns.map(({ index }) => index))).toBeGreaterThan(Math.max(...cubes))
})
