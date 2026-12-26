import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef, WeaponDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { assaultTrooper, machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { canFire } from './crew.ts'
import { isInPlace } from './line.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { fakeMap, fakeRules, garrison, seeded, withoutWalls } from './testMap.ts'
import { aimUnderFire, isDucked, press } from './suppression.ts'
import { coverShare } from './walls.ts'
import { addSquad, createWorld, exposure, stepWorld, takeEvents, type Direction, type Squad, type World } from './world.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 330 }, enemy: { enter: 350, stop: 70 } }
const walled: MapDef = { ...map, lanes: map.lanes.map((lane) => ({ ...lane, walls: [150, 250] })) }
const armed = (size: number, weapon: Partial<WeaponDef> = {}): UnitDef =>
  ({ ...testUnit, squadSize: size, health: 1e6, weapon: { ...testUnit.weapon, hitChance: 0, ...weapon } })
/** Fires nothing by itself, so the tests decide when a round falls. */
const gun: UnitDef = { ...armed(1, { range: -100, suppresses: { rounds: 4, area: 10, tooClose: 30, sideShare: 0.5 } }), walkSpeed: 0, jogSpeed: 0 }

const newWorld = (on = map) => createWorld(on, () => 0.5, fakeRules)

function place(world: World, unit: UnitDef, direction: Direction, x: number, lane = 0): Squad {
  const squad = addSquad(world, unit, lane, direction)
  squad.entering = false
  squad.men.forEach((man, rank) => (man.x = x - direction * fakeRules.gap * rank))
  return squad
}

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

const fire = (world: World, from: Squad, at: Squad, rounds: number) => {
  for (let i = 0; i < rounds; i++) press(world, [{ shooter: from.men[0], target: at.men[0] }])
}

/** A gun on the right and a squad walking toward it, far off. */
function under(size = 3) {
  const world = newWorld()
  return { world, squad: place(world, armed(size), 1, 120), from: place(world, gun, -1, 300) }
}

describe('how heavy fire adds up', () => {
  it('takes enough rounds, whether they hit or not', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 3)
    stepWorld(world, STEP)
    expect(squad.suppression.ducks).toBe(false)
    fire(world, from, squad, 1)
    stepWorld(world, STEP)
    expect(squad.suppression.ducks).toBe(true)
  })

  it('takes more rounds from a neighboring lane', () => {
    const { world, squad } = under()
    const beside = place(world, gun, -1, 300, 1)
    fire(world, beside, squad, 7)
    stepWorld(world, STEP)
    expect(squad.suppression.ducks).toBe(false)
    fire(world, beside, squad, 1)
    stepWorld(world, STEP)
    expect(squad.suppression.ducks).toBe(true)
  })

  it('hits every squad in that lane with a man close to the target, and nobody else', () => {
    const { world, squad, from } = under(1)
    // Only its front man is close enough.
    const near = place(world, armed(2), 1, 112)
    const far = place(world, armed(1), 1, 102)
    const beside = place(world, armed(1), 1, 120, 1)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect([squad, near, far, beside, from].map(({ suppression }) => suppression.ducks)).toEqual([true, true, false, false, false])
  })

  it('does not work on a squad with a man too close to the gun', () => {
    const { world, from } = under()
    const close = place(world, armed(2), 1, 275)
    fire(world, from, close, 10)
    stepWorld(world, STEP)
    expect(close.suppression.ducks).toBe(false)
  })

  it('only comes from weapons that suppress, and not before a squad is on the map', () => {
    const { world, squad, from } = under()
    fire(world, place(world, armed(1), -1, 290), squad, 20)
    const entering = addSquad(world, armed(1), 1, 1)
    fire(world, from, entering, 20)
    expect([squad.suppression.level, entering.suppression.level]).toEqual([0, 0])
  })

  it('eases smoothly as soon as the fire pauses, but not between two rounds of a burst', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 2)
    expect(squad.suppression.level).toBe(0.5)
    run(world, 0.14)
    expect(squad.suppression.level).toBe(0.5)
    let last = 0.5
    run(world, 0.3, () => {
      expect(last - squad.suppression.level).toBeLessThan(0.02)
      last = squad.suppression.level
    })
    expect(last).toBeCloseTo(0.2, 1)
    // It builds up again from there.
    fire(world, from, squad, 1)
    expect(squad.suppression.level).toBeCloseTo(last + 0.25)
    run(world, 1)
    expect(squad.suppression.level).toBe(0)
  })
})

