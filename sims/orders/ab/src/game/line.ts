import { lineUp } from '../data/rules.ts'
import type { CoverDef, LinePlace, UnitDef } from '../data/types.ts'
import type { Wall } from './walls.ts'
import type { Soldier, Squad, World } from './world.ts'

// How a squad spreads out into a line behind a wall, closes up, climbs over and goes back to a row.
// Along is measured in the walking direction. Across is measured down the screen from the lane's line.

/** Rounding errors smaller than this do not count. */
export const TINY = 1e-6

/** This close to his place in the line a man counts as there. */
const IN_PLACE = 0.5

/** A walk to another place across the lane. */
export interface Shift {
  from: number
  to: number
  time: number
  over: number
}

/** Where a man walks across the lane while his squad is in a row. The same man always gets the same place. The helper of a team walks right behind his gunner. */
export function rowOf(man: Pick<Soldier, 'rank' | 'id'> & { unit?: UnitDef }): number {
  const [rank, id] = man.unit?.weapon.team ? [0, man.id - man.rank] : [man.rank, man.id]
  const spread = ((id * 0.618) % 1) * 2 - 1
  return lineUp.rows[rank % lineUp.rows.length] + spread * lineUp.jitter
}

const placesOf = ({ map }: World): readonly LinePlace[] => map.cover.line

const placeIn = (world: World, place: number): LinePlace => placesOf(world)[Math.min(place, placesOf(world).length - 1)]

/** A man's own place in the line. One who never kneels stands as far back as the others who stand. The helper of a team is right behind his gunner. */
export function placeOf(world: World, { place = 0, unit }: Soldier): LinePlace {
  const { team } = unit.weapon
  if (!team || place === 0) {
    const own = placeIn(world, place)
    const standing = own.kneels && !unit.kneels && placesOf(world).find(({ kneels }) => !kneels)
    return standing ? { ...standing, across: own.across } : own
  }
  const { across, behind } = placeIn(world, 0)
  return { across, behind: behind + team.helperBehind, kneels: true }
}

/** Where a place in the line is along the lane. The wall leans, so it depends on how far across it is. */
function slotOf({ map }: World, wall: Wall, { behind, across }: LinePlace, direction: number): number {
  return (wall.x - across * map.cover.slant) * direction - behind
}

/** Where a man stands in his squad's line along the lane. */
export const slotFor = (world: World, wall: Wall, man: Soldier): number =>
  slotOf(world, wall, placeOf(world, man), man.direction)

/** Whether a man is in his place in his squad's line, and not still on his way to it after a loss. */
export const isInPlace = (world: World, man: Soldier): boolean =>
  man.squad.wall !== undefined && man.inLine && Math.abs(slotFor(world, man.squad.wall, man) - man.x * man.direction) < IN_PLACE

export const kneelsInLine = (world: World, man: Soldier): boolean => placeOf(world, man).kneels

/** How far back from the middle of a wall a full line starts and ends. The same from either side. */
export function lineDepth({ line, slant }: CoverDef): { nearest: number; furthest: number } {
  const back = line.flatMap(({ behind, across }) => [behind - across * slant, behind + across * slant])
  return { nearest: Math.min(...back), furthest: Math.max(...back) }
}

/** The stretch a full line takes up along the lane. */
export const lineSpan = ({ x, depth }: Wall, direction: number): { rear: number; front: number } =>
  ({ rear: x * direction - depth.furthest, front: x * direction - depth.nearest })

/** Gives everybody a place in the line, front man first. */
export function formLine({ men }: Squad): void {
  men.forEach((man, index) => (man.place = index))
}

/**
 * Closes up toward the middle after a loss. Everybody keeps his side of the men next to him, and
 * with an even number the line leans to whichever side means less walking.
 */
