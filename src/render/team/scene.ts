import type { BodyStance, HelperStance, Spot, TeamLook } from '../../data/teamLook.ts'
import type { Lowering } from '../../data/effects.ts'
import type { WeaponDef } from '../../data/types.ts'
import { canFire, kneelsAtWeapon } from '../../game/crew.ts'
import type { Soldier } from '../../game/world.ts'
import { ease, fixedRandom } from '../random.ts'
import type { HopAt, TeamScene } from './draw.ts'
import { apart, mix, mixGunner, mixHelper, mixSpot, movedBy, movedGunner, NECK, onBody, onGun, placeGun, reachFor, type GunAt, type GunnerPose } from './joints.ts'
import { FAR_SHOULDER, helperReach, loadingAt, NEAR_SHOULDER, tossOf } from './load.ts'
import { canUnder, carrying, carryingWith, droppingAt, helperDroppingAt, helperDropTime, helperMoving, helperRisingAt, kneelingAt, risingAt, type Moving } from './moves.ts'
import { handSettles, SWING_ENDS, swungAt } from './swing.ts'

// Works out how a team looks from what the rules say about it. Nothing here changes the rules.

export type Where = 'open' | 'wall'

/** One man as his own legs have him, given from where he stands. */
export interface Walking {
  body: BodyStance
  /** The same, but as low as he still is on his knee. */
  low: BodyStance
  /** How his steps move what he carries, and how much he ducks. */
  moves: Moving
  /** Where he is drawn along his way, in figure units, and how far that is behind where he stands. */
  along: number
  back: number
  /** Whether he has come to a stop. */
  isStill: boolean
  /** Whether he is in his place at the wall. */
  isInPlace: boolean
  /** Where he is about to set the weapon up, or does now, from the moment he brakes for it. */
  setsUp?: Where
  /** Seconds until he stands, and how far he still goes until then. */
  stopsIn: number
  left: number
}

type Drawn = Pick<TeamScene, 'can' | 'spare' | 'empty' | 'belt' | 'reaches'> & { gunner: GunnerPose; helper?: HelperStance; pack: number }

/** What the drawing remembers about one team. */
export interface TeamState {
  gunner: Soldier
  helped: boolean
  /** How far down he was, which way he was going, and where. */
  share: number
  isRising: boolean
  where: Where
  /** How far the weapon has come from his shoulder to the front, and how far a gunner who is alone has set his can down before that, from 0 to 1. Then the same at the moment he started to go down. */
  swing: number
  puts: number
  since: { swing: number; puts: number }
  /** Where they are about to set it up. */
  setsUp?: Where
  /** How much each of the two ducks on his way, and how far behind his place he is drawn. */
  first: Pick<Walking, 'back'> & { duck: number }
  second: Pick<Walking, 'back'> & { duck: number }
  /** How far the helper is on his way down beside him, in seconds. */
  settled: number
  /** The share of the loading that had passed by the time the weapon was up on the wall. */
  loadedFrom: number
  /** Where the last loading was, to see when he throws the can. */
  planTime: number
  isAgain: boolean
  /** Seconds the weapon has been ready, and whether that was after a reload. */
  ready: number
  hadReload: boolean
  /** How far it is swung to a neighboring lane, from 0 to 1. */
  level: number
  /** Set while a helper who takes over gets to the weapon, which still stands where it was. */
  taking?: { from: HelperStance; gun: GunAt; can: Spot; where: Where; time: number; duck: number }
  /** Shots of the burst so far. */
  shots: number
  sinceShot: number
  /** How low he kept as a helper, right after he has taken over, and seconds since. */
  lowFrom?: { low: Lowering; time: number }
  /** Moves from the last picture to the new one when something unexpected happens. Time is how much of it has passed. */
  blend?: { from: Drawn; x: number; time: number }
  mode: string
  /** The last picture, and the spot on the map it was given from, in figure units along his way. */
  drawn?: Drawn
  x: number
  clock: number
}

/** Two pictures further apart than this, in figure units, do not follow from each other. */
const JUMP = 6

export const createTeamState = (gunner: Soldier): TeamState => ({
  gunner, helped: gunner.squad.men.length > 1, share: 0, isRising: false, where: 'open', swing: 0, puts: 0, since: { swing: 0, puts: 0 }, first: { back: 0, duck: 0 }, second: { back: 0, duck: 0 }, settled: 0, loadedFrom: 0, planTime: 0, isAgain: false,
  ready: 0, hadReload: false, level: 0, shots: 0, sinceShot: Infinity, mode: 'carry', x: 0, clock: 0,
})