describe('a squad under heavy fire', () => {
  it('ducks on its way, and gets up once it has eased enough', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 3)
    stepWorld(world, STEP)
    expect(isDucked(squad.men[0])).toBe(false)
    fire(world, from, squad, 1)
    stepWorld(world, STEP)
    expect(isDucked(squad.men[0])).toBe(true)
    // Between the two numbers it stays as it was, so it does not flicker.
    squad.suppression.level = 0.5
    stepWorld(world, STEP)
    expect(isDucked(squad.men[0])).toBe(true)
    squad.suppression.level = fakeRules.suppressed.upAt
    stepWorld(world, STEP)
    expect(isDucked(squad.men[0])).toBe(false)
    squad.suppression.level = 0.5
    stepWorld(world, STEP)
    expect(isDucked(squad.men[0])).toBe(false)
  })

  it('never counts as ducked behind its wall', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(3), 0, 1)
    fire(world, place(world, gun, -1, 300), squad, 4)
    stepWorld(world, STEP)
    expect(squad.suppression.ducks).toBe(true)
    expect(isDucked(squad.men[0])).toBe(false)
  })

  it.each([['in the open', false], ['behind a wall', true]])('shoots and reloads as fast as ever, only less accurately: %s', (_, covered) => {
    const count = [0, 1].map((level) => {
      const world = createWorld(covered ? walled : map, seeded(9), fakeRules)
      const unit = armed(1, { hitChance: 0.8, magazine: 5, firstMagazine: 5, reloadTime: 1 })
      const squad = covered ? garrison(world, unit, 0, 1) : place(world, unit, 1, 140)
      place(world, { ...armed(1), health: 1e9, walkSpeed: 0, jogSpeed: 0 }, -1, squad.men[0].x + 22)
      let [shots, hits] = [0, 0]
      run(world, 900, () => {
        Object.assign(squad.suppression, { level, quiet: 0 })
        for (const { type, soldier } of takeEvents(world)) {
          if (type === 'shot' && soldier.squad === squad) shots++
          if (type === 'hit' && soldier.squad !== squad) hits++
        }
      })
      return { shots, share: hits / shots }
    })
    expect(count[0].shots).toBeGreaterThan(300)
    expect(Math.abs(count[1].shots - count[0].shots)).toBeLessThan(5)
    expect(count[1].share / count[0].share).toBeCloseTo(fakeRules.suppressed.aim, 0)
    expect(Math.abs(count[1].share / count[0].share - fakeRules.suppressed.aim)).toBeLessThan(0.08)
  })

  it('aims better and better as it eases', () => {
    const { world, squad } = under()
    const aimAt = (level: number) => {
      squad.suppression.level = level
      return aimUnderFire(world, squad.men[0])
    }
    expect([0, 0.5, 1].map(aimAt)).toEqual([1, 0.75, 0.5])
  })

  it('makes them harder to hit from far away in front only', () => {
    const { world, squad, from } = under()
    const share = (enemy: Squad) => coverShare(world, enemy.men[0], squad.men[0])
    const [close, beside] = [place(world, gun, -1, 135), place(world, gun, -1, 300, 1)]
    expect(share(from)).toBe(1)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect([from, close, beside].map(share)).toEqual([0.75, 1, 1])
    // Half as much is half the difference.
    squad.suppression.level = 0.5
    expect(share(from)).toBe(0.875)
  })

  it('comes on top of cover', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(5), 0, 1)
    const from = place(world, gun, -1, 300)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect(coverShare(world, from.men[0], squad.men[0])).toBe(0.5 * 0.25)
  })

  it('can be sent off its wall, and does not get it back', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(3), 0, 1)
    const from = place(world, gun, -1, 330)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect(canOrder(world, squad)).toBe(true)
    expect(orderAdvance(world, squad)).toBe(true)
    run(world, 2, () => {
      fire(world, from, squad, 4)
      expect(squad).toMatchObject({ ordered: true, wall: undefined })
    })
    expect(world.walls[0].holder).toBeUndefined()
    expect(squad.men.every(({ x }) => x > 150)).toBe(true)
  })

  it('closes up behind a wall as usual', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(5), 0, 1)
    squad.men[0].health = 0
    run(world, 2, () => Object.assign(squad.suppression, { level: 1, quiet: 0 }))
    expect(squad.men.some(({ across }) => across === 0)).toBe(true)
  })
})

