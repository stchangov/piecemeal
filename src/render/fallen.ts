import { body as bodyEffect, type Death, type Throw } from '../data/effects.ts'
import type { FigurePart, PartKind } from '../data/types.ts'
import type { Soldier } from '../game/world.ts'
import type { createDebris } from './debris.ts'
import { drawFigure, locate, type Place, type Pose } from './figure.ts'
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

const LIFETIME = bodyEffect.stay + bodyEffect.fade
export const isGone = (body: Fallen): boolean => body.age >= LIFETIME

/** Pose is the living pose, still settling from the hit, that the fall is added to. */
export function stepFallen(body: Fallen, pose: Pose, debris: Debris, dt: number): void {
  const { death } = body
  body.age += dt
  body.pose = pose
  if (!body.lostHelmet && body.age >= death.helmetAt) {
    release(body, 'helmet', death.helmet, true, debris)
    body.lostHelmet = true
  }
  if (!body.droppedWeapon && body.age >= death.weaponAt) {
    release(body, 'gun', death.weapon, false, debris)
    body.droppedWeapon = true
  }
  if (!body.landed && body.age >= death.fallAt + death.fallTime) {
    body.landed = true
    addDust(body, debris)
  }
}

/** Lets go of every part of one kind. Each flies a little apart from the last. */
function release(body: Fallen, kind: PartKind, thrown: Throw, light: boolean, debris: Debris): void {
  const { unit } = body.soldier
  const back = -body.place.direction
  const pose = fallingPose(body)
  const middle = (part: FigurePart) => locate(unit, body.place, pose, part, part.x + part.w / 2, part.y + part.h / 2)
  unit.figure.parts
    .filter((part) => part.kind === kind)
    .forEach((part, index) =>
      debris.add({
        ...middle(part),
        ...home(body),
        vx: (thrown.back + index * 8) * back,
        vy: -thrown.up,
        spin: thrown.spin * back,
        w: part.w,
        h: part.h,
        color: part.color,
        light,
        // Fades together with the body.
        stay: bodyEffect.stay - body.age,
      }),
    )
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
