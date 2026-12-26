import { describe, expect, it } from 'vitest'
import { testUnit } from '../data/testUnit.ts'
import type { MapDef, UnitDef } from '../data/types.ts'
import { STEP } from './clock.ts'
import { fakeMap, fakeRules } from './testMap.ts'
import { addSquad, createWorld, stepWorld, takeEvents, type Squad, type World } from './world.ts'

const map: MapDef = { ...fakeMap, width: 400, player: { enter: 50, stop: 300 }, enemy: { enter: 350, stop: 100 } }
const three: UnitDef = { ...testUnit, squadSize: 3 }
const harmless: UnitDef = { ...three, weapon: { ...testUnit.weapon, hitChance: 0 } }

const newWorld = (random = () => 0.5) => createWorld(map, random, fakeRules)
const places = (squad: Squad) => squad.men.map((man) => Math.round(man.x))

/** Moves a squad so its front man stands at x, already past the entrance. */
function putAt(squad: Squad, x: number): void {
  squad.entering = false
  squad.men.forEach((man, place) => (man.x = x - squad.direction * fakeRules.gap * place))
}

function run(world: World, seconds: number, each: () => void = () => {}): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) {
    stepWorld(world, STEP)
    each()
  }
}

describe('spacing', () => {
  it('sends a squad in spread out and keeps it that way to the end of the lane', () => {
    const world = newWorld()
    const squad = addSquad(world, three, 0, 1)
    expect(places(squad)).toEqual([50, 45, 40])
    run(world, 5)
    expect(places(squad)).toEqual([150, 145, 140])
    run(world, 10)
    expect(places(squad)).toEqual([300, 295, 290])
    expect(squad.men.every((man) => man.state === 'standing')).toBe(true)
  })

  it('stops the whole squad when the front man has an enemy in range', () => {
    const world = newWorld()
    const squad = addSquad(world, harmless, 0, 1)
    putAt(addSquad(world, harmless, 0, -1), 200)
    putAt(squad, 159)
    stepWorld(world, STEP)
    expect(squad.halted).toBe(false)
    putAt(squad, 160)
    stepWorld(world, STEP)
    expect(squad.men.map((man) => man.state)).toEqual(['fighting', 'fighting', 'fighting'])
  })

  it('lets the men behind shoot further than their weapon range', () => {
    const world = newWorld()
    const squad = addSquad(world, harmless, 0, 1)
    const lone = addSquad(world, { ...harmless, squadSize: 1 }, 0, -1)
    putAt(lone, 200)
    putAt(squad, 160)
    stepWorld(world, STEP)
    expect(squad.men.every((man) => man.target === lone.men[0])).toBe(true)
  })

  it('walks a second squad past one that is fighting, to the first free spot', () => {
    const world = newWorld()
    const first = addSquad(world, harmless, 0, 1)
    putAt(first, 162)
    putAt(addSquad(world, harmless, 0, -1), 200)
    const second = addSquad(world, harmless, 0, 1)
    putAt(second, 130)
    run(world, 5)
    expect(second.halted).toBe(true)
    const rear = second.men[2].x - first.men[0].x
    expect(rear).toBeGreaterThan(4)
    expect(rear).toBeLessThan(6)
  })

  it('queues a second squad behind one at the end of the lane', () => {
    const world = newWorld()
    addSquad(world, three, 0, 1)
    run(world, 3)
    const second = addSquad(world, three, 0, 1)
    run(world, 20)
    expect(second.men[0].x).toBeGreaterThan(284)
    expect(second.men[0].x).toBeLessThanOrEqual(285.5)
    expect(second.men[0].state).toBe('standing')
  })

  it('closes the gap a dead man leaves', () => {
    const world = newWorld()
    const squad = addSquad(world, three, 0, 1)
    run(world, 15)
    squad.men[0].health = 0
    run(world, 2)
    expect(places(squad)).toEqual([300, 295])
  })

  it('starts a squad behind friends who are still standing where it enters', () => {
    const world = newWorld()
    const first = addSquad(world, three, 0, 1)
    const second = addSquad(world, three, 0, 1)
    expect(second.men[0].x).toBe(first.men[2].x - 5)
  })
})

