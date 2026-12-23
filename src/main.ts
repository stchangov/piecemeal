import './style.css'
import { testMap } from './data/ww2/maps/test.ts'
import { enemyRifleman, rifleman } from './data/ww2/units.ts'
import { createClock } from './game/clock.ts'
import { addSoldier, createWorld, stepWorld } from './game/world.ts'
import { drawBarSpace, drawMap } from './render/map.ts'
import { createSoldierView } from './render/soldiers.ts'
import { clampCamera, fitCanvas, type Camera } from './render/view.ts'

const MIDDLE_LANE = 1

const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const ctx = canvas.getContext('2d')!
const camera: Camera = { x: clampCamera(0, testMap.width) }
let world = createWorld(testMap)
let soldiers = createSoldierView()
const runClock = createClock((dt) => {
  stepWorld(world, dt)
  soldiers.step(world, dt)
})

function restart(): void {
  world = createWorld(testMap)
  soldiers = createSoldierView()
  addSoldier(world, rifleman, MIDDLE_LANE, 1)
  addSoldier(world, enemyRifleman, MIDDLE_LANE, -1)
}

window.addEventListener('pointerdown', restart)
window.addEventListener('keydown', (event) => {
  if (event.code !== 'Space') return
  event.preventDefault()
  if (!event.repeat) restart()
})

let last = performance.now()
function frame(now: number): void {
  const elapsed = (now - last) / 1000
  last = now
  runClock(elapsed)

  const scale = fitCanvas(canvas)
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.save()
  ctx.translate(-camera.x, 0)
  drawMap(ctx, world.map)
  soldiers.draw(ctx, world)
  ctx.restore()
  drawBarSpace(ctx, world.map)

  requestAnimationFrame(frame)
}

restart()
requestAnimationFrame(frame)
