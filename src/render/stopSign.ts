import { orderSign, stopSign as look } from '../data/bar.ts'
import type { MapDef } from '../data/types.ts'
import type { Squad } from '../game/world.ts'
import { addArrow, signSpot } from './orderSign.ts'
import { ease } from './random.ts'

/** Small signs that say why a squad did not go: the enemy's fire has stopped it. */
export function createStopSigns() {
  let signs: { squad: Squad; age: number }[] = []

  function add(squad: Squad): void {
    // It can lose its last man in the step right after the click.
    if (squad.men.length === 0) return
    signs = [...signs.filter((sign) => sign.squad !== squad), { squad, age: 0 }]
  }

  function step(dt: number): void {
    for (const sign of signs) sign.age += dt
    // Sent on again, the squad has a new order.
    signs = signs.filter(({ squad, age }) => age < look.lasts && squad.men.length > 0 && !squad.ordered)
  }

  function draw(ctx: CanvasRenderingContext2D, map: MapDef): void {
    const { bar, rounds, pushed, pushTime, lasts, fade } = look
    for (const { squad, age } of signs) {
      const { x, y, width } = signSpot(map, squad)
      const block = (color: string, left: number, top: number, w: number, h: number) => {
        ctx.fillStyle = color
        ctx.fillRect(left, top, w, h)
      }
      ctx.save()
      ctx.translate(x, y)
      ctx.globalAlpha = Math.min(1, (lasts - age) / fade) * orderSign.bright
      const stops = width + bar.gap
      for (const [index, side] of [-1, 1].entries()) {
        const share = ((age - index * (rounds.every / 2)) % rounds.every) / rounds.every
        if (share < 0) continue
        const front = stops + bar.width + rounds.from * (1 - share)
        const top = (side * rounds.apart - rounds.height) / 2
        block(rounds.color, front, top, rounds.length * 0.35, rounds.height)
        block(rounds.tail, front + rounds.length * 0.35, top, rounds.length * 0.65, rounds.height)
      }
      const { rim } = orderSign
      block(rim.color, stops - rim.width, -bar.height / 2 - rim.width, bar.width + rim.width * 2, bar.height + rim.width * 2)
      block(bar.color, stops, -bar.height / 2, bar.width, bar.height)
      ctx.translate(-pushed * ease(age, 0, pushTime), 0)
      addArrow(ctx)
      ctx.restore()
    }
  }

  return { add, step, draw, all: (): readonly Squad[] => signs.map(({ squad }) => squad) }
}