/** A squad already in the lane with its front man at x. */
function place(world: World, unit: UnitDef, direction: 1 | -1, x: number, lane = 0): Squad {
  const squad = addSquad(world, unit, lane, direction)
  putAt(squad, x)
  return squad
}
const one: UnitDef = { ...harmless, squadSize: 1 }
/** Cannot see far enough to stop for anyone in these tests. */
const blind: UnitDef = { ...harmless, weapon: { ...harmless.weapon, range: -100 } }
const front = (squad: Squad) => squad.men[0].x

describe('stopping to fight', () => {
  it('only counts what the front man has in range', () => {
    const world = newWorld()
    // The enemy in the next lane has passed the front man, but not the others.
    const squad = place(world, harmless, 1, 160)
    place(world, one, -1, 157, 1)
    stepWorld(world, STEP)
    expect(squad.halted).toBe(false)
  })

  it('waits for weapon range even with no room to walk, however the enemy stands', () => {
    const facing = (at: number) => {
      const world = newWorld()
      const squad = place(world, harmless, 1, 300)
      run(world, 0.1)
      expect(squad.men[0].state).toBe('standing')
      place(world, one, -1, at).halted = true
      // Something for the enemy to stay stopped for.
      place(world, one, 1, at - 10, 1)
      stepWorld(world, STEP)
      return squad.halted
    }
    expect(facing(345)).toBe(false)
    expect(facing(339)).toBe(true)
  })

  it('lets every man of a stopped squad shoot past his weapon range, but no further than the extra reach', () => {
    const world = newWorld()
    const squad = place(world, harmless, 1, 160)
    const [enemy] = place(world, one, -1, 200).men
    stepWorld(world, STEP)
    enemy.x = 160 + 59
    stepWorld(world, STEP)
    expect(squad.halted).toBe(true)
    expect(squad.men[0].target).toBe(enemy)
    putAt(squad, 160)
    enemy.x = 160 + 61
    stepWorld(world, STEP)
    expect(squad.halted).toBe(false)
  })
})

