import { bullets as look } from '../data/effects.ts'
import type { BulletLook, StreakLook } from '../data/types.ts'
import type { Soldier, World } from '../game/world.ts'
import { between, fixedRandom } from './random.ts'

// Bullets in the air and where they land. Only for looks: the rules have already decided who is hit. Matches B under "Bullets"
// in docs/animation-reference.html, except which rounds draw a trail and how strong it is. A shot is one small record, and everything drawn is worked out from its age.

export interface Spot {
  x: number
  y: number
}

/** Where a shot ends: on the man, on the ground, or on the bags of a wall. */
export interface Landing extends Spot {
  on: 'man' | 'ground' | 'bags'
  /** Its place in the order from the top of the screen to the bottom. */
  order: number
}

interface Shot {
  from: Spot
  to: Landing
  /** Its trail, if this round draws one. */
  streak?: StreakLook
  puff: number
  /** How far it flies, and seconds until it lands. */
  far: number
  lands: number
  age: number
  /** Makes every puff a little different. */
  key: number
}

/** A bullet is already on its way in the first picture. */
const FIRST = 1 / 60
const LASTS = Math.max(look.scarTime, look.puffTime)

/** A fixed pool. When it is full the oldest shots are reused. */
export function createBullets(limit: number = look.limit) {
  const shots: Shot[] = []
  let next = 0
  let key = 0

  /** Round counts from 0 through a full magazine, to know which ones are tracers. */
  function add(bullet: BulletLook, from: Spot, to: Landing, round: number): void {
    const far = Math.hypot(to.x - from.x, to.y - from.y)
    const { tracer, streak, puff } = bullet
    const slot = (shots[next] ??= {} as Shot)
    next = (next + 1) % limit
    Object.assign(slot, {
      from, to, puff, far, streak: tracer && round % tracer.every === 0 ? tracer : streak,
      lands: Math.max(0, far / look.speed - FIRST), age: 0, key: (key = (key + 1) % 1000),
    } satisfies Shot)
  }

  function step(dt: number): void {
    for (const shot of shots) shot.age += dt
  }

  const isPuffing = ({ to, age, lands }: Shot) => to.on !== 'man' && age >= lands && age - lands < LASTS

  /** Where shots have landed, to be sorted in among the men. */
  const layers = () => shots.filter(isPuffing).map((shot) => ({ y: shot.to.order, draw: (ctx: CanvasRenderingContext2D) => drawPuff(ctx, shot) }))

  /** The streaks go over everything, or the walls they cross on the way to another lane would swallow them. */
  function draw(ctx: CanvasRenderingContext2D): void {
    for (const shot of shots) drawFlight(ctx, shot)
  }

  return { add, step, layers, draw, all: (): readonly Readonly<Shot>[] => shots.filter(({ age, lands }) => age < lands + LASTS) }
}

/** The streak goes from the muzzle to where it lands, and never past it. */
function drawFlight(ctx: CanvasRenderingContext2D, { from, to, streak, far, age }: Shot): void {
  if (!streak) return
  const at = (age + FIRST) * look.speed
  const tip = Math.min(far, at)
  // A short streak at a man close by would land before it ever shows. Then it is still drawn for the first moment, which one picture can never skip.
  const back = at - streak.length >= tip && age < FIRST * 1.5 ? tip : at
  const end = Math.max(0, back - streak.length)
  if (tip <= end) return
  const cut = Math.max(end, Math.min(tip, back - streak.length * look.headShare))
  ctx.globalAlpha = streak.alpha
  if (cut > end) drawStreak(ctx, streak.tail, from, to, end / far, cut / far, streak.wide)
  if (tip > cut) drawStreak(ctx, streak.head, from, to, cut / far, tip / far, streak.wide)
  ctx.globalAlpha = 1
}

/** A flat streak along part of the way, one block for each row of pixels it crosses, or for each column if it goes mostly up or down. */
function drawStreak(ctx: CanvasRenderingContext2D, color: string, from: Spot, to: Spot, start: number, end: number, wide: number): void {
  const isSteep = Math.abs(to.y - from.y) > Math.abs(to.x - from.x)
  const [a0, b0, a1, b1] = isSteep ? [from.y, from.x, to.y, to.x] : [from.x, from.y, to.x, to.y]
  const first = Math.round(a0 + (a1 - a0) * start)
  const last = Math.round(a0 + (a1 - a0) * end)
  const slope = (b1 - b0) / (a1 - a0 || 1)
  const way = last >= first ? 1 : -1
  const rowAt = (a: number) => Math.round(b0 + slope * (a - a0) - wide / 2)
  ctx.fillStyle = color
  for (let a = first; a !== last;) {
    const row = rowAt(a + way / 2)
    let until = a + way
    while (until !== last && rowAt(until + way / 2) === row) until += way
    const long = Math.abs(until - a)
    if (isSteep) ctx.fillRect(row, Math.min(a, until), wide, long)
    else ctx.fillRect(Math.min(a, until), row, long, wide)
    a = until
  }
}

