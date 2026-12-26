import type { Soldier, World } from '../game/world.ts'
import { locate, type Pose } from './figure.ts'

/** The two bottom corners of a boot on the screen, and how high the ground is. */
interface Boot {
  corners: { x: number; y: number }[]
  ground: number
}

/** What one boot did in one step, in screen pixels. */
export interface BootMove {
  soldier: Soldier
  pose: Pose
  boot: number
  /** How far a corner that stayed on the ground was dragged along it. */
  slid: number
  /** How far the boot moved in all. */
  moved: number
}

/** On the ground, give or take this much. */
const DOWN = 0.02

/** What a round does to him moves his boots on purpose, so it does not count here. */
export const unhurt = (pose: Pose): Pose => ({ ...pose, struck: undefined })

/** For tests: follows where the boots of living men really are drawn, step by step. */
export function createBootCheck() {
  const last = new Map<number, Boot[]>()
  return (world: World, poseOf: (soldier: Soldier) => Pose): BootMove[] => {
    const moves: BootMove[] = []
    for (const soldier of world.soldiers) {
      const { unit, direction, id } = soldier
      const pose = unhurt(poseOf(soldier))
      const ground = world.map.lanes[soldier.lane].groundY + soldier.across
      const boots = unit.figure.parts.filter(({ kind }) => kind === 'boot').map((part): Boot => ({
        ground,
        corners: [0, part.w].map((along) => locate(unit, { x: soldier.x, groundY: ground, direction }, pose, part, part.x + along, part.y + part.h)),
      }))
      const before = last.get(id)
      before?.forEach((old, boot) => {
        const now = boots[boot]
        const by = old.corners.map((corner, i) => Math.abs(now.corners[i].x - corner.x))
        const isDown = (at: Boot, i: number) => Math.abs(at.corners[i].y - at.ground) < DOWN
        const slid = Math.max(0, ...by.filter((_, i) => isDown(old, i) && isDown(now, i)))
        const middle = ({ corners: [a, b], ground: line }: Boot) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - line })
        const [from, to] = [middle(old), middle(now)]
        moves.push({ soldier, pose, boot, slid, moved: Math.hypot(to.x - from.x, to.y - from.y) })
      })
      last.set(id, boots)
    }
    return moves
  }
}