/** A shot: the weapon hops. */
export function noteShot(state: TeamState): void {
  state.shots++
  state.sinceShot = 0
}

const some = (key: number, from: number, to: number): number => mix(from, to, fixedRandom(key * 7 + 3))

/** The bipod is not anchored: every shot lifts its feet a little and they skid back and return, each a little different. The weapon stays where it is set up. */
export function hopAt({ hop }: TeamLook, { shots, sinceShot }: Pick<TeamState, 'shots' | 'sinceShot'>, where: Where): HopAt | undefined {
  if (shots === 0 || sinceShot > 1) return undefined
  const { air: airTime } = hop
  const soft = where === 'wall' ? hop.wall : 1
  const q = Math.min(1, sinceShot / airTime)
  const air = 4 * q * (1 - q)
  const bite = Math.sin(Math.PI * Math.max(0, Math.min(1, (sinceShot - airTime) / 0.035)))
  const slid = sinceShot < airTime ? ease(sinceShot, 0, 0.05) * (1 - 0.3 * ease(sinceShot, 0.05, airTime)) : 0.7 * (1 - ease(sinceShot, airTime, 0.11))
  const skid = some(shots + 90, 1.2, 2.2)
  return {
    up: some(shots, 2.4, 4) * air * soft, skid: skid * slid * soft, rock: some(shots + 130, -0.025, 0.025) * air * soft, splay: (0.03 * bite - 0.015 * air) * soft,
    landed: sinceShot >= airTime ? { age: sinceShot - airTime, x: 0.7 * skid * soft } : undefined,
  }
}

/** What happened in this step that the view has to show by itself, all given from where the gunner stands. */
export interface TeamNews {
  /** A can he has just thrown away. */
  threw?: { from: Spot; helped: boolean; where: Where }
  /** Something came down here, so it throws up dust. */
  landed: Spot[]
}

