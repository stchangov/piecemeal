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
  stay: number
  fade: number
}

/** Sizes and speeds are in figure units. */
export type NewCasing = Pick<Casing, 'groundY' | 'scale' | 'x' | 'y' | 'vx' | 'vy' | 'w' | 'h'> &
  /** Without these it is a casing: turned any way, spinning, and brass. Bounced is for something too heavy to bounce. */
  Partial<Pick<Casing, 'angle' | 'spin' | 'color' | 'bounced' | 'stay' | 'fade'>>

/** A fixed pool. When it is full the oldest casings are reused. */
export function createCasings(limit: number = look.limit) {
  const casings: Casing[] = []
  let next = 0
  const isOut = ({ age, stay, fade }: Casing) => age < stay + fade
  const lying = () => casings.filter(isOut)

  function add({ scale, vx, vy, w, h, ...at }: NewCasing): void {
    const slot = (casings[next] ??= {} as Casing)
    next = (next + 1) % limit
    Object.assign(slot, {
      scale, vx: vx * scale, vy: vy * scale, w: w * scale, h: h * scale,
      floor: at.groundY + between(look.scatter) * scale,
      angle: between(look.angle), spin: between(look.spin),
      color: look.colors[Math.floor(Math.random() * look.colors.length)],
      bounced: false, still: false, age: 0, stay: look.stay, fade: look.fade, ...at,
    })
  }

  function step(dt: number): void {
    for (const casing of casings) {
      casing.age += dt
      if (!casing.still && isOut(casing)) move(casing, dt)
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

function drawCasing(ctx: CanvasRenderingContext2D, { x, y, angle, w, h, color, age, stay, fade }: Casing): void {
  ctx.save()
  ctx.globalAlpha = Math.min(1, (stay + fade - age) / fade)
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.fillStyle = color
  ctx.fillRect(-w / 2, -h / 2, w, h)
  ctx.restore()
}

/** Drops the empty magazine of a man who reloads, from where it sits on his gun until it lies flat. */
export function dropMagazine(casings: ReturnType<typeof createCasings>, unit: UnitDef, place: Place, pose: Pose): void {
  const drops = unit.weapon.reloadLook?.drops
  if (!drops) return
  const { x, y, angle } = onWeapon(unit, place, pose, drops.x, drops.y)
  const { direction, groundY } = place
  // It lands on its long side, so its height is what lies along the ground.
  casings.add({
    x, y, groundY, scale: unit.height / unit.figure.height, w: drops.h, h: drops.w, vx: drops.ahead * direction, vy: 0,
    angle: angle - (Math.PI / 2) * direction, spin: drops.spin * direction, color: drops.color, bounced: true, stay: drops.stay, fade: drops.fade,
  })
}

/** Throws one casing out of the gun of a man who has just fired. */
export function throwCasing(casings: ReturnType<typeof createCasings>, unit: UnitDef, place: Place, pose: Pose): void {
  const { casing } = unit.weapon
  if (!casing) return
  const scale = unit.height / unit.figure.height
  // On the jog it flies along with him.
  const along = (pose.hip * look.keeps * unit.jogSpeed) / scale
  throwCasingAt(casings, { ...casing, ahead: casing.ahead + along }, onWeapon(unit, place, pose, casing.x, casing.y), place, scale)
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
