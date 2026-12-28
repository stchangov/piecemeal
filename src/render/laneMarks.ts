import { deploying as look, fullLaneMark } from '../data/deploying.ts'
import type { MapDef } from '../data/types.ts'
import type { Route } from '../game/walls.ts'
import { ease } from './random.ts'

// The marks on the ground that show where a picked squad would go. Matches markLight() in docs/animation-reference.html.

/** Where a squad sent into a lane would go. */
export interface Goal {
  /** From here on the marks are fainter: the front of the wall it stops at, the line of the friends it waits behind, or the last wall it climbs over. */
  x: number
  stops: boolean
  full?: boolean
}

/** The part of the map in view. */
export interface View {
  left: number
  right: number
}

interface LaneState {
  /** How visible its marks are, from 0 to 1. */
  strength: number
  /** Seconds since the mouse came onto it. */
  time: number
  goal?: Goal
  /** Seconds since a squad was sent there. */
  clicked?: number
}

/** What to show for a route. Stops says whether the squad can count on stopping at the wall it ends at. */
export function goalOf(map: MapDef, lane: number, { over, to, waits }: Route, stops: boolean): Goal {
  if (to && stops) return { x: to.x - frontOf(map), stops }
  // It waits right behind the line of its friends.
  if (waits && stops) return { x: waits.x - waits.depth.furthest, stops }
  // With nothing to climb over, the marks are at their faintest by the first wall.
  const end = Math.min(map.player.stop, ...map.lanes[lane].walls)
  return { x: (waits ?? over.at(-1))?.x ?? end - frontOf(map) - look.past.slowly[1], stops: false }
}

/** How far before the middle of a wall the men closest to it are. */
const frontOf = ({ cover }: MapDef): number => Math.min(...cover.line.map(({ behind }) => behind))

/** Remembers for every lane how far its marks have come or gone. */
export function createLaneMarks() {
  const lanes: LaneState[] = []
  const laneOf = (lane: number): LaneState => (lanes[lane] ??= { strength: 0, time: 0 })

  /** Target is the lane under the mouse while a card is picked, if any. The marks of the others go away. */
  function step(dt: number, target?: { lane: number; goal: Goal }): void {
    if (target) laneOf(target.lane)
    lanes.forEach((state, lane) => {
      const isOn = lane === target?.lane
      if (isOn) {
        if (state.strength === 0 || state.clicked !== undefined) state.time = 0
        Object.assign(state, { goal: target.goal, clicked: undefined })
      }
      state.time += dt
      if (state.clicked !== undefined) state.clicked += dt
      const isGoing = !isOn && state.clicked === undefined
      state.strength = Math.min(1, Math.max(0, state.strength + (isGoing ? -dt : dt) / look.fade))
      if (state.clicked !== undefined && state.clicked >= look.click[1]) Object.assign(state, { strength: 0, clicked: undefined })
    })
  }

  /** A squad was just sent into a lane. Its marks stay for a moment. */
  function send(lane: number): void {
    laneOf(lane).clicked = 0
  }

  const strengthOf = ({ strength, clicked }: LaneState): number => strength * (clicked === undefined ? 1 : 1 - ease(clicked, ...look.click))
  const shown = (lane: number): number => (lanes[lane] ? strengthOf(lanes[lane]) : 0)

  /** Goes on the bare ground, under everything else. */
  function draw(ctx: CanvasRenderingContext2D, map: MapDef, view: View): void {
    lanes.forEach((state, lane) => {
      const strength = strengthOf(state)
      if (!state.goal || strength === 0) return
      const { groundY } = map.lanes[lane]
      if (state.goal.full) {
        ctx.save()
        ctx.globalAlpha *= strength
        ctx.fillStyle = fullLaneMark.color
        ctx.font = fullLaneMark.font
        ctx.fillText('Lane full', view.left + fullLaneMark.x, groundY + fullLaneMark.below)
        ctx.restore()
      } else drawMarks(ctx, map, groundY, state.goal, view, state.time, strength)
    })
  }

  return { step, send, draw, shown }
}

/** How strong the marks are at a spot of the lane, next to those before the squad's goal. */
export function shareAt(at: number, { x, stops }: Goal): number {
  const { share, slowly } = look.past
  if (stops) return at < x ? 1 : share
  return 1 + (share - 1) * ease(at, x + slowly[0], x + slowly[1])
}

/** How lit a spot of the lane is, from 0 to 1. The light is tied to the ground, so it does not jump when the view moves. */
export function lightAt(at: number, time: number): number {
  const { wait, speed, every, rise, fall } = look.light
  const since = time - wait - at / speed
  const now = ((since % every) + every) % every
  if (now < fall) return 1 - ease(now, 0, fall)
  return now > every - rise ? ease(now, every - rise, every) : 0
}

/** The spots in view of something that lies along the whole lane at even steps. */
function* spotsIn({ left, right }: View, first: number, every: number, wide: number): Generator<number> {
  for (let x = first + Math.max(0, Math.ceil((left - wide - first) / every)) * every; x < right; x += every) yield x
}

/** A lit chevron is a little bigger. */
function drawChevron(ctx: CanvasRenderingContext2D, x: number, y: number, light: number): void {
  const { rows, w, h } = look.chevron
  const more = look.light.grow * light
  const high = h + more * 0.4
  rows.forEach((ahead, row) => ctx.fillRect(x + ahead - more / 2, y + (row - rows.length / 2) * high, w + more, high))
}

function drawMarks(ctx: CanvasRenderingContext2D, map: MapDef, y: number, goal: Goal, view: View, time: number, strength: number): void {
  const { dots, chevron, light, color } = look
  const { slant } = map.cover
  ctx.save()
  const full = ctx.globalAlpha * strength
  ctx.fillStyle = color
  for (const across of [-dots.up, dots.down]) {
    for (const x of spotsIn(view, dots.first, dots.every, dots.w)) {
      // The walls lean, so the marks get fainter along the same line.
      ctx.globalAlpha = full * dots.strength * shareAt(x + across * slant, goal)
      ctx.fillRect(x, y + across - dots.h / 2, dots.w, dots.h)
    }
  }
  for (const x of spotsIn(view, chevron.first, chevron.every, chevron.wide + light.grow)) {
    const lit = lightAt(x, time)
    ctx.globalAlpha = full * (chevron.strength + light.strength * lit) * shareAt(x, goal)
    drawChevron(ctx, x, y + chevron.low, lit)
  }
  ctx.restore()
}
