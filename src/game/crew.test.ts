import { describe, expect, it } from 'vitest'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, TeamWeapon, UnitDef, WeaponDef } from '../data/types.ts'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { orderAdvance } from './orders.ts'
import { fakeMap, fakeRules, garrison, seeded } from './testMap.ts'
import { roomBehindFriends } from './spacing.ts'
import { coverShare } from './walls.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Squad, type World } from './world.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 330 }, enemy: { enter: 350, stop: 70 } }
const walled: MapDef = { ...map, lanes: map.lanes.map((lane) => ({ ...lane, walls: [150, 250] })) }

const team: TeamWeapon = {
  helperBehind: 5, dropTime: 0.5, riseTime: 0.8, loadInOpen: { helped: 2, alone: 3 }, loadOnWall: { helped: 1, alone: 1.5 }, reloadAlone: 6, takeOverTime: 1, holdFireNear: 12,
  hitShare: { prone: { front: 0.6, side: 0.9 }, onWall: { front: 0.5, side: 0.7 } },
}
const gunners = (weapon: Partial<WeaponDef> = {}): UnitDef => ({
  ...testUnit, squadSize: 2,
  weapon: { ...testUnit.weapon, hitChance: 0, interval: 0.1, raiseTime: 0.2, magazine: 1000, firstMagazine: 1000, reloadTime: 4, team, ...weapon },
})
const harmless: UnitDef = { ...testUnit, walkSpeed: 0, jogSpeed: 0, health: 1e6, weapon: { ...testUnit.weapon, hitChance: 0 } }

const newWorld = (on = map) => createWorld(on, () => 0.5, fakeRules)

function place(world: World, unit: UnitDef, direction: Direction, x: number, lane = 0): Squad {
  const squad = addSquad(world, unit, lane, direction)
  squad.entering = false
  squad.men.forEach((man, rank) => (man.x = x - direction * fakeRules.gap * rank))
  return squad
}

/** A team in the open with an enemy in range who stays there. */
function facing(weapon?: Partial<WeaponDef>) {
  const world = newWorld()
  const squad = place(world, gunners(weapon), 1, 160)
  const enemy = place(world, harmless, -1, 195)
  const [gunner, helper] = squad.men
  return { world, squad, enemy, gunner, helper }
}

/** Runs on and returns when each of the team's shots fell, and who fired. */
function run(world: World, seconds: number, each: () => void = () => {}): { at: number; by: number }[] {
  const shots: { at: number; by: number }[] = []
  for (let i = 1; i <= Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
    for (const event of takeEvents(world)) if (event.type === 'shot' && event.soldier.squad.crew) shots.push({ at: i * STEP, by: event.soldier.id })
  }
  return shots
}