describe('entering', () => {
  const edge: MapDef = { ...map, player: { enter: 5, stop: 300 }, enemy: { enter: 395, stop: 100 } }

  it.each([1, -1] as const)('cannot be shot until it is on the map with weapons up, moving %i', (direction) => {
    const world = createWorld(edge, () => 0.5, fakeRules)
    const squad = addSquad(world, harmless, 0, direction)
    const guard = place(world, { ...testUnit, squadSize: 1 }, -direction as 1 | -1, direction === 1 ? 35 : 365)
    let halted = 0
    let entered = 0
    run(world, 3, () => {
      const allIn = squad.men.every((man) => man.x >= 0 && man.x <= 400)
      if (squad.halted) {
        expect(allIn).toBe(true)
        halted ||= world.soldiers.length
      }
      if (!squad.entering) entered ||= squad.men[0].raised
      if (squad.entering) {
        expect(guard.men[0].target).toBeUndefined()
        expect(squad.men.every((man) => man.health === 100)).toBe(true)
      }
    })
    expect(halted).toBeGreaterThan(0)
    expect(entered).toBe(1)
    expect(squad.men.length).toBeLessThan(3)
  })

  it('makes waiting men raise their guns, but not fire until it can be shot', () => {
    const world = createWorld(edge, () => 0.5, fakeRules)
    const guard = place(world, { ...harmless, squadSize: 2 }, -1, 40)
    const squad = addSquad(world, harmless, 0, 1)
    let ready = 0
    while (squad.entering) {
      stepWorld(world, STEP)
      if (squad.entering) expect(takeEvents(world)).toEqual([])
      if (guard.men[0].raised === 1) ready++
    }
    expect(ready).toBeGreaterThan(0)
  })

  it('does not stop anyone while it is still waiting off screen', () => {
    const world = createWorld(edge, () => 0.5, fakeRules)
    const guard = place(world, blind, -1, 30)
    guard.men.forEach((man) => (man.unit = harmless))
    const squad = addSquad(world, { ...blind, walkSpeed: 0, jogSpeed: 0 }, 0, 1)
    squad.men.forEach((man, rank) => (man.x = -1 - rank * 5))
    stepWorld(world, STEP)
    expect(guard.halted).toBe(false)
  })

  it('does not stop to wait for another squad that is also still coming in', () => {
    const world = createWorld(edge, () => 0.5, fakeRules)
    const squad = addSquad(world, harmless, 0, 1)
    putAt(squad, 20)
    squad.entering = true
    putAt(addSquad(world, harmless, 0, -1), 50)
    world.squads[1].entering = true
    stepWorld(world, STEP)
    expect(squad.halted).toBe(false)
  })

  it('gives men with raised guns a fresh random wait, so they do not all fire at once', () => {
    const shotAfter = (roll: number) => {
      let value = 0
      const world = createWorld(map, () => value, fakeRules)
      const unit = { ...harmless, squadSize: 1, weapon: { ...harmless.weapon, intervalSpread: 0.4 } }
      const [man] = place(world, unit, 1, 100).men
      const enemy = place(world, { ...blind, walkSpeed: 0, jogSpeed: 0 }, -1, 130)
      enemy.entering = true
      // Not fully on the map yet, so it stays safe.
      enemy.men[2].x = 401
      run(world, 1)
      expect(man.raised).toBe(1)
      value = roll
      enemy.men[2].x = 140
      let time = 0
      while (!takeEvents(world).some((event) => event.type === 'shot') && time < 2) {
        stepWorld(world, STEP)
        time += STEP
      }
      return time
    }
    expect(shotAfter(0.9) - shotAfter(0)).toBeCloseTo(0.36, 1)
  })

  it('stays safe while it walks past a friend by the entrance', () => {
    const world = createWorld(edge, () => 0.5, fakeRules)
    place(world, harmless, 1, 22)
    place(world, one, -1, 52)
    const squad = addSquad(world, harmless, 0, 1)
    putAt(squad, 5)
    squad.entering = true
    let passed = 0
    run(world, 3, () => {
      if (squad.passingTo === undefined) return
      passed++
      expect(squad.entering).toBe(true)
    })
    expect(passed).toBeGreaterThan(0)
    expect(squad.entering).toBe(false)
  })

  it('lines up behind friends only, not behind enemies', () => {
    const world = newWorld()
    place(world, one, -1, 45)
    expect(front(addSquad(world, harmless, 0, 1))).toBe(50)
  })

  it('may come closer to an enemy than usual, but not all the way', () => {
    const world = createWorld(edge, () => 0.5, fakeRules)
    const squad = addSquad(world, blind, 0, 1)
    const enemy = place(world, blind, -1, 12)
    enemy.halted = true
    run(world, 1, () => putAt(enemy, 12))
    expect(front(squad)).toBeGreaterThan(6)
    expect(front(squad)).toBeLessThanOrEqual(7)
  })
})

