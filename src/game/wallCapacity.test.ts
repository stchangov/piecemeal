import { describe, expect, it } from 'vitest'
import { squadRules } from '../data/rules.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from './clock.ts'
import { createBattle, deploy } from './battle.ts'
import { garrison } from './garrison.ts'
import { isLaneFull, orderAdvance } from './orders.ts'
import { seeded } from './testMap.ts'
import { claimWalls, coverShare, hasDepartures } from './walls.ts'
import { addSquad, createWorld, stepWorld, type Direction, type World } from './world.ts'
import type { UnitDef } from '../data/types.ts'

const map = { ...testMap, enemyHolds: [], waves: { ...testMap.waves, first: Infinity } }
const rules = { ...squadRules, squadsPerWall: 2, infantryBesideTeam: 3 }
const quiet = (unit: UnitDef): UnitDef => ({ ...unit, weapon: { ...unit.weapon, hitChance: 0 } })
const run = (world: World, seconds: number): void => {
  for (let time = 0; time < seconds; time += STEP) stepWorld(world, STEP)
}

function noOverlap(world: World): void {
  for (let one = 0; one < world.soldiers.length; one++) {
    for (let two = one + 1; two < world.soldiers.length; two++) {
      const a = world.soldiers[one]
      const b = world.soldiers[two]
      if (a.lane === b.lane && a.direction === b.direction) {
        expect(Math.abs(a.x - b.x) + Math.abs(a.across - b.across)).toBeGreaterThan(0.01)
      }
    }
  }
}

