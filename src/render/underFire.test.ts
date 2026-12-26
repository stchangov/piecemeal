import { describe, expect, it } from 'vitest'
import { stopSign } from '../data/bar.ts'
import { suppressedLook } from '../data/effects.ts'
import { machineGunBullet } from '../data/ww2/guns.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import type { UnitDef } from '../data/types.ts'
import { STEP } from '../game/clock.ts'
import { orderAdvance } from '../game/orders.ts'
import { garrison, seeded, withoutWalls } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type GameEvent, type Soldier } from '../game/world.ts'
import { locate } from './figure.ts'
import { drawOrderSigns, signStrength, squadAt, squadToSend } from './orderSign.ts'
import { withoutKillJolt } from './calmKill.ts'
import { createSoldierView } from './soldiers.ts'
import { unitOf } from './team/teams.ts'
import { testCanvas } from './testCanvas.ts'

withoutKillJolt()

/** A squad under heavy fire the whole time, with harmless enemies in front, drawn as in the game. */
function scene(unit: UnitDef, where: 'open' | 'wall' | 'jog', level = 1) {
  const world = createWorld(where === 'wall' ? testMap : withoutWalls(testMap), seeded(3))
  // Nothing stops them, so they can also be looked at while they jog.
  world.rules = { ...world.rules, suppressed: { ...world.rules.suppressed, stopAt: 2 } }
  const squad = where === 'wall' ? garrison(world, unit, 1, 1) : addSquad(world, unit, 1, 1)
  if (where === 'open') squad.men.forEach((man, i) => (man.x = 300 - i * 14))
  if (where !== 'jog') {
    const enemies = addSquad(world, { ...rifleman, health: 1e9, walkSpeed: 0, jogSpeed: 0, weapon: { ...rifleman.weapon, range: -100 } }, 1, -1)
    enemies.men.forEach((man, i) => (man.x = squad.men[0].x + 200 + i * 14))
  }
  const view = createSoldierView()
  const run = (seconds: number, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      Object.assign(squad.suppression, { level, quiet: 0 })
      stepWorld(world, STEP)
      view.step(world, STEP)
      each?.()
    }
  }
  const headOf = (man: Soldier) => {
    const unit = unitOf(man)
    const head = unit.figure.parts.find(({ kind }) => kind === 'head')!
    const body = view.bodies().find(({ soldier }) => soldier === man)
    const limbs = view.teams.bodyOf(man, view.duckingOf(man))?.limbs
    const pose = body ? view.bodyPose(body) : { ...view.poseOf(man), limbs }
    const place = body?.place ?? { x: man.x, groundY: testMap.lanes[1].groundY + man.across, direction: man.direction }
    return locate(unit, place, pose, head, head.x + head.w / 2, head.y + head.h / 2)
  }
  return { world, squad, view, run, headOf }
}

describe('dying under heavy fire', () => {
  it.each([
    ['gun team', machineGunner, 'open', 0], ['gun team', machineGunner, 'open', 1], ['gun team', machineGunner, 'wall', 0], ['gun team', machineGunner, 'wall', 1],
    ['gun team', machineGunner, 'jog', 0], ['gun team', machineGunner, 'jog', 1], ['rifles', rifleman, 'open', 0], ['rifles', rifleman, 'jog', 0],
  ] as const)('goes on from how low he was, and he straightens up as he falls: %s, %s, man %s', (_, unit, where, index) => {
    const { world, squad, view, run, headOf } = scene(unit, where)
    run(where === 'jog' ? 2 : 8)
    const man = squad.men[index]
    man.health = 0
    world.events.push({ type: 'hit', soldier: man, fatal: true })
    run(STEP)
    const body = view.bodies().find(({ soldier }) => soldier === man)!
    const before = headOf(man)
    const down = view.bodyPose(body).low
    expect(down.neck).toBeGreaterThan(4)
    run(STEP)
    const after = headOf(man)
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(1)
    expect(view.bodyPose(body).low.neck).toBeLessThan(down.neck)
    run(suppressedLook.fallsOut)
    expect(view.bodyPose(body).low.neck).toBe(0)
  })
})

describe.each(['open', 'wall'] as const)('a gun team under heavy fire, %s', (where) => {
  it('has a helper who keeps lower than the gunner, and changes smoothly once he takes over', () => {
    const { squad, view, run } = scene(machineGunner, where)
    run(8)
    const [gunner, helper] = squad.men
    const lowOf = (man: Soldier) => view.teams.lowOf(man, view.duckingOf(man))
    expect(lowOf(helper)).toEqual(suppressedLook.helper[where])
    expect(lowOf(gunner)).toEqual(suppressedLook.gunner[where])
    let last = lowOf(helper)
    gunner.health = 0
    run(12, () => {
      const now = lowOf(helper)
      expect(Math.abs(now.neck - last.neck)).toBeLessThan(0.6)
      expect(Math.abs(now.tip - last.tip)).toBeLessThan(0.02)
      last = now
    })
    expect(squad.crew!.gunner).toBe(helper)
    if (where === 'open') expect(last).toEqual(suppressedLook.gunner.open)
  })
})

