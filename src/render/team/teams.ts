import { body as bodyEffect, debris as debrisLook, suppressedLook, type Lowering } from '../../data/effects.ts'
import type { Spot, TeamLook } from '../../data/teamLook.ts'
import type { FigurePart, UnitDef } from '../../data/types.ts'
import { isGunner } from '../../game/crew.ts'
import type { Direction, Soldier, Squad, World } from '../../game/world.ts'
import type { createCasings } from '../casings.ts'
import { throwCasingAt } from '../casings.ts'
import type { createDebris } from '../debris.ts'
import type { createDroppedGuns, GunPiece } from '../droppedGuns.ts'
import type { Limbs, Place } from '../figure.ts'
import { addLowering, duckedHead, duckedNow, loweredBy, mixLowering, NOT_LOW, type Ducking } from '../lowering.ts'
import { between, ease } from '../random.ts'
import { drawGun, drawTeam, drawTurnedCan, type ManLook, type TeamScene } from './draw.ts'
import { limbsFrom, lowered, loweredGunner, onGun, turned, type GunAt } from './joints.ts'
import { tumbleAt } from './load.ts'
import { createTeamState, duckOf, helperDownOf, hopAt, isStanding, noteShot, phaseOf, stepTeam, stoopOf, type TeamState, type Walking } from './scene.ts'

// All teams that work a heavy weapon together, and what they leave lying around.

/** Something left behind, in figure units from a spot on the map. */
interface Left {
  look: TeamLook
  place: Place
  scale: number
  age: number
  stay: number
  fade: number
  draw(ctx: CanvasRenderingContext2D, age: number): void
}

interface Pieces {
  debris: ReturnType<typeof createDebris>
  guns: ReturnType<typeof createDroppedGuns>
  casings: ReturnType<typeof createCasings>
}

const teamLookOf = ({ weapon }: UnitDef): TeamLook | undefined => weapon.team?.look
const scaleOf = ({ height, figure }: UnitDef): number => height / figure.height
const gunOf = ({ figure }: UnitDef): FigurePart[] => figure.parts.filter(({ kind }) => kind === 'gun')

/** Whether he is drawn together with the others of his team. */
export const isDrawnInTeam = ({ squad, unit }: Soldier): boolean => squad.crew !== undefined && teamLookOf(unit) !== undefined

const helperUnits = new WeakMap<UnitDef, UnitDef>()

/** The unit as this man looks. Whoever came in as a helper keeps looking like one. */
export function unitOf({ unit, rank }: Soldier): UnitDef {
  if (!unit.helperFigure || rank === 0) return unit
  let helper = helperUnits.get(unit)
  if (!helper) helperUnits.set(unit, (helper = { ...unit, figure: unit.helperFigure }))
  return helper
}

interface Hooks {
  walkingOf: (man: Soldier, stoops?: Lowering) => Walking
  placeOf: (man: Soldier) => Place
  /** How far his weapon points below level for a neighboring lane, in radians. */
  laneTurnOf: (man: Soldier) => number
  duckingOf: (man: Soldier) => Ducking
}

