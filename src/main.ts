import './style.css'
import { testMap } from './data/ww2/maps/test.ts'
import { createBattle, deploy, stepBattle, type Card } from './game/battle.ts'
import { createClock } from './game/clock.ts'
import { cardAt, drawCards } from './render/bar.ts'
import { createLaneArrow } from './render/laneArrow.ts'
import { drawBarSpace, drawMap, laneAt } from './render/map.ts'
import { createSoldierView } from './render/soldiers.ts'
import { clampCamera, fitCanvas, toView, type Camera } from './render/view.ts'

const map = testMap
const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const ctx = canvas.getContext('2d')!
const camera: Camera = { x: clampCamera(0, map.width) }
let battle = createBattle(map)
let soldiers = createSoldierView()
const arrow = createLaneArrow()
let selected: Card | undefined
let hoveredLane: number | undefined
const runClock = createClock((dt) => {
  stepBattle(battle, dt)
  soldiers.step(battle.world, dt)
})

function restart(): void {
  battle = createBattle(map)
  soldiers = createSoldierView()
  selected = undefined
}

/** Click a ready card, then a lane. Clicking the card again puts it back. */
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return
  const { x, y } = toView(canvas, event)
  hoveredLane = laneAt(map, y, hoveredLane)
  const index = cardAt(map, battle.cards.length, x, y)
  if (index !== undefined) {
    const card = battle.cards[index]
    selected = card === selected || card.wait > 0 ? undefined : card
  } else if (selected && hoveredLane !== undefined && deploy(battle, selected, hoveredLane)) {
    selected = undefined
  }
})
canvas.addEventListener('pointermove', (event) => {
  hoveredLane = laneAt(map, toView(canvas, event).y, hoveredLane)
})
canvas.addEventListener('pointerleave', () => (hoveredLane = undefined))
window.addEventListener('keydown', (event) => {
  // Leaves browser shortcuts such as reload alone.
  if (event.code === 'KeyR' && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) restart()
})

let last = performance.now()
function frame(now: number): void {
  const elapsed = (now - last) / 1000
  last = now
  runClock(elapsed)
  arrow.step(selected && hoveredLane, elapsed)

  const scale = fitCanvas(canvas)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.save()
  ctx.translate(-camera.x, 0)
  drawMap(ctx, map)
  arrow.draw(ctx, map)
  soldiers.draw(ctx, battle.world)
  ctx.restore()
  drawBarSpace(ctx, map)
  drawCards(ctx, map, battle.cards, selected)

  requestAnimationFrame(frame)
}

requestAnimationFrame(frame)