describe('setting up a team weapon', () => {
  it('takes lying down and then loading in the open, and only the gunner fires', () => {
    const { world, gunner, helper } = facing()
    const shots = run(world, 4)
    expect(shots[0].at).toBeCloseTo(2.5, 1)
    expect(new Set(shots.map(({ by }) => by))).toEqual(new Set([gunner.id]))
    expect(gunner).toMatchObject({ prone: 1, kneel: 0 })
    expect(helper).toMatchObject({ prone: 0, kneel: 1, target: undefined })
    // The helper stays one place behind him.
    expect(gunner.x - helper.x).toBeCloseTo(fakeRules.gap)
  })

  it('never fires unless he is all the way down', () => {
    const { world, gunner } = facing()
    run(world, 5, () => {
      if (world.events.some(({ type, soldier }) => type === 'shot' && soldier === gunner)) expect(gunner.prone).toBe(1)
    })
  })

  it('takes longer alone', () => {
    const { world, squad, helper } = facing()
    helper.health = 0
    const shots = run(world, 5)
    expect(squad.men).toHaveLength(1)
    expect(shots[0].at).toBeCloseTo(3.5, 1)
  })

  it('is quicker on a wall, where he rests it on top and does not lie down', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    place(world, harmless, -1, 180)
    const shots = run(world, 2, () => expect(squad.men[0].prone).toBe(0))
    expect(shots[0].at).toBeCloseTo(1, 1)
  })

  it('happens on a wall before any enemy is near', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    run(world, 1.1)
    expect(squad.crew!.loaded).toBe(1)
    place(world, harmless, -1, 180)
    // Only raising it is left.
    expect(run(world, 1)[0].at).toBeLessThan(0.3)
  })

  it('starts over once the team has moved, with a full magazine', () => {
    const { world, squad, enemy, gunner } = facing({ magazine: 30, firstMagazine: 30 })
    run(world, 3)
    expect(gunner.rounds).toBeLessThan(30)
    const { x } = gunner
    enemy.men[0].health = 0
    // He gets up before he walks.
    run(world, 0.4)
    expect(gunner.prone).toBeGreaterThan(0)
    expect(gunner.x).toBe(x)
    run(world, 0.9)
    expect(gunner.x).toBeGreaterThan(x)
    expect(squad.crew!.loaded).toBe(0)
    place(world, harmless, -1, gunner.x + 30)
    const shots = run(world, 4)
    expect(shots[0].at).toBeCloseTo(2.5, 1)
    expect(gunner.rounds).toBe(30 - shots.length)
  })

  it('takes its own time to get up from', () => {
    const { world, enemy, gunner } = facing()
    run(world, 3)
    enemy.men[0].health = 0
    let up = 0
    run(world, 2, () => { if (gunner.prone > 0) up += STEP })
    expect(up).toBeCloseTo(0.8, 1)
  })

  it('is lost if he gives up a reload to move', () => {
    const { world, squad, enemy, gunner } = facing({ magazine: 5, firstMagazine: 5 })
    while (gunner.reload === undefined) stepWorld(world, STEP)
    enemy.men[0].health = 0
    run(world, 1)
    expect(gunner.reload).toBeUndefined()
    expect(squad.crew!.loaded).toBe(0)
  })

  it('is kept if a new enemy shows up before he is back on his feet', () => {
    const { world, squad, enemy, gunner } = facing()
    run(world, 3)
    enemy.men[0].health = 0
    run(world, 0.6)
    expect(gunner.prone).toBeGreaterThan(0)
    place(world, harmless, -1, 195)
    const shots = run(world, 1, () => {
      if (world.events.some(({ type, soldier }) => type === 'shot' && soldier === gunner)) expect(gunner.prone).toBe(1)
    })
    expect(shots[0].at).toBeGreaterThan(0.3)
    expect(shots[0].at).toBeLessThan(0.6)
    expect(squad.crew!.loaded).toBe(1)
  })
})

describe('reloading a team weapon', () => {
  const belt = { magazine: 5, firstMagazine: 5 }
  /** Seconds between the last shot of one magazine and the first of the next. */
  const pauseIn = (shots: { at: number }[]) => shots[5].at - shots[4].at

  it('is quicker with a helper', () => {
    expect(pauseIn(run(facing(belt).world, 9))).toBeCloseTo(4, 1)
    const { world, helper } = facing(belt)
    helper.health = 0
    expect(pauseIn(run(world, 12))).toBeCloseTo(6, 1)
  })

  it('goes on from where it was at the slower speed if the helper dies', () => {
    const { world, gunner, helper } = facing(belt)
    while (gunner.reload === undefined || gunner.reload < 0.5) stepWorld(world, STEP)
    takeEvents(world)
    helper.health = 0
    expect(run(world, 4)[0].at).toBeCloseTo(3, 1)
  })
})

describe('losing the gunner', () => {
  it('puts the helper at the weapon as it is, after a moment', () => {
    const { world, squad, gunner, helper } = facing()
    run(world, 3)
    gunner.health = 0
    stepWorld(world, STEP)
    expect(squad.crew!.gunner).toBe(helper)
    expect(helper.rounds).toBe(gunner.rounds)
    takeEvents(world)
    const shots = run(world, 2)
    expect(shots[0]).toMatchObject({ by: helper.id })
    expect(shots[0].at).toBeCloseTo(1, 1)
    expect(helper).toMatchObject({ prone: 1, kneel: 0 })
  })

  it('holds up a reload until the helper is there, then goes on at the slower speed', () => {
    const { world, gunner, helper } = facing({ magazine: 5, firstMagazine: 5 })
    while (gunner.reload === undefined || gunner.reload < 0.5) stepWorld(world, STEP)
    gunner.health = 0
    stepWorld(world, STEP)
    expect(helper.reload).toBeCloseTo(0.5, 1)
    takeEvents(world)
    expect(run(world, 5)[0].at).toBeCloseTo(4, 1)
  })

  it('holds up loading the same way', () => {
    const { world, squad, gunner, helper } = facing()
    while (squad.crew!.loaded < 0.5) stepWorld(world, STEP)
    gunner.health = 0
    stepWorld(world, STEP)
    takeEvents(world)
    // A second to take over, then half of the three it takes alone.
    const shots = run(world, 4)
    expect(shots[0]).toMatchObject({ by: helper.id })
    expect(shots[0].at).toBeCloseTo(2.5, 1)
  })

  it('works on a wall too', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    const [gunner, helper] = squad.men
    place(world, harmless, -1, 180)
    run(world, 2)
    gunner.health = 0
    // Nobody fires before he is all the way down on his knee, though the weapon is ready sooner.
    const shots = run(world, 2, () => {
      if (world.events.some(({ type, soldier }) => type === 'shot' && soldier === helper)) expect(helper.kneel).toBe(1)
    })
    expect(shots[0].by).toBe(helper.id)
    expect(shots[0].at).toBeGreaterThan(1)
    expect(shots[0].at).toBeLessThan(1.5)
    expect(helper.prone).toBe(0)
  })
})