/** A gun and rifles against a squad, for real. */
function battle(withView = true) {
  const world = createWorld(testMap, seeded(4))
  garrison(world, machineGunner, 1, 1)
  garrison(world, rifleman, 0, 1)
  garrison(world, rifleman, 2, -1)
  addSquad(world, rifleman, 1, -1)
  return { world, view: withView ? createSoldierView() : undefined }
}

it('flies every bullet to the man it was meant for, and draws trails only for the rounds that are red on the belt', () => {
  const { world, view } = battle()
  let tracers = 0
  let closeCalls = 0
  for (let i = 0; i < 20 / STEP; i++) {
    stepWorld(world, STEP)
    const shots = world.events.filter((event): event is Extract<GameEvent, { type: 'shot' }> => event.type === 'shot')
    // One at a time, so it is clear which bullet belongs to which shot.
    const spots = shots.map(({ target }) => ({ x: target.x, feet: testMap.lanes[target.lane].groundY + target.across }))
    view!.step(world, STEP)
    const flown = view!.bullets.all().filter(({ age }) => age === 0)
    if (shots.length !== 1) continue
    const [{ soldier, target, hit }] = shots
    if (hit) {
      expect(Math.abs(flown[0].to.x - spots[0].x)).toBeLessThan(6)
      expect(spots[0].feet - flown[0].to.y).toBeGreaterThan(0)
      expect(spots[0].feet - flown[0].to.y).toBeLessThan(target.unit.height)
    }
    if (Math.abs(flown[0].to.x - target.x) < 10 && target.health > 0 && view!.duckingOf(target).sinceJolt < suppressedLook.jolt.apart) closeCalls++
    if (soldier.unit !== machineGunner) {
      expect(flown[0].streak).toBe(soldier.unit.weapon.bullet!.streak)
      continue
    }
    const canvas = testCanvas()
    view!.bullets.draw(canvas.ctx)
    const fired = machineGunner.weapon.magazine - soldier.rounds
    // The first round of a full belt is one, then every third.
    const isTracer = flown[0].streak === machineGunBullet.tracer
    expect(flown[0].streak !== undefined).toBe(isTracer)
    expect(isTracer).toBe((fired - 1) % machineGunBullet.tracer!.every === 0)
    if (isTracer) tracers++
  }
  expect(tracers).toBeGreaterThan(5)
  expect(closeCalls).toBeGreaterThan(5)
})

it('draws the trails after everything else', () => {
  const { world, view } = battle()
  const { tail } = machineGunBullet.tracer!
  let seen = 0
  for (let i = 0; i < 12 / STEP; i++) {
    stepWorld(world, STEP)
    view!.step(world, STEP)
    if (!view!.bullets.all().some(({ streak, age }) => streak === machineGunBullet.tracer && age === 0)) continue
    const canvas = testCanvas()
    view!.draw(canvas.ctx, world)
    const colors = canvas.rects.map(({ color }) => color)
    if (!colors.includes(tail)) continue
    seen++
    const alone = testCanvas()
    view!.bullets.draw(alone.ctx)
    expect(canvas.rects.slice(-alone.rects.length)).toEqual(alone.rects)
  }
  expect(seen).toBeGreaterThan(3)
})

it('never changes how a battle goes', () => {
  const [drawn, plain] = [battle(), battle(false)]
  for (let i = 0; i < 30 / STEP; i++) {
    for (const { world, view } of [drawn, plain]) {
      stepWorld(world, STEP)
      if (view) view.step(world, STEP)
      world.events = []
    }
  }
  const state = ({ world }: ReturnType<typeof battle>) => world.soldiers.map(({ id, x, health, rounds }) => [id, x, health, rounds])
  expect(state(drawn)).toEqual(state(plain))
  expect(drawn.world.random()).toBe(plain.world.random())
})

it('shows the sign of a refused order instead of the usual arrow, never both', () => {
  const world = createWorld(testMap, seeded(3))
  const squad = garrison(world, rifleman, 1, 1)
  const view = createSoldierView()
  for (let i = 0; i < 60; i++) stepWorld(world, STEP)
  const arrowsWith = (taken: readonly (typeof squad)[]) => {
    const canvas = testCanvas()
    drawOrderSigns(canvas.ctx, world, squad, taken)
    return canvas.shapes.length
  }
  expect(arrowsWith([])).toBeGreaterThan(0)
  squad.suppression.holds = true
  world.events = [{ type: 'heldBack', soldier: squad.men[0] }]
  view.step(world, STEP)
  expect(view.stopSigns.all()).toEqual([squad])
  expect(arrowsWith(view.stopSigns.all())).toBe(0)
  const [without, withSign] = [testCanvas(), testCanvas()]
  view.draw(withSign.ctx, world)
  for (let i = 0; i < 180; i++) view.step({ ...world, events: [] }, STEP)
  view.draw(without.ctx, world)
  expect(withSign.rects.some(({ color }) => color === stopSign.color)).toBe(true)
  expect(without.rects.some(({ color }) => color === stopSign.color)).toBe(false)
})

