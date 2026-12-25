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
import { isPinned, press } from './pin.ts'
import { fakeMap, fakeRules, garrison, seeded } from './testMap.ts'
import { coverShare } from './walls.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Squad, type World } from './world.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 330 }, enemy: { enter: 350, stop: 70 } }
const walled: MapDef = { ...map, lanes: map.lanes.map((lane) => ({ ...lane, walls: [150, 250] })) }
const armed = (size: number, weapon: Partial<WeaponDef> = {}): UnitDef =>
  ({ ...testUnit, squadSize: size, health: 1e6, weapon: { ...testUnit.weapon, hitChance: 0, ...weapon } })
/** Fires nothing by itself, so the tests decide when a round falls. */
const gun: UnitDef = { ...armed(1, { range: -100, pins: { rounds: 4, area: 10, tooClose: 30, sideShare: 0.5 } }), walkSpeed: 0, jogSpeed: 0 }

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

describe('getting pinned', () => {
  it('takes enough rounds, whether they hit or not', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 3)
    stepWorld(world, STEP)
    expect(isPinned(squad)).toBe(false)
    fire(world, from, squad, 1)
    stepWorld(world, STEP)
    expect(isPinned(squad)).toBe(true)
  })

  it('takes more rounds from a neighboring lane', () => {
    const { world, squad } = under()
    const beside = place(world, gun, -1, 300, 1)
    fire(world, beside, squad, 7)
    stepWorld(world, STEP)
    expect(isPinned(squad)).toBe(false)
    fire(world, beside, squad, 1)
    stepWorld(world, STEP)
    expect(isPinned(squad)).toBe(true)
  })

  it('hits every squad in that lane with a man close to the target, and nobody else', () => {
    const { world, squad, from } = under(1)
    // Only its front man is close enough.
    const near = place(world, armed(2), 1, 112)
    const far = place(world, armed(1), 1, 102)
    const beside = place(world, armed(1), 1, 120, 1)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect([squad, near, far, beside, from].map(isPinned)).toEqual([true, true, false, false, false])
  })

  it('does not work on a squad with a man too close to the gun', () => {
    const { world, from } = under()
    const close = place(world, armed(2), 1, 275)
    fire(world, from, close, 10)
    stepWorld(world, STEP)
    expect(isPinned(close)).toBe(false)
  })

  it('only comes from weapons that pin, and not before a squad is on the map', () => {
    const { world, squad, from } = under()
    fire(world, place(world, armed(1), -1, 290), squad, 20)
    const entering = addSquad(world, armed(1), 1, 1)
    fire(world, from, entering, 20)
    expect([squad.pin.pressure, entering.pin.pressure]).toEqual([0, 0])
  })

  it('fades once the fire stops, but not in the pause between two bursts', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 3)
    run(world, 0.5)
    expect(squad.pin.pressure).toBeCloseTo(0.75)
    run(world, 0.6)
    expect(squad.pin.pressure).toBeCloseTo(0.25, 1)
    run(world, 0.5)
    expect(squad.pin.pressure).toBe(0)
  })
})