/** Follows a team by one step. Walking is how each of the two moves on his own legs. */
export function stepTeam(state: TeamState, look: TeamLook, walkingOf: (man: Soldier, stoops?: Lowering) => Walking, laneTurn: number, dt: number, helperLow?: Lowering): TeamNews {
  const news: TeamNews = { landed: [] }
  const { squad } = state.gunner
  const { gunner } = squad.crew!
  const { weapon } = gunner.unit
  const team = weapon.team!
  state.clock += dt
  state.sinceShot += dt
  if (gunner !== state.gunner) takeOver(state, look, gunner)
  const helper = squad.men.find((man) => man !== gunner)
  const helped = helper !== undefined

  const live = walkingOf(gunner, stoopOf(state, look))
  const { along: x, moves: { duck } } = live
  const shift = state.x - x
  state.setsUp = live.setsUp
  state.first = { back: live.back, duck }
  // A helper who takes over may still be on his knee from before, or be held up on the way. That only counts once he is where the gunner was.
  const isAtWeapon = live.isInPlace && kneelsAtWeapon(gunner) && !gunner.stepping && gunner.state !== 'walking'
  if (state.taking && isCalledOff(state.taking.where, state, isAtWeapon)) state.taking = undefined
  // Once he is down at it, he only comes up again slowly, wherever he is sent.
  const isAtWall = isAtWeapon || (!state.taking && state.where === 'wall' && state.share > 0)
  const share = gunner.prone > 0 ? gunner.prone : isAtWall ? gunner.kneel : 0
  if (gunner.prone > 0) state.where = 'open'
  else if (share > 0) state.where = 'wall'
  if (share !== state.share) state.isRising = share < state.share
  if (share === 0) state.isRising = false
  const wasDown = state.share
  state.share = share
  const wasSwung = state.swing
  stepSwing(state, look, live, helped, dt)
  const { where } = state
  const { crew, men: { length: count } } = squad
  // A helper who gets to a standing weapon goes on loading from where it was.
  if (share < 1 && !state.taking) state.loadedFrom = crew!.loaded

  const carried = carryingWith(look, carrying(look, share > 0 ? live.body : live.low, live.moves), helped)
  const isUp = share === 1 && !state.isRising
  let drawn: Drawn
  let mode: string
  if (state.taking) {
    mode = 'taking'
    drawn = takingAt(state, look, live, team.takeOverTime, crew!.takeOver, shift, dt)
    if (share === 1 && crew!.takeOver === 0) state.taking = undefined
  } else if (share === 0 && state.swing === 0 && state.puts === 0) {
    mode = 'carry'
    drawn = { gunner: carried.pose, can: carried.can && canAt(carried.can, 0, -1, true), pack: 1 }
  } else if (share === 0 || (!isUp && !state.isRising)) {
    mode = share === 0 ? 'carry' : 'drop'
    drawn = settingUpAt(state, look, carried, live, helped)
    // Its legs come down just before it is at rest, and he a little before that or after it.
    if (where === 'open') {
      if (wasSwung < LANDS && state.swing >= LANDS) news.landed.push([look.open.gunner.gun[0] + look.bipod.feet[0][0] - 4, 0])
      if (wasDown < LIES && share >= LIES) news.landed.push([look.open.gunner.hip[0] + 40, 0])
    }
  } else if (!isUp) {
    mode = 'rise'
    const time = (1 - share) * look.riseTime
    const { pose, can } = risingAt(look, where, helped, carried.pose, time)
    drawn = { gunner: pose, can: can && canAt(can, 1 - ease(time, 0, 0.25), -1, true), pack: 1 }
  } else {
    mode = 'work'
    drawn = workingAt(state, look, weapon, helped, news, dt, helperLow)
    if (state.swing < SWING_ENDS) drawn.gunner.farHand = handSettles(look, drawn.gunner, state.swing)
  }
  if (mode !== 'work') {
    state.ready = 0
    state.hadReload = false
    state.planTime = 0
    state.isAgain = false
    state.level = 0
  } else {
    // Only a ready weapon points into another lane.
    state.level = Math.min(1, Math.max(0, state.level + (canFire(gunner) && gunner.reload === undefined ? dt : -dt) / look.times.level))
    drawn.gunner = swung(look, drawn.gunner, laneTurn * ease(state.level, 0, 1))
  }

  // Throwing himself down carries him on a little. He takes it back as he gets up.
  const slid = where === 'wall' ? 0 : state.isRising ? ease(share, 0, 1) : slideAt(look, share)
  const along = look.slides * slid

  if (helper) addHelper(state, look, walkingOf(helper), drawn, { along, mode, x }, dt)
  else state.settled = 0
  if (along) moveAll(drawn, along)

  mode += `${where}${count}${gunner.id}${state.settled >= helperDropTime(look)}`
  // In the middle of its swing the weapon moves fast, but every picture follows from the last.
  const swings = !state.mode.startsWith('rise') && wasSwung < SWING_ENDS && state.swing > 0 && Math.abs(state.swing - wasSwung) < 0.15 && helped === state.helped
  blend(state, look, drawn, mode, shift, dt, swings)
  state.helped = helped
  state.x = x
  if (news.threw) news.threw.from = [news.threw.from[0] + along, news.threw.from[1]]
  news.landed = news.landed.map(([a, b]) => [a + along, b])
  return news
}

/** How far the weapon has swung as its legs touch the ground, and how far down he is as his chest does. */
const LANDS = 0.95
const LIES = 0.64

/**
 * Follows the weapon on its way to the front. It starts while he brakes and lands as he gets down. If he has to go on after all it
 * goes back the way it came. One who is alone sets his can down first.
 */