describe('clicking a squad that heavy fire keeps from going', () => {
  /** Riflemen on their wall, with the fire they are under. */
  function kept(level: number) {
    const world = createWorld(testMap, seeded(3))
    const squad = garrison(world, rifleman, 1, 1)
    const view = createSoldierView()
    const step = () => {
      stepWorld(world, STEP)
      view.step(world, STEP)
    }
    Object.assign(squad.suppression, { level, quiet: 0 })
    step()
    const click = () => {
      const [man] = squad.men
      const clicked = squadToSend(world, 1, man.x, testMap.lanes[1].groundY + man.across - 10)
      if (clicked) orderAdvance(world, clicked)
      step()
      return clicked
    }
    return { world, squad, view, step, click }
  }

  it('shows the same sign, and the squad stays', () => {
    const { squad, view, step, click } = kept(1)
    expect(view.stopSigns.all()).toEqual([])
    expect(click()).toBe(squad)
    expect(view.stopSigns.all()).toEqual([squad])
    expect(squad).toMatchObject({ ordered: false, settled: true })
    expect(squad.wall).toBeDefined()
    // Clicking again does not pile them up.
    click()
    expect(view.stopSigns.all()).toEqual([squad])
    for (let i = 0; i < (stopSign.lasts + 0.1) / STEP; i++) step()
    expect(view.stopSigns.all()).toEqual([])
  })

  it.each([false, true])('answers in the open too, already on its way: %s', (ordered) => {
    const world = createWorld(withoutWalls(testMap), seeded(3))
    const squad = addSquad(world, rifleman, 1, 1)
    squad.men.forEach((man, i) => (man.x = 300 - i * 14))
    const view = createSoldierView()
    const step = () => {
      stepWorld(world, STEP)
      view.step(world, STEP)
    }
    step()
    squad.ordered = ordered
    const click = () => {
      const [man] = squad.men
      const clicked = squadToSend(world, 1, man.x, testMap.lanes[1].groundY + man.across - 10)
      if (clicked) orderAdvance(world, clicked)
      step()
      return clicked
    }
    // Still going: a click does nothing.
    if (ordered) expect(click()).toBeUndefined()
    for (let i = 0; i < 1.5 / STEP; i++) {
      Object.assign(squad.suppression, { level: 1, quiet: 0 })
      step()
    }
    expect(squad).toMatchObject({ ordered, halted: true })
    expect(view.stopSigns.all()).toEqual([])
    expect(click()).toBe(squad)
    expect(view.stopSigns.all()).toEqual([squad])
    expect(squad.ordered).toBe(ordered)
    // It ends early once the fire lets the squad go.
    squad.suppression.level = 0
    step()
    step()
    expect(view.stopSigns.all()).toEqual([])
  })

  it('answers just short of the wall it is about to take too', () => {
    const world = createWorld({ ...testMap, enemyHolds: [] }, seeded(3))
    const squad = addSquad(world, rifleman, 1, 1)
    while (!squad.wall) stepWorld(world, STEP)
    for (let i = 0; i < 1 / STEP; i++) {
      Object.assign(squad.suppression, { level: 1, quiet: 0 })
      stepWorld(world, STEP)
    }
    expect(squad).toMatchObject({ settled: false, halted: true, ordered: false })
    const [man] = squad.men
    expect(squadToSend(world, 1, man.x, testMap.lanes[1].groundY + man.across - 10)).toBe(squad)
    expect(orderAdvance(world, squad)).toBe(false)
    expect(world.events.at(-1)).toEqual({ type: 'heldBack', soldier: man })
  })

  it('shows none if the squad goes, or if it would not go without the fire either', () => {
    const calm = kept(0)
    expect(calm.click()).toBe(calm.squad)
    expect(calm.squad.ordered).toBe(true)
    expect(calm.view.stopSigns.all()).toEqual([])
    const facing = kept(1)
    const enemy = addSquad(facing.world, rifleman, 1, -1)
    facing.squad.faced.add(enemy)
    expect(facing.click()).toBeUndefined()
    expect(orderAdvance(facing.world, facing.squad)).toBe(false)
    facing.step()
    expect(facing.view.stopSigns.all()).toEqual([])
  })

  it('shows no arrow under the mouse, and a squad that can go wins over a nearer one that cannot', () => {
    const { world, squad } = kept(1)
    expect(signStrength(world, squad, true)).toBe(0)
    const [first] = squad.men
    const free = addSquad(world, rifleman, 1, 1)
    Object.assign(free, { entering: false, halted: true })
    free.men.forEach((man, i) => (man.x = first.x - 6 - i * 14))
    expect(squadAt(world, 1, first.x)).toBe(free)
    Object.assign(free.suppression, { holds: true })
    expect(squadAt(world, 1, first.x)).toBe(squad)
  })
})
