import { shot } from '../../data/effects.ts'
import { hitFlash, hitZones } from '../../data/hits.ts'
import type { BodyStance, ColorBox, HelperStance, LegSpots, Spot, TeamLook } from '../../data/teamLook.ts'
import type { Figure, FigurePart, WeaponDef } from '../../data/types.ts'
import type { Direction } from '../../game/world.ts'
import { drawBittenLeg, drawPieces, elbowOf } from '../arms.ts'
import { blocksOf, hasBlocks } from '../blocks.ts'
import type { Struck } from '../hits.ts'
import { boltAt } from '../reload.ts'
import { headPush, torsoBoxes } from '../torso.ts'
import { drawBelt, type BeltAt } from './belt.ts'
import { ARM, BONE, NECK, onBody, onGun, reachFor, turned, type GunAt, type GunnerPose } from './joints.ts'
import { FAR_SHOULDER, lidTurn, NEAR_SHOULDER, type CanAt } from './load.ts'

// Draws a gunner, his weapon and his helper. Matches draw(), loader() and can() in docs/animation-reference.html.

/** What a man looks like now, apart from his pose. */
export interface ManLook {
  figure: Figure
  missing: ReadonlySet<number>
  /** What the rounds that hit him do to him now. */
  struck?: Struck
  /** His helmet is gone. */
  bare?: boolean
  /** How far his head has sunk between his shoulders under heavy fire. */
  neck: number
}

/** How the weapon jumps under fire. All 0 at rest. */
export interface HopAt {
  up: number
  skid: number
  rock: number
  splay: number
  /** The last time its feet came down: seconds ago, and how far back. */
  landed?: { age: number; x: number }
}

/** A whole team at one moment. Everything is in figure units from the spot x, groundY. */
export interface TeamScene {
  x: number
  groundY: number
  direction: Direction
  scale: number
  gunner: { pose: GunnerPose; look: ManLook }
  /** Pack is how solid the upper can on his back is. */
  helper?: { pose: HelperStance; look: ManLook; pack: number }
  /** Behind is for a can that is carried or set down on the far side of the weapon. */
  can?: CanAt & { behind?: boolean }
  /** One more can behind a gunner who is alone, and how solid it is. */
  spare?: CanAt & { alpha: number }
  empty?: { at: Spot; turn: number; open: number; dir: 1 | -1 }
  belt?: BeltAt & { holder: 'helper' | 'gunner' | 'feed' }
  /** Whether the helper's near hand shows in front of everything. */
  reaches?: boolean
  sinceShot: number
  hop?: HopAt
}

const ARM_WIDE = 11
const LEG_WIDE = 16
const FIST = 12
/** The thigh reaches this far into the body. */
const OVERLAP = 5
/** A figure's own numbers have his hips here. */
const HIPS = -46

const partOf = (figure: Figure, kind: FigurePart['kind'], isNear = true): FigurePart =>
  figure.parts.find((part) => part.kind === kind && part.x + part.w / 2 > 0 === isNear)!

const isNearBone = (from: Spot, to: Spot): Spot => {
  const [x, y] = [to[0] - from[0], to[1] - from[1]]
  const long = Math.hypot(x, y)
  return long > BONE ? [from[0] + (x * BONE) / long, from[1] + (y * BONE) / long] : to
}