function stepSwing(state: TeamState, { swing, putsDown }: TeamLook, { setsUp, stopsIn }: Walking, helped: boolean, dt: number): void {
  const { share } = state
  if (state.taking) {
    // The weapon is already standing.
    Object.assign(state, { swing: SWING_ENDS, puts: 1, since: { swing: 0, puts: 0 } })
    return
  }
  if (state.isRising || (share === 0 && state.swing > 1)) {
    Object.assign(state, { swing: 0, puts: 0, since: { swing: 0, puts: 0 } })
    return
  }
  if (share === 0 && setsUp) state.where = setsUp
  const { before, lasts, lands } = swing[state.where][helped ? 'helped' : 'alone']
  // With his helper gone, the can is already on the ground if the weapon is on its way.
  if (state.helped && !helped && state.swing > 0) state.puts = state.since.puts = 1
  if (share === 1) state.swing = state.swing < 1 ? SWING_ENDS : Math.min(SWING_ENDS, state.swing + dt / lasts)
  else if (share > 0) {
    const { since } = state
    const from = helped || since.puts === 1 ? 0 : putsDown.by
    if (!helped) state.puts = mix(since.puts, 1, Math.min(1, share / putsDown.by))
    state.swing = Math.min(SWING_ENDS, mix(since.swing, 1, Math.max(0, (share - from) / (lands - from))))
  } else {
    if (!setsUp) {
      state.swing = Math.max(0, state.swing - dt / lasts)
      if (state.swing === 0) state.puts = helped ? 0 : Math.max(0, state.puts - dt / putsDown.lasts)
    } else {
      if (!helped && stopsIn <= putsDown.before) state.puts = Math.min(1, state.puts + dt / putsDown.lasts)
      if (stopsIn <= before && (helped || state.puts === 1)) state.swing = Math.min(before / lasts, state.swing + dt / lasts)
    }
    state.since = { swing: state.swing, puts: state.puts }
  }
}

/** How low a gunner who is alone bends to set his can down. If he throws himself down at once, that takes him low enough. */
export function stoopOf({ since: { puts }, share, taking, isRising, helped, first }: TeamState, { putsDown: { stoops } }: TeamLook): Lowering | undefined {
  if (puts === 0 || helped || taking || isRising || share >= 0.5) return undefined
  // Ducked he is low enough as it is.
  const by = ease(puts, 0, 1) * (1 - ease(share, 0, 0.5)) * (1 - first.duck)
  return { hip: stoops.hip * by, tip: stoops.tip * by, neck: stoops.neck * by, nod: stoops.nod * by, gun: 0 }
}

/** On his way down, or just before, with the weapon on its way to the front. Left is how far he still slides until he stands. */
function settingUpAt({ where, share, swing, puts }: TeamState, look: TeamLook, carried: ReturnType<typeof carryingWith>, { left, moves: { duck } }: Walking, helped: boolean): Drawn {
  const { pose: from } = carried
  const place = look[where]
  const isOpen = where === 'open'
  let body = from
  if (share > 0) body = isOpen ? droppingAt(look, from, share * look.dropTime, duck) : kneelingAt(look, from, share, duck)
  // Everything is moved along by his slide later, but the weapon and the can come down where they will stand.
  const along = isOpen ? look.slides * slideAt(look, share) : 0
  const ahead = left + (isOpen ? look.slides : 0) - along
  const [x, y, turn] = place.gunner.gun
  const to = { gun: { x: x + ahead, y, turn, flip: 1 as const }, nearHand: place.gunner.nearHand, farHand: place.gunner.farHand }
  if (helped) return { gunner: swungAt(look, body, from, to, swing, 1 - duck), pack: 1 }
  const { lets, skids } = look.putsDown
  const letsGo: Spot = [lets[where][0] + left - along, lets[where][1]]
  const hand = mixSpot(onGun(from.gun, from.farHand), letsGo, ease(puts, 0, 1))
  const gunner = swungAt(look, body, from, to, swing, 1 - duck, hand)
  const held = canUnder(reachFor(onBody(gunner, gunner.farShoulder), hand))
  const can: Spot = [mix(held[0], place.can.alone + ahead, ease(swing, 0, skids)), mix(held[1], 0, ease(swing, 0, 0.15))]
  return { gunner, can: canAt(can, 0, -1, true), pack: 1 }
}

const canAt = ([x, y]: Spot, open: number, dir: 1 | -1, behind = false): NonNullable<Drawn['can']> => ({ x, y, open, dir, behind })

/** Whether a helper who takes over just picks the weapon up: he is sent on, or fights on somewhere else than where it stands. */
function isCalledOff(where: Where, { gunner, isRising, share }: TeamState, isAtWeapon: boolean): boolean {
  if (where === 'wall') return gunner.squad.wall === undefined || gunner.prone > 0
  // The way he goes is only worked out after this.
  return isAtWeapon || (gunner.prone > 0 ? isRising || gunner.prone < share : gunner.stepping || gunner.state !== 'fighting')
}

/** How far the helper is down beside the weapon, from 0 to 1. */
export const helperDownOf = ({ settled, share }: TeamState, look: TeamLook): number => ease(settled / helperDropTime(look), 0, 1) * Math.min(1, share * 2)

