import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { frontOf } from './walls.ts'
import { addSquad, createWorld, isFacing, stepWorld, takeEvents, type Direction, type World } from './world.ts'

const rifles = { ...rifleman, weapon: { ...rifleman.weapon, hitChance: 0 } }
const { gap } = squadRules

const createQuiet = (): World => createWorld({ ...testMap, enemyHolds: [] }, () => 0.5)

function run(world: World, seconds: number): void {
  for (let i = 0; i < seconds / STEP; i++) stepWorld(world, STEP)
}

describe.each([1, -1] as const)('breaking through, moving %i', (direction) => {
  it('leaves the battle at the far end, and its men jog on until they are off the map', () => {
    const world = createQuiet()
    const end = (direction === 1 ? testMap.player.stop : testMap.enemy.stop) * direction
    const squad = addSquad(world, rifles, 0, direction)
    Object.assign(squad, { ordered: true, entering: false })
    squad.men.forEach((man, rank) => (man.x = (end - 60 - gap * rank) * direction))
    let left = 0
    for (let i = 0; i < 400 && left === 0; i++) {
      stepWorld(world, STEP)
      left += takeEvents(world).filter((event) => event.type === 'left' && event.squad === squad).length
    }
    expect(left).toBe(1)
    expect(frontOf(squad)).toBeGreaterThanOrEqual(end)
    expect(world.squads).not.toContain(squad)
    expect(world.soldiers).toHaveLength(0)
    expect(world.through).toEqual([squad])
    const before = squad.men.map(({ x }) => x)
    stepWorld(world, STEP)
    // They don't even slow down.
    squad.men.forEach((man, rank) => expect((man.x - before[rank]) * direction).toBeCloseTo(rifles.jogSpeed * STEP))
    let seconds = 0
    for (; world.through.length > 0 && seconds < 20; seconds += STEP) stepWorld(world, STEP)
    expect(seconds).toBeLessThan(10)
    for (const { x } of squad.men) expect(x < 0 || x > testMap.width).toBe(true)
  })

  it('is out of reach for everybody', () => {
    const world = createQuiet()
    const squad = addSquad(world, rifles, 0, direction)
    const end = direction === 1 ? testMap.player.stop : testMap.enemy.stop
    squad.men.forEach((man, rank) => (man.x = end - direction * gap * rank))
    Object.assign(squad, { ordered: true, entering: false })
    stepWorld(world, STEP)
    const enemy = addSquad(world, rifleman, 0, -direction as Direction)
    run(world, 5)
    expect(takeEvents(world).filter(({ type }) => type === 'shot')).toEqual([])
    expect(enemy.halted).toBe(false)
  })

  it('is no longer face to face with anybody, so whoever it met takes orders again', () => {
    const world = createQuiet()
    const end = direction === 1 ? testMap.player.stop : testMap.enemy.stop
    const squad = addSquad(world, rifles, 0, direction)
    squad.men.forEach((man, rank) => (man.x = end - direction * gap * rank))
    Object.assign(squad, { ordered: true, entering: false })
    const enemy = addSquad(world, rifles, 0, -direction as Direction)
    enemy.faced.add(squad)
    squad.faced.add(enemy)
    stepWorld(world, STEP)
    expect(world.through).toEqual([squad])
    expect(isFacing(enemy)).toBe(false)
  })
})