const drawBox = (ctx: CanvasRenderingContext2D, { x, y, w, h, color }: ColorBox): void => {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function drawLeg(ctx: CanvasRenderingContext2D, hip: Spot, { knee: k, ankle: a, boot }: LegSpots, color: string, leather: string, isBitten = false): void {
  // No bone is ever longer than it should be, whatever the pose asks for.
  const knee = isNearBone(hip, k)
  const wanted: Spot = [knee[0] + a[0] - k[0], knee[1] + a[1] - k[1]]
  const ankle = isNearBone(knee, wanted)
  const long = Math.hypot(hip[0] - knee[0], hip[1] - knee[1]) || 1
  const start: Spot = [hip[0] + ((hip[0] - knee[0]) / long) * OVERLAP, hip[1] + ((hip[1] - knee[1]) / long) * OVERLAP]
  const [from, top, bend, end] = [start, hip, knee, ankle].map(([x, y]) => ({ x, y }))
  if (isBitten) drawBittenLeg(ctx, color, LEG_WIDE, from, top, bend, end)
  else drawPieces(ctx, color, LEG_WIDE, [from, top, bend, end])
  ctx.save()
  ctx.translate(boot[0] + ankle[0] - a[0], boot[1] + ankle[1] - a[1])
  ctx.rotate(boot[2])
  drawBox(ctx, { x: -10, y: -6, w: 20, h: 12, color: leather })
  ctx.restore()
}

function drawArm(ctx: CanvasRenderingContext2D, color: string, shoulder: Spot, hand: Spot): void {
  const [from, to] = [shoulder, hand].map(([x, y]) => ({ x, y }))
  drawPieces(ctx, color, ARM_WIDE, [from, elbowOf(from, to, ARM.upper, ARM.fore), to])
}

function drawFist(ctx: CanvasRenderingContext2D, color: string, [x, y]: Spot, angle = 0): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  drawBox(ctx, { x: -FIST / 2, y: -FIST / 2, w: FIST, h: FIST, color })
  ctx.restore()
}

/** The corner his helmet turns around when a round hits it. */
const HAT_TURNS: Spot = [-8, -132]

/** Overlaps blocks a hair, so no lines show between them. */
const SEAM = 0.6

/** Some parts of his figure, measured from a point on it. */
function drawParts(ctx: CanvasRenderingContext2D, { figure, missing, struck, bare }: ManLook, kinds: readonly FigurePart['kind'][], from: Spot): void {
  const isHurt = missing.size > 0 || (struck !== undefined && struck.shoves.length > 0)
  if (isHurt && kinds.includes('body')) {
    for (const box of torsoBoxes(figure, missing, struck)) drawBox(ctx, { ...box, x: box.x - from[0], y: box.y - from[1] })
    return
  }
  for (const part of figure.parts.filter(({ kind }) => kinds.includes(kind))) {
    if (part.kind === 'helmet' && bare) continue
    const isHot = struck?.hot === hitZones.head.y && !kinds.includes('body')
    const color = !isHot ? part.color : part.kind === 'helmet' ? hitFlash.gear : hitFlash.cloth
    if (part.kind === 'helmet' && struck?.hat) {
      // It turns around its low back corner.
      const [x, y] = [HAT_TURNS[0] - from[0], HAT_TURNS[1] - from[1]]
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(struck.hat)
      drawBox(ctx, { x: part.x - HAT_TURNS[0], y: part.y - HAT_TURNS[1], w: part.w, h: part.h, color })
      ctx.restore()
      continue
    }
    const boxes = missing.size > 0 && hasBlocks(part)
      ? blocksOf(figure).filter((block) => block.part === part && !missing.has(block.id)).map(({ x, y, w, h }) => ({ x: x - SEAM / 2, y: y - SEAM / 2, w: w + SEAM, h: h + SEAM }))
      : [part]
    for (const { x, y, w, h } of boxes) drawBox(ctx, { x: x - from[0], y: y - from[1], w, h, color })
  }
}

/** How far a shot moves his body and head. */
type Give = TeamLook['hop']['gives']
const STILL: Give = { back: 0, up: 0, head: 0, nod: 0 }

/** His body and head, with a shot moving them this much. */
function drawTorso(ctx: CanvasRenderingContext2D, look: ManLook, { hip, tip, head }: BodyStance, give: Give = STILL): void {
  const from: Spot = [hip[0] - give.back, hip[1] - give.up]
  ctx.save()
  ctx.translate(...from)
  ctx.rotate(tip)
  drawParts(ctx, look, ['body', 'vest'], [0, HIPS])
  ctx.restore()
  const [x, y] = onBody({ hip: from, tip }, [NECK[0] - headPush(look.figure, look.struck), NECK[1] + look.neck])
  ctx.save()
  ctx.translate(x - give.head, y)
  ctx.rotate(head - give.nod)
  drawParts(ctx, look, ['head', 'helmet'], [0, HIPS + NECK[1]])
  ctx.restore()
}

