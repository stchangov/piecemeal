import { describe, expect, it } from 'vitest'
import { squadRules, type SquadRules } from '../data/rules.ts'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef } from '../data/types.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from './clock.ts'
import { climbing, rowOf, spotInRow } from './line.ts'
import { canOrder, isLaneFull, orderAdvance, squadsToSend } from './orders.ts'
import { fakeMap, fakeRules, garrison } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Direction, type Squad, type World } from './world.ts'

// The wall is at 150. The middle man stands 5 behind it and the two beside him 4. Climbing is from 3 before it to 3 past it.
const map: MapDef = {
  ...fakeMap, width: 400, player: { enter: 50, stop: 330 }, enemy: { enter: 350, stop: 70 },
  lanes: fakeMap.lanes.map((lane) => ({ ...lane, walls: [150, 250] })),
}
const five: UnitDef = { ...testUnit, squadSize: 5, weapon: { ...testUnit.weapon, hitChance: 0 } }
const still: UnitDef = { ...five, squadSize: 1, walkSpeed: 0, jogSpeed: 0, health: 1e6 }
const newWorld = (rules: Partial<SquadRules> = {}, random = () => 0.5) => createWorld(map, random, { ...fakeRules, ...rules })

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

function place(world: World, unit: UnitDef, direction: Direction, x: number, lane = 0): Squad {
  const squad = addSquad(world, unit, lane, direction)
  squad.entering = false
  squad.men.forEach((man, rank) => (man.x = x - direction * fakeRules.gap * rank))
  return squad
}

const across = ({ men }: Squad) => men.map((man) => Math.round(man.across)).sort((a, b) => a - b)
const kill = (squad: Squad, ...rows: number[]) => {
  for (const man of squad.men) if (rows.includes(Math.round(man.across))) man.health = 0
}

describe('a line behind a wall', () => {
  it.each([[1, 145, 146], [-1, 255, 254]] as const)('spreads out top to bottom, kneelers closest, moving %i', (direction, middle, beside) => {
    const world = newWorld()
    const squad = addSquad(world, five, 0, direction)
    run(world, 12)
    expect(squad.men.map((man) => man.across)).toEqual([0, -3, 3, -6, 6])
    expect(squad.men.map((man) => Math.round(man.x))).toEqual([middle, beside, beside, middle, middle])
  })

  it('puts each man in cover once he is in his place', () => {
    const world = newWorld()
    const squad = place(world, five, 1, 140)
    const seen: number[] = []
    run(world, 3, () => {
      const lined = squad.men.filter((man) => man.inLine).length
      if (seen.at(-1) !== lined) seen.push(lined)
    })
    expect(seen[0]).toBe(0)
    expect(seen.at(-1)).toBe(5)
    expect(seen.length).toBeGreaterThan(3)
  })

  it('leans with the wall, so everybody is as far behind it, whichever side they are on', () => {
    const world = createWorld({ ...map, cover: { ...map.cover, slant: 0.5 } }, () => 0.5, fakeRules)
    const [left, right] = [garrison(world, five, 0, 1), garrison(world, five, 0, -1)]
    // Up the screen the wall leans right.
    expect(left.men.map((man) => man.x)).toEqual([145, 147.5, 144.5, 148, 142])
    expect(right.men.map((man) => man.x)).toEqual([255, 255.5, 252.5, 258, 252])
  })

  it.each([
    ['the middle man', [0], [-6, -3, 0, 3]],
    ['the top man', [-6], [-3, 0, 3, 6]],
    ['the bottom man', [6], [-6, -3, 0, 3]],
    ['two at one end', [-6, -3], [-3, 0, 3]],
    ['all but the ends', [-3, 0, 3], [-3, 0]],
    ['all but one', [-6, -3, 0, 3], [0]],
  ])('closes up toward the middle after losing %s', (_, lost, left) => {
    const world = newWorld()
    const squad = garrison(world, five, 0, 1)
    kill(squad, ...lost)
    run(world, 2)
    expect(across(squad)).toEqual(left)
    expect(squad.men.every((man) => man.inLine)).toBe(true)
  })
})