describe('a pin', () => {
  it('stops a squad until some time after the last round, and then it goes on', () => {
    const { world, squad, from } = under()
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    const { x } = squad.men[0]
    run(world, 0.7)
    fire(world, from, squad, 1)
    run(world, 0.95)
    expect(squad.men[0].x).toBe(x)
    expect(isPinned(squad)).toBe(true)
    run(world, 0.1)
    expect(isPinned(squad)).toBe(false)
    // It takes the whole number of rounds again.
    expect(squad.pin.pressure).toBe(0)
    run(world, 1)
    expect(squad.men[0].x).toBeGreaterThan(x)
  })

  it('makes men shoot far less often, and only while it lasts', () => {
    const { world, squad, from } = under(1)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 150)
    run(world, 2)
    takeEvents(world)
    const shots = (seconds: number, pinned: boolean) => {
      let count = 0
      run(world, seconds, () => {
        if (pinned) fire(world, from, squad, 1)
        count += takeEvents(world).filter(({ type, soldier }) => type === 'shot' && soldier === squad.men[0]).length
      })
      return count
    }
    fire(world, from, squad, 4)
    // One a second usually.
    expect(shots(16, true)).toBe(2)
    run(world, 1)
    takeEvents(world)
    expect(shots(5, false)).toBeGreaterThanOrEqual(4)
  })

  it('makes them harder to hit from far away in front only', () => {
    const { world, squad, from } = under()
    const share = (enemy: Squad) => coverShare(world, enemy.men[0], squad.men[0])
    const [close, beside] = [place(world, gun, -1, 135), place(world, gun, -1, 300, 1)]
    expect(share(from)).toBe(1)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    expect([from, close, beside].map(share)).toEqual([0.75, 1, 1])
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
    while (!isPinned(squad)) {
      fire(world, from, squad, 4)
      stepWorld(world, STEP)
      const over = squad.men.filter(({ x }) => x >= 153 - 1e-6).length
      if (over > 0 && over < 3) frontWasOver = true
      if (isPinned(squad)) expect(over).toBe(3)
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
    while (!isPinned(squad)) {
      fire(world, from, squad, 4)
      stepWorld(world, STEP)
      if (++steps > 600) throw new Error('It never got pinned')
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
    expect([squad, friend].map(isPinned)).toEqual([false, true])
  })

  it('keeps men in their places behind a wall instead of closing up', () => {
    const world = newWorld(walled)
    const squad = garrison(world, armed(5), 0, 1)
    const from = place(world, gun, -1, 330)
    fire(world, from, squad, 4)
    stepWorld(world, STEP)
    const was = squad.men.slice(1).map(({ x, across }) => [x, across])
    squad.men[0].health = 0
    run(world, 0.8, () => expect(squad.men.slice(-4).map(({ x, across }) => [x, across])).toEqual(was))
    run(world, 1.5)
    expect(squad.men.map(({ across }) => Math.round(across)).sort((a, b) => a - b)).not.toEqual([-6, -3, 3, 6])
  })
})

describe('a squad pinned right after it was sent off its wall', () => {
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
    expect(isPinned(squad)).toBe(true)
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
    expect(isPinned(squad)).toBe(true)
    expect(front.x).toBeCloseTo(spots.get(front)!.x)
    expect(front.inLine).toBe(true)
    expect(squad.wall).toBe(wall)
  })

  it('has everybody walk into cover during the pin, even if nobody is in his place after a loss', () => {
    const { squad, world, wall } = sentOff(armed(2, { team: { ...machineGunner.weapon.team!, helperBehind: fakeRules.gap } }), 0.2, (on, { men }) => {
      men[0].health = 0
      stepWorld(on, STEP)
    })
    const [helper] = squad.men
    expect(squad.men).toHaveLength(1)
    expect(squad.wall).toBe(wall)
    expect(helper.inLine).toBe(false)
    run(world, 0.8)
    expect(isPinned(squad)).toBe(true)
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
    expect(isPinned(squad)).toBe(true)
    expect(late.x).toBeCloseTo(spot)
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
    while (!isPinned(squad)) {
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

  it('closes up after the pin if it lost somebody in between', () => {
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
    // Half as fast while the pin lasts.
    run(world, 0.9)
    expect(isPinned(squad)).toBe(true)
    expect(squad.crew!.loaded).toBeCloseTo(0.9, 1)
    run(world, 0.3)
    expect(squad.crew!.loaded).toBe(1)
  })
})

describe('a pin on the real map', () => {
  const tough: UnitDef = { ...rifleman, health: 1e9, weapon: { ...rifleman.weapon, headshotChance: 0 } }
  const realWorld = () => createWorld(testMap, seeded(3), squadRules)
  /** A squad in a row that starts from a stand. */
  function standing(world: World, unit: UnitDef, lane: number, x: number): Squad {
    const squad = place(world, unit, 1, x, lane)
    squad.men.forEach((man, rank) => Object.assign(man, { x: x - squadRules.gap * rank, speed: 0, jogs: false }))
    return squad
  }
  const hold = ({ pin }: Squad) => Object.assign(pin, { pressure: 1, quiet: 0 })
  const xs = ({ men }: Squad) => men.map(({ x }) => x)

  it('never stops a squad inside friends, also if it is just taking a free wall past them', () => {
    const [, wall] = testMap.lanes[1].walls
    let [taken, pinned] = [0, 0]
    for (let back = 94; back <= 134; back += 8) {
      const world = realWorld()
      const friends = standing(world, tough, 1, wall - back)
      const squad = standing(world, tough, 1, wall - back - 74)
      hold(friends)
      run(world, 15, () => {
        hold(friends)
        if (squad.wall && xs(squad).some((x) => x < Math.max(...xs(friends)))) taken++
        if (squad.passingTo !== undefined || squad.wall) hold(squad)
        if (!isPinned(squad)) return
        expect(squad.passingTo).toBeUndefined()
        pinned++
        const nearest = Math.min(...xs(squad).flatMap((x) => xs(friends).map((other) => Math.abs(x - other))))
        expect(nearest).toBeGreaterThan(squadRules.gap - 1)
      })
    }
    // Else this tries nothing.
    expect(taken).toBeGreaterThan(0)
    expect(pinned).toBeGreaterThan(0)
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
      if (!isPinned(squad)) continue
      const ahead = xs(squad).filter((x) => x > wall).length
      expect([0, 5]).toContain(ahead)
      if (ahead === 0) before++
    }
    expect(before).toBeGreaterThan(0)
  })
})

describe('a gun team pinned in the open', () => {
  it('does not fire, load or reload until the pin ends', () => {
    const world = newWorld()
    const { team } = machineGunner.weapon
    const crewed = armed(2, { interval: 0.1, magazine: 5, firstMagazine: 5, reloadTime: 2, team: { ...team!, dropTime: 0.1, loadInOpen: { helped: 1, alone: 1 } } })
    const squad = place(world, crewed, 1, 120)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 160)
    const from = place(world, gun, -1, 300)
    const [gunner] = squad.men
    const hold = () => {
      fire(world, from, squad, 4)
      run(world, 0.1)
      expect(isPinned(squad)).toBe(true)
      const before = [squad.crew!.loaded, gunner.reload, gunner.rounds]
      run(world, 0.8)
      expect([squad.crew!.loaded, gunner.reload, gunner.rounds]).toEqual(before)
      run(world, 0.3)
      expect(isPinned(squad)).toBe(false)
    }
    run(world, 0.6)
    expect(squad.crew!.loaded).toBeGreaterThan(0)
    hold()
    while (gunner.rounds !== 3) stepWorld(world, STEP)
    hold()
    while (gunner.reload === undefined) stepWorld(world, STEP)
    hold()
  })
})

