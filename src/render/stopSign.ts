import { orderSign, stopSign as look } from '../data/bar.ts'
import type { MapDef } from '../data/types.ts'
import { isHeld } from '../game/suppression.ts'
import type { Squad } from '../game/world.ts'
import { addArrow, signSpot } from './orderSign.ts'
import { ease } from './random.ts'

/** How far the arrow is from the bar's side of its place, so many seconds after the click. */
function backBy(age: number): number {
  const { from, hits, back, rests } = look.bump
  return age < hits ? from * (1 - ease(age, 0, hits)) : back * ease(age, hits, rests)
}

/** Small signs that answer a click on a squad that does not go: the enemy's fire has stopped it. */
export function createStopSigns() {
  let signs: { squad: Squad; age: number }[] = []

  function add(squad: Squad): void {
    // It can lose its last man in the step right after the click.
    if (squad.men.length === 0) return
    signs = [...signs.filter((sign) => sign.squad !== squad), { squad, age: 0 }]
  }

  function step(dt: number): void {
    for (const sign of signs) sign.age += dt
    // Once the fire lets go of it, the squad goes on or takes orders again.
    signs = signs.filter(({ squad, age }) => age < look.lasts && squad.men.length > 0 && isHeld(squad))
  }

  function draw(ctx: CanvasRenderingContext2D, map: MapDef): void {
    const { bar, color, rim, lasts, fade } = look
    const edge = orderSign.rim.width
    for (const { squad, age } of signs) {
      const { x, y, width } = signSpot(map, squad)
      ctx.save()
      ctx.translate(x, y)
      ctx.globalAlpha = Math.min(1, (lasts - age) / fade) * orderSign.bright
      ctx.fillStyle = rim
      ctx.fillRect(width + bar.gap - edge, -bar.height / 2 - edge, bar.width + edge * 2, bar.height + edge * 2)
      ctx.fillStyle = color
      ctx.fillRect(width + bar.gap, -bar.height / 2, bar.width, bar.height)
      ctx.translate(-backBy(age), 0)
      addArrow(ctx, color, rim)
      ctx.restore()
    }
  }

  return { add, step, draw, all: (): readonly Squad[] => signs.map(({ squad }) => squad) }
}