it('has men still on the way walk on to their places when the squad starts to fight', () => {
  const world = newWorld()
  const squad = place(world, five, 1, 144)
  place(world, still, -1, 175, 1)
  run(world, 0.3)
  expect(squad.halted).toBe(true)
  expect(squad.men.every((man) => man.inLine)).toBe(false)
  // Weapon down until he is there.
  const last = squad.men[4]
  while (!last.inLine) {
    const at = last.x
    stepWorld(world, STEP)
    expect(last.raised).toBe(0)
    expect(last.x > at || last.shift !== undefined || last.inLine).toBe(true)
  }
})

it('has nobody shoot while he walks sideways to close up', () => {
  const world = newWorld({}, () => 0.45)
  const squad = garrison(world, { ...five, kneels: false, weapon: { ...five.weapon, interval: 0.05 } }, 0, 1)
  place(world, still, -1, 175)
  run(world, 1)
  takeEvents(world)
  kill(squad, 0, 3)
  let sideways = 0
  run(world, 1, () => {
    for (const man of squad.men) if (man.shift) sideways++
    for (const event of takeEvents(world)) if (event.type === 'shot') expect(event.soldier.shift).toBeUndefined()
  })
  expect(sideways).toBeGreaterThan(0)
})

it('has cover end up close even when the men in front are dead', () => {
  const world = newWorld()
  const squad = garrison(world, five, 0, 1)
  // The front of the line is at 146, and 12 counts as face to face. The middle man stands at 145.
  const enemy = place(world, still, -1, 157.5)
  kill(squad, -6, -3, 3, 6)
  stepWorld(world, STEP)
  expect(squad.men).toHaveLength(1)
  squad.faced.clear()
  stepWorld(world, STEP)
  expect(squad.faced.has(enemy)).toBe(true)
})

it('does not count as face to face with the line before the squad has got there', () => {
  const world = newWorld()
  const squad = place(world, { ...five, squadSize: 1, walkSpeed: 0, jogSpeed: 0 }, 1, 141)
  stepWorld(world, STEP)
  const enemy = place(world, still, -1, 157.5)
  run(world, 0.1)
  expect(squad).toMatchObject({ wall: { x: 150 }, settled: false })
  expect(squad.faced.has(enemy)).toBe(false)
})

it('keeps enemies away from the front of the line while nobody stands there yet', () => {
  const world = newWorld()
  const squad = place(world, { ...five, squadSize: 1, walkSpeed: 0, jogSpeed: 0 }, 1, 141)
  const enemy = place(world, five, -1, 175)
  enemy.ordered = true
  run(world, 3)
  expect(squad.wall?.x).toBe(150)
  expect(enemy.men[0].x).toBeGreaterThanOrEqual(155.99)
})

it('counts a squad sent past the wall toward the full lane until its front man is over', () => {
  const world = newWorld()
  garrison(world, five, 0, 1)
  const squad = place(world, { ...five, walkSpeed: 0, jogSpeed: 0 }, 1, 152)
  squad.ordered = true
  stepWorld(world, STEP)
  expect(isLaneFull(world, 0, 1)).toBe(true)
  squad.men[0].x = 153.1
  stepWorld(world, STEP)
  expect(isLaneFull(world, 0, 1)).toBe(false)
})

it('makes room for the whole row when a squad goes past friends from its wall', () => {
  const world = newWorld()
  const squad = garrison(world, five, 0, 1)
  const friend = place(world, { ...five, walkSpeed: 0, jogSpeed: 0, squadSize: 2 }, 1, 170)
  // They stop to fight somebody in the next lane, as the next wall is not free to go to.
  garrison(world, five, 0, -1)
  place(world, still, -1, 200, 1)
  orderAdvance(world, squad)
  let passing: number | undefined
  run(world, 3, () => (passing ??= squad.passingTo))
  expect(friend.halted).toBe(true)
  // One gap past the friend's front man, and four more for the men behind.
  expect(passing).toBeCloseTo(170 + 5 * fakeRules.gap)
})

