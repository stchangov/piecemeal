import { describe, expect, it } from 'vitest'
import { blastLook, blownLook, throwLook } from '../data/blast.ts'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, rifleman } from '../data/ww2/units.ts'
import { STEP } from '../game/clock.ts'
import type { Grenade } from '../game/grenades.ts'
import { garrison, seeded } from '../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type Direction } from '../game/world.ts'
import { blastLayers, isOver, looseAt, rowAt, shakeOf, type Blast } from './blasts.ts'
import { tossesFor } from './blown.ts'
import { createGrenades, flightAt } from './grenades.ts'
import { createSoldierView } from './soldiers.ts'
import { keyed, throwingArm } from './throwing.ts'

const map = { ...testMap, enemyHolds: [] }
const real = assaultTrooper.grenade!
const { cover } = map

/** A squad throws at a wall whose men never fight back. Calls after every step until the time is up. */
function attack(direction: Direction, seconds: number, each: (seen: { view: ReturnType<typeof createSoldierView>; world: ReturnType<typeof createWorld> }) => void) {
  const world = createWorld(map, seeded(3), squadRules)
  const calm = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
  const defenders = garrison(world, calm, 0, -direction as Direction)
  const men = [...defenders.men]
  const weapon = { ...assaultTrooper.weapon, hitChance: 0, marching: undefined }
  const aim = { ...real.aim, scatter: { along: 0, across: 0 }, wild: { ...real.aim.wild, along: 0 }, short: { ...real.aim.short, chance: 0 } }
  const squad = addSquad(world, { ...assaultTrooper, weapon, grenade: { ...real, aim } }, 0, direction)
  Object.assign(squad, { entering: false, ordered: true })
  squad.men.forEach((man, i) => (man.x = defenders.wall!.x - direction * (160 + i * squadRules.gap)))
  const view = createSoldierView()
  for (let time = 0; time < seconds; time += STEP) {
    stepWorld(world, STEP)
    view.step(world, STEP)
    each({ view, world })
  }
  return { view, world, men, wall: defenders.wall! }
}

describe('the throwing arm', () => {
  const rest = { x: -2, y: -66 }
  const arms = rifleman.weapon.hold.move
  const at = (time: number) => throwingArm(time, throwLook.shoulder, rest, arms, 1)

  it('starts and ends where that hand holds the weapon', () => {
    const [first, last] = [at(0).points, at(1).points]
    first.forEach((point, i) => {
      expect(last[i].x).toBeCloseTo(point.x)
      expect(last[i].y).toBeCloseTo(point.y)
    })
  })

  it('is behind him as he winds up, and over his head and ahead as he lets go', () => {
    expect(at(0.45).grenade.x).toBeLessThan(throwLook.shoulder.x - 30)
    expect(at(real.release).grenade.y).toBeLessThan(throwLook.shoulder.y - 20)
    expect(at(real.release).grenade.x).toBeGreaterThan(throwLook.shoulder.x)
  })

  it('goes smoothly through its values', () => {
    const keys = [[0, 1], [1, 3], [3, 2]] as const
    for (const [time, value] of keys) expect(keyed(time, keys)).toBeCloseTo(value)
    expect(keyed(-1, keys)).toBe(1)
    expect(keyed(9, keys)).toBe(2)
  })
})

describe.each([1, -1] as const)('a grenade in the air, thrown %i', (direction) => {
  const grenade = { direction, from: { x: 300, across: -10 }, to: { x: 300 + 120 * direction, across: 12 }, flight: 1, bang: 1.8 } as Grenade
  const one = { grenade, hand: { x: 304, y: 250 } }

  it('leaves his hand and ends lying where the rules have it', () => {
    const start = flightAt(one, 290, 0)
    expect(start.x).toBe(304)
    expect(start.ground - start.up).toBeCloseTo(250)
    const end = flightAt(one, 290, 1.7)
    expect(end.x).toBeCloseTo(grenade.to.x)
    expect(end.ground).toBeCloseTo(302)
    expect(Math.abs(Math.sin(end.angle))).toBeCloseTo(1)
  })

  it('never jumps', () => {
    let last = flightAt(one, 290, 0)
    for (let time = STEP; time < 1.8; time += STEP) {
      const now = flightAt(one, 290, time)
      expect(Math.hypot(now.x - last.x, now.up - last.up)).toBeLessThan(5)
      last = now
    }
  })
})

