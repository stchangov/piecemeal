import type { MapDef } from '../../data/types.ts'
import type { Spot } from '../../data/teamLook.ts'
import { createBattle, deploy, stepBattle } from '../../game/battle.ts'
import { STEP } from '../../game/clock.ts'
import { isInPlace } from '../../game/line.ts'
import { canOrder, orderAdvance } from '../../game/orders.ts'
import { seeded } from '../../game/testMap.ts'
import type { Wall } from '../../game/walls.ts'
import { addSquad, type Soldier, type Squad } from '../../game/world.ts'
import { createSoldierView } from '../soldiers.ts'
import { apart, NECK, onBody, onGun } from './joints.ts'

/** The furthest anything may move in one step, in screen pixels. The muzzle is not checked, as it swings much faster than the rest. */
const MOST = { gun: 4, gunner: 3.5, helper: 3.5, can: 5, head: 2.5 }
/** The furthest a weapon may turn in one step, and the longest somebody may take to take it over, in seconds. */
const MOST_TURN = 0.45
const LONGEST = 8

export interface TeamBattle {
  /** What went wrong, and when. */
  problems: string[]
  /** How often a helper took over, and how often while they were under heavy fire or with nothing set up yet. */
  takeovers: number
  suppressed: number
  carried: number
  shots: number
}

/**
 * Plays a battle at random with gun teams on both sides, and looks at every single picture. On top of what the enemy does,
 * men of the teams are killed, suppressed and sent on at random moments, so a lot goes wrong at once. For tests.
 */