describe('climbing over', () => {
  function ordered(rules: Partial<SquadRules> = {}) {
    const world = newWorld(rules)
    const squad = garrison(world, five, 0, 1)
    const men = [...squad.men]
    expect(orderAdvance(world, squad)).toBe(true)
    return { world, squad, men }
  }

  it('sends them one after another, middle first, and ends in a row again', () => {
    const { world, squad, men } = ordered()
    const start = men.map((man) => man.x)
    const setOff: number[] = []
    const over: number[] = []
    let time = 0
    run(world, 3, () => {
      time += STEP
      men.forEach((man, index) => {
        if (man.x > start[index]) setOff[index] ??= time
        if (man.x > 153 && !over.includes(index)) over.push(index)
      })
    })
    expect(over).toEqual([0, 1, 2, 3, 4])
    setOff.forEach((at, index) => expect(at).toBeGreaterThan(index * fakeRules.setOffGap))
    squad.men.forEach((man, index) => {
      expect(man.across).toBeCloseTo(rowOf(man))
      if (index > 0) expect(squad.men[index - 1].x - man.x).toBeGreaterThan(fakeRules.gap - 0.01)
    })
  })

  it.each([1, -1] as const)('closes the row up again on the real map, where the walls lean, moving %i', (direction) => {
    const [rifleman] = testMap.cards
    const world = createWorld(testMap, () => 0.5)
    const squad = garrison(world, rifleman, 0, direction)
    orderAdvance(world, squad)
    run(world, 7)
    squad.men.slice(1).forEach((man, index) => {
      expect((squad.men[index].x - man.x) * direction).toBeCloseTo(squadRules.gap, 0)
    })
  })

  it('goes over from the middle outward after losses too', () => {
    const world = newWorld()
    const squad = garrison(world, five, 0, 1)
    kill(squad, 0)
    run(world, 2)
    const middle = squad.men.find((man) => man.place === 0)!
    expect(squad.men[0]).not.toBe(middle)
    orderAdvance(world, squad)
    expect(squad.men[0]).toBe(middle)
  })

  it('keeps everybody in his own spot across the lane until he is over', () => {
    const { world, men } = ordered()
    const start = men.map((man) => man.across)
    run(world, 3, () => men.forEach((man, index) => {
      if (man.x < 152.9) expect(man.across).toBe(start[index])
    }))
  })

  it.each([1, -1] as const)('starts slowly, so a man is up on the wall before he crosses it, moving %i', (direction) => {
    const [rifleman] = testMap.cards
    const world = createWorld(testMap, () => 0.5)
    const squad = garrison(world, rifleman, 0, direction)
    const [first] = squad.men
    orderAdvance(world, squad)
    const from = first.x
    run(world, squadRules.getGoing)
    // Half the way he walks at full speed in the same time.
    expect((first.x - from) * direction).toBeCloseTo((rifleman.walkSpeed * squadRules.getGoing) / 2, 0)
    expect(first.pace).toBeCloseTo(1)
    run(world, 0.2)
    const up = climbing(world, first)!
    expect(up.height).toBeGreaterThan(0.75)
    expect(up.past).toBeLessThan(0)
  })

  it('has kneelers climb only once they walk, not from where they stand', () => {
    // They stand closer to the wall than climbing starts.
    const line = map.cover.line.map((spot) => (spot.kneels ? { ...spot, behind: 2 } : spot))
    const world = createWorld({ ...map, cover: { ...map.cover, line } }, () => 0.5, fakeRules)
    const squad = garrison(world, five, 0, 1)
    const kneelers = squad.men.slice(1, 3)
    orderAdvance(world, squad)
    stepWorld(world, STEP)
    expect(kneelers.map((man) => climbing(world, man))).toEqual([undefined, undefined])
  })

  it('does not stop to fight while the front man is on the wall', () => {
    const { world, squad, men } = ordered()
    run(world, 0.2)
    expect(climbing(world, men[0])).toBeDefined()
    // An enemy turns up with no room left between them.
    place(world, still, -1, 156)
    run(world, 0.1, () => expect(squad.halted).toBe(false))
  })

  it('moves a man aside only for one right next to him, and to where nobody is going', () => {
    const world = newWorld()
    const squad = place(world, five, 1, 154)
    const [first, second, third] = squad.men
    // The first has to step over to where the second stands now, and the second is on his way out of it.
    Object.assign(first, { x: 160, across: 0, shift: { from: 0, to: rowOf(second), time: 0, over: 1 } })
    Object.assign(second, { x: 159 })
    Object.assign(third, { x: 157 })
    expect(spotInRow(world, second)).not.toBe(rowOf(second))
    // 3 is more than half a gap behind the first, so only the second counts.
    second.shift = { from: 0, to: rowOf(third), time: 0, over: 1 }
    expect(spotInRow(world, third)).not.toBe(rowOf(third))
    second.shift.to = rowOf(third) + 20
    first.shift!.to = rowOf(third)
    expect(spotInRow(world, third)).toBe(rowOf(third))
  })

  it('has men stand side by side when they come down too close to each other', () => {
    const world = newWorld()
    const squad = place(world, five, 1, 154)
    squad.ordered = true
    squad.men.forEach((man) => Object.assign(man, { x: 154, across: 0 }))
    place(world, { ...five, walkSpeed: 0, jogSpeed: 0 }, 1, 179)
    run(world, 2)
    const spots = across(squad)
    spots.slice(1).forEach((spot, index) => expect(spot - spots[index]).toBeGreaterThanOrEqual(fakeRules.sideBySide))
  })

  it.each([1, -1] as const)('is refused with no room to land, moving %i', (direction) => {
    const at = (x: number) => (direction === 1 ? x : 400 - x)
    const enemy = (x: number) => {
      const world = newWorld()
      const squad = garrison(world, five, 0, direction)
      place(world, still, -direction as Direction, at(x))
      run(world, 0.1)
      return { world, squad }
    }
    // They land at 153 and keep 10 from an enemy.
    const near = enemy(162)
    expect(canOrder(near.world, near.squad)).toBe(false)
    expect(orderAdvance(near.world, near.squad)).toBe(false)
    expect(near.squad.wall?.holder).toBe(near.squad)
    const far = enemy(164)
    expect(orderAdvance(far.world, far.squad)).toBe(true)
  })

  it('is refused while friends stand on the far side with no room past them, but not because of one on his way', () => {
    const world = newWorld()
    const squad = garrison(world, five, 0, 1)
    const friend = place(world, { ...five, walkSpeed: 0, jogSpeed: 0 }, 1, 176)
    place(world, still, -1, 195)
    friend.halted = true
    expect(canOrder(world, squad)).toBe(false)
    friend.halted = false
    expect(canOrder(world, squad)).toBe(true)
  })

  it('is refused when a friend past the wall only stands there, until he walks on', () => {
    const world = newWorld()
    const squad = garrison(world, five, 0, 1)
    const friend = place(world, { ...five, walkSpeed: 0, jogSpeed: 0 }, 1, 176)
    friend.ordered = true
    run(world, 0.3)
    expect(canOrder(world, squad)).toBe(true)
    run(world, 0.5)
    expect(friend).toMatchObject({ halted: false, settled: false })
    expect(canOrder(world, squad)).toBe(false)
    for (const man of friend.men) man.unit = five
    run(world, 0.1)
    expect(canOrder(world, squad)).toBe(true)
  })

  it('takes cover away at once, and nobody on top of the wall shoots', () => {
    const world = newWorld({}, () => 0.45)
    const squad = garrison(world, five, 0, 1)
    place(world, still, -1, 175)
    run(world, 1)
    orderAdvance(world, squad)
    expect(squad.men.some((man) => man.inLine)).toBe(false)
    let climbed = 0
    run(world, 6, () => {
      const up = squad.men.filter((man) => climbing(world, man))
      climbed += up.length
      for (const event of takeEvents(world)) if (event.type === 'shot') expect(up).not.toContain(event.soldier)
    })
    expect(climbed).toBeGreaterThan(0)
  })

  it('works the same past a friend on the wall', () => {
    const world = newWorld()
    const holder = garrison(world, five, 0, 1)
    const squad = place(world, five, 1, 139)
    run(world, 0.5)
    expect(orderAdvance(world, squad)).toBe(true)
    const climbed = new Set<number>()
    run(world, 6, () => squad.men.forEach((man) => climbing(world, man) && climbed.add(man.id)))
    expect(climbed.size).toBe(5)
    expect(holder.wall?.x).toBe(150)
    expect(squad.wall?.x).toBe(250)
  })

  it('never leaves anyone standing on the wall when an enemy stops the squad right behind it', () => {
    // Every spot an enemy could stop them at, a little further each time. The first ones leave no room to get over.
    for (let x = 158.5; x < 190; x += 1.5) {
      const world = newWorld()
      const squad = garrison(world, five, 0, 1)
      place(world, still, -1, x)
      orderAdvance(world, squad)
      run(world, 6, () => {
        // Up there he has his weapon down.
        for (const man of squad.men) if (climbing(world, man)) expect(man.raised).toBe(0)
      })
      expect(squad.halted).toBe(true)
      expect(x - Math.max(...squad.men.map((man) => man.x))).toBeGreaterThan(fakeRules.closest - 0.5)
      expect(squad.men.filter((man) => climbing(world, man))).toEqual([])
    }
  })
})

