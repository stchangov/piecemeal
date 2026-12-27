import { lastShot, type Death, type Move, type Throw } from '../data/deaths.ts'
import { body as bodyEffect, suppressedLook } from '../data/effects.ts'
import type { FigurePart, PartKind, UnitDef } from '../data/types.ts'
import type { Soldier } from '../game/world.ts'
import { throwCasing, type createCasings } from './casings.ts'
import type { createDebris } from './debris.ts'
import type { createDroppedGuns } from './droppedGuns.ts'
import { isMagazineOff } from './reload.ts'
import type { Struck } from './hits.ts'
import { drawFigure, locate, looseStraps, type Limbs, type Place, type Pose } from './figure.ts'
import { mixLowering, NOT_LOW } from './lowering.ts'
import { between, ease } from './random.ts'
import { blownPose, thrownDown, type BlownStart } from './blown.ts'
import { limpLimbs } from './limp.ts'
import { slidingLimbs, type SlideStart } from './slide.ts'
import { unitOf } from './team/teams.ts'
import { settleFeet } from './walk.ts'
import { wallLimbs, type WallStart } from './wallFall.ts'

/** A dead soldier, from the killing hit until he fades away. */
export interface Fallen {
  soldier: Soldier
  place: Place
  death: Death
  /** How he stood when he died. */
  pose: Pose
  missing: ReadonlySet<number>
  age: number
  /** Shots his weapon has fired on the way down. */
  shots: number
  droppedWeapon: boolean
  lostHelmet: boolean
  /** Where his helmet came off, if it rolls away. */
  helmetFrom?: { x: number; y: number; angle: number }
  landed: boolean
  /** How he was jogging, if he slides. */
  slideFrom?: SlideStart
  /** How he knelt, if he falls behind a wall. */
  wallFrom?: WallStart
  /** How he lay, if he was lying down. */
  limpFrom?: Limbs
  /** How he stood, if a blast throws him. */
  blownFrom?: BlownStart
}

type Debris = ReturnType<typeof createDebris>
type DroppedGuns = ReturnType<typeof createDroppedGuns>

/** Where the pieces that come off him go. */
interface Pieces {
  debris: Debris
  guns: DroppedGuns
  casings: ReturnType<typeof createCasings>
}

const LIFETIME = bodyEffect.stay + bodyEffect.fade
export const isGone = (body: Fallen): boolean => body.age >= LIFETIME

/** Pose is the living pose, still settling from the hit, that the fall is added to. */
export function stepFallen(body: Fallen, pose: Pose, { debris, guns, casings }: Pieces, dt: number): void {
  const { death } = body
  body.age += dt
  // He straightens up by himself while he falls, from how low he was.
  body.pose = { ...pose, low: body.pose.low }
  if (!body.lostHelmet && body.age >= death.helmetAt) {
    if (death.roll) for (const part of partsOf(body, 'helmet')) body.helmetFrom = middleOf(body, part)
    else dropHelmet(body, death.helmet, debris)
    body.lostHelmet = true
  }
  while (death.shots && body.shots < death.shots.length && body.age >= death.shots[body.shots]) {
    body.shots++
    throwCasing(casings, unitOf(body.soldier), placeNow(body), fallingPose(body))
    addSparks(body, debris)
  }
  if (!body.droppedWeapon && body.age >= death.weaponAt) {
    dropGun(body, death.weapon, guns)
    body.droppedWeapon = true
  }
  if (!body.landed && body.age >= death.fallAt + death.fallTime) {
    body.landed = true
    if (death.wallFall?.lands !== false) addDust(body, debris)
  }
}

/** Where the middle of a part is now, on the map. */
const middleOf = (body: Fallen, part: FigurePart) =>
  locate(unitOf(body.soldier), placeNow(body), fallingPose(body), part, part.x + part.w / 2, part.y + part.h / 2)

const partsOf = ({ soldier }: Fallen, kind: PartKind) => unitOf(soldier).figure.parts.filter((part) => part.kind === kind)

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
  const straps = looseStraps(unitOf(body.soldier), placeNow(body), fallingPose(body))
  const magazineOff = isMagazineOff(unitOf(body.soldier).weapon, body.pose.reload)
  const blocks = partsOf(body, 'gun').filter(({ magazine }) => !(magazine && magazineOff)).map((part) => ({ ...middleOf(body, part), w: part.w, h: part.h, color: part.color }))
  guns.add({ pieces: [...straps, ...blocks], ...home(body), ...thrownFrom(body, thrown), fade: bodyEffect.fade })
}