export function playTeamBattle(map: MapDef, seed: number, seconds: number): TeamBattle {
  const random = seeded(seed * 7919)
  const battle = createBattle(map, random)
  const { world } = battle
  const view = createSoldierView()
  const found: TeamBattle = { problems: [], takeovers: 0, suppressed: 0, carried: 0, shots: 0 }
  const last = new Map<Squad, { gunner: Soldier; isSetUp: boolean; spots: Partial<Record<keyof typeof MOST, Spot>>; turn: number; wall?: Wall; stood?: Spot; taking: number }>()
  /** Where each man's head was in the last picture, as drawn, so with how low he keeps. */
  const heads = new Map<Soldier, Spot>()
  const isNow = (every: number) => random() < STEP / every
  const teamUnits = [...map.cards, ...map.enemyHolds.map(({ unit }) => unit)].filter(({ weapon }) => weapon.team)

  for (let step = 0; step < seconds / STEP; step++) {
    const at = `run ${seed}, ${(step * STEP).toFixed(2)} s`
    for (const card of battle.cards) if (isNow(4)) deploy(battle, card, Math.floor(random() * map.lanes.length))
    for (const unit of teamUnits) {
      const direction = map.cards.includes(unit) ? 1 : -1
      if (isNow(9) && world.squads.filter(({ crew }) => crew).length < 6) addSquad(world, unit, Math.floor(random() * map.lanes.length), direction)
    }
    for (const squad of world.squads) {
      if (!squad.crew) continue
      // Mostly once it is set up, as that is when most can go wrong.
      if (squad.men.length > 1 && isNow(squad.crew.loaded === 1 ? 4 : 30)) squad.crew.gunner.health = 0
      else if (isNow(40)) squad.men[squad.men.length - 1].health = 0
      if (isNow(15)) Object.assign(squad.suppression, { level: 1, quiet: 0 })
      if (isNow(12) && canOrder(world, squad)) orderAdvance(world, squad)
    }
    stepBattle(battle, STEP)
    for (const { type, soldier } of world.events) {
      if (type !== 'shot' || !soldier.squad.crew) continue
      found.shots++
      const { kneel, prone, squad } = soldier
      if (prone < 1 && kneel < 1) found.problems.push(`${at}: fires while still getting down (kneel ${kneel.toFixed(2)}, prone ${prone.toFixed(2)})`)
      // Whoever was shot in the same moment has already been replaced.
      if (soldier.health > 0 && (squad.crew!.gunner !== soldier || squad.crew!.takeOver > 0 || squad.crew!.loaded < 1)) found.problems.push(`${at}: fires a gun that is not his or not ready`)
      if (squad.crew!.gunner === soldier && prone < 1 && !isInPlace(world, soldier)) found.problems.push(`${at}: fires away from the gunner's place`)
    }
    view.step(world, STEP)

    for (const squad of world.squads) {
      const state = view.teams.stateOf(squad)
      if (!state?.drawn) continue
      const { gunner } = squad.crew!
      const { height, figure, weapon } = gunner.unit
      const scale = height / figure.height
      const { drawn, x } = state
      const onMap = (spot?: Spot): Spot | undefined => spot && [(spot[0] + x) * scale, spot[1] * scale]
      const spots = {
        gun: onMap(onGun(drawn.gunner.gun, [4, -78])), gunner: onMap(drawn.gunner.hip), helper: onMap(drawn.helper?.hip),
        can: onMap(drawn.can && [drawn.can.x, drawn.can.y]),
      }
      if (!Object.values(spots).flat().every((value) => value === undefined || Number.isFinite(value))) found.problems.push(`${at}: a place that is not a number`)
      const poses = view.teams.posesOf(squad, view.duckingOf)!
      for (const one of [poses.gunner, poses.helper]) {
        if (!one) continue
        const head = onMap(onBody(one.pose, [NECK[0], NECK[1] + one.low.neck]))!
        const from = heads.get(one.man)
        if (from && apart(from, head) > MOST.head) found.problems.push(`${at}: the head of the ${one === poses.gunner ? 'gunner' : 'helper'} jumps ${apart(from, head).toFixed(1)} pixels (${state.mode})`)
        heads.set(one.man, head)
      }
      const before = last.get(squad)
      const { taking } = state
      const turn = drawn.gunner.gun.turn + (drawn.gunner.gun.flip < 0 ? Math.PI : 0)
      const now = { gunner, isSetUp: state.share === 1, spots, turn, wall: squad.wall, stood: taking && (before?.gunner === gunner ? before.stood : before?.spots.gun), taking: taking ? (before?.taking ?? 0) + STEP : 0 }
      last.set(squad, now)
      // It stands by itself until he is nearly down and pulls it in.
      if (taking && now.stood && (taking.where === 'wall' ? state.share === 0 : state.share < 0.8) && apart(now.stood, spots.gun!) > 0.5) found.problems.push(`${at}: the gun moves ${apart(now.stood, spots.gun!).toFixed(1)} pixels before he is at it (${taking.where}, down ${state.share.toFixed(2)})`)
      if (now.taking > LONGEST) found.problems.push(`${at}: takes forever to take over`)
      if (before && drawn.gunner.gun.side === undefined && Math.abs(Math.sin((turn - before.turn) / 2)) * 2 > MOST_TURN) found.problems.push(`${at}: the gun turns at once`)
      if (before) {
        const isNew = before.gunner !== gunner
        if (isNew) {
          found.takeovers++
          if (squad.suppression.level > 0.5) found.suppressed++
          if (!state.taking) found.carried++
          // Only if he has to move anyway does he take it along.
          if (before.isSetUp && !state.taking && before.wall === squad.wall && !['walking', 'lowering'].includes(gunner.state) && !gunner.stepping) found.problems.push(`${at}: a gun that stood is picked up at once`)
          // The helper of the last picture is the gunner of this one.
          before.spots.gunner = before.spots.helper
        }
        for (const part of ['gun', 'gunner', 'helper', 'can'] as const) {
          const [from, to] = [before.spots[part], spots[part]]
          // While he reloads a can is thrown away and the next one brought, which is not the same can.
          if (!from || !to || (part === 'can' && gunner.reload !== undefined)) continue
          const moved = apart(from, to)
          if (moved > MOST[part]) found.problems.push(`${at}: the ${part} jumps ${moved.toFixed(1)} pixels (${state.mode})`)
        }
      }
      // A weapon that is up on the bags stands there on its bipod, with him right behind it.
      if (!state.blend && state.share === 1 && state.where === 'wall') {
        if (!isInPlace(world, gunner)) found.problems.push(`${at}: the gun is up on the bags without him being there`)
        const { bipod: { hinge }, wall: { gunner: { gun: [x, y] } } } = weapon.team!.look!
        if (apart(onGun(drawn.gunner.gun, hinge), [x + hinge[0] - 4, y]) > 1) found.problems.push(`${at}: the gun does not stand on the bags`)
      }
      if (gunner.prone === 1 && !state.blend && drawn.gunner.tip < 0.9) found.problems.push(`${at}: drawn upright while he lies down`)
    }
    for (const man of heads.keys()) if (man.health <= 0) heads.delete(man)
    for (const squad of last.keys()) if (squad.men.length === 0) last.delete(squad)
  }
  return found
}
