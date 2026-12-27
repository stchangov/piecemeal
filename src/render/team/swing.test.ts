import { describe, expect, it } from 'vitest'
import { testMap } from '../../data/ww2/maps/test.ts'
import { enemyRifleman, machineGunner, rifleman } from '../../data/ww2/units.ts'
import { seeded, withoutWalls } from '../../game/testMap.ts'
import { addSquad, createWorld, stepWorld } from '../../game/world.ts'
import { createSoldierView } from '../soldiers.ts'
import { testCanvas } from '../testCanvas.ts'
import { apart, onGun } from './joints.ts'

const STEP = 1 / 60
const look = machineGunner.weapon.team!.look!
const BARREL = '#7c7c7c'

/** A gun team that comes in at a jog and sets its gun up, at a wall or in the open. */
function comesIn(where: 'open' | 'wall', helped: boolean, direction: 1 | -1 = 1) {
  const world = createWorld(where === 'open' ? withoutWalls(testMap) : testMap, seeded(5))
  const squad = addSquad(world, machineGunner, 1, direction)
  if (!helped) {
    squad.men.pop()
    world.soldiers = [...squad.men]
  }
  if (where === 'open') {
    const enemies = addSquad(world, { ...(direction === 1 ? enemyRifleman : rifleman), health: 1e9, weapon: { ...rifleman.weapon, range: 1 }, walkSpeed: 0, jogSpeed: 0 }, 1, -direction as 1 | -1)
    enemies.men.forEach((man, i) => (man.x = 480 + direction * i * 14))
  }
  const view = createSoldierView()
  const step = () => {
    stepWorld(world, STEP)
    view.step(world, STEP)
  }
  const now = () => view.teams.stateOf(squad)!
  const until = (done: () => boolean) => {
    for (let i = 0; i < 40 / STEP && !done(); i++) step()
    expect(done()).toBe(true)
  }
  step()
  const barrel = () => {
    const canvas = testCanvas()
    view.draw(canvas.ctx, world)
    return canvas.rects.find(({ color }) => color === BARREL)!
  }
  return { world, squad, view, step, until, now, barrel, gunner: squad.men[0] }
}

const everyWay = (['open', 'wall'] as const).flatMap((where) => [true, false].flatMap((helped) => ([1, -1] as const).map((direction) => [where, helped, direction] as const)))

describe.each(everyWay)('a gun swung to the front, %s, with a helper: %s, going %d', (where, helped, direction) => {
  it('starts while he still brakes and has landed by the time he is down', () => {
    const { until, step, now, gunner } = comesIn(where, helped, direction)
    until(() => now().swing > 0)
    expect(gunner.kneel + gunner.prone).toBe(0)
    expect(gunner.speed).toBeGreaterThan(0)
    const { gun: [x, y, turn] } = look[where].gunner
    let before = now().swing
    while (gunner.kneel < 1 && gunner.prone < 1) {
      step()
      expect(now().swing).toBeGreaterThanOrEqual(before)
      before = now().swing
    }
    expect(before).toBeGreaterThan(0.99)
    const { gun } = now().drawn!.gunner
    expect(gun.flip).toBe(1)
    expect(gun.y).toBeCloseTo(y, 0)
    expect(gun.turn).toBeCloseTo(turn)
    expect(gun.x).toBeCloseTo(x + (where === 'open' ? look.slides : 0), 0)
  })

  it('falls from where it is if he is killed in the middle of it', () => {
    for (const share of [0.15, 0.35, 0.55, 0.75]) {
      const { world, squad, step, until, now, barrel } = comesIn(where, helped, direction)
      until(() => now().swing >= share)
      const before = barrel()
      for (const man of [...squad.men]) {
        man.health = 0
        world.events.push({ type: 'hit', soldier: man, fatal: true })
      }
      step()
      expect(squad.men).toHaveLength(0)
      const after = barrel()
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1)
    }
  })
})

it.each(['open', 'wall'] as const)('has a gunner who is alone set his can down before both hands take the gun: %s', (where) => {
  const { until, now } = comesIn(where, false)
  until(() => now().swing > 0)
  expect(now().puts).toBe(1)
  until(() => now().swing > look.swing.farHand[0])
  expect(now().drawn!.can!.y).toBeGreaterThan(-4)
  until(() => now().swing > look.swing.farHand[1])
  const { farAt, gun, farHand } = now().drawn!.gunner
  expect(farAt).toBeUndefined()
  expect(apart(onGun(gun, farHand), onGun(gun, look[where].gunner.nearHand))).toBeLessThan(80)
})

it('goes back to his shoulder without a jump if he has to go on after all', () => {
  const { until, now, world, squad, step, gunner } = comesIn('open', true)
  until(() => now().swing > 0.2)
  world.squads = [squad]
  world.soldiers = [...squad.men]
  let most = 0
  let before = now()
  let spot = onGun(before.drawn!.gunner.gun, [4, -78])
  let x = before.x
  for (let i = 0; i < 60; i++) {
    step()
    before = now()
    const next = onGun(before.drawn!.gunner.gun, [4, -78])
    most = Math.max(most, apart([next[0] + before.x, next[1]], [spot[0] + x, spot[1]]))
    spot = next
    x = before.x
  }
  expect(gunner.prone).toBe(0)
  expect(now().swing).toBe(0)
  expect(now().drawn!.gunner.gun.flip).toBe(-1)
  expect(most).toBeLessThan(16)
})
