import { describe, expect, it } from 'vitest'
import type { Spot } from '../../data/teamLook.ts'
import { testMap } from '../../data/ww2/maps/test.ts'
import { enemyRifleman, machineGunner, rifleman } from '../../data/ww2/units.ts'
import { orderAdvance } from '../../game/orders.ts'
import { garrison, seeded, withoutWalls } from '../../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type Soldier } from '../../game/world.ts'
import { createSoldierView } from '../soldiers.ts'
import { testCanvas } from '../testCanvas.ts'
import { beltPath } from './belt.ts'
import { apart, onGun } from './joints.ts'
import { tumbleAt } from './load.ts'
import type { TeamState } from './scene.ts'

const STEP = 1 / 60
const look = machineGunner.weapon.team!.look!
type Where = 'open' | 'wall'

/** A gunner, with or without his helper, and enemies who only stand there. */
function fight(where: Where, helped: boolean, direction: 1 | -1 = 1) {
  const world = createWorld(where === 'wall' ? testMap : withoutWalls(testMap), seeded(5))
  const squad = where === 'wall' ? garrison(world, machineGunner, 1, direction) : addSquad(world, machineGunner, 1, direction)
  if (where === 'open') squad.men.forEach((man, i) => (man.x = 480 - direction * (230 + i * 14)))
  if (!helped) {
    squad.men.pop()
    world.soldiers = [...squad.men]
  }
  const enemies = addSquad(world, { ...(direction === 1 ? enemyRifleman : rifleman), health: 1e9, weapon: { ...rifleman.weapon, range: 1 }, walkSpeed: 0, jogSpeed: 0 }, 1, -direction as 1 | -1)
  enemies.men.forEach((man, i) => (man.x = squad.men[0].x + direction * (200 + i * 14)))
  const view = createSoldierView()
  let state: TeamState | undefined
  const run = (seconds: number, each: () => void = () => {}) => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      stepWorld(world, STEP)
      view.step(world, STEP)
      state = view.teams.stateOf(squad)
      each()
    }
  }
  const until = (done: () => boolean, most = 40) => {
    for (let i = 0; i < most / STEP && !done(); i++) run(STEP)
    expect(done()).toBe(true)
  }
  const kill = (man: Soldier) => {
    man.health = 0
    world.events.push({ type: 'hit', soldier: man, fatal: true })
  }
  const sendOn = () => {
    world.squads = world.squads.filter((other) => other !== enemies)
    world.soldiers = [...squad.men]
    orderAdvance(world, squad)
  }
  const drawn = () => {
    const canvas = testCanvas()
    view.draw(canvas.ctx, world)
    return canvas
  }
  run(STEP)
  return { world, squad, view, run, until, kill, sendOn, drawn, now: () => state!, crew: () => squad.crew! }
}

/** Where some spots of a team are on the map, in figure units along its way. */
const spotsOf = ({ drawn, x }: TeamState): Spot[] => {
  const { gunner: { gun, hip } } = drawn!
  return [hip, onGun(gun, [4, -78]), onGun(gun, [95, -78])].map(([a, b]) => [a + x, b])
}

const everyWay = (['open', 'wall'] as const).flatMap((where) => [true, false].map((helped) => [where, helped] as const))

