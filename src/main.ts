import './style.css'
import { laneArrow } from './data/bar.ts'
import { testMap } from './data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle, type Card } from './game/battle.ts'
import { createClock } from './game/clock.ts'
import { isLaneFull, orderAdvance } from './game/orders.ts'
import { firstWall, routeOf, type Route } from './game/walls.ts'
import type { Squad } from './game/world.ts'
import { cardAt, drawCards } from './render/bar.ts'
import { createLaneArrow } from './render/laneArrow.ts'
import { drawBarSpace, drawMap, laneAt } from './render/map.ts'
import { drawOrderSigns, squadToSend } from './render/orderSign.ts'
import { createSoldierView } from './render/soldiers.ts'
import { clampCamera, fitCanvas, toView, type Camera } from './render/view.ts'
import { markWall } from './render/walls.ts'

const map = testMap
const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const ctx = canvas.getContext('2d')!
const camera: Camera = { x: clampCamera(0, map.width) }
let battle = createBattle(map)
let soldiers = createSoldierView()
const arrow = createLaneArrow()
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
  selected = undefined
}

/** The squad a click would send on. With a card picked, a click always deploys instead. */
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
    if (hoveredLane !== undefined && deploy(battle, selected, hoveredLane)) selected = undefined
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

/** Where the tip of the lane arrow goes: up to the first wall, or past it if the squad would climb over. */
function tipOf(lane: number, route?: Route): number | undefined {
  const wall = firstWall(battle.world, lane, 1)
  if (route?.over) return route.over.x + laneArrow.tip.past
  return wall && wall.x - laneArrow.tip.before
}

let last = performance.now()
function frame(now: number): void {
  const elapsed = (now - last) / 1000
  last = now
  runClock(elapsed)
  const target = selected && hoveredLane
  const full = target !== undefined && isLaneFull(battle.world, target, 1)
  const route = target === undefined ? undefined : routeOf(battle.world, target, 1)
  arrow.step(target, elapsed, full, target === undefined ? undefined : tipOf(target, full ? undefined : route))

  const scale = fitCanvas(canvas)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.save()
  ctx.translate(-camera.x, 0)
  drawMap(ctx, map)
  arrow.draw(ctx, map)
  soldiers.draw(ctx, battle.world)
  if (target !== undefined && !full && route?.to) markWall(ctx, map, target, route.to.x)
  drawOrderSigns(ctx, battle.world, hoveredSquad())
  ctx.restore()
  drawBarSpace(ctx, map)
  drawCards(ctx, map, battle.cards, selected)

  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