it('keeps everybody behind the wall when friends just past it leave no room', () => {
  const world = newWorld()
  const squad = garrison(world, five, 0, 1)
  const friend = place(world, { ...five, walkSpeed: 0, jogSpeed: 0 }, 1, 176)
  friend.ordered = true
  orderAdvance(world, squad)
  run(world, 4, () => expect(Math.max(...squad.men.map((man) => man.x))).toBeLessThan(147.01))
  // Then the friends walk on to the next wall, and they follow and go past it.
  for (const man of friend.men) man.unit = five
  run(world, 9)
  expect(friend.wall?.x).toBe(250)
  expect(Math.min(...squad.men.map((man) => man.x))).toBeGreaterThan(253)
})

it('keeps men behind the wall when closing up would leave them on top of it', () => {
  const world = newWorld()
  const holder = garrison(world, five, 0, 1)
  const squad = place(world, five, 1, 156)
  // The man behind the front one has just died, so everybody else has room to step up.
  squad.men.slice(1).forEach((man, index) => (man.x = 146 - index * fakeRules.gap))
  squad.ordered = true
  // Friends who go nowhere hold up the front man.
  place(world, { ...five, walkSpeed: 0, jogSpeed: 0 }, 1, 181)
  run(world, 3)
  expect(squad.men[1].x).toBeLessThanOrEqual(147.001)
  expect(holder.settled).toBe(true)
})