it('keeps its target through a burst, and picks the nearest again before the next', () => {
  const { world, gunner, enemy } = facing({ burst: { min: 6, max: 6, pauseMin: 0.5, pauseMax: 0.5 } })
  while (gunner.burst !== 3) stepWorld(world, STEP)
  const near = place(world, harmless, -1, 185, 1)
  let switched = -1
  run(world, 1, () => {
    if (gunner.target === near.men[0] && switched < 0) switched = gunner.burst
    if (gunner.burst > 0 && switched < 0) expect(gunner.target).toBe(enemy.men[0])
  })
  expect(switched).toBe(0)
})

describe('a team on a wall', () => {
  it.each([1, -1] as const)('has the helper kneel right behind the gunner, moving %i', (direction) => {
    const world = newWorld(walled)
    const squad = addSquad(world, gunners(), 0, direction)
    run(world, 9)
    // An enemy in reach, so they get down.
    place(world, harmless, direction === 1 ? -1 : 1, direction === 1 ? 190 : 210)
    run(world, 1)
    const [gunner, helper] = squad.men
    expect(squad.settled).toBe(true)
    expect((gunner.x - helper.x) * direction).toBeCloseTo(fakeRules.gap)
    expect(helper.across).toBe(gunner.across)
    expect(helper).toMatchObject({ inLine: true, kneel: 1 })
    expect(gunner).toMatchObject({ kneel: 1, prone: 0 })
  })

  it('has the helper kneel as far back as the weapon asks for', () => {
    const { men: [gunner, helper] } = garrison(newWorld(walled), gunners({ team: { ...team, helperBehind: 8 } }), 0, 1)
    expect(gunner.x - helper.x).toBeCloseTo(8)
  })

  it('has the gunner kneel at the weapon with no enemy near, which makes his aim no better', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    run(world, 1)
    expect(squad.men[0]).toMatchObject({ kneel: 1, state: 'standing' })
    const precise = createWorld(walled, () => 0.52, { ...fakeRules, kneelAccuracy: 2 })
    garrison(precise, gunners({ hitChance: 0.5 }), 0, 1)
    const enemy = place(precise, { ...harmless, health: 1000 }, -1, 180)
    run(precise, 4)
    expect(enemy.men[0].health).toBe(1000)
  })

  it.each([['with an enemy near', true], ['with nobody near', false]])('takes as long to leave as he needs to get up: %s', (_, near) => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    if (near) place(world, harmless, -1, 180, 1)
    run(world, 3)
    const [gunner] = squad.men
    const { x } = gunner
    expect(orderAdvance(world, squad)).toBe(true)
    run(world, 0.75)
    expect(gunner.x).toBe(x)
    expect(gunner.kneel).toBeGreaterThan(0)
    run(world, 0.5)
    expect(gunner.kneel).toBe(0)
    expect(gunner.x).toBeGreaterThan(x)
  })

  it('has the helper step up to the weapon if the gunner dies', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    const [gunner, helper] = squad.men
    place(world, harmless, -1, 180)
    run(world, 2)
    const { x } = gunner
    gunner.health = 0
    run(world, 1)
    expect(helper.x).toBeCloseTo(x)
  })

  it.each([1, -1] as const)('has a squad waiting for its wall stop a gap behind the helper, moving %i', (direction) => {
    // New squads wait behind a friend's wall.
    expect(fakeRules.climbsPastFriends).toBe(false)
    const world = newWorld(walled)
    const { men: [, helper] } = garrison(world, gunners(), 0, direction)
    const waiting = addSquad(world, { ...harmless, walkSpeed: 20, jogSpeed: 20, squadSize: 2 }, 0, direction)
    run(world, 8)
    expect(waiting.settled).toBe(true)
    expect(waiting.wall).toBeUndefined()
    expect((helper.x - waiting.men[0].x) * direction).toBeCloseTo(fakeRules.gap)
  })

  it('makes only a helper who still has to leave the wall count for whoever takes it over', () => {
    const room = (unit: UnitDef) => {
      const world = newWorld(walled)
      const friends = garrison(world, unit, 0, 1)
      orderAdvance(world, friends)
      const next = place(world, { ...harmless, squadSize: 1 }, 1, 120)
      next.wall = world.walls[0]
      // Only the last man is left, further back than the line.
      friends.men.splice(0, 1)
      friends.men[0].x = 140
      return roomBehindFriends(world, next.men[0])
    }
    expect(room(gunners())).toBe(20 - fakeRules.gap)
    expect(room({ ...harmless, squadSize: 2 })).toBe(Infinity)
  })

  it.each([[1, 62], [-1, 62], [1, 46], [-1, 46]] as const)('does not move into its place while friends sent off the wall are held up behind it, moving %i from %i away', (direction, away) => {
    const world = createWorld(testMap, () => 0.5, squadRules)
    const friends = garrison(world, { ...rifleman, walkSpeed: 0, jogSpeed: 0 }, 1, direction)
    const { x } = friends.wall!
    orderAdvance(world, friends)
    // Further back than the line, and he cannot move.
    const last = friends.men[4]
    last.x = x - direction * 30
    const squad = addSquad(world, machineGunner, 1, direction)
    squad.entering = false
    squad.men.forEach((man, rank) => Object.assign(man, { x: x - direction * (away + squadRules.gap * rank), speed: 0, jogs: false }))
    run(world, 6)
    expect(squad.wall).toBeDefined()
    expect((last.x - squad.men[0].x) * direction).toBeGreaterThan(squadRules.gap - 1)
    // His helper waits a step behind him.
    expect((squad.men[0].x - squad.men[1].x) * direction).toBeGreaterThan(squadRules.gap - 2)
    // Once they are gone it goes on to its place.
    world.squads = [squad]
    world.soldiers = squad.men
    run(world, 4)
    expect(squad.men.every((man) => man.inLine)).toBe(true)
  })

  it('keeps the next squad for its wall out of the helper after it was sent off', () => {
    const [, x] = testMap.lanes[1].walls
    for (const away of [72, 68, 64]) {
      const world = createWorld(testMap, seeded(3), squadRules)
      const wall = world.walls.find((other) => other.lane === 1 && other.x === x)!
      const team = garrison(world, { ...machineGunner, health: 1e9 }, 1, 1)
      team.wall!.holder = undefined
      Object.assign(team, { wall })
      wall.holder = team
      team.men.forEach((man, index) => (man.x = x - 20 - squadRules.gap * index))
      const next = place(world, { ...rifleman, health: 1e9 }, 1, x - 210, 1)
      next.men.forEach((man, rank) => (man.x = x - 210 - squadRules.gap * rank))
      // The gunner has to get his weapon down first, so the next squad catches up with his helper.
      place(world, harmless, -1, x + 200, 1)
      while (next.men[0].x < x - away) stepWorld(world, STEP)
      expect(next.men[0].speed).toBeGreaterThan(0)
      expect(orderAdvance(world, team)).toBe(true)
      let nearest = Infinity
      run(world, 12, () => {
        if (next.wall) nearest = Math.min(nearest, ...next.men.flatMap((man) => team.men.map((other) => Math.abs(man.x - other.x))))
      })
      expect(next.settled).toBe(true)
      expect(nearest).toBeGreaterThan(squadRules.gap - 2)
    }
  })
})