describe.each([1, -1] as const)('on the real map, a squad on its way is never stopped by heavy fire, going %i', (direction) => {
  const tough: UnitDef = { ...rifleman, health: 1e9, weapon: { ...rifleman.weapon, headshotChance: 0 } }
  const dummy: UnitDef = { ...tough, walkSpeed: 0, jogSpeed: 0, weapon: { ...tough.weapon, range: -100 } }
  const hold = ({ suppression }: Squad) => Object.assign(suppression, { level: 1, quiet: 0 })
  /** Where its front man is after every step, with and without the fire. */
  const paths = (unit: UnitDef, seconds: number, start: (world: World) => Squad) => [true, false].map((underFire) => {
    const world = createWorld({ ...testMap, enemyHolds: [] }, seeded(3), squadRules)
    const squad = start(world)
    const path: number[] = []
    let ducked = 0
    run(world, seconds, () => {
      if (underFire) hold(squad)
      if (isDucked(squad.men[0])) ducked++
      path.push(squad.men[0].x)
    })
    expect(squad.men[0].unit).toBe(unit)
    return { path, ducked, squad }
  })
  const same = (unit: UnitDef, seconds: number, start: (world: World) => Squad) => {
    const [under, without] = paths(unit, seconds, start)
    expect(under.ducked).toBeGreaterThan(30)
    expect(without.ducked).toBe(0)
    expect(under.path).toEqual(without.path)
    return under.squad
  }

  it('on its way in to a free wall', () => {
    const squad = same(tough, 20, (world) => addSquad(world, tough, 0, direction))
    expect(squad).toMatchObject({ settled: true })
    expect(squad.wall).toBeDefined()
  })

  it('climbing off its wall and on, also as a gun team', () => {
    for (const unit of [tough, { ...machineGunner, health: 1e9 }]) {
      const squad = same(unit, 14, (world) => {
        const sent = garrison(world, unit, 1, direction)
        orderAdvance(world, sent)
        return sent
      })
      expect(squad.wall).toBeDefined()
    }
  })

  it('climbing past friends', () => {
    same(tough, 25, (world) => {
      garrison(world, tough, 0, direction)
      return addSquad(world, tough, 0, direction)
    })
  })

  it('but it still stops to fight an enemy in range', () => {
    const [under, without] = paths(tough, 20, (world) => {
      garrison(world, dummy, 0, -direction as Direction)
      world.walls = world.walls.filter(({ holder, lane }) => lane !== 0 || holder)
      return addSquad(world, tough, 0, direction)
    })
    expect(under.squad.halted).toBe(true)
    expect(without.squad.halted).toBe(true)
    expect(Math.abs(under.path.at(-1)! - without.path.at(-1)!)).toBeLessThan(3)
  })
})

describe('what a weapon does more to men in the open', () => {
  const exposed = { hit: 2, damage: 3, from: 10, close: 20, near: 40, far: 60 }
  /** Men behind a wall with one still on his way to his place, and somebody who fires at them. */
  function scene(away: number, lane = 0) {
    const world = newWorld(walled)
    const squad = garrison(world, armed(3), 0, 1)
    const [covered, late] = squad.men
    late.inLine = false
    const [shooter] = place(world, armed(1, { exposed }), -1, late.x + away, lane).men
    return { shooter, covered, late, squad }
  }

  it('depends on how far away they are, without a jump', () => {
    const at = (away: number) => {
      const { shooter, late } = scene(away)
      return exposure(shooter, late)
    }
    expect([5, 10, 15, 20, 30, 40, 50, 60, 90].map(at)).toEqual([0, 0, 0.5, 1, 1, 1, 0.5, 0, 0])
  })

  it('never counts for a man in his place, also from the next lane or face to face', () => {
    for (const lane of [0, 1]) {
      const { shooter, covered, late, squad } = scene(30, lane)
      squad.faced.add(shooter.squad)
      expect(exposure(shooter, covered)).toBe(0)
      expect(exposure(shooter, late)).toBe(1)
    }
  })

  it('counts for a man climbing over a wall', () => {
    const { shooter, covered, squad } = scene(30)
    Object.assign(squad, { wall: undefined, settled: false })
    expect(exposure(shooter, covered)).toBe(1)
  })

  it('makes rounds hit more often and do more damage', () => {
    const shoot = (more: Partial<WeaponDef>) => {
      const world = createWorld(map, seeded(5), fakeRules)
      const from = place(world, armed(1, { hitChance: 0.4, headshotChance: 0, damageMin: 10, damageMax: 10, magazine: 1e6, range: 100, ...more }), 1, 120)
      const at = place(world, { ...armed(1), health: 1e9, walkSpeed: 0, jogSpeed: 0 }, -1, 150)
      let [shots, hits] = [0, 0]
      run(world, 600, () => {
        for (const event of takeEvents(world)) if (event.type === 'shot' && event.soldier.squad === from) (shots++, (hits += Number(event.hit)))
      })
      return { share: hits / shots, damage: (1e9 - at.men[0].health) / hits }
    }
    const [plain, worse] = [shoot({}), shoot({ exposed })]
    expect(worse.share / plain.share).toBeCloseTo(exposed.hit, 0)
    expect(worse.damage).toBeCloseTo(plain.damage * exposed.damage)
  })
})

