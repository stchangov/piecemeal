import './style.css'
import { testMap } from './data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle, type Card } from './game/battle.ts'
import { createClock } from './game/clock.ts'
import { isLaneFull, orderAdvance } from './game/orders.ts'
import { routeOf, willStop } from './game/walls.ts'
import type { Squad } from './game/world.ts'
import { cardAt, drawCards } from './render/bar.ts'
import { createLaneMarks, goalOf } from './render/laneMarks.ts'
import { drawBarSpace, drawMap, laneAt } from './render/map.ts'
import { drawOrderSigns, squadToSend } from './render/orderSign.ts'
import { createSoldierView } from './render/soldiers.ts'
import { clampCamera, fitCanvas, toView, VIEW_WIDTH, type Camera } from './render/view.ts'

const map = testMap
const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const ctx = canvas.getContext('2d')!
const camera: Camera = { x: clampCamera(0, map.width) }
let battle = createBattle(map)
let soldiers = createSoldierView()
let laneMarks = createLaneMarks()
let selected: Card | undefined
let hoveredLane: number | undefined
/** Where the mouse is on the map. */
let mouseX = 0
let mouseY = -1
const runClock = createClock((dt) => {
  stepBattle(battle, dt)
  soldiers.step(battle.world, dt)
})

function restart(): void {
  battle = createBattle(map)
  soldiers = createSoldierView()
  laneMarks = createLaneMarks()
  selected = undefined
}

/** The squad a click is for. With a card picked, a click always deploys instead. */
function hoveredSquad(): Squad | undefined {
  return selected ? undefined : squadToSend(battle.world, hoveredLane, mouseX, mouseY)
}

/** Click a ready card, then a lane. Clicking the card again puts it back. With no card, click a squad to send it on. */
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return
  const { x, y } = toView(canvas, event)
  hoveredLane = laneAt(map, y, hoveredLane)
  mouseX = x + camera.x
  mouseY = y
  const index = cardAt(map, battle.cards.length, x, y)
  if (index !== undefined) {
    const card = battle.cards[index]
    selected = card === selected || card.wait > 0 ? undefined : card
  } else if (selected) {
    if (hoveredLane !== undefined && deploy(battle, selected, hoveredLane)) {
      laneMarks.send(hoveredLane)
      selected = undefined
    }
  } else {
    const squad = hoveredSquad()
    if (squad) orderAdvance(battle.world, squad)
  }
})
canvas.addEventListener('pointermove', (event) => {
  const { x, y } = toView(canvas, event)
  hoveredLane = laneAt(map, y, hoveredLane)
  mouseX = x + camera.x
  mouseY = y
})
canvas.addEventListener('pointerleave', () => {
  hoveredLane = undefined
  mouseY = -1
})
window.addEventListener('keydown', (event) => {
  // Leaves browser shortcuts such as reload alone.
  if (event.code === 'KeyR' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) restart()
})

/** Where a squad sent into a lane now would go. */
function markedLane(lane: number) {
  const { world } = battle
  const route = routeOf(world, lane, 1)
  return { lane, full: isLaneFull(world, lane, 1), goal: goalOf(map, lane, route, willStop(world, route, 1)) }
}

let last = performance.now()
function frame(now: number): void {
  const elapsed = (now - last) / 1000
  last = now
  runClock(elapsed)
  laneMarks.step(elapsed, selected && hoveredLane !== undefined ? markedLane(hoveredLane) : undefined)

  const scale = fitCanvas(canvas)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.save()
  const shake = soldiers.shake()
  ctx.translate(shake.x - camera.x, shake.y)
  drawMap(ctx, map)
  laneMarks.draw(ctx, map, { left: camera.x, right: camera.x + VIEW_WIDTH })
  soldiers.draw(ctx, battle.world, laneMarks.marks)
  drawOrderSigns(ctx, battle.world, hoveredSquad(), soldiers.stopSigns.all())
  if (selected) laneMarks.drawTag(ctx, mouseX, mouseY)
  ctx.restore()
  drawBarSpace(ctx, map)
  drawCards(ctx, map, battle.cards, selected)

  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