describe('a team on the move', () => {
  it('walks in one line, the helper right behind the gunner', () => {
    const world = newWorld()
    addSquad(world, harmless, 1, 1)
    for (let i = 0; i < 5; i++) {
      const [gunner, helper] = addSquad(world, gunners(), 0, 1).men
      expect(helper.across).toBe(gunner.across)
    }
  })

  it('climbs off its wall with the gunner in front, even if only the helper had reached his place', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    const [gunner, helper] = squad.men
    gunner.inLine = false
    expect(orderAdvance(world, squad)).toBe(true)
    expect(squad.men).toEqual([gunner, helper])
    run(world, 3)
    expect(gunner.x).toBeGreaterThan(155)
    expect(gunner.x).toBeGreaterThan(helper.x)
  })

  it('moves on if the only enemy left is ahead of the helper but behind the gunner', () => {
    const { world, squad, gunner, helper, enemy } = facing()
    run(world, 3)
    const beside = place(world, harmless, -1, 157, 1)
    expect(beside.men[0].x).toBeLessThan(gunner.x)
    expect(beside.men[0].x).toBeGreaterThan(helper.x)
    enemy.men[0].health = 0
    run(world, 2)
    expect(squad.halted).toBe(false)
    expect(gunner.x).toBeGreaterThan(160)
  })

  it('has to load again once sent off its wall, and does not lie down behind it while a friend is in the way', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    const [gunner] = squad.men
    place(world, harmless, -1, 185)
    run(world, 2)
    expect(squad.crew!.loaded).toBe(1)
    // He is still walking on, so the order is taken, but there is no room yet.
    place(world, { ...harmless, weapon: { ...harmless.weapon, range: -100 } }, 1, 156)
    expect(orderAdvance(world, squad)).toBe(true)
    expect(squad.crew!.loaded).toBe(0)
    const shots = run(world, 4, () => expect(gunner.prone).toBe(0))
    expect(squad.halted).toBe(true)
    expect(shots).toEqual([])
  })

  it('never edges forward to reach someone, which would cost it its place', () => {
    const { world, gunner, squad, enemy } = facing()
    // Another enemy only the helper could not reach.
    enemy.men[0].x = 160 + 58
    squad.halted = true
    run(world, 4, () => expect(gunner.x).toBe(160))
    expect(gunner.prone).toBe(1)
  })
})