describe.each(everyWay)('a gun team, %s, with a helper: %s', (where, helped) => {
  it('moves without a jump from setting up to firing, reloading and getting up again', () => {
    const { run, until, sendOn, squad, now, crew } = fight(where, helped)
    let before = spotsOf(now())
    let most = 0
    const watch = () => {
      const after = spotsOf(now())
      after.forEach((spot, i) => (most = Math.max(most, apart(spot, before[i]))))
      expect(after.flat().every(Number.isFinite)).toBe(true)
      before = after
    }
    const { gunner } = crew()
    let loads = 0
    for (let i = 0; i < 45 / STEP; i++) {
      const was = gunner.reload
      run(STEP, watch)
      if (was !== undefined && gunner.reload === undefined) loads++
    }
    expect(loads).toBeGreaterThan(0)
    sendOn()
    run(3, watch)
    expect(gunner.prone + gunner.kneel).toBe(0)
    // The muzzle swings fastest, and 40 units are less than 10 pixels on the way up from one sixtieth of a second to the next.
    expect(most).toBeLessThan(40)
    until(() => squad.men[0].state !== 'lowering')
  })

  it('never squashes the gun, however it is turned', () => {
    const { run, drawn, sendOn } = fight(where, helped)
    const barrel = machineGunner.figure.parts.find(({ color }) => color === '#7c7c7c')!
    const scale = machineGunner.height / machineGunner.figure.height
    const check = () => {
      const tip = drawn().rects.filter(({ color }) => color === barrel.color)
      expect(tip).toHaveLength(1)
      expect(tip[0].w).toBeCloseTo(barrel.w * scale)
      expect(tip[0].h).toBeCloseTo(barrel.h * scale)
    }
    run(2, check)
    run(6)
    sendOn()
    run(2, check)
  })

  it('has the belt in the gun by the time it can fire, and throws one can away for each reload', () => {
    const { until, now, crew, view, run } = fight(where, helped)
    until(() => now().shots > 0)
    expect(now().drawn!.belt!.holder).toBe('feed')
    expect(now().drawn!.gunner.lid).toBe(0)
    until(() => crew().gunner.reload !== undefined)
    expect(view.teams.left()).toBe(0)
    until(() => view.teams.left() > 0, 5)
    expect(view.teams.left()).toBe(1)
    run(look.thrown.stay + look.thrown.fade + 0.1)
    expect(view.teams.left()).toBe(0)
    until(() => crew().gunner.reload === undefined)
    expect(now().drawn!.can!.open).toBeCloseTo(1, 1)
  })
})

describe('a gun team that is called off in the middle of something', () => {
  it.each([['open', 0.4], ['open', 0.65], ['wall', 0.3], ['wall', 0.45]] as const)('gets up without a jump: %s, %d seconds in', (where, after) => {
    const { until, run, now, crew, sendOn } = fight(where, true)
    until(() => crew().gunner.prone + (where === 'wall' ? crew().gunner.kneel : 0) > 0)
    run(after)
    let before = spotsOf(now())
    let most = 0
    let hips = 0
    sendOn()
    run(3, () => {
      const after = spotsOf(now())
      after.forEach((spot, i) => (most = Math.max(most, apart(spot, before[i]))))
      hips = Math.max(hips, apart(after[0], before[0]))
      before = after
    })
    expect(most).toBeLessThan(40)
    expect(hips).toBeLessThan(5)
    expect(now().drawn!.gunner.gun.flip).toBe(-1)
  })
})

