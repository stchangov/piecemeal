import './style.css'
import { testMap } from './data/ww2/maps/test.ts'
import { rifleman } from './data/ww2/units.ts'
import { createClock } from './game/clock.ts'
import { addSoldier, createWorld, stepWorld } from './game/world.ts'
import { drawBarSpace, drawMap } from './render/map.ts'
import { createSoldierRenderer } from './render/soldiers.ts'
import { clampCamera, fitCanvas, type Camera } from './render/view.ts'

const MIDDLE_LANE = 1

const canvas = document.querySelector<HTMLCanvasElement>('#game')!
const ctx = canvas.getContext('2d')!
const world = createWorld(testMap)
const camera: Camera = { x: clampCamera(0, testMap.width) }
const drawSoldiers = createSoldierRenderer()
const runClock = createClock((dt) => stepWorld(world, dt))

function restart(): void {
  world.soldiers = []
  addSoldier(world, rifleman, MIDDLE_LANE, 1)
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
  drawSoldiers(ctx, world, elapsed)
  ctx.restore()
  drawBarSpace(ctx, world.map)

  requestAnimationFrame(frame)
}

restart()
requestAnimationFrame(frame)