describe('keeping apart', () => {
  it('stops short of an enemy ahead', () => {
    const world = newWorld()
    const green = place(world, blind, 1, 150)
    const gray = place(world, blind, -1, 200)
    run(world, 5)
    expect(front(gray) - front(green)).toBeGreaterThanOrEqual(10 - 0.001)
    expect(front(gray) - front(green)).toBeLessThan(11.5)
  })

  /** A fighting squad at 162 to 172 with an enemy ahead, and a second squad coming up behind it. */
  function crowded(enemyAt: number, stop = 300) {
    const world = createWorld({ ...map, player: { enter: 50, stop } }, () => 0.5, fakeRules)
    const first = place(world, harmless, 1, 172)
    const enemy = place(world, one, -1, enemyAt)
    const second = place(world, blind, 1, 140)
    return { world, first, enemy, second }
  }

  it('walks past only when the free spot is far enough from the enemy', () => {
    // The free spot ends at 187, and squads stay 10 from an enemy.
    const open = crowded(199)
    run(open.world, 4)
    expect(open.second.men[2].x - front(open.first)).toBeGreaterThan(4)
    const shut = crowded(195)
    run(shut.world, 4)
    expect(front(shut.second)).toBeLessThan(shut.first.men[2].x - 4)
    expect(shut.second.men[0].state).toBe('standing')
  })

  it('finishes walking past even if an enemy comes closer than usual to the free spot', () => {
    const { world, first, enemy, second } = crowded(199)
    run(world, 1)
    expect(second.passingTo).toBe(187)
    // 7 from the spot: closer than the usual 10, but not a squeeze.
    run(world, 3, () => putAt(enemy, 194))
    expect(second.passingTo).toBeUndefined()
    expect(second.men[2].x - front(first)).toBeGreaterThan(4)
  })

  it('walks past only when the free spot is before the end of the lane', () => {
    const open = crowded(205, 188)
    run(open.world, 4)
    expect(open.second.men[2].x - front(open.first)).toBeGreaterThan(4)
    const shut = crowded(205, 186)
    run(shut.world, 4)
    expect(front(shut.second)).toBeLessThan(shut.first.men[2].x - 4)
  })

  it('looks past every squad in the way, not only the first', () => {
    const { world, second } = crowded(210)
    // Fills the spot at 187, so the next free one is at 202, too close to the enemy.
    place(world, harmless, 1, 187)
    run(world, 4)
    expect(front(second)).toBeLessThan(158)
  })

  it('does not walk past a squad that is not fighting', () => {
    const world = newWorld()
    const first = place(world, blind, 1, 300)
    const second = place(world, blind, 1, 260)
    run(world, 5)
    expect(front(second)).toBeLessThanOrEqual(first.men[2].x - 4)
  })

  it('does not walk past a slower squad that is not fighting, even with room ahead', () => {
    const world = newWorld()
    const first = place(world, { ...blind, walkSpeed: 0, jogSpeed: 0 }, 1, 200)
    const second = place(world, blind, 1, 160)
    run(world, 5)
    expect(front(second)).toBeLessThanOrEqual(first.men[2].x - 4)
  })

  it('stops and fights if an enemy turns up right in front of a squad walking past', () => {
    const { world, enemy, second } = crowded(205)
    run(world, 1.2)
    expect(second.passingTo).toBeDefined()
    second.men.forEach((man) => (man.unit = harmless))
    putAt(enemy, front(second) + 6)
    run(world, 2, () => expect(front(second)).toBeLessThan(front(enemy) - 4.9))
    expect(second.passingTo).toBeUndefined()
    expect(second.halted).toBe(true)
  })

  it('keeps the spot a passing squad is heading for free from friends', () => {
    const { world, first, enemy, second } = crowded(225)
    // Only the first squad can still see this one, so it stays put.
    place(world, one, -1, 175, 1)
    const ahead = place(world, harmless, 1, 187)
    run(world, 1.2)
    expect(first.halted).toBe(true)
    expect(second.passingTo).toBe(202)
    // The last man of the squad ahead loses his target and wants to step forward.
    putAt(enemy, 240)
    run(world, 0.5)
    expect(ahead.men[2].target).toBeUndefined()
    expect(second.passingTo).toBe(202)
    expect(front(ahead)).toBe(187)
  })

  it('counts every squad in the way, not only those that are fighting', () => {
    const world = newWorld()
    const fighter = place(world, one, 1, 170)
    place(world, one, -1, 200)
    place(world, { ...blind, squadSize: 1, walkSpeed: 0, jogSpeed: 0 }, 1, 170)
    const second = place(world, blind, 1, 160)
    run(world, 3)
    expect(fighter.halted).toBe(true)
    expect(front(second)).toBeLessThan(167)
  })

  it('gives two squads walking past different spots', () => {
    const world = newWorld()
    place(world, harmless, 1, 130)
    place(world, one, -1, 135, 1)
    place(world, harmless, 1, 172)
    place(world, one, -1, 212)
    const ahead = place(world, blind, 1, 156)
    const behind = place(world, blind, 1, 114)
    run(world, 0.2)
    expect(ahead.passingTo).toBe(187)
    expect(behind.passingTo).toBe(202)
  })

  it('lets the front one walk on if two squads ever end up inside each other', () => {
    const world = newWorld()
    const front1 = place(world, blind, 1, 163)
    const rear1 = place(world, blind, 1, 160)
    run(world, 3)
    expect(front1.men[2].x - front(rear1)).toBeGreaterThan(4)
    const same = [place(world, blind, 1, 60), place(world, blind, 1, 60)]
    run(world, 3)
    expect(Math.abs(front(same[0]) - front(same[1]))).toBeGreaterThan(14)
  })

  it('waits for a squad walking past to get clear before moving on', () => {
    const { world, first, enemy, second } = crowded(205)
    run(world, 1.5)
    expect(second.passingTo).toBeDefined()
    enemy.men[0].health = 0
    let waited = 0
    run(world, 2, () => {
      const inside = second.passingTo !== undefined && second.men[2].x < front(first) + 4
      if (inside && first.men[0].state === 'standing') waited++
      if (inside) expect(front(first)).toBe(172)
    })
    expect(waited).toBeGreaterThan(0)
  })

  it('keeps the spot a passing squad is heading for free from the enemy', () => {
    const { world, enemy, second } = crowded(199)
    run(world, 1)
    expect(second.passingTo).toBe(187)
    // The enemy now wants to walk on.
    enemy.men[0].unit = blind
    enemy.halted = false
    run(world, 3, () => expect(front(enemy)).toBeGreaterThanOrEqual(197 - 0.001))
  })

  it('never lets enemy squads cross, however many push past each other', () => {
    for (let offset = 0; offset < 12; offset++) {
      const world = newWorld()
      for (let i = 0; i < 4; i++) {
        place(world, harmless, 1, 180 - i * 17)
        place(world, harmless, -1, 222 + i * 17 + offset)
      }
      run(world, 12, () => {
        const xs = (direction: number) => world.soldiers.filter((man) => man.direction === direction).map((man) => man.x)
        expect(Math.min(...xs(-1)) - Math.max(...xs(1))).toBeGreaterThanOrEqual(10 - 0.001)
      })
      expect(world.squads.filter((squad) => squad.passingTo !== undefined)).toEqual([])
    }
  })
})