describe('a squad waiting behind a wall', () => {
  /** A squad waiting behind a friend, with an enemy in the next lane this far from its front man. */
  function waiting(distance: number, rules: Partial<SquadRules> = { waitingHoldsFire: true }) {
    const world = newWorld(rules)
    const holder = garrison(world, five, 0, 1)
    const squad = place(world, five, 1, 139)
    run(world, 0.2)
    place(world, still, -1, squad.men[0].x + distance, 1)
    let shots = 0
    let held = 0
    const count = () =>
      takeEvents(world).forEach((event) => {
        if (event.type !== 'shot') return
        if (event.soldier.squad === squad) shots++
        if (event.soldier.squad === holder) held++
      })
    run(world, 3, count)
    return { world, holder, squad, shots, held }
  }

  it('holds its fire while the squad on the wall shoots', () => {
    const { squad, shots, held } = waiting(20)
    expect([shots, squad.halted, squad.settled]).toEqual([0, false, true])
    expect(held).toBeGreaterThan(0)
  })

  it('does so for the enemy side as well', () => {
    const world = newWorld({ waitingHoldsFire: true })
    garrison(world, five, 0, -1)
    const squad = place(world, five, -1, 261)
    place(world, still, 1, 240, 1)
    let shots = 0
    run(world, 3, () => (shots += takeEvents(world).filter((event) => event.type === 'shot' && event.soldier.squad === squad).length))
    expect([shots, squad.settled]).toEqual([0, true])
  })

  it('fights once an enemy is close', () => {
    expect(waiting(14).shots).toBeGreaterThan(0)
  })

  it('shoots from as far as anyone with the rule off', () => {
    expect(waiting(20, { waitingHoldsFire: false }).shots).toBeGreaterThan(0)
  })

  it('walks on to its waiting spot past an enemy who is not close', () => {
    const world = newWorld({ waitingHoldsFire: true })
    garrison(world, five, 0, 1)
    const squad = place(world, five, 1, 120)
    place(world, still, -1, 158, 1)
    run(world, 3)
    expect(squad.men[0].x).toBeCloseTo(140)
  })

  it.each([['is sent on', true], ['dies', false]])('moves up and fires soon after the squad in front %s', (_, sent) => {
    const { world, holder, squad } = waiting(30)
    if (sent) orderAdvance(world, holder)
    else for (const man of holder.men) man.health = 0
    let first: number | undefined
    let time = 0
    run(world, 4, () => {
      time += STEP
      if (takeEvents(world).some((event) => event.type === 'shot' && event.soldier.squad === squad)) first ??= time
    })
    expect(squad.wall?.x).toBe(150)
    expect(first).toBeLessThan(sent ? 3 : 1.5)
  })
})