describe('a blast', () => {
  const blast = (age: number, wall?: Blast['wall']): Blast => ({ x: 400, y: 300, lane: 0, groundY: 290, way: 1, size: 1, wall, age, key: 1 })

  it('tears the bags closest to it, also at both ends of the wall', () => {
    const rows = [-22, 0, 24].map((across) => rowAt(cover, across))
    expect(rows[0]).toBeLessThan(rows[1])
    expect(rows[1]).toBeLessThan(rows[2])
    for (const row of [0, 1, rows[1], rows[2]]) expect(() => blastLayers(blast(0.5, { x: 390, torn: true, row }), cover)).not.toThrow()
  })

  it('tears nothing in the open', () => {
    expect(blastLayers(blast(10, { x: 390, torn: true, row: 3 }), cover).length).toBeGreaterThan(1)
    expect(blastLayers(blast(10), cover)).toHaveLength(1)
  })

  it('stops shaking the picture, and is gone in the end', () => {
    expect(Math.abs(shakeOf([blast(0.02)]).y)).toBeGreaterThan(0)
    expect(shakeOf([blast(blastLook.shake.time + 0.01)])).toEqual({ x: 0, y: 0 })
    expect(shakeOf([])).toEqual({ x: 0, y: 0 })
    expect(isOver(blast(blastLook.stays + blastLook.fade))).toBe(true)
  })

  it('never shakes the picture more for two at once', () => {
    for (let age = 0; age < 0.2; age += STEP) {
      const { x, y } = shakeOf([blast(age), blast(age), blast(age + 0.05)])
      expect({ x, y }).toEqual(shakeOf([blast(age)]))
      expect(Math.max(Math.abs(x), Math.abs(y))).toBeLessThanOrEqual(blastLook.shake.by)
    }
  })

  it('looks as big as the grenade reaches, and flies away from a wall next to it', () => {
    const view = createGrenades()
    const world = createWorld(map, seeded(1), squadRules)
    const [wall] = map.lanes[0].walls
    const at = (x: number, direction: Direction) => view.goOff(world, { def: real, lane: 0, direction, to: { x, across: 0 } } as Grenade)
    at(wall + 16, 1)
    at(wall - 20, 1)
    at(wall - 200, -1)
    at(wall + blastLook.tearsWithin + 5, 1)
    const [behind, short, open, far] = view.blasts()
    expect(behind).toMatchObject({ way: 1, size: real.reach / blastLook.reach, wall: { x: wall, torn: true } })
    expect(short).toMatchObject({ way: -1, wall: { torn: true } })
    expect(open).toMatchObject({ way: -1, wall: undefined })
    expect(far).toMatchObject({ way: 1, wall: { torn: false } })
  })

  it('leaves loose pieces lying at their height', () => {
    expect(looseAt(5, 0, -10, 30, -100, -2, 3, 500).y).toBeCloseTo(-2)
  })
})

describe.each([1, -1] as const)('men near a blast, attacked from %i', (direction) => {
  it('throws the closest dead man out of his boots, and only him', () => {
    const { view } = attack(direction, 5, () => {})
    const kinds = view.bodies().map(({ death }) => death.blown)
    expect(kinds.length).toBeGreaterThan(0)
    expect(kinds.filter((kind) => kind === 'boots')).toHaveLength(1)
    const thrown = view.bodies().find(({ death }) => death.blown === 'boots')!
    const { limbs } = view.bodyPose(thrown)
    // Away from the blast: back, for the way he faced.
    expect(limbs!.x).toBeLessThan(-100)
  })

  it('takes his weapon away once, as he drops it', () => {
    const { view } = attack(direction, 5, () => {})
    const thrown = view.bodies().find(({ death }) => death.blown === 'boots')!
    expect(thrown.droppedWeapon).toBe(true)
  })

  it('dazes the others for a while, and then they stand as before', () => {
    let dazed = 0
    const { men, view, world } = attack(direction, 9, ({ view, world }) => {
      for (const man of world.soldiers) if (man.shaken > 1 && man.direction !== direction && view.poseOf(man).low.neck > 2) dazed++
    })
    const alive = men.filter((man) => world.soldiers.includes(man))
    if (alive.length) expect(dazed).toBeGreaterThan(0)
    for (const man of alive) expect(view.poseOf(man).limbs).toBeUndefined()
  })
})

