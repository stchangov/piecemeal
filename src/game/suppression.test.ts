import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef, WeaponDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { canFire } from './crew.ts'
import { climbing, isInPlace } from './line.ts'
import { canOrder, orderAdvance } from './orders.ts'
import { fakeMap, fakeRules, garrison, seeded, withoutWalls } from './testMap.ts'
import { aimUnderFire, isHeld, press } from './suppression.ts'
import { coverShare } from './walls.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Squad, type World } from './world.ts'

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

describe('getting stopped by heavy fire', () => {
  it('takes enough rounds, whether they hit or not', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 3)
    stepWorld(world, STEP)
    expect(isHeld(squad)).toBe(false)
    fire(world, from, squad, 1)
    stepWorld(world, STEP)
    expect(isHeld(squad)).toBe(true)
  })

  it('takes as many more rounds against men with more nerve', () => {
    const { world, from } = under()
    const steady = place(world, { ...armed(3), nerve: 1.5 }, 1, 120, 1)
    fire(world, place(world, gun, -1, 300, 1), steady, 5)
    stepWorld(world, STEP)
    expect(isHeld(steady)).toBe(false)
    fire(world, from, steady, 2)
    stepWorld(world, STEP)
    expect(isHeld(steady)).toBe(true)
  })

  it('takes more rounds from a neighboring lane', () => {
    const { world, squad } = under()
    const beside = place(world, gun, -1, 300, 1)
    fire(world, beside, squad, 7)
    stepWorld(world, STEP)
    expect(isHeld(squad)).toBe(false)
    fire(world, beside, squad, 1)
    stepWorld(world, STEP)
    expect(isHeld(squad)).toBe(true)
  })

  it('hits every squad in that lane with a man close to the target, and nobody else', () => {
    const { world, squad, from } = under(1)
    // Only its front man is close enough.
    const near = place(world, armed(2), 1, 112)
    const far = place(world, armed(1), 1, 102)
    const beside = place(world, armed(1), 1, 120, 1)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect([squad, near, far, beside, from].map(isHeld)).toEqual([true, true, false, false, false])
  })

  it('does not work on a squad with a man too close to the gun', () => {
    const { world, from } = under()
    const close = place(world, armed(2), 1, 275)
    fire(world, from, close, 10)
    stepWorld(world, STEP)
    expect(isHeld(close)).toBe(false)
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
  it('stops in the open, shoots back, and goes on once it has eased', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    const { x } = squad.men[0]
    run(world, 0.7)
    expect(isHeld(squad)).toBe(true)
    expect(squad.halted).toBe(true)
    fire(world, from, squad, 4)
    run(world, 0.9)
    expect(squad.men[0].x).toBe(x)
    expect(isHeld(squad)).toBe(true)
    run(world, 0.1)
    expect(isHeld(squad)).toBe(false)
    run(world, 1)
    expect(squad.men[0].x).toBeGreaterThan(x)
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

  it('takes no new orders, but keeps the one it has', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(3), 0, 1)
    const from = place(world, gun, -1, 330)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect(canOrder(world, squad)).toBe(false)
    run(world, 1.1)
    expect(orderAdvance(world, squad)).toBe(true)
    run(world, 2)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect(squad).toMatchObject({ ordered: true, halted: true })
    const { x } = squad.men[0]
    run(world, 2)
    expect(squad.men[0].x).toBeGreaterThan(x)
  })

  it('waits until everybody is over a wall', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(3), 0, 1)
    const from = place(world, gun, -1, 330)
    orderAdvance(world, squad)
    while (Math.max(...squad.men.map(({ x }) => x)) < 149) stepWorld(world, STEP)
    let frontWasOver = false
    while (!isHeld(squad)) {
      fire(world, from, squad, 4)
      stepWorld(world, STEP)
      const over = squad.men.filter(({ x }) => x >= 153 - 1e-6).length
      if (over > 0 && over < 3) frontWasOver = true
      if (isHeld(squad)) expect(over).toBe(3)
    }
    expect(frontWasOver).toBe(true)
    // It does not go on any further than that.
    expect(Math.min(...squad.men.map(({ x }) => x))).toBeLessThan(154)
  })

  it('waits until a squad is past the friends it is walking past', () => {
    const { world, squad, from } = under(1)
    const friend = place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, 1, 130)
    friend.halted = true
    // Keeps him fighting where he is.
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 175)
    while (squad.passingTo === undefined) stepWorld(world, STEP)
    let steps = 0
    while (!isHeld(squad)) {
      fire(world, from, squad, 4)
      stepWorld(world, STEP)
      if (++steps > 600) throw new Error('It never got stopped')
    }
    expect(steps).toBeGreaterThan(5)
    expect(squad.men[0].x).toBeGreaterThanOrEqual(friend.men[0].x + fakeRules.gap - 0.5)
  })

  it('takes hold of friends at once while somebody walks past them', () => {
    const { world, squad, from } = under(1)
    const friend = place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, 1, 130)
    friend.halted = true
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 175)
    while (squad.men[0].x < 129) stepWorld(world, STEP)
    fire(world, from, friend, 4)
    stepWorld(world, STEP)
    expect([squad, friend].map(isHeld)).toEqual([false, true])
  })

  it('closes up behind a wall as usual', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(5), 0, 1)
    squad.men[0].health = 0
    run(world, 2, () => Object.assign(squad.suppression, { level: 1, quiet: 0 }))
    expect(squad.men.some(({ across }) => across === 0)).toBe(true)
  })
})