function drawLegs(ctx: CanvasRenderingContext2D, { figure, struck }: ManLook, { hip, near, far }: BodyStance): void {
  const colorOf = (kind: 'leg' | 'boot', isNear: boolean) => partOf(figure, kind, isNear).color
  drawLeg(ctx, hip, far, colorOf('leg', false), colorOf('boot', false))
  drawLeg(ctx, hip, near, colorOf('leg', true), colorOf('boot', true), struck?.bitten)
}

const sleevesOf = ({ figure }: ManLook) => ({
  near: partOf(figure, 'arm').color, far: figure.farSleeve,
})

export function drawCan(ctx: CanvasRenderingContext2D, { can }: TeamLook, { x, y, open, dir }: CanAt, alpha = 1): void {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.translate(x, y)
  ctx.scale(dir, 1)
  for (const box of [...can.box, ...(open > 0 ? can.open : [])]) drawBox(ctx, box)
  ctx.translate(-16, -20)
  ctx.rotate(-lidTurn(dir) * open)
  for (const box of [...can.lid, open > 0 ? can.latch.open : can.latch.shut]) drawBox(ctx, box)
  ctx.restore()
}

/** A can turned around its middle. */
export function drawTurnedCan(ctx: CanvasRenderingContext2D, look: TeamLook, { x, y, turn, open, dir }: { x: number; y: number; turn: number; open: number; dir: 1 | -1 }, alpha = 1): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(turn)
  drawCan(ctx, look, { x: 0, y: 10, open, dir }, alpha)
  ctx.restore()
}

function drawHelper(ctx: CanvasRenderingContext2D, team: TeamLook, { pose, look, pack }: NonNullable<TeamScene['helper']>): void {
  const near = onBody(pose, NEAR_SHOULDER)
  const far = onBody(pose, FAR_SHOULDER)
  const [nearHand, farHand] = [reachFor(near, pose.nearHand), reachFor(far, pose.farHand)]
  const sleeves = sleevesOf(look)
  drawLegs(ctx, look, pose)
  drawArm(ctx, sleeves.far, far, farHand)
  drawFist(ctx, sleeves.near, farHand)
  ctx.save()
  ctx.translate(...pose.hip)
  ctx.rotate(pose.tip)
  const board = look.figure.parts.find(({ kind }) => kind === 'pack')
  if (board) {
    drawBox(ctx, { ...board, y: board.y - HIPS, color: board.color })
    for (const [y, alpha] of [[-57, pack], [-33, 1]]) {
      ctx.save()
      ctx.translate(-36, y + 21)
      ctx.scale(0.75, 0.9)
      drawCan(ctx, team, { x: 0, y: 0, open: 0, dir: 1 }, alpha)
      ctx.restore()
    }
  }
  ctx.restore()
  drawTorso(ctx, look, pose)
  drawArm(ctx, sleeves.near, near, nearHand)
  drawFist(ctx, sleeves.near, nearHand)
}

/** How a shot throws the weapon, on top of where it rests. */
interface Jump {
  x: number
  y: number
  turn: number
}

interface GunState {
  lid: number
  pull: number
  sinceShot: number
  hop?: HopAt
  jump?: Jump
}