describe('men thrown away from a blast', () => {
  const { tossed } = blownLook
  const man = (ahead: number, across: number, hasRoom = true) => ({ ahead, across, from: across, hasRoom })

  it('go away from it', () => {
    const [ahead, behind] = tossesFor([man(20, 9), man(-19, -10)])
    expect(ahead).toMatchObject({ ahead: expect.any(Number) })
    expect([Math.sign(ahead.ahead), Math.sign(ahead.down)]).toEqual([1, 1])
    expect([Math.sign(behind.ahead), Math.sign(behind.down)]).toEqual([-1, -1])
  })

  it('all go a different way', () => {
    const ways = tossesFor([man(10, 5), man(11, 6), man(12, 7), man(13, 8)]).map(({ ahead, down }) => `${Math.sign(ahead)},${Math.sign(down)}`)
    expect(new Set(ways).size).toBe(4)
  })

  it('never go over the wall in front of them, or out of their lane', () => {
    for (const { ahead, down } of tossesFor([man(3, 27, false), man(8, 20, false), man(1, -27, false)])) {
      expect(ahead).toBeLessThan(0)
      expect(Math.abs(down)).toBeLessThanOrEqual(tossed.side)
    }
    const [one, other] = map.lanes
    for (const across of [-27, -15, 0, 15, 27]) {
      for (const { down } of tossesFor([man(3, across), man(-8, across), man(5, across), man(-2, across)])) {
        expect(Math.abs(across + down)).toBeLessThanOrEqual((other.groundY - one.groundY) / 2)
      }
    }
  })
})

describe('a throw he gives up', () => {
  it('takes his arm back the way it came, without a jump', () => {
    const world = createWorld(map, seeded(3), squadRules)
    const defenders = garrison(world, rifleman, 0, -1)
    const squad = addSquad(world, { ...assaultTrooper, weapon: { ...assaultTrooper.weapon, marching: undefined } }, 0, 1)
    Object.assign(squad, { entering: false, ordered: true })
    squad.men.forEach((man, i) => (man.x = defenders.wall!.x - 160 - i * squadRules.gap))
    const view = createSoldierView()
    const step = () => (stepWorld(world, STEP), view.step(world, STEP))
    for (let i = 0; i < 600 && (squad.throwing?.time ?? 0) < 0.5; i++) step()
    const { man } = squad.throwing!
    let last = view.poseOf(man).throwing!
    for (const one of defenders.men) one.health = 0
    for (let i = 0; i < 60; i++) {
      step()
      const now = view.poseOf(man).throwing ?? 0
      expect(Math.abs(now - last)).toBeLessThan(0.05)
      last = now
    }
    expect(view.poseOf(man).throwing).toBeUndefined()
    expect(squad.untilGrenade).toBe(0)
  })
})

it('keeps nothing of a thrower who died before it went off', () => {
  let looks = 0
  const { view } = attack(1, 6, ({ view, world }) => {
    const [grenade] = world.grenades
    if (grenade) grenade.thrower.health = 0
    looks = view.looks() - world.soldiers.length
  })
  expect(view.grenades.blasts()).toHaveLength(1)
  expect(looks).toBe(0)
})

it('lets a man with two grenades near him drop his weapon only once', () => {
  let shown = 0
  let second = false
  attack(1, 5, ({ view, world }) => {
    const [seen] = world.grenades.filter(({ seenBy }) => seenBy)
    if (!second && seen && seen.time - seen.flight > 0.5) {
      second = true
      // The other one goes off next to him, too weak to kill him.
      world.grenades.push({ ...seen, def: { ...seen.def, damage: 0 }, seenBy: undefined, time: 1, flight: 0.5, bang: 1 })
      return
    }
    const [man] = world.soldiers.filter((one) => world.grenades.some(({ seenBy }) => seenBy === one))
    if (second && man) {
      shown++
      expect(view.poseOf(man).hideWeapon).toBe(true)
      expect(view.droppedGuns()).toBe(1)
    }
  })
  expect(shown).toBeGreaterThan(3)
})