export function createTeams({ debris, guns, casings }: Pieces) {
  const teams = new Map<Squad, TeamState>()
  /** Each weapon as it was last drawn, and from where, so it falls from just there. */
  const shown = new WeakMap<TeamState, { place: Place; gun: GunAt }>()
  let left: Left[] = []

  /** How low he would keep at full suppression, for what he is doing now. */
  function fullLowOf(state: TeamState, look: TeamLook, man: Soldier): Lowering {
    const isFirst = state.gunner === man
    const { standing, [state.where]: down } = isFirst ? suppressedLook.gunner : suppressedLook.helper
    const low = mixLowering(standing, down, isFirst ? ease(state.share, 0, 1) : helperDownOf(state, look))
    if (!isFirst) return low
    const { lowFrom } = state
    const change = (to: Lowering) => (lowFrom ? mixLowering(lowFrom.low, to, ease(lowFrom.time, 0, suppressedLook.changes)) : to)
    if (state.where === 'open' || !state.drawn) return change(low)
    // Alone behind a wall he already sinks down to load, so there is less left to go.
    const { from, over } = look.sinksLow
    const left = Math.max(0, Math.min(1, (from - state.drawn.gunner.hip[1]) / over))
    return change({ ...low, hip: low.hip * left, tip: low.tip * left, nod: low.nod * left, neck: low.neck * (0.5 + 0.5 * left) })
  }

  /** How low a man of a team keeps under heavy fire, on top of how he is drawn. */
  function lowOf(state: TeamState, look: TeamLook, man: Soldier, ducking: Ducking, ducked = duckedHead(ducking)): Lowering {
    const low = loweredBy(ducking, fullLowOf(state, look, man))
    const duck = duckOf(state, look, man)
    return duck === 0 ? low : mixLowering(low, ducked, duck)
  }

  /** A helper who takes over moves smoothly from how low a helper keeps to how low a gunner does. */
  function stepLowFrom(state: TeamState, look: TeamLook, gunner: Soldier, dt: number): void {
    if (state.gunner !== gunner) state.lowFrom = { low: fullLowOf(state, look, gunner), time: 0 }
    else if (state.lowFrom && (state.lowFrom.time += dt) >= suppressedLook.changes) state.lowFrom = undefined
  }

  /** The gunner as he is drawn. The weapon goes along with him while he carries it. */
  const gunnerOf = (state: TeamState, look: TeamLook, low: Lowering) =>
    loweredGunner(state.drawn!.gunner, low, state.taking ? 0 : 1 - ease(state.isRising ? state.share : state.swing, 0, 1), look.carry.shoulder)

  function step(world: World, { walkingOf, placeOf, laneTurnOf, duckingOf }: Hooks, dt: number): void {
    for (const thing of left) thing.age += dt
    left = left.filter(({ age, stay, fade }) => age < stay + fade)
    for (const [squad, state] of teams) {
      if (squad.men.length > 0) continue
      leaveWeapon(state, placeOf(state.gunner))
      teams.delete(squad)
    }
    const squads = [...world.squads, ...world.through]
    for (const squad of teams.keys()) if (!squads.includes(squad)) teams.delete(squad)
    for (const squad of squads) {
      const look = squad.crew && teamLookOf(squad.crew.gunner.unit)
      if (!look) continue
      let state = teams.get(squad)
      if (!state) teams.set(squad, (state = createTeamState(squad.crew!.gunner)))
      stepLowFrom(state, look, squad.crew!.gunner, dt)
      const { threw, landed } = stepTeam(state, look, walkingOf, laneTurnOf(squad.crew!.gunner), dt, helperLowOf(state, look, squad, duckingOf))
      const place = placeOf(state.gunner)
      const scale = scaleOf(state.gunner.unit)
      shown.set(state, { place, gun: gunnerOf(state, look, lowOf(state, look, state.gunner, duckingOf(state.gunner))).gun })
      if (threw) throwCan(look, place, scale, look[threw.where].toss, threw)
      for (const spot of landed) addDust(look, place, scale, spot)
    }
  }

  function helperLowOf(state: TeamState, look: TeamLook, squad: Squad, duckingOf: Hooks['duckingOf']): Lowering | undefined {
    const helper = squad.men.find((man) => !isGunner(man))
    return helper && lowOf(state, look, helper, duckingOf(helper))
  }

  function throwCan(look: TeamLook, place: Place, scale: number, toss: TeamLook['open']['toss'], { from, helped }: { from: Spot; helped: boolean }): void {
    const who = helped ? 'helped' : 'alone'
    const dir = helped ? 1 : -1
    // Never quite the same spot twice.
    const to = toss[who] + between([-toss.spread / 2, toss.spread / 2])
    const { stay, fade, high } = look.thrown
    left.push({ look, place, scale, age: 0, stay, fade, draw: (ctx, age) => drawTurnedCan(ctx, look, { ...tumbleAt(look.thrown, from, to, high[who], dir, age), dir }) })
  }

  function addDust({ dust }: TeamLook, { x, groundY, direction }: Place, scale: number, spot: Spot): void {
    for (let i = 0; i < dust.pieces; i++) {
      const size = between(dust.size)
      debris.add({
        x: x + spot[0] * scale * direction, y: groundY - (size / 2) * scale, groundY, scale, w: size, h: size, color: dust.color,
        vx: between(dust.speed), vy: -between(dust.rise), stay: dust.stay, fade: dust.fade,
      })
    }
  }

  /** Nobody is left to take the weapon. Set up, it stays standing. Else it falls off his shoulder. */
  function leaveWeapon(state: TeamState, place: Place): void {
    const { drawn, gunner: { unit } } = state
    const look = teamLookOf(unit)
    if (!drawn || !look) return
    const scale = scaleOf(unit)
    const { stay, fade } = bodyEffect
    const { can, gunner: { gun } } = drawn
    if (can) left.push({ look, place, scale, age: 0, stay, fade, draw: (ctx, age) => drawTurnedCan(ctx, look, { x: can.x, y: Math.min(can.y + (debrisLook.gravity * age * age) / 2, 0) - 10, turn: 0, open: can.open, dir: can.dir }) })
    if (isStanding(state, look)) {
      const still: GunAt = { ...gun }
      left.push({ look, place, scale, age: 0, stay, fade, draw: (ctx) => drawGun(ctx, look, gunOf(unit), still, { lid: drawn.gunner.lid, pull: 0, sinceShot: Infinity }) })
      return
    }
    const last = shown.get(state) ?? { place, gun }
    guns.add({ pieces: loosePieces(gunOf(unit), last.gun, last.place, scale), groundY: place.groundY, scale, vx: 0, vy: 0, spin: place.direction, stay, fade })
  }

  /** He has fired: the weapon hops and a casing drops out. Says where the end of the barrel is on the map. */
  function shoot(man: Soldier, place: Place): { x: number; y: number } | undefined {
    const state = teams.get(man.squad)
    const { casing } = man.unit.weapon
    if (!state?.drawn) return undefined
    noteShot(state)
    const scale = scaleOf(man.unit)
    const { gun } = state.drawn.gunner
    const onMap = (spot: Spot) => {
      const [x, y] = onGun(gun, spot)
      return { x: place.x + x * scale * place.direction, y: place.groundY + y * scale }
    }
    if (casing) throwCasingAt(casings, casing, onMap([casing.x, casing.y]), place, scale)
    const barrel = gunOf(man.unit).at(-1)!
    return onMap([barrel.x + barrel.w, barrel.y + barrel.h / 2])
  }

  /** How a man of a team holds his body now, and whether he lies down. Undefined while he is on his feet. */
  function bodyOf(man: Soldier, ducking: Ducking): { limbs: Limbs; lies: boolean; low: Lowering } | undefined {
    const state = teams.get(man.squad)
    if (!state?.drawn) return undefined
    const isFirst = state.gunner === man
    const body = isFirst ? state.drawn.gunner : state.drawn.helper
    if (!body || state.mode.startsWith('carry')) return undefined
    const low = lowOf(state, teamLookOf(man.unit)!, man, ducking)
    return { low, limbs: limbsFrom(lowered(body, low), shiftOf(state, man)), lies: isFirst && state.where === 'open' && state.share > 0.5 }
  }

  /** How low he keeps, also while he is on his feet. */
  function lowOfMan(man: Soldier, ducking: Ducking): Lowering {
    const state = teams.get(man.squad)
    if (!state) return NOT_LOW
    const look = teamLookOf(man.unit)!
    // On his feet his whole body is lowered this way.
    const low = lowOf(state, look, man, ducking, state.mode.startsWith('carry') ? duckedNow(ducking, man.unit.gaits.jog.lean) : undefined)
    const stoops = state.gunner === man && state.share === 0 ? stoopOf(state, look) : undefined
    return stoops ? addLowering(low, stoops) : low
  }

  /** Both men as they are drawn, and how low they keep. */
  function posesOf(squad: Squad, duckingOf: Hooks['duckingOf']) {
    const state = teams.get(squad)
    if (!state?.drawn || !squad.crew) return undefined
    const { gunner } = squad.crew
    const look = teamLookOf(gunner.unit)!
    const low = lowOf(state, look, gunner, duckingOf(gunner))
    const helper = squad.men.find((man) => !isGunner(man))
    const helperLow = helperLowOf(state, look, squad, duckingOf)
    return {
      gunner: { man: gunner, low, pose: gunnerOf(state, look, low) },
      helper: helper && helperLow && state.drawn.helper && { man: helper, low: helperLow, pose: lowered(state.drawn.helper, helperLow) },
    }
  }

  /** From where the gunner stands to where this man does, in figure units. */
  const shiftOf = ({ x, gunner, first, second }: TeamState, man: Soldier): number =>
    x - (man.x * man.direction) / scaleOf(man.unit) + (man === gunner ? first : second).back

  /** What a man of a team is up to, and how long after his gunner he ducks, for how he moves. */
  function phaseOfMan(man: Soldier) {
    const state = teams.get(man.squad)
    const look = teamLookOf(man.unit)!
    const { late, dropsBack } = look.ducked
    return { phase: state ? phaseOf(state, look, man) : ('onHisWay' as const), isFirst: isGunner(man), late, dropsBack }
  }

  /** One layer for each team, and for everything left behind. */
  function layers(world: World, placeOf: Hooks['placeOf'], lookOf: (man: Soldier) => Omit<ManLook, 'neck'>, duckingOf: Hooks['duckingOf']) {
    const men = [...world.squads, ...world.through].flatMap((squad) => {
      const state = teams.get(squad)
      const poses = posesOf(squad, duckingOf)
      if (!state?.drawn || !poses) return []
      const { gunner, helper } = poses
      const { unit } = gunner.man
      const look = teamLookOf(unit)!
      const { drawn } = state
      const place = placeOf(gunner.man)
      const scene: TeamScene = {
        ...place, scale: scaleOf(unit), gunner: { pose: gunner.pose, look: { ...lookOf(gunner.man), neck: gunner.low.neck } },
        helper: helper && { pose: helper.pose, look: { ...lookOf(helper.man), neck: helper.low.neck }, pack: drawn.pack },
        can: drawn.can, spare: drawn.spare, empty: drawn.empty, belt: drawn.belt, reaches: drawn.reaches,
        sinceShot: state.sinceShot, hop: hopAt(look, state, state.where),
      }
      return [{ y: place.groundY, draw: (ctx: CanvasRenderingContext2D) => drawTeam(ctx, look, scene, unit.weapon) }]
    })
    const things = left.map(({ place, scale, age, stay, fade, draw }) => ({
      y: place.groundY,
      draw(ctx: CanvasRenderingContext2D) {
        ctx.save()
        ctx.globalAlpha *= Math.min(1, (stay + fade - age) / fade)
        ctx.translate(place.x, place.groundY)
        ctx.scale(scale * place.direction, scale)
        draw(ctx, age)
        ctx.restore()
      },
    }))
    return [...things, ...men]
  }

  return { step, shoot, bodyOf, lowOf: lowOfMan, phaseOf: phaseOfMan, posesOf, layers, stateOf: (squad: Squad) => teams.get(squad), left: (): number => left.length }
}

/** The blocks of a weapon as it is held, so it can fall in one piece. */
function loosePieces(blocks: readonly FigurePart[], gun: GunAt, { x, groundY, direction }: { x: number; groundY: number; direction: Direction }, scale: number): GunPiece[] {
  const { side, fold = 0, ...flat } = gun
  return blocks.map((part) => {
    // Turning over, its legs swing round on their hinge while everything else changes its place across it, just as it is drawn.
    const isLeg = part.tilt !== undefined
    const tilt = isLeg ? part.tilt! + (side === undefined ? 0 : (Math.PI - 2 * part.tilt!) * fold) : 0
    const [a, b] = turned(0, part.h / 2, tilt)
    const [atX, atY] = onGun(isLeg ? flat : gun, [part.x + part.w / 2 + a, part.y + b])
    return { x: x + atX * scale * direction, y: groundY + atY * scale, angle: (gun.turn + tilt * gun.flip) * direction, w: part.w, h: part.h, color: part.color }
  })
}