/** A block on whole pixels, never thinner than one. */
function block(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
}

/** Dirt: a spout of three blocks that jumps up and drops back, and three loose bits. Off a bag: dust that jumps back toward the shooter. Both leave a dark mark. */
function drawPuff(ctx: CanvasRenderingContext2D, { from, to: { x, y, on }, puff: size, age: flown, lands, key }: Shot): void {
  const age = flown - lands
  const way = x < from.x ? -1 : 1
  const random = (n: number) => fixedRandom(key * 7 + n)
  const { dirt, dust, puffTime, scarTime } = look
  if (age < scarTime) {
    ctx.globalAlpha = Math.min(on === 'ground' ? 0.8 : 1, (scarTime - age) * 2.5)
    if (on === 'ground') block(ctx, dirt[2], x - 3 * size, y - 1, 6 * size, 2)
    else block(ctx, dirt[2], x - 1, y - 1, 2, 2)
    ctx.globalAlpha = 1
  }
  if (age > puffTime) return
  const share = age / puffTime
  if (on === 'ground') {
    const high = (10 + 4 * random(1)) * size * Math.sin(Math.PI * Math.min(1, Math.sqrt(share + 0.04)))
    const bit = Math.max(1, Math.round(2 * size))
    ;[[5, 0], [4, 1], [2.6, 0]].forEach(([wide, color], i) =>
      block(ctx, dirt[color], x - (wide * size) / 2 + i * way * size, y - (high * (i + 1)) / 3, wide * size, high / 3 + 0.5))
    for (let i = 0; i < 3; i++) {
      const along = way * (-14 + 34 * random(i + 3)) * size
      const up = -(52 + 34 * random(i + 6)) * size
      block(ctx, dirt[i % 2], x + along * age - bit / 2, Math.min(y - bit, y - 3 + up * age + 230 * age * age), bit, bit)
    }
    return
  }
  ctx.globalAlpha = Math.min(1, (1 - share) * 2.5)
  for (let i = 0; i < 5; i++) {
    const along = -way * (16 + 15 * i + 10 * random(i + 3)) * size
    const up = -(62 - 9 * i + 14 * random(i + 6)) * size
    const bit = (i % 2 ? 2 : 3) * size
    block(ctx, dust[i % 3], x + along * age - bit / 2, y + up * age + 110 * age * age - bit / 2, bit, bit)
  }
  ctx.globalAlpha = 1
}

/**
 * Where a shot at a man ends. A miss lands near him, on the ground or on the bags of a wall. Miss counts the shots of this burst
 * so far, so that a long burst can walk in on him. StruckAt is how high above his feet a hit lands, if that is known.
 */
export function landingAt(world: World, shooter: Soldier, target: Soldier, hit: boolean, inBurst: number, struckAt?: number): Landing {
  const { map } = world
  const { cover } = map
  const { squad, lane, x, across } = target
  const { groundY } = map.lanes[lane]
  const feet = groundY + across
  const way = Math.sign(target.x - shooter.x) || shooter.direction
  const wall = target.inLine ? squad.wall : undefined
  if (hit) {
    const { standing, covered, kneeling, lying } = look.hits
    const high = struckAt ?? (target.prone > 0.5 ? lying : wall ? covered : target.kneel > 0.5 ? kneeling : standing)
    return { x: x - look.hitShort * way, y: feet - high, on: 'man', order: feet }
  }
  const { misses, bags } = look
  const middleOf = (at: number) => at - across * cover.slant
  const onBags = (at: number): Landing => ({
    x: middleOf(at) - way * between(bags.out), y: feet - between(bags.high), on: 'bags',
    order: groundY + cover.look.order.last + 1,
  })
  const isInFront = wall !== undefined && (wall.x - x) * way < 0
  if (isInFront && Math.random() < (shooter.lane === lane ? bags.front : bags.side)) return onBags(wall.x)
  const first = shooter.unit.weapon.bullet?.walksIn?.[inBurst]
  const isShort = first !== undefined || Math.random() < misses.shortShare
  // Short of a man behind a wall is short of the wall too.
  const from = isShort && isInFront ? middleOf(wall.x) - (way * cover.width) / 2 : x
  const spot = { x: from + way * (isShort ? -(first ?? between(misses.short)) : between(misses.past)), y: feet + between(misses.aside) * (Math.random() < 0.5 ? -1 : 1) }
  // No dirt flies out of the middle of a wall.
  const hidden = world.walls.find((one) => one.lane === lane && Math.abs(middleOf(one.x) - spot.x) < cover.width / 2)
  return hidden ? onBags(hidden.x) : { ...spot, on: 'ground', order: spot.y }
}