/** Draws a weapon by itself, wherever it is. Gun are its blocks, the first the cover. */
export function drawGun(ctx: CanvasRenderingContext2D, look: TeamLook, blocks: readonly FigurePart[], at: GunAt, { lid, pull, sinceShot, hop, jump }: GunState): void {
  const gun = [...blocks, look.grip]
  const { legs, farBlocks, bipod: { hinge } } = look
  const last = blocks[blocks.length - 1]
  const isLeg = (index: number) => legs.includes(index)
  const put = (part: FigurePart, turn = part.tilt ?? 0) => {
    ctx.save()
    ctx.translate(part.x + part.w / 2 - (part.bolt ? pull : 0), part.y)
    ctx.rotate(turn)
    drawBox(ctx, { ...part, x: -part.w / 2, y: 0 })
    ctx.restore()
  }
  ctx.save()
  ctx.translate(at.x, at.y)
  ctx.rotate(at.turn)
  ctx.scale(at.flip, 1)
  ctx.translate(-4, 78)
  const jumped = () => {
    if (!jump) return
    ctx.translate(hinge[0] + jump.x, hinge[1] + jump.y)
    ctx.rotate(jump.turn)
    ctx.translate(-hinge[0], -hinge[1])
  }
  const { side, fold = 0 } = at
  if (side !== undefined) {
    // It turns to its other side. Every block keeps its full size, only its place across the weapon changes,
    // and the legs swing round on their hinge, closing as they go by.
    const passes = (index: number) => farBlocks.includes(index) || index === gun.length - 1
    const order = [...gun.keys()].sort((a, b) => Number(passes(b)) - Number(passes(a)))
    for (const index of order) {
      const part = gun[index]
      if (part.tilt !== undefined) {
        put(part, part.tilt + (Math.PI - 2 * part.tilt) * fold)
        continue
      }
      ctx.save()
      ctx.translate(0, (part.y + part.h / 2 + 78) * (side - 1))
      put(part)
      ctx.restore()
    }
  } else {
    gun.forEach((part, index) => {
      if (index === 0) return
      ctx.save()
      if (isLeg(index) && hop) {
        const flexed = (tilt: number) => tilt + Math.sign(tilt) * hop.splay + hop.rock
        const turn = part.tilt === undefined ? 0 : flexed(part.tilt)
        ctx.translate(-hop.skid, 31 * (Math.cos(0.36) - Math.cos(turn || flexed(0.36))) - hop.up)
        put(part, turn)
      } else {
        if (!isLeg(index)) jumped()
        put(part)
      }
      ctx.restore()
    })
    jumped()
    // The cover is hinged at the front.
    const [cover] = gun
    ctx.save()
    ctx.translate(cover.x + cover.w, cover.y + 5)
    ctx.rotate(1.15 * lid)
    drawBox(ctx, { ...cover, x: -cover.w, y: -5 })
    ctx.restore()
    for (const { time, boxes } of [{ time: shot.flashTime, boxes: shot.flash as readonly ColorBox[] }, look.flash]) {
      if (sinceShot < time) for (const box of boxes) drawBox(ctx, { ...box, x: last.x + last.w + box.x })
    }
  }
  ctx.restore()
}

const NO_HOP: HopAt = { up: 0, skid: 0, rock: 0, splay: 0 }

/** A hit moves his body and head. His hands stay where they are. */
const flinching = <T extends BodyStance>(pose: T, { struck }: ManLook, team: TeamLook): T => {
  if (!struck) return pose
  const tip = struck.tip * team.flinch
  return { ...pose, tip: pose.tip + tip, head: pose.head + tip + struck.nod * team.flinch }
}

