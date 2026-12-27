import { describe, expect, it } from 'vitest'
import { testMap } from '../../data/ww2/maps/test.ts'
import { enemyRifleman, machineGunner, rifleman } from '../../data/ww2/units.ts'
import { garrison, seeded, withoutWalls } from '../../game/testMap.ts'
import { addSquad, createWorld, stepWorld } from '../../game/world.ts'
import { createSoldierView } from '../soldiers.ts'
import { testCanvas } from '../testCanvas.ts'
import { climbing } from '../../game/line.ts'
import { apart, onBody, onGun } from './joints.ts'

const STEP = 1 / 60
const look = machineGunner.weapon.team!.look!
const BARREL = '#7c7c7c'

/** A gun team that comes in at a jog and sets its gun up, at a wall or in the open. */
function comesIn(where: 'open' | 'wall', helped: boolean, direction: 1 | -1 = 1, underFire = false) {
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
    if (underFire) Object.assign(squad.suppression, { level: 1, quiet: 0 })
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

const everyWay = (['open', 'wall'] as const).flatMap((where) => [true, false].flatMap((helped) => ([1, -1] as const).flatMap((direction) => [false, true].map((underFire) => [where, helped, direction, underFire] as const))))

describe.each(everyWay)('a gun swung to the front, %s, with a helper: %s, going %d, under heavy fire: %s', (where, helped, direction, underFire) => {
  it('starts while he still brakes and has landed by the time he is down', () => {
    const { until, step, now, gunner } = comesIn(where, helped, direction, underFire)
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
      const { world, squad, step, until, now, barrel } = comesIn(where, helped, direction, underFire)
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

describe.each([1, -1] as const)('a gun team under heavy fire on the way, going %d', (direction) => {
  /** Where his head is over his hips, how his gun points and how high his can is. */
  const ofTeam = (underFire: boolean) => {
    const team = comesIn('wall', true, direction, underFire)
    for (let i = 0; i < 3 / STEP; i++) team.step()
    const { gunner, helper, can } = team.now().drawn!
    return { tips: [gunner.tip, helper!.tip], gun: gunner.gun, can: can!, apart: gunner.hip[0] - helper!.hip[0] }
  }

  it('leans far forward with the gun at the same angle, the can low and the barrel clear of the helper', () => {
    const [calm, ducked] = [ofTeam(false), ofTeam(true)]
    for (const [i, tip] of ducked.tips.entries()) expect(tip - calm.tips[i]).toBeGreaterThan(0.4)
    expect(ducked.gun).toMatchObject({ flip: -1 })
    expect(ducked.gun.turn).toBeCloseTo(calm.gun.turn, 1)
    expect(ducked.can.y).toBeGreaterThan(calm.can.y)
    expect(ducked.can.y).toBeLessThan(-5)
    expect(ducked.apart).toBeGreaterThan(calm.apart + 20)
  })

  it('ducks at the same speed, first the gunner and then the helper', () => {
    const { squad, step, now } = comesIn('wall', true, direction)
    for (let i = 0; i < 2 / STEP; i++) step()
    const from: (number | undefined)[] = [undefined, undefined]
    const [x] = squad.men.map((man) => man.x)
    for (let i = 0; i < 30; i++) {
      Object.assign(squad.suppression, { level: 1, quiet: 0 })
      step()
      const { first, second } = now()
      ;[first, second].forEach(({ duck }, man) => (from[man] ??= duck > 0.01 ? i * STEP : undefined))
    }
    expect(from[1]! - from[0]!).toBeCloseTo(look.ducked.late, 1)
    expect(Math.abs(squad.men[0].x - x)).toBeCloseTo((30 * STEP) * machineGunner.jogSpeed, 0)
  })
})

/** Where a man of the team is drawn, in screen pixels along the map. */
const hipsOf = ({ x, drawn }: ReturnType<ReturnType<typeof comesIn>['now']>, direction: 1 | -1): number =>
  ((drawn!.helper!.hip[0] + x) * direction * machineGunner.height) / machineGunner.figure.height

it.each([1, -1] as const)('a loader who is killed while ducked falls from where he is drawn, going %d', (direction) => {
  const { world, squad, step, now, view } = comesIn('open', true, direction, true)
  for (let i = 0; i < 3 / STEP; i++) step()
  const before = hipsOf(now(), direction)
  const loader = squad.men[1]
  // He is drawn well behind where he stands.
  expect((loader.x - before) * direction).toBeGreaterThan(10)
  loader.health = 0
  world.events.push({ type: 'hit', soldier: loader, fatal: true })
  step()
  const body = view.bodies().find(({ soldier }) => soldier === loader)!
  expect(Math.abs(body.place.x - before)).toBeLessThan(4)
})

it.each([1, -1] as const)('a loader under heavy fire is where he stands by the time he climbs over a wall friends hold, going %d', (direction) => {
  const world = createWorld({ ...testMap, enemyHolds: [] }, seeded(5))
  garrison(world, direction === 1 ? rifleman : enemyRifleman, 1, direction)
  const squad = addSquad(world, machineGunner, 1, direction)
  const view = createSoldierView()
  let climbs = 0
  let behind = 0
  for (let i = 0; i < 25 / STEP; i++) {
    Object.assign(squad.suppression, { level: 1, quiet: 0 })
    stepWorld(world, STEP)
    view.step(world, STEP)
    const loader = squad.men[1]
    const away = Math.abs(hipsOf(view.teams.stateOf(squad)!, direction) - loader.x)
    behind = Math.max(behind, away)
    if ((climbing(world, loader)?.height ?? 0) < 0.3) continue
    climbs++
    expect(away).toBeLessThan(4)
  }
  expect(behind).toBeGreaterThan(8)
  expect(climbs).toBeGreaterThan(10)
})

it('brings the stock down to his belt in the middle of the swing, with his far shoulder held back only on a calm jog', () => {
  const [calm, ducked] = [false, true].map((underFire) => {
    const { until, now } = comesIn('wall', true, 1, underFire)
    until(() => now().swing >= 0.36)
    return now().drawn!.gunner
  })
  for (const pose of [calm, ducked]) {
    const [, shoulder] = onBody(pose, pose.nearShoulder)
    expect(onGun(pose.gun, pose.nearHand)[1] - shoulder).toBeGreaterThan(35)
  }
  expect(calm.farShoulder[0]).toBeLessThan(ducked.farShoulder[0] - 8)
})

it('has his head up again by the time he is down', () => {
  const { until, now, view, squad, gunner } = comesIn('open', true, 1, true)
  const neck = () => view.teams.posesOf(squad, view.duckingOf)!.gunner.low.neck
  until(() => now().swing > 0)
  const before = neck()
  until(() => gunner.prone === 1)
  expect(neck()).toBeLessThan(before - 2)
})

describe.each(['open', 'wall'] as const)('the loader under heavy fire where they set the gun up: %s', (where) => {
  /** How far his front boot slides over the ground while he gets down, in figure units, how long after his gunner starts to brake he starts to get down, and when the gun is ready to fire. */
  function setsUp(underFire: boolean, direction: 1 | -1) {
    const { step, now, squad, gunner, until } = comesIn(where, true, direction, underFire)
    const front = () => {
      const [x, y] = now().drawn!.helper!.near.boot
      return { x: x + now().x, y }
    }
    until(() => gunner.speed > 29)
    until(() => gunner.stopping)
    let slides = 0
    let stoodAfter = 0
    let before = front()
    let time = 0
    for (; squad.crew!.loaded < 1 && time < 8; time += STEP) {
      if (now().settled === 0) stoodAfter = time
      step()
      const after = front()
      // On the ground and not on its way through the air.
      if (now().settled > 0 && Math.max(before.y, after.y) > -11 && Math.abs(after.y - before.y) < 0.6) slides += Math.abs(after.x - before.x)
      before = after
    }
    expect(squad.men).toHaveLength(2)
    return { slides, stoodAfter, time }
  }

  it.each([1, -1] as const)('gets closer before he gets down, slides no more than when nobody shoots, and the gun is ready at the same time, going %d', (direction) => {
    const [calm, ducked] = [setsUp(false, direction), setsUp(true, direction)]
    expect(calm.slides).toBeGreaterThan(5)
    expect(ducked.slides).toBeLessThanOrEqual(calm.slides)
    // At a wall he has the time for it while his gunner kneels down.
    expect(ducked.stoodAfter - calm.stoodAfter).toBeGreaterThan(where === 'open' ? 0.2 : -0.01)
    expect(ducked.stoodAfter - calm.stoodAfter).toBeLessThan(0.4)
    expect(ducked.time).toBeCloseTo(calm.time, 5)
  })
})
