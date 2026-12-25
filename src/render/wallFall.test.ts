import { describe, expect, it } from 'vitest'
import { downWallDeath, offWallDeath, overWallDeath, slideDeath, smallArmsDeaths, type Death } from '../data/deaths.ts'
import { testMap } from '../data/ww2/maps/test.ts'
import { STEP } from '../game/clock.ts'
import { garrison } from '../game/testMap.ts'
import { createWorld, type Soldier } from '../game/world.ts'
import { locate, type Pose } from './figure.ts'
import { createSoldierView } from './soldiers.ts'
import { testCanvas } from './testCanvas.ts'

const [rifleman] = testMap.cards
const { parts } = rifleman.figure
const scale = rifleman.height / rifleman.figure.height
const gunParts = parts.filter(({ kind }) => kind === 'gun')
const behindWall: Death[] = smallArmsDeaths.behindWall.map(({ death }) => death)

/** A man in his place in the line at a wall, killed on his knee. Tries until he gets the death asked for. */
function killed(direction: 1 | -1, wanted?: Death, change: Partial<Soldier> = {}, { place = 1, justShot = false, headshot = false } = {}) {
  for (;;) {
    const world = createWorld(testMap, () => 0.5)
    const squad = garrison(world, rifleman, 0, direction)
    const view = createSoldierView()
    const man = squad.men[place]
    Object.assign(man, { state: 'fighting', raised: 1, kneel: 1, ...change })
    if (justShot) world.events.push({ type: 'shot', soldier: man }, { type: 'hit', soldier: man, fatal: false })
    view.step(world, STEP)
    const spot = { x: man.x, groundY: testMap.lanes[0].groundY + man.across, direction }
    const middles = (pose: Pose) => parts.filter(({ kind }) => kind !== 'sling' && kind !== 'leg')
      .map((part) => locate(rifleman, spot, pose, part, part.kind === 'arm' ? part.x + 5 : part.x + part.w / 2, part.y + part.h / 2))
    const alive = middles(view.poseOf(man))
    world.events.push({ type: 'hit', soldier: man, fatal: true }, { type: 'died', soldier: man, headshot })
    world.soldiers = []
    view.step(world, 0)
    const [body] = view.bodies()
    if (wanted && body.death !== wanted) continue
    const wait = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds / STEP); i++) view.step(world, STEP)
    }
    /** Every block of his gun, lying or held. */
    const gun = () => {
      const { ctx, rects } = testCanvas()
      view.draw(ctx, world)
      return rects.filter(({ color, w }) => gunParts.some((part) => part.color === color && Math.abs(part.w * scale - w) < 0.01))
    }
    return { body, alive, spot, gun, wait, wall: squad.wall!, now: () => middles(view.bodyPose(body)), pose: () => view.bodyPose(body) }
  }
}

it('gives a man kneeling in his place behind a wall these three deaths and no others', () => {
  const seen = (...args: Parameters<typeof killed>) => new Set(Array.from({ length: 60 }, () => killed(...args).body.death))
  expect(seen(1)).toEqual(new Set(behindWall))
  // Not one who is still getting down, is not in his place, stands, or is hit in the head.
  for (const other of [seen(1, undefined, { kneel: 0.5 }), seen(1, undefined, { inLine: false }), seen(1, undefined, { kneel: 0 }, { place: 0 }), seen(1, undefined, {}, { headshot: true })]) {
    for (const death of [...behindWall, slideDeath]) expect(other).not.toContain(death)
  }
})

describe.each([1, -1] as const)('dying on one knee behind a wall, facing %i', (direction) => {
  it.each([['over', overWallDeath], ['down', downWallDeath], ['off', offWallDeath]] as const)('starts just as he was and goes on without a jump: %s', (_, death) => {
    const starts = [[{}, {}], [{ reload: 0.4, rounds: 0 }, {}], [{}, { justShot: true }]] as const
    for (const [change, more] of starts) {
      const { alive, now, wait } = killed(direction, death, change, more)
      let before = now()
      before.forEach((spot, i) => expect(Math.hypot(spot.x - alive[i].x, spot.y - alive[i].y)).toBeLessThan(0.1))
      for (let i = 0; i < 120; i++) {
        wait(STEP)
        const next = now()
        next.forEach((spot, k) => expect(Math.hypot(spot.x - before[k].x, spot.y - before[k].y)).toBeLessThan(4))
        before = next
      }
    }
  })

  it('keeps his boots where they are, on the ground', () => {
    const boots = parts.flatMap((part) => (part.kind === 'boot' ? [part] : []))
    for (const death of behindWall) {
      const { spot, pose, wait } = killed(direction, death)
      const at = () => boots.map((part) => locate(rifleman, spot, pose(), part, part.x + part.w / 2, part.y + part.h / 2))
      const before = at()
      wait(2)
      at().forEach(({ x, y }, i) => {
        expect(x).toBeCloseTo(before[i].x)
        expect(y).toBeCloseTo(before[i].y)
      })
    }
  })

  it('throws his gun over the wall, leaves it on top of the bags, or throws it back', () => {
    const { width, height } = testMap.cover
    const lies = (death: Death) => {
      const { gun, wait, wall, spot } = killed(direction, death)
      wait(3)
      const blocks = gun()
      expect(blocks).toHaveLength(gunParts.length)
      const middle = wall.x - (spot.groundY - testMap.lanes[0].groundY) * testMap.cover.slant
      return blocks.map(({ x, y }) => ({ past: (x - middle) * direction, high: spot.groundY - y }))
    }
    // Its butt can touch the foot of the bags, as on the page.
    const over = lies(overWallDeath)
    expect(over.reduce((sum, { past }) => sum + past, 0) / over.length).toBeGreaterThan(width / 2)
    for (const { high } of over) expect(high).toBeLessThan(6)
    for (const { past, high } of lies(downWallDeath)) {
      expect(Math.abs(past)).toBeLessThan(width / 2 + 2)
      expect(high).toBeGreaterThan(height - 4)
    }
    for (const { past, high } of lies(offWallDeath)) {
      expect(past).toBeLessThan(-width / 2)
      expect(high).toBeLessThan(6)
    }
  })

  it('ends folded over the bags, slumped behind them, or on his back', () => {
    const head = parts.find(({ kind }) => kind === 'head')!
    const headOf = (death: Death) => {
      const { spot, pose, wait } = killed(direction, death)
      wait(3)
      const { x, y } = locate(rifleman, spot, pose(), head, 0, -119)
      return { ahead: (x - spot.x) * direction, high: spot.groundY - y, hidesHelmet: pose().hideHelmet }
    }
    const [over, down, off] = [overWallDeath, downWallDeath, offWallDeath].map(headOf)
    expect(over.ahead).toBeGreaterThan(12)
    expect(down.ahead).toBeGreaterThan(8)
    expect(off.ahead).toBeLessThan(-15)
    expect(off.high).toBeLessThan(8)
    expect([over, down, off].map(({ hidesHelmet }) => hidesHelmet)).toEqual([true, false, true])
  })
})