describe('wall capacity', () => {
  it.each([1, -1] as const)('counts incoming squads and refuses a third deployment on side %i without spending its card', (direction: Direction) => {
    const battle = createBattle(map, seeded(3))
    battle.world.rules = rules
    if (direction === -1) {
      addSquad(battle.world, quiet(rifleman), 1, -1)
      addSquad(battle.world, quiet(rifleman), 1, -1)
    } else {
      expect(deploy(battle, battle.cards[0], 1)).toBe(true)
      expect(deploy(battle, battle.cards[1], 1)).toBe(true)
    }
    expect(isLaneFull(battle.world, 1, direction)).toBe(true)
    if (direction === 1) {
      const unused = battle.cards[2]
      expect(unused.wait).toBe(0)
      expect(deploy(battle, unused, 1)).toBe(false)
      expect(unused.wait).toBe(0)
      expect(battle.world.squads.filter((squad) => squad.lane === 1 && squad.direction === 1)).toHaveLength(2)
    }
  })

  it('counts an infantry group beside a machine gun team as one wall position', () => {
    const world = createWorld(map, seeded(3), rules)
    const gun = garrison(world, quiet(machineGunner), 1, 1)
    const infantry = addSquad(world, quiet(rifleman), 1, 1)
    run(world, 24)
    expect(gun.wall?.guest).toBeDefined()
    expect(gun.wall?.guest?.men.length).toBe(3)
    expect(gun.wall?.guest?.wall).toBe(gun.wall)
    expect(infantry.men.length).toBeLessThan(rifleman.squadSize)
    // The third squad is the second position. Both are counted before the new men arrive.
    addSquad(world, quiet(rifleman), 1, 1)
    expect(isLaneFull(world, 1, 1)).toBe(true)
  })

  it('lets a machine gun team share a wall already held by infantry', () => {
    const world = createWorld(map, seeded(3), rules)
    const infantry = garrison(world, { ...quiet(rifleman), squadSize: 3 }, 1, 1)
    garrison(world, quiet(rifleman), 1, -1)
    const gun = addSquad(world, quiet(machineGunner), 1, 1)
    run(world, 24)
    expect(infantry.wall?.holder).toBe(infantry)
    expect(infantry.wall?.guest).toBe(gun)
    expect(gun.wall).toBe(infantry.wall)
    expect(gun.men).toHaveLength(2)
    expect(isLaneFull(world, 1, 1)).toBe(false)
    addSquad(world, quiet(rifleman), 1, 1)
    expect(isLaneFull(world, 1, 1)).toBe(true)
  })

  it.each([1, -1] as const)('keeps departing side positions reserved with infantry already waiting on side %i', (direction) => {
    const world = createWorld(map, seeded(3), rules)
    const opponent: Direction = direction === 1 ? -1 : 1
    const gun = garrison(world, quiet(machineGunner), 1, direction)
    garrison(world, quiet(rifleman), 1, opponent)
    const waiting = addSquad(world, quiet(rifleman), 1, direction)
    run(world, 24)
    const wall = gun.wall!
    const guest = wall.guest
    if (!guest) throw new Error('Expected infantry to share the machine gun wall')
    expect(waiting.queued).toBe(true)
    expect(orderAdvance(world, guest)).toBe(true)
    expect(hasDepartures(world, wall, direction)).toBe(true)
    for (let time = 0; time < 12; time += STEP) {
      stepWorld(world, STEP)
      if (hasDepartures(world, wall, direction)) expect(wall.guest).toBeUndefined()
      noOverlap(world)
    }
    expect(wall.holder).toBe(gun)
    expect(wall.guest?.men).toHaveLength(2)
    expect(waiting.men).toHaveLength(0)
  })

  it('does not release a departure when the front soldier reaches the next wall early', () => {
    const world = createWorld(map, seeded(3), rules)
    const squad = garrison(world, quiet(rifleman), 1, 1)
    const oldWall = squad.wall!
    const nextWall = world.walls.find((wall) => wall.lane === 1 && wall !== oldWall)!
    expect(orderAdvance(world, squad)).toBe(true)
    squad.men[0].x = nextWall.x - 55
    claimWalls(world)
    expect(hasDepartures(world, oldWall, 1)).toBe(true)
    expect(nextWall.holder).toBeUndefined()
    for (const man of squad.men.slice(1)) man.x = oldWall.x + 30
    claimWalls(world)
    expect(hasDepartures(world, oldWall, 1)).toBe(false)
    expect(nextWall.holder).toBe(squad)
  })

  it('queues instead of crossing a friendly wall if the enemy takes the destination late', () => {
    const world = createWorld(map, seeded(3), rules)
    const holder = garrison(world, quiet(rifleman), 1, 1)
    const incoming = addSquad(world, quiet(rifleman), 1, 1)
    for (let time = 0; incoming.men[0].x < holder.wall!.x - 28 && time < 30; time += STEP) stepWorld(world, STEP)
    garrison(world, quiet(rifleman), 1, -1)
    run(world, 8)
    expect(incoming.queued).toBe(true)
    expect(incoming.ordered).toBe(false)
    expect(incoming.men.every((man) => man.x < holder.wall!.x)).toBe(true)
  })

  it('keeps the shared wall and the surviving crew member after a gun crew casualty', () => {
    const world = createWorld(map, seeded(3), rules)
    const gun = garrison(world, quiet(machineGunner), 1, 1)
    addSquad(world, quiet(rifleman), 1, 1)
    run(world, 24)
    const guest = gun.wall?.guest
    expect(guest).toBeDefined()
    const shooter = addSquad(world, quiet(rifleman), 1, -1).men[0]
    shooter.x = 900
    const gunner = gun.crew!.gunner
    const protectedShare = coverShare(world, shooter, gunner)
    expect(protectedShare).toBeCloseTo(map.cover.hitShare.front * machineGunner.weapon.team!.hitShare.onWall.front)
    const crewman = gun.crew!.gunner
    expect(crewman).toBeDefined()
    if (!crewman) throw new Error('Expected a machine gun crew')
    crewman.health = 0
    stepWorld(world, STEP)
    expect(gun.wall?.holder).toBe(gun)
    expect(gun.men).toHaveLength(1)
    expect(gun.crew?.gunner).toBe(gun.men[0])
    expect(gun.wall?.guest).toBe(guest)
    expect(guest?.men.length).toBe(3)
    expect(coverShare(world, shooter, gun.crew!.gunner)).toBeCloseTo(protectedShare)
  })

  it('turns off both wall sharing and capacity when their limits are zero', () => {
    const noLimits = { ...rules, squadsPerWall: 0, infantryBesideTeam: 0 }
    const world = createWorld(map, seeded(3), noLimits)
    const gun = garrison(world, quiet(machineGunner), 1, 1)
    const infantry = addSquad(world, quiet(rifleman), 1, 1)
    addSquad(world, quiet(rifleman), 1, 1)
    expect(isLaneFull(world, 1, 1)).toBe(false)
    run(world, 24)
    expect(gun.wall?.guest).toBeUndefined()
    expect(infantry.wall).not.toBe(gun.wall)
  })
})
