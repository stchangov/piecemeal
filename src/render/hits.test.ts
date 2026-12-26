import { describe, expect, it, vi } from 'vitest'
import { hitDebris, hitForces, hitZones, type HitZone } from '../data/hits.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, enemyRifleman, machineGunner, rifleman } from '../data/ww2/units.ts'
import { addSquad, createWorld } from '../game/world.ts'
import { locate, STANDING } from './figure.ts'
import { createHitDebris, flightAt } from './hitDebris.ts'
import { noWounds, placeOfHit, stepWounds, struckNow, wound, type Wounds } from './hits.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

const STEP = 1 / 60
const { figure } = rifleman

/** What a man shows some seconds after his hits. */
function after(wounds: Wounds, seconds: number) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) stepWounds(wounds, STEP)
  return struckNow(wounds, 0)
}

function hitBy(zone: HitZone, force: 'single' | 'burst' | 'kill', times = 1): Wounds {
  const wounds = noWounds()
  for (let i = 0; i < times; i++) wound(wounds, figure, zone, force)
  return wounds
}

describe('what a round does to a man', () => {
  it('tips him back from a round in the shoulder and forward from one in the belly', () => {
    expect(struckNow(hitBy('shoulder', 'single'), 0)!.tip).toBeLessThan(-0.2)
    expect(struckNow(hitBy('belly', 'single'), 0)!.tip).toBeGreaterThan(0.2)
  })

  it('takes a half step back and puts him exactly where he was within a second', () => {
    const wounds = hitBy('chest', 'single')
    expect(after(wounds, 0.3)!.stepFar).toBe(1)
    expect(after(wounds, 0.8)).toBeUndefined()
  })

  it('moves him less for one of many rounds than for a strong one, without a step', () => {
    const [strong, quick] = [hitBy('chest', 'single'), hitBy('chest', 'burst')].map((wounds) => struckNow(wounds, 0)!)
    expect(Math.abs(quick.tip)).toBeLessThan(Math.abs(strong.tip) / 2)
    expect(after(hitBy('chest', 'burst'), 0.2)!.stepFar).toBe(0)
  })

  it('never bends him further than the most, however many rounds hit him', () => {
    const { tip, nod, back } = after(hitBy('shoulder', 'single', 12), 0.07)!
    expect(tip).toBeGreaterThanOrEqual(-0.55)
    expect(Math.abs(nod)).toBeLessThanOrEqual(0.6)
    expect(back).toBeLessThanOrEqual(24)
  })

  it('takes blocks for good, more from the back, and never more than there are', () => {
    const wounds = hitBy('chest', 'single')
    const { back, front } = hitForces.single.bite
    expect(wounds.missing.size).toBe(back + front)
    after(wounds, 2)
    expect(wounds.missing.size).toBe(back + front)
    expect(hitBy('chest', 'single', 30).missing.size).toBeLessThan(20)
  })

  it('leaves a turned helmet turned, and a second round takes it off', () => {
    const wounds = noWounds()
    expect(wound(wounds, figure, 'head', 'burst')).toBe(false)
    expect(after(wounds, 2)!.hat).toBeCloseTo(hitZones.head.answer.hat! / 2)
    expect(wound(wounds, figure, 'head', 'burst')).toBe(true)
    expect(wound(wounds, figure, 'head', 'burst')).toBe(false)
    expect(wounds.bare).toBe(true)
  })

  it('takes no half step at a wall', () => {
    const wounds = noWounds()
    wound(wounds, figure, 'chest', 'single', true)
    expect(after(wounds, 0.3)!.stepFar).toBe(0)
  })

  it('never lands on the legs of a man who kneels, stands at a wall or lies down', () => {
    for (const how of ['low', 'lying'] as const) for (let i = 0; i < 20; i++) expect(placeOfHit(how, () => i / 20)).not.toBe('leg')
  })
})

describe('what flies out of him', () => {
  it('comes to rest flat on the ground', () => {
    const { y, turn } = flightAt(4, { x: -40, y: -80, vx: -280, vy: -200, w: 36, h: 15, spin: -9, floor: 3 })
    expect(y).toBeCloseTo(3 - 7.5)
    expect(Math.abs(Math.sin(turn))).toBeCloseTo(0)
  })

  it('goes away after a few seconds, and there are never more hits than the limit', () => {
    const debris = createHitDebris(5)
    const hit = { force: 'kill', onHead: false, x: 0, groundY: 0, direction: 1, scale: 1, at: { x: 0, y: -80 }, colors: { cloth: '#112233', gear: '#445566', skin: '#778899' } } as const
    for (let i = 0; i < 9; i++) debris.add(hit)
    expect(debris.count()).toBe(5)
    debris.step(hitDebris.stay + hitDebris.fade)
    expect(debris.layers()).toHaveLength(0)
  })
})