describe('a gun team pinned in the middle of something', () => {
  const { team } = machineGunner.weapon
  /** A team that has set up, with an enemy in range and a gun that can pin it. */
  function ready(weapon: Partial<WeaponDef> = {}) {
    const world = newWorld()
    const squad = place(world, armed(2, { interval: 0.1, team: { ...team!, dropTime: 0.1, takeOverTime: 0.8, loadInOpen: { helped: 0.2, alone: 0.2 } }, ...weapon }), 1, 120)
    place(world, { ...armed(1), walkSpeed: 0, jogSpeed: 0 }, -1, 160)
    const from = place(world, gun, -1, 300)
    run(world, 1.5)
    /** Seconds until each of its shots. */
    const shotsIn = (seconds: number) => {
      const times: number[] = []
      let time = 0
      takeEvents(world)
      run(world, seconds, () => {
        time += STEP
        for (const { type, soldier } of takeEvents(world)) if (type === 'shot' && soldier.squad === squad) times.push(time)
      })
      return times
    }
    return { world, squad, from, shotsIn }
  }

  it('starts a whole new burst afterward', () => {
    const { world, squad, from, shotsIn } = ready({ burst: { min: 6, max: 6, pauseMin: 0.5, pauseMax: 0.5 } })
    while (squad.men[0].burst !== 3) stepWorld(world, STEP)
    fire(world, from, squad, 4)
    const shots = shotsIn(3)
    expect(shots[0]).toBeGreaterThan(0.9)
    expect(shots.findIndex((at, index) => index > 0 && at - shots[index - 1] > 0.4)).toBe(6)
  })

  it('has the helper take over in the open only once the pin ends', () => {
    const { world, squad, from, shotsIn } = ready()
    squad.men[0].health = 0
    fire(world, from, squad, 4)
    const [first] = shotsIn(3)
    // A second of being pinned, then the whole time to take over.
    expect(first).toBeGreaterThan(1.75)
    expect(first).toBeLessThan(2)
  })
})