describe('a gun team under heavy fire the whole time', () => {
  /** A real team, on its wall or in the open, with an enemy in range who only stands there. */
  function team(where: 'wall' | 'open', level: number) {
    const world = createWorld(where === 'wall' ? testMap : withoutWalls(testMap), seeded(4), squadRules)
    const unit = { ...machineGunner, health: 1e9 }
    const squad = where === 'wall' ? garrison(world, unit, 1, 1) : place(world, unit, 1, 360, 1)
    place(world, { ...rifleman, health: 1e9, walkSpeed: 0, jogSpeed: 0, weapon: { ...rifleman.weapon, range: -100 } }, -1, squad.men[0].x + 120, 1)
    /** Runs on until something is so, and says how long that took. */
    const until = (done: () => boolean) => {
      let time = 0
      for (; !done(); time += STEP) {
        if (time > 60) throw new Error('It never happened')
        Object.assign(squad.suppression, { level, quiet: 0 })
        stepWorld(world, STEP)
      }
      return time
    }
    return { world, squad, until }
  }

  /** How long each part of its work takes. */
  function timesOf(where: 'wall' | 'open', level: number) {
    const { world, squad, until } = team(where, level)
    const [gunner, loader] = squad.men
    const isLoaded = () => squad.crew!.loaded === 1
    const setUp = until(isLoaded)
    const firstShot = until(() => gunner.rounds < 50)
    until(() => gunner.reload !== undefined)
    const reload = until(() => gunner.reload === undefined)
    gunner.health = 0
    const takeOver = until(() => squad.crew!.gunner === loader && canFire(loader))
    if (where === 'wall') expect(isInPlace(world, loader)).toBe(true)
    return { setUp, firstShot, reload, takeOver }
  }

  it.each([['wall', 4], ['open', 4.7]] as const)('sets up, fires, reloads and takes over as fast as ever: %s', (where, setUp) => {
    const [calm, under] = [timesOf(where, 0), timesOf(where, 1)]
    expect(under).toEqual(calm)
    expect(under.setUp).toBeCloseTo(setUp, 0)
    expect(under.firstShot).toBeLessThan(1)
    expect(under.reload).toBeCloseTo(8.5, 1)
    expect(under.takeOver).toBeGreaterThan(1.5)
    expect(under.takeOver).toBeLessThan(2.5)
  })
})

it('has the numbers of the spec, and only the machine gun suppresses', () => {
  expect(machineGunner.weapon.suppresses).toEqual({ rounds: 12, area: 60, tooClose: 100, sideShare: 0.7 })
  expect(rifleman.weapon.suppresses).toBeUndefined()
  // Some rounds always miss, also at the best distance.
  const { exposed, hitChance } = machineGunner.weapon
  expect(exposed).toEqual({ hit: 1.66, damage: 1.4, from: 80, close: 130, near: 200, far: 300 })
  expect(hitChance * exposed!.hit).toBeLessThan(0.75)
  expect([rifleman, assaultTrooper].map(({ weapon }) => weapon.exposed)).toEqual([undefined, undefined])
  expect(squadRules.suppressed).toEqual({ easeAfter: 0.2, easeTime: 4, duckAt: 0.7, upAt: 0.6, aim: 0.3, hit: { covered: 0.75, open: 1 }, far: 150 })
  // It never eases between two rounds of a burst, and always in the pause after one.
  const { interval, burst } = machineGunner.weapon
  expect(squadRules.suppressed.easeAfter).toBeGreaterThan(interval)
  expect(squadRules.suppressed.easeAfter).toBeLessThan(burst!.pauseMin)
})
