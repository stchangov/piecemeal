import { afterEach, expect, it, vi } from 'vitest'
import { testMap } from '../data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle } from '../game/battle.ts'
import { STEP } from '../game/clock.ts'
import { canOrder, orderAdvance } from '../game/orders.ts'
import { assaultTrooper } from '../data/ww2/units.ts'
import { onlyRifles, seeded } from '../game/testMap.ts'
import type { Soldier } from '../game/world.ts'
import { createBootCheck } from './bootCheck.ts'
import { createSoldierView } from './soldiers.ts'

afterEach(() => vi.restoreAllMocks())

const [{ walkSpeed }] = testMap.cards

it.each([
  ['never gives orders', 1], ['gives random orders', 1], ['gives random orders', 3], ['spams one lane', 3], ['also sends assault troops, gives random orders', 1],
] as const)('no boot slides or jumps and nobody stops dead in a real battle where the player %s, run %i', (player, seed) => {
  const random = seeded(seed * 7919)
  const rifles = onlyRifles(testMap)
  const withAssault = player.startsWith('also')
  vi.spyOn(Math, 'random').mockImplementation(seeded(seed))
  const battle = createBattle(withAssault ? { ...rifles, cards: [...rifles.cards, assaultTrooper] } : rifles, random)
  const { world } = battle
  const view = createSoldierView()
  const check = createBootCheck()
  const last = new Map<Soldier, { x: number; speed: number; jogs: boolean; stopping: boolean; brakes: number }>()
  const slid = new Map<string, number>()
  const found: string[] = []
  let movedOn = 0
  let brakedAgain = 0
  let bending = 0
  for (let step = 0; step < 130 / STEP; step++) {
    for (const card of battle.cards) deploy(battle, card, player === 'spams one lane' ? 1 : Math.floor(random() * 3))
    if (player.endsWith('gives random orders')) {
      const ready = world.squads.filter((squad) => squad.direction === 1 && canOrder(world, squad))
      if (ready.length > 0 && random() < STEP / 8) orderAdvance(world, ready[Math.floor(random() * ready.length)])
    }
    stepBattle(battle, STEP)
    const at = (man: Soldier) => `man ${man.id} at ${(step * STEP).toFixed(2)} s`
    for (const man of world.soldiers) {
      const before = last.get(man)
      const speed = before ? Math.abs(man.x - before.x) / STEP : man.speed
      let brakes = before?.brakes ?? 0
      if (before) {
        const isSeen = man.x > 0 && man.x < testMap.width
        // A blast stops him at once on purpose.
        if (isSeen && man.shaken === 0 && before.jogs && before.speed > walkSpeed + 1 && before.speed - speed > 4) found.push(`${at(man)} stops dead`)
        if (before.stopping && !man.stopping && speed > walkSpeed / 2) movedOn++
        if (!before.stopping && man.stopping && speed > 0 && ++brakes > 1) brakedAgain++
        if (speed === 0) brakes = 0
      }
      last.set(man, { x: man.x, speed, jogs: man.jogs || man.stopping, stopping: man.stopping, brakes })
    }
    view.step(world, STEP)
    for (const { soldier, pose, boot, slid: by, moved } of check(world, view.poseOf)) {
      const key = `${soldier.id}.${boot}`
      if (pose.kneel > 0 && pose.kneel < 1) bending++
      // A blast knocks him back on purpose.
      if (soldier.shaken > 0) {
        slid.delete(key)
        continue
      }
      const all = by === 0 ? 0 : (slid.get(key) ?? 0) + by
      slid.set(key, all)
      if (all > 0.5) found.push(`boot ${boot} of ${at(soldier)} slides`)
      // In a jog a boot in the air moves up to about 2.5 pixels a step.
      if (moved > 3.2) found.push(`boot ${boot} of ${at(soldier)} jumps`)
    }
  }
  expect(found).toEqual([])
  // Otherwise this proves nothing.
  expect(movedOn).toBeGreaterThan(5)
  expect(brakedAgain).toBeGreaterThan(2)
  expect(bending).toBeGreaterThan(100)
}, 60_000)