describe('in the game', () => {
  const men = [['rifleman', rifleman], ['assault trooper', assaultTrooper], ['gunner', machineGunner]] as const

  it.each(men)('a %s who is hit is drawn hurt, but really stays where he is', (_, unit) => {
    const world = createWorld(testMap, () => 0.5)
    const [man] = addSquad(world, unit, 0, 1).men
    man.x = 300
    const view = createSoldierView()
    view.step(world, STEP)
    const drawn = () => {
      const { ctx, rects } = testCanvas()
      view.draw(ctx, world)
      return rects.length
    }
    const [x, health, calm] = [man.x, man.health, drawn()]
    world.events.push({ type: 'hit', soldier: man, fatal: false })
    view.step(world, STEP)
    expect(drawn()).toBeGreaterThan(calm)
    expect([man.x, man.health]).toEqual([x, health])
  })

  it.each([1, -1] as const)('throws pieces away from the shooter when he faces %i', (direction) => {
    const world = createWorld(testMap, () => 0.5)
    const [man] = addSquad(world, rifleman, 0, direction).men
    man.x = 300
    const view = createSoldierView()
    view.step(world, STEP)
    const cloth = figure.parts.find(({ kind }) => kind === 'body')!.color
    const pieces = () => {
      const { ctx, rects } = testCanvas()
      view.draw(ctx, world)
      // Away from his own body.
      return rects.filter(({ color, x }) => color === cloth && (man.x - x) * direction > 14 && (man.x - x) * direction < 60).length
    }
    expect(pieces()).toBe(0)
    world.events.push({ type: 'hit', soldier: man, fatal: false })
    for (let i = 0; i < 20; i++) view.step(world, STEP)
    expect(pieces()).toBeGreaterThan(0)
  })

  it.each([[true, 'head'], [false, 'body']] as const)('ends the trail of the round that kills him where it hits him, headshot %s', (headshot, where) => {
    const world = createWorld(testMap, () => 0.5)
    const [man] = addSquad(world, rifleman, 0, 1).men
    const [foe] = addSquad(world, enemyRifleman, 0, -1).men
    for (const by of [0, 0.4, 0.99]) {
      vi.spyOn(Math, 'random').mockReturnValue(by)
      const view = createSoldierView()
      view.step(world, STEP)
      world.events.push({ type: 'shot', soldier: foe, target: man, hit: true }, { type: 'hit', soldier: man, fatal: true }, { type: 'died', soldier: man, headshot })
      view.step(world, STEP)
      const high = testMap.lanes[0].groundY + man.across - view.bullets.all()[0].to.y
      expect(high > 27).toBe(where === 'head')
      const { struck } = view.bodyPose(view.bodies()[0])
      expect(struck!.hot === hitZones.head.y).toBe(where === 'head')
    }
    vi.restoreAllMocks()
  })

  it('shows the hit leg of a man who works the machine gun', () => {
    const world = createWorld(testMap, () => 0.5)
    const [man] = addSquad(world, machineGunner, 0, 1).men
    const view = createSoldierView()
    view.step(world, STEP)
    const lines = () => {
      const { ctx, lines: drawn } = testCanvas()
      view.draw(ctx, world)
      return drawn.length
    }
    const whole = lines()
    vi.spyOn(Math, 'random').mockReturnValue(0.55)
    world.events.push({ type: 'hit', soldier: man, fatal: false })
    view.step(world, STEP)
    vi.restoreAllMocks()
    // The leg is drawn in three pieces instead of one.
    expect(lines()).toBe(whole + 2)
  })

  it('keeps his boots on the ground while a round pushes his hips back', () => {
    const place = { x: 0, groundY: 0, direction: 1 } as const
    const unit = { ...rifleman, height: figure.height }
    const boot = figure.parts.filter(({ kind }) => kind === 'boot')
    const wounds = hitBy('leg', 'single')
    for (let i = 0; i < 60; i++) {
      const pose = { ...STANDING, struck: after(wounds, STEP) }
      for (const part of boot) for (const x of [part.x, part.x + part.w]) expect(locate(unit, place, pose, part, x, part.y + part.h).y).toBeLessThan(3)
    }
  })
})