describe('a squad stopped right after it was sent off its wall', () => {
  /** Sent off some time before enough rounds have fallen. */
  function sentOff(unit: UnitDef, seconds: number, before: (world: World, squad: Squad) => void = () => {}) {
    const world = newWorld(walled)
    const squad = garrison(world, unit, 0, 1)
    const from = place(world, gun, -1, 300)
    const [wall] = world.walls
    const spots = new Map(squad.men.map((man) => [man, { place: man.place, x: man.x, across: man.across }]))
    expect(orderAdvance(world, squad)).toBe(true)
    run(world, seconds)
    before(world, squad)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect(isHeld(squad)).toBe(true)
    return { world, squad, from, wall, spots }
  }

  it('gets its wall and its places back, and has to be sent again', () => {
    const { world, squad, from, wall, spots } = sentOff(armed(5), 0)
    expect(squad).toMatchObject({ wall, ordered: false, settled: true })
    expect(squad.leaving).toBeUndefined()
    expect(wall.holder).toBe(squad)
    for (const man of squad.men) {
      expect(man).toMatchObject({ ...spots.get(man), inLine: true, setOff: 0, pace: 1, fallingIn: false })
      expect(coverShare(world, from.men[0], man)).toBe(0.5 * 0.25)
    }
    run(world, 3)
    for (const man of squad.men) expect(man).toMatchObject(spots.get(man)!)
    expect(orderAdvance(world, squad)).toBe(true)
    run(world, 3)
    expect(squad.men.every(({ x }) => x > 150)).toBe(true)
  })

  it('has a man who had only taken a step toward the wall walk back', () => {
    const { world, squad, wall, spots } = sentOff(armed(3), 0.1)
    const [front] = squad.men
    expect(front.x).toBeGreaterThan(spots.get(front)!.x)
    expect(front.inLine).toBe(false)
    run(world, 0.5)
    expect(isHeld(squad)).toBe(true)
    expect(front.x).toBeCloseTo(spots.get(front)!.x)
    expect(front.inLine).toBe(true)
    expect(squad.wall).toBe(wall)
  })

  it('has everybody walk into cover under fire, even if nobody is in his place after a loss', () => {
    const { squad, world, wall } = sentOff(armed(2, { team: { ...machineGunner.weapon.team!, helperBehind: fakeRules.gap } }), 0.2, (on, { men }) => {
      men[0].health = 0
      stepWorld(on, STEP)
    })
    const [helper] = squad.men
    expect(squad.men).toHaveLength(1)
    expect(squad.wall).toBe(wall)
    expect(helper.inLine).toBe(false)
    run(world, 0.8)
    expect(isHeld(squad)).toBe(true)
    expect(helper.inLine).toBe(true)
    expect(helper.x).toBeCloseTo(145)
  })

  it('gives no cover to a man who had not reached his place, until he gets there', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(3), 0, 1)
    const from = place(world, gun, -1, 300)
    const late = squad.men[2]
    const spot = late.x
    Object.assign(late, { x: spot - 8, inLine: false })
    expect(orderAdvance(world, squad)).toBe(true)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect(squad.wall).toBe(world.walls[0])
    expect(squad.men.map(({ inLine }) => inLine)).toEqual([true, true, false])
    expect(coverShare(world, from.men[0], late)).toBe(0.75)
    run(world, 0.8)
    expect(isHeld(squad)).toBe(true)
    expect(late.x).toBeCloseTo(spot)
    squad.suppression.level = 1
    expect(coverShare(world, from.men[0], late)).toBe(0.5 * 0.25)
  })

  it('does not get its wall back while two others fight over it', () => {
    const { squad, wall } = sentOff(armed(1), 0, (world) => {
      world.walls[0].rivals = [place(world, armed(1), 1, 60), place(world, armed(1), -1, 200)]
    })
    expect(wall.holder).toBeUndefined()
    expect(squad.wall).toBeUndefined()
    expect(squad.ordered).toBe(true)
  })

  it('goes on once somebody is climbing', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(3), 0, 1)
    const from = place(world, gun, -1, 330)
    orderAdvance(world, squad)
    while (squad.men[0].x <= 147.1) stepWorld(world, STEP)
    while (!isHeld(squad)) {
      fire(world, from, squad, 4)
      stepWorld(world, STEP)
    }
    expect(squad.ordered).toBe(true)
    expect(squad.wall).toBeUndefined()
    expect(world.walls[0].holder).toBeUndefined()
  })

  it('does not get its wall back if somebody else has it', () => {
    const { squad, wall } = sentOff(armed(1), 0, (world) => {
      world.walls[0].holder = place(world, armed(1), -1, 158)
    })
    expect(wall.holder).not.toBe(squad)
    expect(squad.wall).toBeUndefined()
    expect(squad.ordered).toBe(true)
  })

  it('gets the same places back if its line had a gap at one end', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(5), 0, 1)
    const from = place(world, gun, -1, 300)
    squad.men[3].health = 0
    run(world, 1)
    const places = () => squad.men.map((man) => [man.id, man.place])
    const before = places()
    expect(before.map(([, at]) => at)).toEqual([0, 1, 2, 4])
    orderAdvance(world, squad)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect(squad.wall).toBe(world.walls[0])
    expect(places()).toEqual(before)
  })

  it('closes up if it lost somebody in between', () => {
    const { world, squad } = sentOff(armed(5), 0, (on, { men }) => {
      men[0].health = 0
      stepWorld(on, STEP)
    })
    expect(squad.men.map(({ place: at }) => at).sort()).toEqual([0, 1, 2, 3])
    // Everybody is in cover right away.
    expect(squad.settled).toBe(true)
    expect(squad.men.every(({ inLine }) => inLine)).toBe(true)
    run(world, 4)
    expect(squad.men.every(({ inLine, shift }) => inLine && !shift)).toBe(true)
    expect(squad.men.some(({ across }) => across === 0)).toBe(true)
  })

  it('has to set up its weapon again if it is a gun team', () => {
    const { team } = machineGunner.weapon
    const crewed = armed(2, { team: { ...team!, loadOnWall: { helped: 0.5, alone: 0.5 } } })
    const { world, squad, wall } = sentOff(crewed, 0)
    expect(squad).toMatchObject({ wall })
    expect(squad.crew!.loaded).toBeLessThan(0.05)
    run(world, 0.25)
    expect(isHeld(squad)).toBe(true)
    expect(squad.crew!.loaded).toBeCloseTo(0.5, 1)
    run(world, 0.3)
    expect(squad.crew!.loaded).toBe(1)
  })
})

