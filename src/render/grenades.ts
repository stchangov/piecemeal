import { blastLook, flightLook as look } from '../data/blast.ts'
import type { Grenade } from '../game/grenades.ts'
import type { World } from '../game/world.ts'
import { blastLayers, isOver, jumpOf, looseAt, rowAt, shakeOf, type Blast, type Layer } from './blasts.ts'
import { drawGrenade } from './grenadeShape.ts'

// Grenades on their way, and what they leave behind. Matches flight(), nade() and lever() in docs/animation-reference.html.

interface Point {
  x: number
  y: number
}

/** One in the air or on the ground, and the hand it left. */
interface Flying {
  grenade: Grenade
  hand: Point
  scale: number
}

const { PI } = Math
const mix = (from: number, to: number, share: number): number => from + (to - from) * share

/** Where it is, so many seconds after it left his hand: on the ground, how high above it and how far turned. It ends exactly on its side. */
export function flightAt({ grenade, hand }: Pick<Flying, 'grenade' | 'hand'>, groundY: number, time: number): { x: number; ground: number; up: number; angle: number } {
  const { from, to, flight } = grenade
  const way = Math.sign(to.x - hand.x) || grenade.direction
  const [[time1, high1, on1], [time2, high2, on2]] = look.hops
  const first = to.x - way * (on1 + on2)
  const ground = groundY + to.across
  const { rest } = look
  const hop = (high: number, k: number) => rest + 4 * high * k * (1 - k)
  if (time < flight) {
    const k = time / flight
    const arc = look.arc.least + Math.abs(to.x - hand.x) * look.arc.perPixel
    const start = groundY + from.across
    return { x: mix(hand.x, first, k), ground: mix(start, ground, k), up: mix(start - hand.y, rest, k) + 4 * arc * k * (1 - k), angle: way * (PI / 2 - look.spin * (flight - time) - 2 * PI - 0.9) }
  }
  const after = time - flight
  if (after < time1) return { x: first + (way * on1 * after) / time1, ground, up: hop(high1, after / time1), angle: way * (PI / 2 - 0.9 - 2 * PI * (1 - after / time1)) }
  const k = Math.min(1, (after - time1) / time2)
  return { x: to.x - way * on2 * (1 - k), ground, up: hop(high2, k), angle: way * (PI / 2 - 0.9 * (1 - k)) }
}