describe('friends close to the target', () => {
  /** A friend who stands still ahead of the team. */
  const friendAt = (world: World, x: number, lane = 0) => place(world, harmless, 1, x, lane)

  it('stop it from firing down its own lane, until they are gone', () => {
    const { world, squad, gunner } = facing()
    run(world, 3)
    const friend = friendAt(world, 185)
    expect(run(world, 2)).toEqual([])
    // It stays down and ready.
    expect(gunner).toMatchObject({ prone: 1, target: undefined })
    expect(squad).toMatchObject({ halted: true, crew: { loaded: 1 } })
    friend.men[0].health = 0
    expect(run(world, 1).length).toBeGreaterThan(0)
  })

  it('do not matter if they are far enough from the target, behind the gunner or in another lane', () => {
    const { world } = facing()
    friendAt(world, 180)
    friendAt(world, 185, 1)
    expect(run(world, 4).length).toBeGreaterThan(0)
    const other = facing()
    other.enemy.men[0].x = 168
    friendAt(other.world, 158)
    expect(run(other.world, 4).length).toBeGreaterThan(0)
  })

  it('do not stop it from firing into the next lane', () => {
    const { world, gunner } = facing()
    run(world, 3)
    friendAt(world, 185)
    const beside = place(world, harmless, -1, 195, 1)
    friendAt(world, 190, 1)
    expect(run(world, 1).length).toBeGreaterThan(0)
    expect(gunner.target).toBe(beside.men[0])
  })

  it('make it pause even if they are gone at once', () => {
    const { world, gunner } = facing({ burst: { min: 6, max: 6, pauseMin: 0.5, pauseMax: 0.5 } })
    while (gunner.burst !== 3) stepWorld(world, STEP)
    const friend = friendAt(world, 185)
    stepWorld(world, STEP)
    friend.men[0].health = 0
    takeEvents(world)
    expect(run(world, 1)[0].at).toBeGreaterThan(0.45)
  })

  it('make it start a whole new burst afterward', () => {
    const { world, gunner } = facing({ burst: { min: 6, max: 6, pauseMin: 0.5, pauseMax: 0.5 } })
    while (gunner.burst !== 3) stepWorld(world, STEP)
    const friend = friendAt(world, 185)
    run(world, 1)
    friend.men[0].health = 0
    const shots = run(world, 1.5)
    const pause = shots.findIndex(({ at }, index) => index > 0 && at - shots[index - 1].at > 0.4)
    expect(pause).toBe(6)
  })
})