/** Whether a man of the team is on his way with his things, getting down with them, or down in his place. */
export function phaseOf(state: TeamState, look: TeamLook, man: Soldier): 'onHisWay' | 'settingUp' | 'down' {
  const { gunner, share, isRising, taking, settled, setsUp } = state
  if (gunner === man ? share === 1 : !isRising && settled >= helperDropTime(look)) return 'down'
  // Whoever takes over gets to a weapon that already stands.
  if (isRising || taking) return 'onHisWay'
  return setsUp || share > 0 ? 'settingUp' : 'onHisWay'
}

/** How much a man of the team still ducks. His head comes up as he gets down. */
export const duckOf = (state: TeamState, look: TeamLook, man: Soldier): number =>
  state.taking ? state.taking.duck * (1 - ease(state.taking.time, 0, look.times.blend)) : state.gunner === man ? state.first.duck * (1 - ease(state.share, 0, look.ducked.neckBy)) : state.second.duck * (1 - helperDownOf(state, look))

/** Whether the weapon stands by itself, on the ground or on the wall. */
export function isStanding({ drawn, share, taking, where }: TeamState, look: TeamLook): boolean {
  if (taking) return true
  const { gun } = drawn!.gunner
  const { hinge } = look.bipod
  // It may be swung to another lane, but its legs stay where they are.
  const [, legs] = onGun(gun, hinge)
  return share > 0.5 && gun.side === undefined && gun.flip === 1 && Math.abs(legs - look[where].gunner.gun[1]) < JUMP
}

/** The gunner has died. If the weapon was set up, it stays where it is until the helper has got to it. */
function takeOver(state: TeamState, look: TeamLook, gunner: Soldier): void {
  const { drawn } = state
  const duck = duckOf(state, look, gunner)
  if (drawn?.helper) {
    const { helper: from, gunner: before, can } = drawn
    const reach = helperReach(from)
    if (isStanding(state, look)) state.taking = { from, gun: before.gun, can: can ? [can.x, can.y] : canUnder(reach), where: state.where, time: 0, duck }
    // Else it was on the dead man's shoulder, and the helper takes it from there. From now on the gunner is the other man, so the next picture follows from how he was.
    state.drawn = {
      gunner: { ...before, ...from, nearHand: before.nearHand, farHand: before.farHand, nearShoulder: NEAR_SHOULDER, farShoulder: FAR_SHOULDER, nearAt: reach, farAt: from.farHand, tuck: undefined, under: undefined },
      can, pack: 1,
    }
  }
  Object.assign(state, { gunner, share: 0, isRising: false })
}

/** How much of his slide has passed once he is this far down. */
const slideAt = ({ dropTime, times }: TeamLook, share: number): number => 1 - Math.exp((-share * dropTime) / times.slide)

/** He gets down to a weapon that is already standing, brings his can along and pulls the weapon to him. */
function takingAt(state: TeamState, look: TeamLook, live: Walking, takes: number, left: number, shift: number, dt: number): Drawn {
  const taking = state.taking!
  taking.from = movedBy(taking.from, shift)
  taking.gun = { ...taking.gun, x: taking.gun.x + shift }
  taking.can = [taking.can[0] + shift, taking.can[1]]
  taking.time += dt
  const { share } = state
  // Behind a wall he first steps up to it, on his own legs.
  const isWall = taking.where === 'wall'
  const place = look[isWall ? 'wall' : 'open']
  const target: GunnerPose = { ...place.gunner, gun: { x: place.gunner.gun[0], y: place.gunner.gun[1], turn: place.gunner.gun[2], flip: 1 }, lid: 0, pull: 0 }
  const time = takes - left
  const goes = ease(share, 0, 1)
  // Everything is moved along by his slide later, but the weapon stays where it stands.
  const ahead = isWall ? 0 : look.slides * slideAt(look, share)
  const stood: GunAt = { ...taking.gun, x: taking.gun.x - ahead }
  const gunShare = isWall ? goes : ease(time, takes * 0.35, takes * 0.7)
  const carries = helperMoving(look, share > 0 ? live.body : live.low, live.moves)
  const from = isWall ? mixHelper(taking.from, carries, ease(taking.time, 0, 0.3)) : taking.from
  const hand = helperReach(from)
  const still: GunnerPose = { ...target, ...from, nearHand: target.nearHand, farHand: target.farHand, nearShoulder: NEAR_SHOULDER, farShoulder: FAR_SHOULDER, gun: stood, nearAt: hand, farAt: from.farHand }
  const gun = gunShare < 1 ? { ...stood, x: mix(stood.x, target.gun.x, gunShare), y: mix(taking.gun.y, target.gun.y, gunShare), turn: mix(taking.gun.turn, 0, gunShare) } : target.gun
  const drawn = { ...mixGunner(still, { ...target, gun }, goes), gun }
  // At a wall the can is in his hand on the way. In the open he shoves it up beside the weapon once he is down.
  const stands: Spot = [place.can.alone, 0]
  const carriedAt = mixSpot(taking.can, canUnder(hand), ease(taking.time, 0, 0.3))
  const can = isWall ? mixSpot(carriedAt, stands, goes) : mixSpot(taking.can, stands, ease(time, takes * 0.5, takes))
  return { gunner: drawn, can: canAt(can, 0, -1, !isWall || goes < 1), pack: 1 }
}

