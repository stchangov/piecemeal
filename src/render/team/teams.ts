import { body as bodyEffect, debris as debrisLook } from '../../data/effects.ts'
import type { Spot, TeamLook } from '../../data/teamLook.ts'
import type { FigurePart, UnitDef } from '../../data/types.ts'
import { isGunner } from '../../game/crew.ts'
import type { Direction, Soldier, Squad, World } from '../../game/world.ts'
import type { createCasings } from '../casings.ts'
import { throwCasingAt } from '../casings.ts'
import type { createDebris } from '../debris.ts'
import type { createDroppedGuns, GunPiece } from '../droppedGuns.ts'
import type { Limbs, Place } from '../figure.ts'
import { between } from '../random.ts'
import { drawGun, drawTeam, drawTurnedCan, type ManLook, type TeamScene } from './draw.ts'
import { limbsFrom, onGun, turned, type GunAt } from './joints.ts'
import { tumbleAt } from './load.ts'
import { createTeamState, hopAt, isStanding, noteShot, stepTeam, type TeamState, type Walking } from './scene.ts'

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

/** Dust off the ground where something comes down. */
const DUST = { pieces: 6, size: [5, 10], speed: [-95, 95], rise: [30, 120], color: '#a8a294', stay: 0.2, fade: 0.2 } as const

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
  walkingOf: (man: Soldier) => Walking
  placeOf: (man: Soldier) => Place
  /** How far his weapon points below level for a neighboring lane, in radians. */
  laneTurnOf: (man: Soldier) => number
}

export function createTeams({ debris, guns, casings }: Pieces) {
  const teams = new Map<Squad, TeamState>()
  let left: Left[] = []

  function step(world: World, { walkingOf, placeOf, laneTurnOf }: Hooks, dt: number): void {
    for (const thing of left) thing.age += dt
    left = left.filter(({ age, stay, fade }) => age < stay + fade)
    for (const [squad, state] of teams) {
      if (squad.men.length > 0) continue
      leaveWeapon(state, placeOf(state.gunner))
      teams.delete(squad)
    }
    for (const squad of world.squads) {
      const look = squad.crew && teamLookOf(squad.crew.gunner.unit)
      if (!look) continue
      let state = teams.get(squad)
      if (!state) teams.set(squad, (state = createTeamState(squad.crew!.gunner)))
      const { threw, landed } = stepTeam(state, look, walkingOf, laneTurnOf(squad.crew!.gunner), dt)
      const place = placeOf(state.gunner)
      const scale = scaleOf(state.gunner.unit)
      if (threw) throwCan(look, place, scale, look[threw.where].toss, threw)
      for (const spot of landed) addDust(place, scale, spot)
    }
  }

  function throwCan(look: TeamLook, place: Place, scale: number, toss: TeamLook['open']['toss'], { from, helped }: { from: Spot; helped: boolean }): void {
    const who = helped ? 'helped' : 'alone'
    const dir = helped ? 1 : -1
    // Never quite the same spot twice.
    const to = toss[who] + between([-toss.spread / 2, toss.spread / 2])
    const { stay, fade, high } = look.thrown
    left.push({ look, place, scale, age: 0, stay, fade, draw: (ctx, age) => drawTurnedCan(ctx, look, { ...tumbleAt(from, to, high[who], dir, age), dir }) })
  }

  function addDust({ x, groundY, direction }: Place, scale: number, spot: Spot): void {
    for (let i = 0; i < DUST.pieces; i++) {
      const size = between(DUST.size)
      debris.add({
        x: x + spot[0] * scale * direction, y: groundY - (size / 2) * scale, groundY, scale, w: size, h: size, color: DUST.color,
        vx: between(DUST.speed), vy: -between(DUST.rise), stay: DUST.stay, fade: DUST.fade,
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
    guns.add({ pieces: loosePieces(gunOf(unit), gun, place, scale), groundY: place.groundY, scale, vx: 0, vy: 0, spin: place.direction, stay, fade })
  }

  /** He has fired: the weapon hops and a casing drops out. */
  function shoot(man: Soldier, place: Place): void {
    const state = teams.get(man.squad)
    const { casing } = man.unit.weapon
    if (!state?.drawn) return
    noteShot(state)
    if (!casing) return
    const [x, y] = onGun(state.drawn.gunner.gun, [casing.x, casing.y])
    const scale = scaleOf(man.unit)
    throwCasingAt(casings, casing, { x: place.x + x * scale * place.direction, y: place.groundY + y * scale }, place, scale)
  }

  /** How a man of a team holds his body now, and whether he lies down. Undefined while he is on his feet. */
  function bodyOf(man: Soldier): { limbs: Limbs; lies: boolean } | undefined {
    const state = teams.get(man.squad)
    if (!state?.drawn) return undefined
    const isFirst = state.gunner === man
    const body = isFirst ? state.drawn.gunner : state.drawn.helper
    if (!body || state.mode.startsWith('carry')) return undefined
    return { limbs: limbsFrom(body, shiftOf(state, man)), lies: isFirst && state.where === 'open' && state.share > 0.5 }
  }

  /** From where the gunner stands to where this man does, in figure units. */
  const shiftOf = ({ x }: TeamState, man: Soldier): number => x - (man.x * man.direction) / scaleOf(man.unit)

  /** One layer for each team, and for everything left behind. */
  function layers(world: World, placeOf: Hooks['placeOf'], lookOf: (man: Soldier) => ManLook) {
    const men = world.squads.flatMap((squad) => {
      const state = teams.get(squad)
      if (!state?.drawn || !squad.crew) return []
      const { gunner } = squad.crew
      const { unit } = gunner
      const look = teamLookOf(unit)!
      const { drawn } = state
      const helper = squad.men.find((man) => !isGunner(man))
      const place = placeOf(gunner)
      const scene: TeamScene = {
        ...place, scale: scaleOf(unit), gunner: { pose: drawn.gunner, look: lookOf(gunner) },
        helper: helper && drawn.helper && { pose: drawn.helper, look: lookOf(helper), pack: drawn.pack },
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

  return { step, shoot, bodyOf, layers, stateOf: (squad: Squad) => teams.get(squad), left: (): number => left.length }
}

/** The blocks of a weapon as it is held, so it can fall in one piece. */
function loosePieces(blocks: readonly FigurePart[], gun: GunAt, { x, groundY, direction }: { x: number; groundY: number; direction: Direction }, scale: number): GunPiece[] {
  return blocks.map((part) => {
    const tilt = part.tilt ?? 0
    const [a, b] = turned(0, part.h / 2, tilt)
    const [atX, atY] = onGun(gun, [part.x + part.w / 2 + a, part.y + b])
    return { x: x + atX * scale * direction, y: groundY + atY * scale, angle: (gun.turn + tilt * gun.flip) * direction, w: part.w, h: part.h, color: part.color }
  })
}
