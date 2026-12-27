import { describe, expect, it } from 'vitest'
import type { Spot } from '../../data/teamLook.ts'
import { testMap } from '../../data/ww2/maps/test.ts'
import { enemyRifleman, machineGunner, rifleman } from '../../data/ww2/units.ts'
import { orderAdvance } from '../../game/orders.ts'
import { garrison, seeded, withoutWalls } from '../../game/testMap.ts'
import { addSquad, createWorld, stepWorld, type Soldier } from '../../game/world.ts'
import { noWounds, struckNow, wound } from '../hits.ts'
import { createSoldierView } from '../soldiers.ts'
import { testCanvas } from '../testCanvas.ts'
import { beltPath } from './belt.ts'
import { apart, onGun } from './joints.ts'
import { tumbleAt } from './load.ts'
import type { TeamState } from './scene.ts'

const STEP = 1 / 60
const look = machineGunner.weapon.team!.look!
type Where = 'open' | 'wall'

/** A gunner, with or without his helper, and enemies who only stand there. Short is in the open, just before he gets to his wall. */
function fight(where: Where | 'short', helped: boolean, direction: 1 | -1 = 1) {
  const world = createWorld(where === 'open' ? withoutWalls(testMap) : testMap, seeded(5))
  const squad = where === 'wall' ? garrison(world, machineGunner, 1, direction) : addSquad(world, machineGunner, 1, direction)
  if (where !== 'wall') squad.men.forEach((man, i) => (man.x = 480 - direction * ((where === 'short' ? 170 : 230) + i * 14)))
  if (where === 'short') squad.entering = false
  if (!helped) {
    squad.men.pop()
    world.soldiers = [...squad.men]
  }
  const enemies = addSquad(world, { ...(direction === 1 ? enemyRifleman : rifleman), health: 1e9, weapon: { ...rifleman.weapon, range: 1 }, walkSpeed: 0, jogSpeed: 0 }, 1, -direction as 1 | -1)
  enemies.men.forEach((man, i) => (man.x = squad.men[0].x + direction * ((where === 'short' ? 40 : 200) + i * 14)))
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

  it('has the loader stand up again if the last enemy is gone before he gets down, even with nowhere to go', () => {
    const { world, squad, until, run, now, kill } = fight('open', true)
    until(() => now().shots > 0)
    const { map } = world
    world.map = { ...map, player: { ...map.player, stop: squad.men[1].x } }
    world.rules = { ...world.rules, breaksThrough: false }
    kill(squad.men[0])
    world.squads = [squad]
    world.soldiers = [...squad.men]
    run(2)
    expect(squad.men).toHaveLength(1)
    expect(squad.men[0].state).toBe('standing')
    expect(now().taking).toBeUndefined()
    expect(now().mode.startsWith('carry')).toBe(true)
  })

  it('leaves the gun on the bags until he gets there, just as fast under heavy fire', () => {
    const took = [false, true].map((underFire) => {
      const { until, run, now, kill, squad } = fight('wall', true)
      until(() => now().shots > 0)
      run(1)
      const before = spotsOf(now())[1]
      kill(squad.men[0])
      run(STEP)
      let steps = 0
      until(() => {
        steps++
        if (underFire) Object.assign(squad.suppression, { level: 1, quiet: 0 })
        expect(apart(spotsOf(now())[1], before)).toBeLessThan(12)
        return now().taking === undefined
      }, 8)
      return steps
    })
    expect(took[1]).toBe(took[0])
  })

  it.each([['wall', 0.1], ['wall', 0.6], ['wall', 1.2], ['open', 0.1], ['open', 0.6]] as const)('leaves the gun standing if the helper dies as well before he has got to it: %s, %d seconds later', (where, after) => {
    const { until, run, now, kill, squad, drawn } = fight(where, true)
    until(() => now().shots > 0)
    run(1)
    const barrelAt = () => drawn().rects.find(({ color }) => color === '#7c7c7c')!
    kill(squad.men[0])
    run(after)
    const before = barrelAt()
    kill(squad.men[0])
    run(1)
    expect(squad.men).toHaveLength(0)
    expect(Math.hypot(barrelAt().x - before.x, barrelAt().y - before.y)).toBeLessThan(2)
  })

  it('leaves a gun that is aimed into another lane standing too', () => {
    const { until, run, now, kill, squad, world } = fight('wall', true)
    until(() => now().shots > 0)
    for (const enemy of world.soldiers.filter(({ direction }) => direction === -1)) enemy.lane = enemy.squad.lane = 2
    until(() => now().level === 1)
    kill(squad.men[0])
    run(0.1)
    expect(now().taking).toBeDefined()
  })

  it('does not put the gun up while he is still on his knee behind the wall, if the gunner dies on his way down to it', () => {
    const { until, run, now, kill, squad } = fight('wall', true)
    squad.men[0].kneel = 0.2
    run(STEP)
    kill(squad.men[0])
    run(0.4, () => expect(now().share).toBe(0))
    until(() => now().share === 1, 8)
    expect(squad.men[0].x).toBeCloseTo(squad.wall!.x - 20, 0)
  })

  it('gets down to a gun on the ground where it stands, even if his squad has a wall to go to', () => {
    const { until, now, kill, squad } = fight('short', true)
    until(() => now().shots > 0)
    expect(squad.wall).toBeDefined()
    kill(squad.men[0])
    let lying = 0
    until(() => {
      const { taking, drawn, blend } = now()
      if (taking && !blend && squad.men[0].prone === 1) {
        lying++
        expect(drawn!.gunner.tip).toBeGreaterThan(1)
      }
      // Never up at the height of the bags.
      if (squad.men[0] && taking && !blend) expect(drawn!.gunner.gun.y).toBeGreaterThan(-35)
      return squad.men.length === 1 && taking === undefined
    })
    expect(lying).toBeGreaterThan(10)
  })

  it('moves smoothly if he is sent on right after the gunner has died', () => {
    for (const after of [0.05, 0.1, 0.15, 0.2]) {
      const { until, run, now, kill, sendOn, squad } = fight('wall', true)
      until(() => now().shots > 0)
      kill(squad.men[0])
      run(after)
      let before = spotsOf(now())
      sendOn()
      run(1, () => {
        const next = spotsOf(now())
        expect(apart(next[1], before[1])).toBeLessThan(20)
        before = next
      })
    }
  })

  it('keeps the looks of the helper who takes over', () => {
    const { until, run, now, kill, squad, drawn, view, world } = fight('open', true)
    until(() => now().shots > 0)
    kill(squad.men[0])
    run(9)
    // A headshot can have killed one of the enemies.
    expect(view.bodies().filter(({ soldier }) => soldier.squad === squad)).toHaveLength(0)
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

describe('a man of a gun team who is hit but lives', () => {
  it.each([['open', 0], ['open', 1], ['wall', 0], ['wall', 1]] as const)('jerks back a little, while the gun and the other man stay put: %s, man %d', (where, index) => {
    const { until, run, view, world, squad } = fight(where, true)
    until(() => view.teams.stateOf(squad)!.shots > 0)
    run(0.5)
    // The same moment, drawn with and without it.
    const wounds = noWounds()
    wound(wounds, machineGunner.figure, 'shoulder', 'single')
    const struck = struckNow(wounds, 0)
    const drawnWith = (isHit: boolean) => {
      const canvas = testCanvas()
      const layers = view.teams.layers(world, ({ x, direction }) => ({ x, groundY: 300, direction }), (man) => ({
        figure: man.rank === 0 ? machineGunner.figure : machineGunner.helperFigure!, missing: new Set<number>(), struck: isHit && man === squad.men[index] ? struck : undefined,
      }), view.duckingOf)
      for (const { draw } of layers) draw(canvas.ctx)
      return canvas.rects
    }
    const [calm, hit] = [drawnWith(false), drawnWith(true)]
    const skin = machineGunner.figure.parts.find(({ kind }) => kind === 'head')!.color
    // A hurt body is drawn in more blocks, so parts are found by their color. The helper is drawn first.
    const headsOf = (rects: typeof calm) => {
      const heads = rects.filter(({ color }) => color === skin)
      expect(heads).toHaveLength(2)
      return index === 1 ? heads : heads.toReversed()
    }
    const [[his, other], [hisHit, otherHit]] = [headsOf(calm), headsOf(hit)]
    expect(Math.hypot(his.x - hisHit.x, his.y - hisHit.y)).toBeGreaterThan(1)
    expect(Math.hypot(his.x - hisHit.x, his.y - hisHit.y)).toBeLessThan(5)
    expect(his.x).toBeGreaterThan(hisHit.x)
    expect(otherHit).toEqual(other)
    const barrelOf = (rects: typeof calm) => rects.find(({ color }) => color === '#7c7c7c')
    expect(barrelOf(calm)).toBeDefined()
    expect(barrelOf(hit)).toEqual(barrelOf(calm))
  })

  it('shows in the game', () => {
    const { until, run, view, world, squad } = fight('wall', true)
    until(() => view.teams.stateOf(squad)!.shots > 0)
    const tips: number[] = []
    const { layers } = view.teams
    view.teams.layers = (on, placeOf, lookOf, duckingOf) => layers(on, placeOf, (man) => {
      const look = lookOf(man)
      tips.push(look.struck?.tip ?? 0)
      return look
    }, duckingOf)
    world.events.push({ type: 'hit', soldier: squad.men[1], fatal: false })
    run(STEP)
    view.draw(testCanvas().ctx, world)
    expect(tips.filter((tip) => tip !== 0)).toHaveLength(1)
  })
})

describe('a burst', () => {
  it.each(['open', 'wall'] as const)('shakes the gun, but never moves the man behind it more than a hair: %s', (where) => {
    const { until, run, view, squad, drawn } = fight(where, true)
    until(() => view.teams.stateOf(squad)!.shots > 0)
    const head = machineGunner.figure.parts.find(({ kind }) => kind === 'head')!
    const scale = machineGunner.height / machineGunner.figure.height
    // The flash has the same color, so his head is found by its size too.
    const isHead = ({ color, w, h }: { color: string; w: number; h: number }) => color === head.color && Math.abs(w / scale - head.w) < 2 && Math.abs(h / scale - head.h) < 2
    const heads: number[] = []
    const barrels: number[] = []
    // Long enough for a whole burst and the pause after it.
    run(3, () => {
      const { rects } = drawn()
      // The helper and the enemies have heads of the same color. The nearest to where he stands is his.
      const x = squad.men[0].x
      const [his] = rects.filter(isHead).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))
      heads.push((his.x - x) / scale)
      barrels.push(rects.find(({ color }) => color === '#7c7c7c')!.x / scale)
    })
    const spread = (all: number[]) => Math.max(...all) - Math.min(...all)
    expect(view.teams.stateOf(squad)!.shots).toBeGreaterThan(8)
    expect(spread(heads)).toBeLessThan(4)
    expect(spread(barrels)).toBeGreaterThan(5)
  })
})

describe('the gunner while he fires', () => {
  it.each(everyWay)('never moves his body more than half a pixel: %s, helped %s', (where, helped) => {
    const { until, run, view, squad, drawn } = fight(where, helped)
    until(() => view.teams.stateOf(squad)!.shots > 0)
    const body = machineGunner.figure.parts.find(({ kind }) => kind === 'body')!
    const scale = machineGunner.height / machineGunner.figure.height
    const isBody = ({ color, w, h }: { color: string; w: number; h: number }) => color === body.color && Math.abs(w / scale - body.w) < 2 && Math.abs(h / scale - body.h) < 2
    const spots: { x: number; y: number }[] = []
    run(3, () => {
      const { x } = squad.men[0]
      const [his] = drawn().rects.filter(isBody).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))
      spots.push(his)
    })
    expect(view.teams.stateOf(squad)!.shots).toBeGreaterThan(8)
    // Between any two pictures, as the last one can be in the middle of a burst.
    const most = Math.max(...spots.flatMap((one) => spots.map(({ x, y }) => Math.hypot(x - one.x, y - one.y))))
    expect(most).toBeGreaterThan(0.1)
    expect(most).toBeLessThanOrEqual(0.5)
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
      for (let time = 0; time < 1; time += 0.05) expect(tumbleAt(look.thrown, [-77, -24], to, 34, 1, time).y).toBeLessThanOrEqual(-10)
      const rest = tumbleAt(look.thrown, [-77, -24], to, 34, 1, 3)
      expect(rest.x).toBeCloseTo(to)
      expect(tumbleAt(look.thrown, [-77, -24], to, 34, 1, 0.9)).toEqual(rest)
    }
  })
})