describe('a gun team that loses a man', () => {
  it.each(['open', 'wall'] as const)('leaves the gun standing until the helper has got to it: %s', (where) => {
    const { until, run, now, kill, crew, squad } = fight(where, true)
    until(() => now().shots > 0)
    run(1)
    const before = spotsOf(now())[1]
    const [gunner, helper] = squad.men
    kill(gunner)
    run(0.1)
    expect(crew().gunner).toBe(helper)
    expect(now().taking).toBeDefined()
    expect(apart(spotsOf(now())[1], before)).toBeLessThan(12)
    until(() => now().taking === undefined, 5)
    run(0.5)
    expect(now().drawn!.gunner.gun.flip).toBe(1)
    expect(spotsOf(now())[1][1]).toBeCloseTo(look[where].gunner.gun[1], 0)
  })

  it.each([0.6, 1.2, 1.45])('picks the gun up without a jump if he is sent off the wall %d seconds into taking over', (after) => {
    const { until, run, now, kill, sendOn, squad } = fight('wall', true)
    until(() => now().shots > 0)
    kill(squad.men[0])
    run(after)
    let before = spotsOf(now())
    let most = 0
    sendOn()
    run(3, () => {
      const next = spotsOf(now())
      most = Math.max(most, apart(next[0], before[0]))
      before = next
    })
    expect(most).toBeLessThan(6)
    expect(now().taking).toBeUndefined()
    expect(now().drawn!.gunner.gun.flip).toBe(-1)
  })

  it('keeps the looks of the helper who takes over', () => {
    const { until, run, now, kill, squad, drawn, view, world } = fight('open', true)
    until(() => now().shots > 0)
    kill(squad.men[0])
    run(9)
    expect(view.bodies()).toHaveLength(0)
    expect(world.squads).toContain(squad)
    const torso = (figure = machineGunner.figure) => figure.parts.find(({ kind }) => kind === 'body')!.color
    const colors = drawn().rects.map(({ color }) => color)
    expect(colors).toContain(torso(machineGunner.helperFigure))
    expect(colors).not.toContain(torso())
  })

  it('goes on alone if the helper dies in the middle of a reload', () => {
    const { until, run, now, kill, squad, crew } = fight('open', true)
    until(() => crew().gunner.reload !== undefined)
    run(4)
    kill(squad.men[1])
    run(0.5)
    expect(now().drawn!.helper).toBeUndefined()
    const shots = now().shots
    until(() => now().shots > shots, 12)
  })

  it.each([['open', true], ['wall', false]] as const)('leaves nothing behind for good once everybody is dead: %s', (where, helped) => {
    const { until, run, now, kill, squad, view, world } = fight(where, helped)
    until(() => now().shots > 0)
    for (const man of squad.men) kill(man)
    run(0.1)
    expect(world.squads).not.toContain(squad)
    // The gun and the can.
    expect(view.teams.left()).toBe(2)
    run(8)
    expect(view.teams.left()).toBe(0)
    expect(view.teams.stateOf(squad)).toBeUndefined()
  })

  it('lies where he was when he is killed behind his gun', () => {
    const { until, now, kill, squad, view, run } = fight('open', true)
    until(() => now().shots > 0)
    kill(squad.men[0])
    run(1)
    const [body] = view.bodies()
    expect(body.death.limp).toBeDefined()
    const { limbs } = view.bodyPose(body)
    expect(limbs!.tip).toBeCloseTo(body.death.limp!.tip)
  })
})

describe('the ammo belt', () => {
  const at = { mouth: [-43, -19] as Spot, end: [67, -31] as Spot, hangs: 'low' as const, seated: 1, sway: 0, alpha: 1 }

  it('gets shorter with every round, until none is left', () => {
    const lengths = [0, 1, 25, 49, 50].map((fired) => beltPath(look, { ...at, fired }, 50).left)
    expect(lengths).toEqual([50, 49, 25, 1, 0].map((rounds) => rounds * look.belt.perRound))
  })

  it('drops its loose end to the ground once it has left the can', () => {
    // Out of a helper's can at a wall it hangs high above the ground.
    const high = { ...at, mouth: [-52, -19] as Spot, end: [27, -86] as Spot, hangs: 'high' as const }
    const middle = (fired: number) => beltPath(look, { ...high, fired }, 50).points[18][1]
    expect(middle(0)).toBeLessThan(-20)
    expect(middle(45)).toBeCloseTo(-4)
  })
})

describe('a can that is thrown away', () => {
  it('comes to rest where it was thrown to, and never sinks into the ground', () => {
    for (const to of [-137, -150, -163]) {
      for (let time = 0; time < 1; time += 0.05) expect(tumbleAt([-77, -24], to, 34, 1, time).y).toBeLessThanOrEqual(-10)
      const rest = tumbleAt([-77, -24], to, 34, 1, 3)
      expect(rest.x).toBeCloseTo(to)
      expect(tumbleAt([-77, -24], to, 34, 1, 0.9)).toEqual(rest)
    }
  })
})