/** Loading, or ready and firing. */
function workingAt(state: TeamState, look: TeamLook, weapon: WeaponDef, helped: boolean, news: TeamNews, dt: number, helperLow?: Lowering): Drawn {
  const { gunner, where } = state
  const { loaded } = gunner.squad.crew!
  const { first, again, can: cans, spare: spareAt } = look[where]
  const who = helped ? 'helped' : 'alone'
  const isAgain = gunner.reload !== undefined
  const plan = (isAgain ? again : first)[who]
  const isDone = !isAgain && loaded === 1
  // Down in the open the plan starts where the drop ends. On a wall part of the time goes into lifting the weapon up.
  const starts = isAgain ? 0 : plan.gunner[0][0]
  const passed = isAgain ? gunner.reload! : where === 'wall' ? Math.max(0, (loaded - state.loadedFrom) / (1 - state.loadedFrom || 1)) : loaded
  const time = isDone ? Infinity : starts + passed * (plan.lasts - starts)
  const loading = loadingAt(look, where, helped, isAgain ? 'again' : 'first', Math.min(time, plan.lasts + 1), helperLow)
  if (isAgain) {
    const toss = tossOf(look, where, helped)
    if (state.isAgain && state.planTime < toss.at && time >= toss.at) news.threw = { from: toss.from, helped, where }
    const down = plan.freshCan![1]
    if (state.isAgain && state.planTime < down && time >= down) news.landed.push([cans[who], 0])
    state.hadReload = true
  }
  state.planTime = time
  state.isAgain = isAgain
  state.ready = isDone ? state.ready + dt : 0

  const { can, belt, empty } = loading
  const back = ease(state.ready, 0.4, 1.8)
  const drawn: Drawn = {
    gunner: loading.gunner, helper: loading.helper, can: can && { ...can, behind: false },
    pack: !helped ? 1 : isAgain ? Number(loading.hasFresh) : state.hadReload ? back : 1,
    empty: empty && { ...empty, dir: helped ? 1 : -1 },
  }
  if (!helped) drawn.spare = { x: spareAt, y: 0, open: 0, dir: -1, alpha: isAgain ? Number(loading.hasFresh) : isDone ? back : 0 }
  if (belt && can) {
    const fired = isDone ? weapon.magazine - gunner.rounds : 0
    drawn.belt = {
      ...belt, mouth: [can.x, can.y - 19.5], hangs: helped ? (where === 'open' ? 'low' : 'high') : where === 'wall' ? 'up' : 'straight',
      fired: fired > 0 ? fired - 1 + Math.min(1, state.sinceShot / 0.11) : 0, alpha: 1,
      sway: state.sinceShot < 2 ? 2.4 * Math.exp(-state.sinceShot * 9) * Math.sin(state.clock * 2 * Math.PI * 4) : 0,
    }
  }
  if (loading.helper) drawn.reaches = belt?.holder === 'helper' || (can !== undefined && apart(loading.helper.nearHand, [can.x, can.y - 20]) < 30)
  return drawn
}

/** Turns the whole weapon around the top of its legs. His hands go along. */
function swung({ bipod: { hinge } }: TeamLook, pose: GunnerPose, turn: number): GunnerPose {
  return turn === 0 ? pose : { ...pose, gun: placeGun(hinge, onGun(pose.gun, hinge), pose.gun.turn + turn) }
}