describe('stepping forward', () => {
  /** The rear men can just reach the near enemy, then he dies and only the front can reach the far one. */
  function leftOut() {
    const world = newWorld()
    const squad = place(world, { ...harmless, squadSize: 5 }, 1, 160)
    const near = place(world, one, -1, 200)
    const far = place(world, one, -1, 212)
    far.halted = true
    run(world, 1)
    near.men[0].health = 0
    return { world, squad, far }
  }

  it.each([0, 1])('moves the whole squad up until every man has someone in reach, under so much fire: %i', (level) => {
    const { world, squad, far } = leftOut()
    run(world, 2, () => {
      putAt(far, 212)
      Object.assign(squad.suppression, { level, quiet: 0 })
    })
    expect(squad.men.every((man) => man.target === far.men[0])).toBe(true)
    // The last man is 20 behind the front and reaches 60.
    expect(front(squad)).toBeGreaterThan(171)
    expect(front(squad)).toBeLessThan(173)
    expect(places(squad).map((x) => places(squad)[0] - x)).toEqual([0, 5, 10, 15, 20])
  })

  it('keeps weapons up and holds fire while stepping', () => {
    const { world, squad, far } = leftOut()
    let steps = 0
    run(world, 2, () => {
      putAt(far, 212)
      const shooters = takeEvents(world).filter((event) => event.type === 'shot').map((event) => event.soldier)
      for (const man of squad.men) {
        if (!man.stepping) continue
        steps++
        expect(man.raised).toBe(1)
        expect(shooters).not.toContain(man)
      }
    })
    expect(steps).toBeGreaterThan(0)
    expect(squad.men.every((man) => !man.stepping)).toBe(true)
  })

  it('does not chase when the only enemies in reach have passed the man who has nobody', () => {
    const world = newWorld()
    const squad = place(world, harmless, 1, 160)
    const enemy = place(world, one, -1, 195, 1)
    run(world, 1)
    putAt(enemy, 157)
    run(world, 1, () => putAt(enemy, 157))
    expect(squad.halted).toBe(true)
    expect(front(squad)).toBe(160)
  })
})

