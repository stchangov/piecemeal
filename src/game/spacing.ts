import type { Soldier, Squad, World } from './world.ts'

/** Soldiers still off the map can neither shoot nor be shot. */
export const onMap = (world: World, { x }: Soldier): boolean => x >= 0 && x <= world.map.width

/** The stretch of lane a squad takes up, measured in its own walking direction. */
function span({ men, direction }: Squad): { rear: number; front: number } {
  return { rear: men[men.length - 1].x * direction, front: men[0].x * direction }
}

/** Lets a squad walking exactly one gap behind another keep up, despite rounding. */
const SLACK = 0.5

/** Whether two squads would stand inside each other if the first moved forward by some distance. */
function overlaps(world: World, squad: Squad, other: Squad, forward: number): boolean {
  const mine = span(squad)
  const theirs = span(other)
  const gap = world.rules.gap - SLACK
  return mine.rear + forward - theirs.front < gap && theirs.rear - mine.front - forward < gap
}

/**
 * Whether the front man may walk on. Also starts and ends walking past a squad that is fighting,
 * which is only allowed when there is a free spot on the far side.
 */
export function mayAdvance(world: World, squad: Squad, dt: number): boolean {
  const friends = world.squads.filter(
    (other) => other !== squad && other.lane === squad.lane && other.direction === squad.direction,
  )
  if (squad.passing) {
    squad.passing = friends.some((other) => overlaps(world, squad, other, 0))
    return true
  }
  // Someone is walking past, so let them through first.
  if (friends.some((other) => other.passing && overlaps(world, squad, other, 0))) return false

  const step = squad.men[0].unit.walkSpeed * dt
  const limit = furthest(world, squad)
  if (span(squad).front + step > limit.enemy) return false
  const inTheWay = friends.filter((other) => overlaps(world, squad, other, step))
  if (inTheWay.length === 0) return true
  if (!inTheWay.every((other) => other.halted)) return false
  if (nextFreeFront(world, squad, friends) > Math.min(limit.end, limit.enemy)) return false
  squad.passing = true
  return true
}

/** How far the front man may go: the end of the lane, and a little short of the nearest enemy ahead. */
function furthest(world: World, squad: Squad): { end: number; enemy: number } {
  const { map, rules } = world
  const { front } = span(squad)
  const end = (squad.direction === 1 ? map.player.stop : map.enemy.stop) * squad.direction
  // A squad still coming onto the map may get closer, so its last men are not left outside.
  const closest = squad.men.every((man) => onMap(world, man)) ? rules.closest : rules.gap
  let enemy = Infinity
  for (const other of world.soldiers) {
    if (other.direction === squad.direction || other.lane !== squad.lane) continue
    const at = other.x * squad.direction
    if (at >= front) enemy = Math.min(enemy, at - closest)
  }
  return { end, enemy }
}

/** Where the front man would be once the whole squad is clear of the friends ahead. */
function nextFreeFront(world: World, squad: Squad, friends: Squad[]): number {
  const { rear, front } = span(squad)
  const { gap } = world.rules
  let free = front
  const ahead = friends.filter((other) => span(other).front >= rear).sort((a, b) => span(a).rear - span(b).rear)
  for (const other of ahead) {
    const theirs = span(other)
    if (theirs.rear - free < gap) free = Math.max(free, theirs.front + gap + front - rear)
  }
  return free
}
