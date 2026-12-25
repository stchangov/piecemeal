import { casing as look } from '../data/effects.ts'
import type { CasingLook, UnitDef } from '../data/types.ts'
import { onWeapon, type Place, type Pose } from './figure.ts'
import { between } from './random.ts'

/** An empty casing on its way out of a gun, and then on the ground. Positions are map pixels. */
interface Casing {
  /** The ground line of the man who fired, for the order of drawing. */
  groundY: number
  /** Where it comes to rest. */
  floor: number
  scale: number
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  spin: number
  w: number
  h: number
  color: string
  bounced: boolean
  still: boolean
  age: number
}

/** Sizes and speeds are in figure units. */
export type NewCasing = Pick<Casing, 'groundY' | 'scale' | 'x' | 'y' | 'vx' | 'vy' | 'w' | 'h'>

/** A fixed pool. When it is full the oldest casings are reused. */
export function createCasings(limit: number = look.limit) {
  const casings: Casing[] = []
  let next = 0
  const lifetime = look.stay + look.fade
  const lying = () => casings.filter(({ age }) => age < lifetime)

  function add({ scale, vx, vy, w, h, ...at }: NewCasing): void {
    const slot = (casings[next] ??= {} as Casing)
    next = (next + 1) % limit
    Object.assign(slot, {
      ...at, scale, vx: vx * scale, vy: vy * scale, w: w * scale, h: h * scale,
      floor: at.groundY + between(look.scatter) * scale,
      angle: between(look.angle), spin: between(look.spin),
      color: look.colors[Math.floor(Math.random() * look.colors.length)],
      bounced: false, still: false, age: 0,
    })
  }

  function step(dt: number): void {
    for (const casing of casings) {
      casing.age += dt
      if (!casing.still && casing.age < lifetime) move(casing, dt)
    }
  }

  const layers = () => lying().map((casing) => ({ y: casing.groundY, draw: (ctx: CanvasRenderingContext2D) => drawCasing(ctx, casing) }))

  return { add, step, layers, all: (): readonly Readonly<Casing>[] => lying() }
}

/** Bounces once, then lies flat. */
function move(casing: Casing, dt: number): void {
  casing.vy += look.gravity * casing.scale * dt
  casing.x += casing.vx * dt
  casing.y += casing.vy * dt
  casing.angle += casing.spin * dt
  const lowest = casing.floor - casing.h / 2
  if (casing.y <= lowest) return
  casing.y = lowest
  if (casing.bounced) {
    casing.still = true
    casing.angle = 0
    return
  }
  casing.bounced = true
  casing.vy *= -look.bounce.up
  casing.vx *= look.bounce.along
  casing.spin *= look.bounce.spin
}

function drawCasing(ctx: CanvasRenderingContext2D, { x, y, angle, w, h, color, age }: Casing): void {
  ctx.save()
  ctx.globalAlpha = Math.min(1, (look.stay + look.fade - age) / look.fade)
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.restore()
}

/** Throws one casing out of the gun of a man who has just fired. */
export function throwCasing(casings: ReturnType<typeof createCasings>, unit: UnitDef, place: Place, pose: Pose): void {
  const { casing } = unit.weapon
  if (!casing) return
  throwCasingAt(casings, casing, onWeapon(unit, place, pose, casing.x, casing.y), place, unit.height / unit.figure.height)
}

/** The same from a spot on the map. */
export function throwCasingAt(casings: ReturnType<typeof createCasings>, casing: CasingLook, { x, y }: { x: number; y: number }, place: Place, scale: number): void {
  const around = (speed: number, spread: number) => speed + between([-spread / 2, spread / 2])
  casings.add({
    x, y, groundY: place.groundY, scale, w: casing.w, h: casing.h,
    vx: around(casing.ahead, casing.aheadSpread) * place.direction,
    vy: -around(casing.up, casing.upSpread),
  })
}