export function drawTeam(ctx: CanvasRenderingContext2D, look: TeamLook, scene: TeamScene, weapon: WeaponDef): void {
  const { gunner: { look: man }, helper, can, spare, empty, belt, sinceShot, hop = NO_HOP } = scene
  const pose = flinching(scene.gunner.pose, man, look)
  const { hinge, feet } = look.bipod
  // A punch on every shot, gone before the next. The weapon jumps back and up. His weight is on it, so he hardly moves.
  const kick = sinceShot < 0.2 ? Math.exp(-sinceShot * look.hop.decay) : 0
  const { gives } = look.hop
  const give: Give = { back: gives.back * kick, up: gives.up * kick, head: gives.head * kick, nod: gives.nod * kick }
  const jump: Jump = { x: -look.hop.push * kick, y: -Math.max(look.hop.up * kick, hop.up), turn: -look.hop.turn * kick }
  const { gun } = pose
  const pivot = onGun(gun, hinge)
  const kicked = ([x, y]: Spot): Spot => {
    const [a, b] = turned(x - pivot[0], y - pivot[1], jump.turn)
    return [pivot[0] + a + jump.x, pivot[1] + b + jump.y]
  }
  const shoulderAt = (spot: Spot): Spot => {
    const [x, y] = onBody(pose, spot)
    return [x - give.back, y - give.up]
  }
  const near = shoulderAt(pose.nearShoulder)
  const far = shoulderAt(pose.farShoulder)
  const nearHand = reachFor(near, pose.nearAt ?? kicked(onGun(gun, pose.nearHand)))
  const farHand = reachFor(far, pose.farAt ?? kicked(onGun(gun, pose.farHand)))
  // A free hand at his far side is behind his body, so nothing of it shows.
  const [handX, handY] = turned(farHand[0] - pose.hip[0], farHand[1] - pose.hip[1], -pose.tip)
  const isHidden = pose.tuck === true && Math.abs(handX) < 32 && handY > -66 && handY < 18
  const helperPose = helper && flinching(helper.pose, helper.look, look)
  const sleeves = sleevesOf(man)
  const farFist = () => drawFist(ctx, sleeves.far, farHand, pose.gun.turn)

  ctx.save()
  ctx.translate(scene.x, scene.groundY)
  ctx.scale(scene.scale * scene.direction, scene.scale)
  if (helper) drawHelper(ctx, look, { ...helper, pose: helperPose! })
  if (spare) drawCan(ctx, look, spare, spare.alpha)
  drawLegs(ctx, man, pose)
  drawArm(ctx, sleeves.far, far, farHand)
  if (isHidden) farFist()
  drawTorso(ctx, man, pose, give)
  if (pose.under && !isHidden) farFist()
  if (can?.behind) drawCan(ctx, look, can)
  drawGun(ctx, look, man.figure.parts.filter(({ kind }) => kind === 'gun'), gun, { lid: pose.lid, pull: pose.pull + boltAt(weapon, sinceShot), sinceShot, hop, jump })
  // A little grit off each foot as it comes down.
  if (hop.landed && hop.landed.age < look.grit.time) {
    const share = hop.landed.age / look.grit.time
    ctx.save()
    ctx.globalAlpha *= 0.9 * (1 - share)
    feet.forEach((foot, index) => {
      const [x, y] = onGun(pose.gun, foot)
      drawBox(ctx, { x: x - hop.landed!.x - 2 + (index === 0 ? 1 : -1) * (3 + 5 * share), y: y - 4 - 3 * share, w: look.grit.size, h: look.grit.size, color: look.grit.color })
    })
    ctx.restore()
  }
  if (can && !can.behind) drawCan(ctx, look, can)
  if (!isHidden && !pose.under) farFist()
  drawArm(ctx, sleeves.near, near, nearHand)
  drawFist(ctx, sleeves.near, nearHand, pose.gun.turn)
  if (belt) {
    const isHeld = belt.holder !== 'feed'
    drawBelt(ctx, look, { ...belt, end: isHeld ? belt.end : kicked(belt.end), sway: belt.sway + 5 * kick }, weapon.magazine)
    if (belt.holder === 'gunner') drawFist(ctx, sleeves.near, nearHand, pose.gun.turn)
  }
  if (empty) drawTurnedCan(ctx, look, { x: empty.at[0], y: empty.at[1], turn: empty.turn, open: empty.open, dir: empty.dir })
  // His hand goes over the belt or the can it holds.
  if (helper && scene.reaches) drawFist(ctx, sleevesOf(helper.look).near, reachFor(onBody(helperPose!, NEAR_SHOULDER), helperPose!.nearHand))
  ctx.restore()
}