export function closeUp(world: World, { men, wall, crew }: Squad): void {
  if (!wall || men.length === 0) return
  const across = (place: number) => placeIn(world, place).across
  // Next to a heavy weapon the middle is taken.
  if (wall.guest && !crew) {
    const free = men.map((_, index) => index + 1).sort((a, b) => across(a) - across(b))
    men.toSorted((a, b) => across(a.place!) - across(b.place!) || a.id - b.id).forEach((man, index) => (man.place = free[index]))
    return
  }
  const downward = (a: number, b: number) => across(a) - across(b)
  const middle = Array.from({ length: men.length - 1 }, (_, index) => index)
  const ends = men.length % 2 === 0 && men.length < placesOf(world).length ? [men.length - 1, men.length] : [men.length - 1]
  const standing = men.toSorted((a, b) => downward(a.place!, b.place!))
  const walked = (places: number[]) =>
    places.reduce((sum, place, index) => sum + Math.abs(across(place) - across(standing[index].place!)), 0)
  const [best] = ends.map((end) => [...middle, end].sort(downward)).sort((a, b) => walked(a) - walked(b))
  standing.forEach((man, index) => (man.place = best[index]))
}

/**
 * Sends the men off one after another: the middle man first, then outward, then any who had not got
 * there yet. In a team the gunner always goes first, so the helper stays behind him.
 */
export function breakLine(world: World, { men, wall, crew }: Squad): void {
  const turn = ({ inLine, place }: Soldier) => (inLine ? place! : placesOf(world).length)
  if (!crew) men.sort((a, b) => turn(a) - turn(b) || (b.x - a.x) * a.direction)
  men.forEach((man, index) => {
    man.climbsFrom = wall && past(world, wall, man)
    man.place = undefined
    // He no longer goes there. Else the rest of the way would carry him back from where he starts to climb.
    man.shift = undefined
    man.inLine = false
    man.setOff = index * world.rules.setOffGap
    man.pace = 0
    man.fallingIn = index > 0
  })
}

/** How far a man is past the middle of a wall right next to him. The wall leans, so it depends on where he is across the lane. */
const past = ({ map }: World, wall: Wall, { x, across, direction }: Soldier): number =>
  (x - wall.x + across * map.cover.slant) * direction

/** Whether a man still has to get over the wall his squad was sent off. */
export const isBehindOldWall = (world: World, man: Soldier): boolean =>
  man.squad.leaving !== undefined && past(world, man.squad.leaving, man) < world.map.cover.climb.to - TINY

/** Notes again where a man starts to climb from, if he still braked after his squad was called off the wall. */
export function resetClimb(world: World, man: Soldier): void {
  const { leaving } = man.squad
  if (leaving && man.climbsFrom !== undefined) man.climbsFrom = past(world, leaving, man)
}

/** Where climbing a wall starts. A man already closer than that when his squad leaves it starts from where he stands, so he never jumps up. */
function climbFrom({ map }: World, wall: Wall, { squad, climbsFrom }: Soldier): number {
  const { from } = map.cover.climb
  return squad.leaving === wall && climbsFrom !== undefined ? Math.max(from, climbsFrom) : from
}

/** How far a man still has to go to be over the wall he is climbing, and how high up on it he is, or nothing if he is not on one. */
export function climbing(world: World, man: Soldier): { past: number; left: number; height: number } | undefined {
  const { to, top } = world.map.cover.climb
  for (const wall of world.walls) {
    if (wall.lane !== man.lane || man.squad.wall === wall) continue
    const at = past(world, wall, man)
    if (at <= climbFrom(world, wall, man) + TINY || at >= to - TINY) continue
    return { past: at, left: to - at, height: Math.max(0, Math.min(1, (to - Math.abs(at)) / (to - top))) }
  }
  return undefined
}

/** Whether some man of a squad has started over a wall, or has to because the squad is leaving it, and not everybody is down yet. */
export function isCrossingWall(world: World, squad: Squad): boolean {
  const { to } = world.map.cover.climb
  return world.walls.some((wall) => {
    if (wall.lane !== squad.lane || wall === squad.wall) return false
    if (squad.men.every((man) => past(world, wall, man) >= to - TINY)) return false
    return wall === squad.leaving || squad.men.some((man) => past(world, wall, man) > climbFrom(world, wall, man) + TINY)
  })
}