describe('how hard a team is to hit', () => {
  it('counts for both men in the open, once the gunner is down', () => {
    const { world, squad, enemy, gunner } = facing()
    const beside = place(world, harmless, -1, 195, 1)
    const shares = (from: Squad) => squad.men.map((man) => coverShare(world, from.men[0], man))
    run(world, 0.3)
    expect(gunner.prone).toBeGreaterThan(0)
    expect(shares(enemy)).toEqual([1, 1])
    run(world, 0.5)
    expect(shares(enemy)).toEqual([0.6, 0.6])
    expect(shares(beside)).toEqual([0.9, 0.9])
  })

  it('comes on top of the wall it is on, and other men on a wall get only the wall', () => {
    const world = newWorld(walled)
    const squad = garrison(world, gunners(), 0, 1)
    const others = garrison(world, harmless, 1, 1)
    const enemy = place(world, harmless, -1, 200)
    expect(squad.men.map((man) => coverShare(world, enemy.men[0], man))).toEqual([0.25, 0.25])
    expect(coverShare(world, enemy.men[0], others.men[0])).toBe(0.8)
    const beside = place(world, harmless, -1, 200, 1)
    expect(coverShare(world, beside.men[0], squad.men[0])).toBeCloseTo(0.8 * 0.7)
  })

  it('is gone face to face', () => {
    const { world, squad, enemy } = facing()
    run(world, 1)
    squad.faced.add(enemy)
    expect(coverShare(world, enemy.men[0], squad.men[0])).toBe(1)
  })
})

it('sets up the real machine gun in the times of the spec', () => {
  const { reloadTime, team: real, magazine, burst, interval } = machineGunner.weapon
  // The number in the data is how it really plays.
  expect(Math.ceil(interval / STEP) * STEP).toBeCloseTo(interval, 3)
  expect(real!.dropTime + real!.loadInOpen.helped).toBeCloseTo(4.7)
  expect(real!.dropTime + real!.loadInOpen.alone).toBeCloseTo(6.5)
  expect(real!.loadOnWall).toEqual({ helped: 4, alone: 4.5 })
  expect([reloadTime, real!.reloadAlone, magazine]).toEqual([8.5, 11.5, 50])
  expect([real!.dropTime, real!.riseTime]).toEqual([0.7, 1.3])
  expect(real!.holdFireNear).toBe(80)
  expect(burst).toEqual({ min: 10, max: 18, pauseMin: 0.7, pauseMax: 1.5 })
})

it.each([0, 1, 2])('reaches a gun on the sandbags across from it, also one that walked to its wall: lane %d', (lane) => {
  const world = createWorld(testMap, seeded(7919))
  // Nobody dies, so it is always the gunners themselves who reach each other.
  const unit = { ...machineGunner, health: 1e9, weapon: { ...machineGunner.weapon, headshotChance: 0 } }
  const waits = garrison(world, unit, lane, 1)
  const walked = addSquad(world, unit, lane, -1)
  const fired = new Set<Squad>()
  for (let i = 0; i < 60 / STEP && fired.size < 2; i++) {
    stepWorld(world, STEP)
    // On the way in it can be closer than from its place.
    for (const event of takeEvents(world)) if (event.type === 'shot' && walked.settled) fired.add(event.soldier.squad)
  }
  expect(walked.wall).toBeDefined()
  expect([waits, walked].map((squad) => fired.has(squad))).toEqual([true, true])
})

it.each([1, -1] as const)('a squad held up behind a team that gets the wall ahead of it leaves the helper his place, going %d', (direction) => {
  const world = createWorld({ ...testMap, enemyHolds: [] }, seeded(4), squadRules)
  const still = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
  const at = (squad: Squad, x: number) => {
    Object.assign(squad, { entering: false, halted: true })
    squad.men.forEach((man, rank) => Object.assign(man, { x: x - squad.direction * 14 * rank, speed: 0, jogs: false }))
  }
  const holder = garrison(world, still, 0, direction)
  const { x: wallX } = holder.wall!
  const guns = addSquad(world, machineGunner, 0, direction)
  const next = addSquad(world, still, 0, direction)
  // Two squads fight right past the wall, so nobody can climb over it.
  at(addSquad(world, still, 0, direction), wallX + direction * 85)
  at(addSquad(world, { ...still, health: 1e9 }, 0, -direction as Direction), wallX + direction * 150)
  const run = (seconds: number) => {
    for (let time = 0; time < seconds; time += STEP) stepWorld(world, STEP)
  }
  run(16)
  expect(guns.wall).toBeUndefined()
  expect([...guns.men, ...next.men].every(({ speed }) => speed === 0)).toBe(true)
  for (const man of holder.men) man.health = 0
  run(8)
  const helper = guns.men[1]
  expect([guns.wall?.x, helper.inLine]).toEqual([wallX, true])
  expect((helper.x - next.men[0].x) * direction).toBeGreaterThan(squadRules.gap - 1)
})