function addDust(body: Fallen, debris: Debris): void {
  const { dust } = bodyEffect
  const { figure } = unitOf(body.soldier)
  const torso = figure.parts.find((part) => part.kind === 'body')
  if (!torso) return
  const spot = locate(unitOf(body.soldier), placeNow(body), fallingPose(body), torso, 0, torso.y)
  for (let i = 0; i < dust.pieces; i++) {
    const size = between(dust.size)
    debris.add({
      ...home(body),
      x: spot.x,
      y: home(body).groundY - (size / 2) * home(body).scale,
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

const home = (body: Fallen) => ({
  groundY: placeNow(body).groundY,
  scale: body.soldier.unit.height / body.soldier.unit.figure.height,
})

export function drawFallen(ctx: CanvasRenderingContext2D, body: Fallen): void {
  ctx.globalAlpha = Math.min(1, (LIFETIME - body.age) / bodyEffect.fade)
  if (body.death.blown === 'boots') drawEmptyBoots(ctx, body)
  drawFigure(ctx, unitOf(body.soldier), placeNow(body), fallingPose(body), body.missing)
  drawRollingHelmet(ctx, body)
  ctx.globalAlpha = 1
}

/** Where he stood, his boots stay behind. */
function drawEmptyBoots(ctx: CanvasRenderingContext2D, body: Fallen): void {
  const { place: { x, groundY, direction } } = body
  const { scale } = home(body)
  for (const boot of partsOf(body, 'boot')) {
    // Side by side, a little further apart than he stood.
    const from = boot.x + boot.w / 2 > 0 ? 5 : -22
    ctx.fillStyle = boot.color
    ctx.fillRect(x + (direction === 1 ? from : -from - boot.w) * scale, groundY - boot.h * scale, boot.w * scale, boot.h * scale)
  }
}

/** Drops the gun of a man who is still alive, or was until now. */
export function dropGunOf(unit: UnitDef, place: Place, pose: Pose, thrown: { vx: number; vy: number; spin: number }, guns: DroppedGuns): void {
  const scale = unit.height / unit.figure.height
  const blocks = unit.figure.parts.filter(({ kind }) => kind === 'gun').map((part) => ({ ...locate(unit, place, pose, part, part.x + part.w / 2, part.y + part.h / 2), w: part.w, h: part.h, color: part.color }))
  guns.add({ pieces: [...looseStraps(unit, place, pose), ...blocks], groundY: place.groundY, scale, ...thrown, stay: bodyEffect.stay, fade: bodyEffect.fade })
}

/** Whether he has been whipped around to face the other way. */
function isTurned({ death: { turns }, age }: Fallen): boolean {
  if (!turns) return false
  const turn = Math.floor(age / turns.every)
  return turn >= turns.count || turn % 2 === 0
}

export function placeNow(body: Fallen): Place {
  const { direction, x, groundY } = body.place
  return { x, groundY: groundY + (body.blownFrom ? thrownDown(body.blownFrom, body.age) : 0), direction: isTurned(body) ? (-direction as Place['direction']) : direction }
}

/** How far he has moved in one way by now. */
function movedBy({ death: { moves, sways = [] }, age }: Fallen, move: Move): number {
  const eased = (moves[move] ?? []).reduce((sum, [by, from, to]) => sum + by * ease(age, from, to), 0)
  return sways.filter((sway) => sway.move === move).reduce((sum, { by, speed, times: [start, full, fade, end] }) =>
    sum + by * Math.sin(speed * age) * ease(age, start, full) * (1 - ease(age, fade, end)), eased)
}

const turnedStruck = (struck: Struck | undefined): Struck | undefined => struck && { ...struck, tip: -struck.tip, way: -1 }

/** Adds the fall to the pose he died in. */
export function fallingPose(body: Fallen): Pose {
  if (body.blownFrom) return blownPose(unitOf(body.soldier), body.blownFrom, body.age, { hideHelmet: body.lostHelmet })
  const { death, age, droppedWeapon, lostHelmet, slideFrom, wallFrom, limpFrom } = body
  // Spun around, what pushes him away from the shooter goes the other way.
  const struck = isTurned(body) ? turnedStruck(body.pose.struck) : body.pose.struck
  const pose: Pose = { ...body.pose, low: mixLowering(body.pose.low, NOT_LOW, ease(age, 0, suppressedLook.fallsOut)) }
  const limbs = death.slide && slideFrom ? slidingLimbs(death.slide, death.weaponAt, slideFrom, age)
    : death.wallFall && wallFrom ? wallLimbs(unitOf(body.soldier), death.wallFall, wallFrom, age)
      : death.limp && limpFrom ? limpLimbs(death.limp, limpFrom, age) : undefined
  if (limbs) {
    return { ...pose, limbs, letGo: 1, hideWeapon: droppedWeapon, hideHelmet: lostHelmet, hideEmpty: true }
  }
  // He comes out of the way he jogged as he falls, or he would lie beside where he should.
  const jogged = 1 - ease(age, 0, suppressedLook.fallsOut)
  const fall = Math.min(1, Math.max(0, (age - death.fallAt) / death.fallTime)) ** 2
  const upright = 1 - fall
  // His knee straightens as he goes down, so he lies like anyone else.
  const low = upright * (death.straightens ? 1 - ease(age, 0, 0.3) : 1)
  const letGoFrom = death.weaponAt - death.letGoTime / 6
  const firedAt = death.shots?.findLast((at) => age >= at)
  // Back and tip are away from the shooter, whichever way he faces now.
  const way = isTurned(body) ? -1 : 1
  return {
    ...pose,
    rush: pose.rush * jogged,
    hip: pose.hip * jogged,
    kneel: pose.kneel * low,
    crouch: pose.crouch * upright,
    climb: pose.climb * low,
    stand: Math.max(pose.stand, ease(age, 0, 0.2)),
    feet: pose.feet && settleFeet(pose.feet, ease(age, 0, 0.2)),
    lean: pose.lean + movedBy(body, 'lean') * upright,
    look: movedBy(body, 'look') * upright + death.lyingNod * fall,
    spread: movedBy(body, 'spread') * upright,
    sink: movedBy(body, 'sink') * upright,
    struck,
    flail: movedBy(body, 'flail'),
    droop: movedBy(body, 'droop'),
    letGo: ease(age, letGoFrom, letGoFrom + death.letGoTime),
    back: (movedBy(body, 'back') - death.forward * fall) * way,
    // From on top of a wall he comes down to the ground.
    up: pose.up * upright + death.lieHeight * fall,
    tip: death.fallAngle * fall * way,
    sinceShot: firedAt === undefined ? pose.sinceShot : age - firedAt,
    hideWeapon: droppedWeapon,
    hideHelmet: lostHelmet,
    hideEmpty: true,
  }
}

/** A burst of sparks out of the barrel, for a shot fired on the way down. */
function addSparks(body: Fallen, debris: Debris): void {
  const { unit } = body.soldier
  const barrel = unit.figure.parts.filter((part) => part.kind === 'gun').at(-1)
  if (!barrel) return
  const place = placeNow(body)
  const { x, y, angle } = locate(unit, place, fallingPose(body), barrel, barrel.x + barrel.w, barrel.y + barrel.h / 2)
  const ahead = { x: Math.cos(angle) * place.direction, y: Math.sin(angle) * place.direction }
  for (let i = 0; i < lastShot.sparks; i++) {
    const speed = between(lastShot.speed)
    const size = between(lastShot.size)
    debris.add({
      ...home(body), x, y, w: size, h: size, color: lastShot.colors[i % lastShot.colors.length],
      vx: ahead.x * speed + between(lastShot.spread), vy: ahead.y * speed + between(lastShot.spread),
      stay: lastShot.stay, fade: lastShot.fade,
    })
  }
}

/** Where a helmet that rolls away is, and how far it has turned. It hops off, rolls on its rim and rocks to a stop. */
export function rollingHelmet(body: Fallen, w: number, h: number): { x: number; y: number; angle: number } | undefined {
  const { helmetFrom: from, death: { roll: path, helmetAt }, place, age } = body
  if (!from || !path) return undefined
  const { hop, roll, rock } = path
  const { scale } = home(body)
  const away = -place.direction
  const time = age - helmetAt
  const k = Math.min(1, time / hop.time)
  if (k < 1) {
    const ground = place.groundY - (w / 2) * scale
    return {
      x: from.x + hop.along * k * scale * away,
      y: from.y + (ground - from.y) * k * k - hop.up * Math.sin(Math.PI * k) * scale,
      angle: from.angle + hop.turn * k * away,
    }
  }
  const rolled = Math.min(1, (time - hop.time) / roll.time)
  const eased = 1 - (1 - rolled) ** roll.slowing
  const after = time - hop.time - roll.time
  const rocking = after > 0 ? rock.by * Math.sin(rock.speed * after) * Math.exp(-rock.decay * after) : 0
  const angle = hop.turn + roll.turn * eased + rocking
  return {
    x: from.x + (hop.along + roll.along * eased) * scale * away,
    y: place.groundY - ((Math.abs(Math.sin(angle)) * w + Math.abs(Math.cos(angle)) * h) / 2) * scale,
    angle: angle * away,
  }
}

function drawRollingHelmet(ctx: CanvasRenderingContext2D, body: Fallen): void {
  for (const { w, h, color } of partsOf(body, 'helmet')) {
    const spot = rollingHelmet(body, w, h)
    if (!spot) continue
    const { scale } = home(body)
    ctx.save()
    ctx.translate(spot.x, spot.y)
    ctx.rotate(spot.angle)
    ctx.fillStyle = color
    ctx.fillRect((-w / 2) * scale, (-h / 2) * scale, w * scale, h * scale)
    ctx.restore()
  }
}
