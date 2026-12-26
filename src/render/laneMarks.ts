import { deploying as look } from '../data/deploying.ts'
import type { MapDef } from '../data/types.ts'
import type { Route } from '../game/walls.ts'
import { ease } from './random.ts'

// The marks on the ground that show where a picked squad would go. Matches mark(), hops() and markFull() in docs/animation-reference.html.

/** Where a squad sent into a lane would go. */
export interface Goal {
  /** The middle of the walls it climbs over. */
  over: number[]
  /** The middle of the wall it stops at, or of the last one it climbs over. Without either, the spot the chevrons start to fade at. */
  x: number
  stops: boolean
}

/** What of the marks shows on the walls. */
export interface WallMarks {
  /** How whitish a wall is, from 0 to 1. */
  whiteOf: (lane: number, wall: number) => number
  /** What lies on top of the walls, drawn in one order with everything on the field. */
  layers: (map: MapDef) => { y: number; draw: (ctx: CanvasRenderingContext2D) => void }[]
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
  full: boolean
  goal?: Goal
  /** Seconds since a squad was sent there. */
  clicked?: number
}

/** How far past its start the band still shows when nobody can say where the squad will stop. */
const fadeLength = (): number => look.onward.band.from + look.onward.band.step * look.onward.band.shares.length

/** What to show for a route. Stops says whether the squad can count on stopping at the wall it ends at. */
export function goalOf(map: MapDef, lane: number, { over, to }: Route, stops: boolean): Goal {
  const held = over.map(({ x }) => x)
  if (to && stops) return { over: held, x: to.x, stops }
  // With nothing to climb over, the chevrons are gone by the first wall.
  const end = Math.min(map.player.stop, ...map.lanes[lane].walls)
  return { over: held, x: held.at(-1) ?? end - frontOf(map) - fadeLength(), stops: false }
}

/** How far before the middle of a wall the men closest to it are. */
const frontOf = ({ cover }: MapDef): number => Math.min(...cover.line.map(({ behind }) => behind))

/** Remembers for every lane how far its marks have come or gone. */
export function createLaneMarks() {
  const lanes: LaneState[] = []
  const laneOf = (lane: number): LaneState => (lanes[lane] ??= { strength: 0, time: 0, full: false })

  /** Target is the lane under the mouse while a card is picked, if any. The marks of the others go away. */
  function step(dt: number, target?: { lane: number; full: boolean; goal: Goal }): void {
    if (target) laneOf(target.lane)
    lanes.forEach((state, lane) => {
      const isOn = lane === target?.lane
      if (isOn) {
        if (state.strength === 0 || state.clicked !== undefined) state.time = 0
        Object.assign(state, { full: target.full, goal: target.goal, clicked: undefined })
      }
      state.time += dt
      if (state.clicked !== undefined) state.clicked += dt
      const isGoing = !isOn && state.clicked === undefined
      state.strength = Math.min(1, Math.max(0, state.strength + (isGoing ? -dt : dt) / look.fade))
      if (state.clicked !== undefined && state.clicked >= look.click.fade[1]) Object.assign(state, { strength: 0, clicked: undefined })
    })
  }

  /** A squad was just sent into a lane. Its marks stay as they are, for one quick light. */
  function send(lane: number): void {
    laneOf(lane).clicked = 0
  }

  const strengthOf = ({ strength, clicked }: LaneState): number => strength * (clicked === undefined ? 1 : 1 - ease(clicked, ...look.click.fade))
  const shown = (lane: number): number => (lanes[lane] ? strengthOf(lanes[lane]) : 0)

  /** Goes on the bare ground, under everything else. */
  function draw(ctx: CanvasRenderingContext2D, map: MapDef, view: View): void {
    lanes.forEach((state, lane) => {
      const strength = strengthOf(state)
      if (strength === 0 || !state.goal) return
      const y = map.lanes[lane].groundY
      if (state.full) drawFull(ctx, y, view, strength)
      else drawMarks(ctx, map, y, state.goal, view, state, strength)
    })
  }

  /** The words beside the mouse on a full lane. Goes on top of everything. */
  function drawTag(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const { tag } = look.full
    for (const state of lanes) {
      if (!state?.full || strengthOf(state) < 0.5) continue
      ctx.save()
      ctx.translate(x + tag.x, y + tag.y)
      ctx.fillStyle = tag.color
      ctx.fillRect(0, 0, tag.w, tag.h)
      ctx.fillStyle = tag.ink
      ctx.font = tag.font
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(tag.text, tag.w / 2, tag.h / 2 + 0.5)
      ctx.restore()
    }
  }

  const marks: WallMarks = {
    whiteOf: (lane, wall) => {
      const state = lanes[lane]
      return state?.goal?.stops && !state.full && state.goal.x === wall ? look.wallMark.white * strengthOf(state) : 0
    },
    layers: (map) => lanes.flatMap((state, lane) => {
      const { goal, full } = state
      const strength = strengthOf(state)
      if (!goal || full || strength === 0) return []
      const y = map.lanes[lane].groundY
      return goal.over.map((x) => ({
        y: y + 0.5,
        draw: (ctx: CanvasRenderingContext2D) => {
          const light = lightAt(goal.x - x, goal, state)
          withStrength(ctx, strength * (look.hop.strength + look.hop.light * light), () => drawChevron(ctx, x - 7, y - map.cover.height + 1, light))
        },
      }))
    }),
  }

  return { step, send, draw, drawTag, shown, marks }
}

function withStrength(ctx: CanvasRenderingContext2D, strength: number, draw: () => void): void {
  if (strength <= 0) return
  ctx.save()
  ctx.globalAlpha *= Math.min(1, strength)
  draw()
  ctx.restore()
}