export function createGrenades() {
  let flying: Flying[] = []
  /** Levers that dropped where somebody threw. */
  let levers: (Flying & { age: number })[] = []
  let blasts: Blast[] = []
  let key = 0

  /** HandOf says where a grenade is as it leaves his hand. */
  function step(world: World, handOf: (grenade: Grenade) => Point, dt: number): void {
    for (const blast of blasts) blast.age += dt
    for (const lever of levers) lever.age += dt
    blasts = blasts.filter((blast) => !isOver(blast))
    levers = levers.filter(({ age }) => age < look.lever.lasts)
    flying = flying.filter(({ grenade }) => world.grenades.includes(grenade))
    for (const grenade of world.grenades) {
      if (flying.some((one) => one.grenade === grenade)) continue
      const { height, figure } = grenade.thrower.unit
      const thrown = { grenade, hand: handOf(grenade), scale: height / figure.height }
      flying.push(thrown)
      levers.push({ ...thrown, age: grenade.time })
    }
  }

  function goOff({ map }: World, { lane, to, direction, def }: Grenade): void {
    const { groundY, walls } = map.lanes[lane]
    const size = def.reach / blastLook.reach
    // Any wall it reaches stops the dirt, whoever it was meant for.
    const pastOf = (x: number) => to.x - (x - to.across * map.cover.slant)
    const [near] = [...walls].sort((a, b) => Math.abs(pastOf(a)) - Math.abs(pastOf(b)))
    const past = near === undefined ? Infinity : pastOf(near)
    const wall = Math.abs(past) <= def.reach + blastLook.through.stops ? { x: near, row: rowAt(map.cover, to.across), torn: Math.abs(past) <= blastLook.tearsWithin } : undefined
    const way = wall ? (past < 0 ? -1 : 1) : direction
    blasts.push({ x: to.x, y: groundY + to.across, lane, groundY, way, size, wall, age: 0, key: (key = (key + 1) % 1000) })
    if (blasts.length > blastLook.limit) blasts.shift()
  }

  const layers = ({ map }: World): Layer[] => [
    ...blasts.flatMap((blast) => blastLayers(blast, map.cover)),
    ...levers.map((lever) => {
      const y = map.lanes[lever.grenade.lane].groundY + lever.grenade.from.across
      return { y: y - 1, draw: (ctx: CanvasRenderingContext2D) => drawLever(ctx, lever, y) }
    }),
    ...flying.flatMap((one) => {
      const { groundY } = map.lanes[one.grenade.lane]
      const spot = flightAt(one, groundY, one.grenade.time)
      const isInAir = one.grenade.time < one.grenade.flight
      return [
        ...(isInAir ? [{ y: groundY - 60, draw: (ctx: CanvasRenderingContext2D) => drawShadow(ctx, spot) }] : []),
        // In the air it is over everybody in the lane.
        { y: isInAir ? groundY + 33 : spot.ground, draw: (ctx: CanvasRenderingContext2D) => drawFlying(ctx, one, groundY) },
      ]
    }),
  ]

  /** How far a piece of a wall jumps up now. */
  const jumpAt = (lane: number, wall: number, y: number): number =>
    blasts.reduce((most, blast) => (blast.lane === lane && blast.wall?.torn && blast.wall.x === wall ? Math.max(most, jumpOf(blast, y - blast.y)) : most), 0)

  /** How far the picture is shaken now. */
  const shake = (): Point => shakeOf(blasts)

  return { step, goOff, layers, jumpAt, shake, blasts: (): readonly Readonly<Blast>[] => blasts, flying: (): readonly Readonly<Flying>[] => flying }
}

function drawShadow(ctx: CanvasRenderingContext2D, { x, ground, up }: ReturnType<typeof flightAt>): void {
  const wide = 4 - Math.min(2, up * 0.03)
  ctx.fillStyle = look.shadow
  ctx.fillRect(x - wide / 2, ground - 0.5, wide, 1.2)
}

function drawFlying(ctx: CanvasRenderingContext2D, one: Flying, groundY: number): void {
  const { grenade: { time, flight, bang, def, direction }, scale } = one
  const spot = flightAt(one, groundY, time)
  if (time < flight) {
    look.trail.after.forEach((after, i) => {
      if (time < after) return
      const { x, ground, up } = flightAt(one, groundY, time - after)
      const size = 1.2 + i * 0.4
      ctx.save()
      ctx.globalAlpha *= 0.3 + i * 0.2
      ctx.fillStyle = look.trail.color
      ctx.fillRect(x - size / 2, ground - up - size / 2, size, size)
      ctx.restore()
    })
  } else if (time < bang) {
    look.smoke.forEach((color, i) => {
      const k = ((time - flight) * 3 + i * 0.5) % 1
      const size = 1.8 * (1 - k) + 0.4
      ctx.fillStyle = color
      ctx.fillRect(spot.x + direction * (3 + k * 2) - size / 2, spot.ground - 2 - k * 7 - size / 2, size, size)
    })
  }
  ctx.save()
  ctx.translate(spot.x, spot.ground - spot.up)
  ctx.scale(scale, scale)
  drawGrenade(ctx, def.look.body, 0, 0, spot.angle)
  ctx.restore()
}

function drawLever(ctx: CanvasRenderingContext2D, { grenade, hand, scale, age }: Flying & { age: number }, groundY: number): void {
  const { ahead, up, gravity, lasts } = look.lever
  const spot = looseAt(age, 0, (hand.y - groundY) / scale, ahead * grenade.direction, -up, -1.5, 2.5 * PI, gravity)
  ctx.save()
  ctx.translate(hand.x, groundY)
  ctx.scale(scale, scale)
  ctx.globalAlpha *= Math.min(1, (lasts - age) * 4)
  drawGrenade(ctx, grenade.def.look.lever, spot.x, spot.y, spot.angle, 1, { x: -12, y: 12 })
  ctx.restore()
}
