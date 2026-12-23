import type { Soldier, World } from '../game/world.ts'
import { drawFigure, type Pose } from './figure.ts'
import { cycleLength } from './walk.ts'

interface WalkState {
  lastX: number
  /** Position in the walk cycle, counted in whole cycles. */
  phase: number
  /** 0 walking, 1 settled with the weapon up. Changes at a steady rate. */
  settled: number
}

/** Draws every soldier and remembers where each one is in his walk. */
export function createSoldierRenderer() {
  const walks = new Map<number, WalkState>()

  function advance(soldier: Soldier, dt: number): Pose {
    let walk = walks.get(soldier.id)
    if (!walk) {
      walk = { lastX: soldier.x, phase: 0, settled: 0 }
      walks.set(soldier.id, walk)
    }
    walk.phase += Math.abs(soldier.x - walk.lastX) / cycleLength(soldier.unit)
    walk.lastX = soldier.x
    const change = dt / soldier.unit.walk.settleTime
    const target = walk.settled + (soldier.state === 'walking' ? -change : change)
    walk.settled = Math.min(1, Math.max(0, target))
    return { phase: walk.phase, aim: walk.settled ** 2 * (3 - 2 * walk.settled) }
  }

  return function drawSoldiers(ctx: CanvasRenderingContext2D, world: World, dt: number): void {
    const alive = new Set(world.soldiers.map((soldier) => soldier.id))
    for (const id of walks.keys()) if (!alive.has(id)) walks.delete(id)

    world.map.lanes.forEach((lane, index) => {
      for (const soldier of world.soldiers) {
        if (soldier.lane !== index) continue
        drawFigure(ctx, soldier.unit, soldier.x, lane.groundY, soldier.direction, advance(soldier, dt))
      }
    })
  }
}