/** How far past the middle of a wall a squad needs the ground free to get down. The wall leans, so some come down further on than others. */
export const landingOf = ({ cover }: World['map']): number =>
  cover.climb.to + cover.slant * Math.max(...cover.line.map(({ across }) => Math.abs(across)))

/** The next wall a man would have to climb: how far off it starts and ends. */
export function nextClimb(world: World, man: Soldier): { wall: Wall; start: number; end: number } | undefined {
  const { to } = world.map.cover.climb
  let next: { wall: Wall; start: number; end: number } | undefined
  for (const wall of world.walls) {
    if (wall.lane !== man.lane || man.squad.wall === wall) continue
    const from = climbFrom(world, wall, man)
    const start = from - past(world, wall, man)
    if (start >= -TINY && (!next || start < next.start)) next = { wall, start, end: start + to - from }
  }
  return next
}

/**
 * Where a man in a row stands across the lane. If the squad was stopped just past a wall, men come
 * down side by side, so he takes the nearest spot where none of the men before him stands.
 */
export function spotInRow({ rules, map }: World, man: Soldier): number {
  const before = man.squad.men.slice(0, man.squad.men.indexOf(man)).filter((mate) => Math.abs(mate.x - man.x) < rules.gap / 2)
  const isFree = (spot: number) => before.every((mate) => Math.abs((mate.shift?.to ?? mate.across) - spot) >= rules.sideBySide)
  const row = rowOf(man)
  const spots = map.cover.line.map(({ across }) => across).sort((a, b) => Math.abs(a - row) - Math.abs(b - row))
  return [row, ...spots].find(isFree) ?? row
}

/** Whether a man stands where another of his squad does, or is about to. */
const isInMate = ({ rules }: World, man: Soldier): boolean =>
  man.speed === 0 && man.squad.men.some((mate) => mate !== man && Math.abs(mate.x - man.x) < rules.gap / 2 && Math.abs((mate.shift?.to ?? mate.across) - (man.shift?.to ?? man.across)) < rules.sideBySide)

/**
 * Starts him walking across the lane if he should be somewhere else: to his place in the line, or
 * back to the row. Stopped says whether his squad is going nowhere.
 */
export function chooseShift(world: World, man: Soldier, stopped: boolean): void {
  const { rules } = world
  const { wall } = man.squad
  const { walkSpeed, jogSpeed } = man.unit
  let to: number
  let over: number
  if (wall && man.place !== undefined) {
    to = placeOf(world, man).across
    if (man.inLine) over = Math.abs(to - man.across) / walkSpeed
    else {
      const left = slotFor(world, wall, man) - man.x * man.direction
      // Braking takes him half as far as he would jog in that time.
      const secondsLeft = man.jogs ? left / jogSpeed + rules.brakeTime / 2 : left / walkSpeed
      // One who fills a gap goes straight there, and so does one who would stand inside a mate because an enemy stops them on the way.
      const isStuck = stopped && isInMate(world, man)
      if (secondsLeft > rules.spreadTime && !man.filling && !isStuck) return
      over = isStuck ? rules.spreadTime : man.jogs ? Math.max(secondsLeft, Math.abs(to - man.across) / jogSpeed) : rules.spreadTime
    }
  } else {
    // He first gets over the wall he is leaving.
    if (isBehindOldWall(world, man)) return
    to = stopped ? spotInRow(world, man) : rowOf(man)
    over = rules.regroupTime
  }
  if (Math.abs((man.shift?.to ?? man.across) - to) > TINY) man.shift = { from: man.across, to, time: 0, over }
}

export function stepShift(man: Soldier, dt: number): void {
  const { shift } = man
  if (!shift) return
  shift.time += dt
  const share = Math.min(1, shift.time / shift.over)
  man.across = shift.from + (shift.to - shift.from) * share * share * (3 - 2 * share)
  if (share === 1) man.shift = undefined
}