describe('stopping on the real map', () => {
  const tough: UnitDef = { ...rifleman, health: 1e9, weapon: { ...rifleman.weapon, headshotChance: 0 } }
  const realWorld = () => createWorld(testMap, seeded(3), squadRules)
  /** A squad in a row that starts from a stand. */
  function standing(world: World, unit: UnitDef, lane: number, x: number): Squad {
    const squad = place(world, unit, 1, x, lane)
    squad.men.forEach((man, rank) => Object.assign(man, { x: x - squadRules.gap * rank, speed: 0, jogs: false }))
    return squad
  }
  const hold = ({ suppression }: Squad) => Object.assign(suppression, { level: 1, quiet: 0 })
  const xs = ({ men }: Squad) => men.map(({ x }) => x)

  it('never stops a squad inside friends, also if it is just taking a free wall past them', () => {
    const [, wall] = testMap.lanes[1].walls
    let [taken, stopped] = [0, 0]
    for (let back = 94; back <= 134; back += 8) {
      const world = realWorld()
      const friends = standing(world, tough, 1, wall - back)
      const squad = standing(world, tough, 1, wall - back - 74)
      hold(friends)
      run(world, 15, () => {
        hold(friends)
        if (squad.wall && xs(squad).some((x) => x < Math.max(...xs(friends)))) taken++
        if (squad.passingTo !== undefined || squad.wall) hold(squad)
        if (!isHeld(squad)) return
        expect(squad.passingTo).toBeUndefined()
        stopped++
        const nearest = Math.min(...xs(squad).flatMap((x) => xs(friends).map((other) => Math.abs(x - other))))
        expect(nearest).toBeGreaterThan(squadRules.gap - 1)
      })
    }
    // Else this tries nothing.
    expect(taken).toBeGreaterThan(0)
    expect(stopped).toBeGreaterThan(0)
  })

  it('gives a squad its wall back if its last men were still jogging in when it was sent off', () => {
    const [x] = testMap.lanes[0].walls
    let braking = 0
    for (let back = 100; back < 200; back += 12) {
      for (let wait = 0; wait < 1.6; wait += 0.2) {
        const world = realWorld()
        const friends = garrison(world, tough, 0, 1)
        const squad = standing(world, tough, 0, x - back)
        place(world, { ...tough, walkSpeed: 0, jogSpeed: 0 }, -1, x + 230)
        orderAdvance(world, friends)
        for (let i = 0; i < 900 && !(squad.settled && squad.wall); i++) stepWorld(world, STEP)
        run(world, wait)
        if (!squad.wall || !orderAdvance(world, squad)) continue
        if (squad.men.some(({ speed, setOff }) => speed > 0 && setOff > 0)) braking++
        run(world, 0.3, () => expect(squad.men.some((man) => man.setOff > 0 && climbing(world, man))).toBe(false))
        hold(squad)
        stepWorld(world, STEP)
        expect(squad.wall?.x).toBe(x)
      }
    }
    expect(braking).toBeGreaterThan(0)
  })

  it('does not stop a squad whose front man is too fast to stop before a wall', () => {
    const [wall] = testMap.lanes[0].walls
    let before = 0
    for (let away = 32; away > 18; away -= 0.5) {
      const world = realWorld()
      const friends = garrison(world, tough, 0, 1)
      const squad = standing(world, tough, 0, 100)
      while (xs(squad)[0] < wall - away) stepWorld(world, STEP)
      // The friends it was going to climb past are suddenly gone.
      squad.passingTo = undefined
      for (const man of friends.men) man.health = 0
      hold(squad)
      run(world, 2.5)
      if (!isHeld(squad)) continue
      const ahead = xs(squad).filter((x) => x > wall).length
      expect([0, 5]).toContain(ahead)
      if (ahead === 0) before++
    }
    expect(before).toBeGreaterThan(0)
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
  expect(squadRules.suppressed).toEqual({ easeAfter: 0.2, easeTime: 4, stopAt: 0.7, goAt: 0.35, aim: 0.3, hit: { covered: 0.75, open: 1 }, far: 150 })
  // It never eases between two rounds of a burst, and always in the pause after one.
  const { interval, burst } = machineGunner.weapon
  expect(squadRules.suppressed.easeAfter).toBeGreaterThan(interval)
  expect(squadRules.suppressed.easeAfter).toBeLessThan(burst!.pauseMin)
})