/** How lit something is that lies this far before the end of the way, from 0 to 1. The light is tied to the ground, so it does not jump when the view moves. */
export function lightAt(before: number, { x }: Pick<Goal, 'x'>, { time, clicked }: Pick<LaneState, 'time' | 'clicked'>, fall: number = look.light.fall): number {
  const { light, click } = look
  const length = Math.min(light.longest, x)
  if (clicked !== undefined) {
    const since = clicked - click.run * (1 - before / length)
    return since < 0 ? ease(since, -0.05, 0) : 1 - ease(since, 0, click.dims)
  }
  const since = time - light.wait - (length - before) / light.speed
  if (since < -light.rise) return 0
  const now = ((since % light.every) + light.every) % light.every
  if (now < fall) return 1 - ease(now, 0, fall)
  return now > light.every - light.rise ? ease(now, light.every - light.rise, light.every) : 0
}

/** One chevron with its back at x. A lit one is a little bigger. Direction is where it points. */
function drawChevron(ctx: CanvasRenderingContext2D, x: number, y: number, light = 0, size = 1, direction: 1 | -1 = 1): void {
  const { rows, w, h } = look.chevron
  const more = look.light.grow * light
  const [wide, high] = [w * size + more, h * size + more * 0.4]
  ctx.fillStyle = look.color
  rows.forEach((ahead, row) => {
    const from = ahead * size - more / 2
    ctx.fillRect(direction === 1 ? x + from : x - from - wide, y + (row - rows.length / 2) * high, wide, high)
  })
}

/** A stretch of the lane. A slanted end leans like the walls do, so it is flush with the bags. */
function drawBand(ctx: CanvasRenderingContext2D, color: string, y: number, from: number, to: number, slantFrom = 0, slantTo = 0): void {
  const { up, down } = look.band
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(from + up * slantFrom, y - up)
  ctx.lineTo(to + up * slantTo, y - up)
  ctx.lineTo(to - down * slantTo, y + down)
  ctx.lineTo(from - down * slantFrom, y + down)
  ctx.fill()
}

function drawMarks(ctx: CanvasRenderingContext2D, map: MapDef, y: number, goal: Goal, { left, right }: View, state: LaneState, strength: number): void {
  const { band, chevron, row, last, light, onward, hop, back, color } = look
  const { slant } = map.cover
  const { x, stops, over } = goal
  const line = y + chevron.low
  const put = (at: number, share: number, draw: () => void) => {
    if (at > left - chevron.wide * 2 && at < right) withStrength(ctx, strength * share, draw)
  }
  const end = stops ? x - frontOf(map) : x + onward.band.from
  withStrength(ctx, strength * band.lane, () => drawBand(ctx, color, y, left, right))
  if ((stops ? end : x + fadeLength()) <= left + back.within) {
    back.at.forEach((at, i) => withStrength(ctx, strength * back.strengths[i], () => drawChevron(ctx, left + at + chevron.wide, line, 0, 1, -1)))
    return
  }
  if (end > left) withStrength(ctx, strength * band.path, () => drawBand(ctx, color, y, left, end, 0, slant))

  const tip = x - last.tip
  const gap = row.every - chevron.wide
  // With no wall to climb over, the row runs on into the chevrons that fade out.
  const lastInRow = stops ? tip - last.size * chevron.wide - gap - chevron.wide : over.length > 0 ? x - onward.lastRow : x + onward.at[0] - 7 - row.every
  for (let at = lastInRow; at >= row.first; at -= row.every) {
    if (over.some((wall) => wall !== x && Math.abs(at + 7 - wall) < hop.clear)) continue
    const lit = lightAt(x - at, goal, state)
    const faint = Math.min(1, (lastInRow - at) / Math.min(row.long, Math.max(row.shortest, lastInRow)))
    put(at, row.strength * (1 + (row.faintest - 1) * faint) + light.strength * lit, () => drawChevron(ctx, at, line, lit))
  }
  if (stops) {
    const lit = lightAt(last.tip + 8, goal, state, last.fall)
    const at = tip - last.size * chevron.wide
    put(at, last.strength + light.strength * lit, () => drawChevron(ctx, at, line, lit, last.size))
    return
  }
  onward.at.forEach((past, i) => {
    const lit = lightAt(-past, goal, state)
    const from = x + onward.band.from + i * onward.band.step
    if (from > left) withStrength(ctx, strength * band.path * onward.band.shares[i], () => drawBand(ctx, color, y, from, from + onward.band.step, slant, slant))
    put(x + past - 7, (row.strength + light.strength * lit) * onward.shares[i], () => drawChevron(ctx, x + past - 7, line, lit))
  })
}

/** No way in: a bar and a cross close the lane at the edge of the view. No light, and nothing points anywhere. */
function drawFull(ctx: CanvasRenderingContext2D, y: number, { left, right }: View, strength: number): void {
  const { color, band, bar, cross, strength: sign } = look.full
  const { up, down } = look.band
  withStrength(ctx, strength * band, () => drawBand(ctx, color, y, left, right))
  withStrength(ctx, strength * sign, () => {
    ctx.fillStyle = color
    ctx.fillRect(left + bar.at, y - up, bar.w, up + down)
    const last = cross.blocks - 1
    for (let i = 0; i <= last; i++) {
      const top = y - cross.up + i * cross.step
      ctx.fillRect(left + cross.at + i * cross.step, top, cross.w, cross.h)
      // The one in the middle belongs to both arms.
      if (i * 2 !== last) ctx.fillRect(left + cross.at + (last - i) * cross.step, top, cross.w, cross.h)
    }
  })
}
