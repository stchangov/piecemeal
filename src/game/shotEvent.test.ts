import { expect, it } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { machineGunner, rifleman } from '../data/ww2/units.ts'
import { STEP } from './clock.ts'
import { orderAdvance } from './orders.ts'
import { garrison, seeded } from './testMap.ts'
import { addSquad, createWorld, stepWorld, type GameEvent } from './world.ts'

it('says of every shot who it was meant for, and whether it hit him', () => {
  const world = createWorld(testMap, seeded(6))
  garrison(world, machineGunner, 1, 1)
  garrison(world, rifleman, 0, 1)
  addSquad(world, rifleman, 1, -1)
  addSquad(world, rifleman, 0, -1)
  let shots = 0
  let hits = 0
  for (let i = 0; i < 40 / STEP; i++) {
    stepWorld(world, STEP)
    const of = <T extends GameEvent['type']>(type: T) => world.events.filter((event): event is Extract<GameEvent, { type: T }> => event.type === type)
    for (const { soldier, target } of of('shot')) expect(target.direction).toBe(-soldier.direction)
    const hit = of('shot').filter((shot) => shot.hit)
    expect(hit.map(({ target }) => target.id).sort()).toEqual(of('hit').map(({ soldier }) => soldier.id).sort())
    shots += of('shot').length
    hits += hit.length
    world.events = []
  }
  expect(hits).toBeGreaterThan(5)
  expect(shots).toBeGreaterThan(hits)
})

it('says nothing when heavy fire cancels an order, only when the squad is told to go again', () => {
  const world = createWorld(testMap, seeded(6))
  const squad = garrison(world, rifleman, 1, 1)
  orderAdvance(world, squad)
  Object.assign(squad.suppression, { level: 1, quiet: 0 })
  for (let i = 0; i < 30; i++) stepWorld(world, STEP)
  const heldBack = () => world.events.filter(({ type }) => type === 'heldBack')
  expect(squad.ordered).toBe(false)
  expect(heldBack()).toEqual([])
  expect(orderAdvance(world, squad)).toBe(false)
  expect(heldBack()).toEqual([{ type: 'heldBack', soldier: squad.men[0] }])
})