/** Adds the helper, who only goes down once he has caught up. */
function addHelper(state: TeamState, look: TeamLook, walking: Walking, drawn: Drawn, { along, mode, x }: { along: number; mode: string; x: number }, dt: number): void {
  const { where } = state
  const total = helperDropTime(look)
  const { duck } = walking.moves
  state.second = { back: walking.back, duck }
  const carries = movedBy(helperMoving(look, walking.body, walking.moves), walking.along - x)
  // The gunner's own slide is added to everything later.
  const own = movedBy(carries, -along)
  const plan = drawn.helper
  const isDown = mode === 'work' || mode === 'drop'
  if (isDown && (walking.isStill || state.settled > 0)) state.settled = Math.min(total, state.settled + dt)
  if (mode === 'carry') state.settled = 0
  if (mode === 'rise' && state.settled > 0) {
    const { pose, can } = helperRisingAt(look, where, own, (1 - state.share) * look.riseTime)
    drawn.helper = pose
    drawn.can = canAt(can, 1 - ease(1 - state.share, 0, 0.2), 1)
    return
  }
  if (plan && state.settled >= total) return
  // On his way, whatever the gunner is doing. Until he is there, the belt has to wait too.
  const { pose, can } = state.settled > 0 ? helperDroppingAt(look, where, own, state.settled, duck) : { pose: own, can: canUnder(helperReach(own)) }
  drawn.helper = pose
  drawn.can = canAt(can, 0, 1)
  drawn.belt = drawn.empty = undefined
  drawn.reaches = true
}

/** Moves everything along together. */
function moveAll(drawn: Drawn, x: number): void {
  const moved = <T extends { x: number }>(thing?: T): T | undefined => thing && { ...thing, x: thing.x + x }
  const at = ([a, b]: Spot): Spot => [a + x, b]
  drawn.gunner = movedGunner(drawn.gunner, x)
  if (drawn.helper) drawn.helper = movedBy(drawn.helper, x)
  drawn.can = moved(drawn.can)
  drawn.spare = moved(drawn.spare)
  if (drawn.empty) drawn.empty = { ...drawn.empty, at: at(drawn.empty.at) }
  if (drawn.belt) drawn.belt = { ...drawn.belt, mouth: at(drawn.belt.mouth), end: at(drawn.belt.end) }
}

/** How far a man or the weapon would jump from one picture to the next. */
function jumpOf(from: Drawn, to: Drawn, shift: number): number {
  const spots = ({ gunner, helper, can }: Drawn): Spot[] => [gunner.hip, onBody(gunner, NECK), onGun(gunner.gun, [4, -78]), onGun(gunner.gun, [95, -78]), can ? [can.x, can.y] : gunner.hip, ...(helper ? [helper.hip, onBody(helper, NECK)] : [])]
  const [a, b] = [spots(from), spots(to)]
  return Math.max(...a.slice(0, b.length).map(([x, y], i) => apart([x + shift, y], b[i])))
}

/** If the new picture does not follow from the last one, he moves over into it, even if he was still on his way into that one. */
function blend(state: TeamState, look: TeamLook, drawn: Drawn, mode: string, shift: number, dt: number, follows: boolean): void {
  if (state.drawn && mode !== state.mode && (state.blend || (!follows && jumpOf(state.drawn, drawn, shift) > JUMP))) {
    state.blend = { from: state.drawn, x: shift, time: 0 }
  } else if (state.blend) state.blend.x += shift
  state.mode = mode
  const { blend: going } = state
  if (going) {
    going.time += dt
    const share = ease(going.time, 0, look.times.blend)
    if (share < 1) {
      drawn.gunner = mixGunner(movedGunner(going.from.gunner, going.x), drawn.gunner, share)
      const { can } = going.from
      if (can && drawn.can) {
        const x = mix(can.x + going.x, drawn.can.x, share)
        if (drawn.belt) drawn.belt = { ...drawn.belt, mouth: [x, drawn.belt.mouth[1]] }
        drawn.can = { ...drawn.can, x, y: mix(can.y, drawn.can.y, share) }
      }
      if (going.from.helper && drawn.helper) drawn.helper = mixHelper(movedBy(going.from.helper, going.x), drawn.helper, share)
    } else state.blend = undefined
  }
  state.drawn = drawn
}
