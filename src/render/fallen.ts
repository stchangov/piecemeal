import { body as bodyEffect, type Death, type Throw } from '../data/effects.ts'
import type { FigurePart, PartKind } from '../data/types.ts'
import type { Soldier } from '../game/world.ts'
import type { createDebris } from './debris.ts'
import type { createDroppedGuns } from './droppedGuns.ts'
import { drawFigure, locate, looseStraps, type Place, type Pose } from './figure.ts'
import { between, ease } from './random.ts'

/** A dead soldier, from the killing hit until he fades away. */
export interface Fallen {
  soldier: Soldier
  place: Place
  death: Death
  /** How he stood when he died. */
  pose: Pose
  missing: ReadonlySet<number>
  age: number
  droppedWeapon: boolean
  lostHelmet: boolean
  landed: boolean
}

type Debris = ReturnType<typeof createDebris>
type DroppedGuns = ReturnType<typeof createDroppedGuns>

const LIFETIME = bodyEffect.stay + bodyEffect.fade
export const isGone = (body: Fallen): boolean => body.age >= LIFETIME

/** Pose is the living pose, still settling from the hit, that the fall is added to. */
export function stepFallen(body: Fallen, pose: Pose, debris: Debris, guns: DroppedGuns, dt: number): void {
  const { death } = body
  body.age += dt
  body.pose = pose
  if (!body.lostHelmet && body.age >= death.helmetAt) {
    dropHelmet(body, death.helmet, debris)
    body.lostHelmet = true
  }
  if (!body.droppedWeapon && body.age >= death.weaponAt) {
    dropGun(body, death.weapon, guns)
    body.droppedWeapon = true
  }
  if (!body.landed && body.age >= death.fallAt + death.fallTime) {
    body.landed = true
    addDust(body, debris)
  }
}

/** Where the middle of a part is now, on the map. */
const middleOf = (body: Fallen, part: FigurePart) =>
  locate(body.soldier.unit, body.place, fallingPose(body), part, part.x + part.w / 2, part.y + part.h / 2)

const partsOf = ({ soldier }: Fallen, kind: PartKind) => soldier.unit.figure.parts.filter((part) => part.kind === kind)

/** Speeds of something he lets go of, and how long it lies there. It fades together with the body. */
function thrownFrom({ place, age }: Fallen, { back, up, spin }: Throw) {
  const away = -place.direction
  return { vx: back * away, vy: -up, spin: spin * away, stay: bodyEffect.stay - age }
}

function dropHelmet(body: Fallen, thrown: Throw, debris: Debris): void {
  for (const part of partsOf(body, 'helmet')) {
    debris.add({ ...middleOf(body, part), ...home(body), ...thrownFrom(body, thrown), w: part.w, h: part.h, color: part.color })
  }
}

/** A gun falls in one piece. */
function dropGun(body: Fallen, thrown: Throw, guns: DroppedGuns): void {
  const straps = looseStraps(body.soldier.unit, body.place, fallingPose(body))
  const blocks = partsOf(body, 'gun').map((part) => ({ ...middleOf(body, part), w: part.w, h: part.h, color: part.color }))
  guns.add({ pieces: [...straps, ...blocks], ...home(body), ...thrownFrom(body, thrown), fade: bodyEffect.fade })
}

function addDust(body: Fallen, debris: Debris): void {
  const { dust } = bodyEffect
  const { figure } = body.soldier.unit
  const torso = figure.parts.find((part) => part.kind === 'body')
  if (!torso) return
  const spot = locate(body.soldier.unit, body.place, fallingPose(body), torso, 0, torso.y)
  for (let i = 0; i < dust.pieces; i++) {
    const size = between(dust.size)
    debris.add({
      ...home(body),
      x: spot.x,
      y: body.place.groundY - (size / 2) * home(body).scale,
      vx: between(dust.speed),
      vy: -between(dust.rise),
      w: size,
      h: size,
      color: dust.color,
      stay: dust.stay,
      fade: dust.fade,
    })
  }
}

const home = ({ soldier, place }: Fallen) => ({
  groundY: place.groundY,
  scale: soldier.unit.height / soldier.unit.figure.height,
})

export function drawFallen(ctx: CanvasRenderingContext2D, body: Fallen): void {
  ctx.globalAlpha = Math.min(1, (LIFETIME - body.age) / bodyEffect.fade)
  drawFigure(ctx, body.soldier.unit, body.place, fallingPose(body), body.missing)
  ctx.globalAlpha = 1
}

/** Adds the fall to the pose he died in. */
function fallingPose({ death, age, pose, droppedWeapon, lostHelmet }: Fallen): Pose {
  const fall = Math.min(1, Math.max(0, (age - death.fallAt) / death.fallTime)) ** 2
  const givingWay = ease(age, 0, death.giveWayTime) * (1 - fall)
  const letGoFrom = death.weaponAt - death.letGoTime / 6
  return {
    ...pose,
    // His knee straightens as he goes down, so he lies like anyone else.
    kneel: pose.kneel * (1 - fall),
    crouch: pose.crouch * (1 - fall),
    climb: pose.climb * (1 - fall),
    stand: Math.max(pose.stand, ease(age, 0, 0.2)),
    lean: pose.lean + death.lean * ease(age, death.staggerTime / 2, death.fallAt) * (1 - fall),
    look: death.nod * ease(age, 0, death.nodTime) * (1 - fall) + death.lyingNod * fall,
    spread: death.spread * givingWay,
    sink: death.sink * givingWay,
    letGo: ease(age, letGoFrom, letGoFrom + death.letGoTime),
    back: death.stagger * ease(age, 0, death.staggerTime) - death.slide * fall,
    // From on top of a wall he comes down to the ground.
    up: pose.up * (1 - fall) + death.lieHeight * fall,
    tip: death.fallAngle * fall,
    hideWeapon: droppedWeapon,
    hideHelmet: lostHelmet,
    hideEmpty: true,
  }
}