describe('targets', () => {
  /** Green squad of a size with gray men standing at the given places and lanes. */
  function facing(size: number, grays: { x: number; lane: number }[]) {
    const world = newWorld()
    const green = addSquad(world, { ...harmless, squadSize: size }, 1, 1)
    const gray = grays.map(({ x, lane }) => {
      const squad = addSquad(world, one, lane, -1)
      putAt(squad, x)
      return squad.men[0]
    })
    putAt(green, 160)
    stepWorld(world, STEP)
    return { world, green, gray, aims: () => green.men.map((man) => gray.indexOf(man.target!)) }
  }

  it('puts at most two men on the nearest enemy, then moves to the next', () => {
    expect(facing(3, [{ x: 190, lane: 1 }, { x: 196, lane: 1 }]).aims()).toEqual([0, 0, 1])
  })

  it('picks the enemy with the fewest when all have two', () => {
    const { world, green, gray, aims } = facing(5, [{ x: 190, lane: 1 }, { x: 191, lane: 1 }])
    expect(aims().filter((aim) => aim === 0)).toHaveLength(3)
    gray[0].health = 0
    stepWorld(world, STEP)
    stepWorld(world, STEP)
    expect(green.men.every((man) => man.target === gray[1])).toBe(true)
  })

  it('keeps a target even when another comes closer', () => {
    const { world, green, gray } = facing(1, [{ x: 196, lane: 1 }, { x: 198, lane: 1 }])
    gray[1].x = 180
    stepWorld(world, STEP)
    expect(green.men[0].target).toBe(gray[0])
  })

  it('shoots the closest enemy in any lane he can reach', () => {
    expect(facing(1, [{ x: 180, lane: 0 }, { x: 190, lane: 1 }]).aims()).toEqual([0])
    expect(facing(1, [{ x: 190, lane: 2 }, { x: 180, lane: 1 }]).aims()).toEqual([1])
  })

  it('picks his own lane on an exact tie, whoever arrived first', () => {
    expect(facing(1, [{ x: 180, lane: 0 }, { x: 180, lane: 1 }]).aims()).toEqual([1])
    expect(facing(1, [{ x: 180, lane: 1 }, { x: 180, lane: 0 }]).aims()).toEqual([0])
  })

  it('keeps a target in the next lane when someone closer appears in his own', () => {
    const { world, green, gray } = facing(1, [{ x: 190, lane: 0 }, { x: 260, lane: 1 }])
    gray[1].x = 180
    stepWorld(world, STEP)
    expect(green.men[0].target).toBe(gray[0])
  })

  it('ignores an enemy who has passed in a neighboring lane', () => {
    const { green } = facing(1, [{ x: 150, lane: 0 }])
    expect(green.halted).toBe(false)
  })

  it('hits less often into a neighboring lane', () => {
    const hits = (lane: number) => {
      const world = newWorld(() => 0.5)
      const sharp = { ...testUnit, weapon: { ...testUnit.weapon, hitChance: 0.8 } }
      putAt(addSquad(world, sharp, 1, 1), 160)
      putAt(addSquad(world, { ...harmless, squadSize: 1 }, lane, -1), 190)
      let count = 0
      run(world, 1.5, () => (count += takeEvents(world).filter((event) => event.type === 'hit').length))
      return count
    }
    expect(hits(1)).toBe(1)
    expect(hits(0)).toBe(0)
  })
})