it('does not send the squad on the wall because the one waiting behind it has no room', () => {
  const world = newWorld()
  garrison(world, five, 0, -1)
  const waits = place(world, five, -1, 261)
  run(world, 0.3)
  expect(squadsToSend(world, -1)).toEqual([waits])
  // The holder could land at 247, but the other squad needs to get all the way past it.
  place(world, still, 1, 225)
  run(world, 0.1)
  expect(squadsToSend(world, -1)).toEqual([])
})

describe('winning back a wall', () => {
  /** An enemy holds the second wall, which is the first for the other side, with two squads held up in front of it. */
  function heldUp(at = [285, 312]) {
    const world = newWorld()
    const holder = garrison(world, { ...five, health: 1e6 }, 0, 1)
    // It holds the wall furthest from its own side.
    holder.wall!.holder = undefined
    holder.wall = world.walls[1]
    holder.wall.holder = holder
    holder.men.forEach((man) => (man.x += 100))
    const near = place(world, five, -1, at[0])
    const far = place(world, five, -1, at[1])
    run(world, 0.2)
    return { world, near, far }
  }

  it('sends the front squad, and nobody after it while it is still going', () => {
    const { world, near, far } = heldUp()
    expect(squadsToSend(world, -1)).toEqual([near])
    orderAdvance(world, near)
    run(world, 1, () => expect(squadsToSend(world, -1)).toEqual([]))
    for (const man of near.men) man.health = 0
    run(world, 0.1)
    // One squad alone waits for another.
    expect(squadsToSend(world, -1)).toEqual([])
    const next = place(world, five, -1, 340)
    run(world, 0.1)
    expect(squadsToSend(world, -1)).toEqual([far])
    expect(next.ordered).toBe(false)
  })

  it('sends nobody when the front one takes no orders', () => {
    // Both are close enough to shoot, so the second one would take an order.
    const { world, near, far } = heldUp([260, 285])
    near.contesting = world.walls[1]
    expect([canOrder(world, near), canOrder(world, far)]).toEqual([false, true])
    expect(squadsToSend(world, -1)).toEqual([])
  })
})