describe('a gun team pinned on its wall', () => {
  /** A real team in place with an enemy in range who only stands there. Under says whether it is held under fire the whole time. */
  function onWall(under: boolean, weapon: Partial<WeaponDef> = {}) {
    const world = createWorld(testMap, seeded(4), squadRules)
    const squad = garrison(world, { ...machineGunner, health: 1e9, weapon: { ...machineGunner.weapon, headshotChance: 0, ...weapon } }, 1, 1)
    const enemy = place(world, { ...rifleman, health: 1e9, walkSpeed: 0, jogSpeed: 0, weapon: { ...rifleman.weapon, range: -100 } }, -1, squad.men[0].x + 120, 1)
    let hits = 0
    /** Runs on until something is so, or for so many seconds, and says how long that took. */
    const until = (done: () => boolean, most = 60, each: () => void = () => {}) => {
      let time = 0
      for (; time < most && !done(); time += STEP) {
        if (under) Object.assign(squad.pin, { pressure: 1, quiet: 0 })
        stepWorld(world, STEP)
        each()
      }
      return time
    }
    const shots = (seconds: number) => {
      const times: number[] = []
      let time = 0
      takeEvents(world)
      until(() => false, seconds, () => {
        time += STEP
        for (const { type, soldier } of takeEvents(world)) {
          if (type === 'shot' && soldier.squad === squad) times.push(time)
          if (type === 'hit' && soldier.squad === enemy) hits++
        }
      })
      return { times, hits }
    }
    return { world, squad, enemy, until, shots }
  }

  it.each([['with his loader', true, 4], ['alone', false, 4.5]] as const)('takes twice as long to set up under fire: %s', (_, helped, usual) => {
    for (const under of [false, true]) {
      const { squad, until } = onWall(under)
      if (!helped) squad.men[1].health = 0
      expect(until(() => squad.crew!.loaded === 1)).toBeCloseTo(under ? 2 * usual : usual, 0)
    }
  })

  it('takes twice as long to reload under fire', () => {
    for (const under of [false, true]) {
      const { squad, until } = onWall(under)
      until(() => squad.crew!.loaded === 1)
      squad.men[0].rounds = 1
      until(() => squad.men[0].reload !== undefined)
      expect(until(() => squad.men[0].reload === undefined)).toBeCloseTo(under ? 17 : 8.5, 1)
    }
  })

  it('has the loader get to the gun and take it over about half as fast under fire', () => {
    const took = [false, true].map((under) => {
      const { world, squad, until, shots } = onWall(under)
      until(() => squad.crew!.loaded === 1)
      const [, loader] = squad.men
      squad.men[0].health = 0
      const isDown = () => squad.crew!.gunner === loader && squad.crew!.takeOver === 0 && loader.kneel === 1 && canFire(loader)
      const time = until(isDown)
      expect(isInPlace(world, loader)).toBe(true)
      expect(shots(6).times.length).toBeGreaterThan(0)
      return time
    })
    expect(took[0]).toBeGreaterThan(1.5)
    expect(took[0]).toBeLessThan(2.5)
    expect(took[1] / took[0]).toBeGreaterThan(1.7)
    expect(took[1] / took[0]).toBeLessThan(2.3)
  })

  it('fires short bursts with long pauses that hit less often, and long ones again after the pin', () => {
    const tireless = { magazine: 1e6, firstMagazine: 1e6 }
    const fired = [false, true].map((under) => {
      const { squad, until, shots } = onWall(under, tireless)
      until(() => squad.crew!.loaded === 1)
      return shots(400)
    })
    const burstsOf = (times: number[]) => {
      const starts = times.flatMap((at, i) => (i === 0 || at - times[i - 1] > 0.4 ? [i] : []))
      return starts.slice(0, -1).map((start, i) => ({ rounds: starts[i + 1] - start, pause: times[starts[i + 1]] - times[starts[i + 1] - 1] })).slice(1)
    }
    const { burst, team } = machineGunner.weapon
    for (const [{ times }, wanted] of [[fired[0], burst!], [fired[1], team!.pinned.burst]] as const) {
      const bursts = burstsOf(times)
      expect(Math.min(...bursts.map(({ rounds }) => rounds))).toBe(wanted.min)
      expect(Math.max(...bursts.map(({ rounds }) => rounds))).toBe(wanted.max)
      expect(Math.min(...bursts.map(({ pause }) => pause))).toBeGreaterThan(wanted.pauseMin - 0.01)
      expect(Math.max(...bursts.map(({ pause }) => pause))).toBeLessThan(wanted.pauseMax + 0.05)
    }
    const [usual, pinned] = fired.map(({ times, hits }) => hits / times.length)
    expect(Math.abs(pinned / usual - team!.pinned.hit)).toBeLessThan(0.1)
  })

  it('cuts a long burst short when the pin takes hold', () => {
    const { squad, until } = onWall(false)
    const { burst, team } = machineGunner.weapon
    until(() => squad.men[0].burst >= burst!.max - 4)
    Object.assign(squad.pin, { pressure: 1, quiet: 0 })
    until(() => isPinned(squad))
    expect(squad.men[0].burst).toBeLessThanOrEqual(team!.pinned.burst.max)
    expect(squad.men[0].burst).toBeGreaterThan(0)
  })
})

it('has the numbers of the spec, and only the machine gun pins', () => {
  expect(machineGunner.weapon.pins).toEqual({ rounds: 7, area: 60, tooClose: 100, sideShare: 0.7 })
  expect(rifleman.weapon.pins).toBeUndefined()
  expect(squadRules).toMatchObject({ pinTime: 3, pinFade: 3, pinnedFire: 1 / 8, pinnedHit: { covered: 0.25, open: 0.75 }, pinnedFar: 150 })
  // A pause between bursts never lets the pressure fade.
  expect(squadRules.pinFadeAfter).toBeGreaterThan(machineGunner.weapon.burst!.pauseMax)
})
