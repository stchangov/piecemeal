import { headshotDeath, smallArmsDeaths, type Death } from '../data/deaths.ts'

/** What matters about a man who has just been killed. */
export interface Dying {
  headshot: boolean
  x: number
  y: number
  /** Neither kneeling nor climbing. */
  onFeet: boolean
  climbs: boolean
  jogs: boolean
  /** On one knee in his place behind a wall. */
  behindWall: boolean
  /** How far it is to the middle of the next wall in front of him, in screen pixels. */
  room: number
  /** Whether he has a weapon in his own hands. */
  armed: boolean
  /** Whether his weapon could still fire. */
  loaded: boolean
}

interface Choice {
  death: Death
  share: number
}

/** An earlier death that still shows. */
export interface Earlier {
  death: Death
  x: number
  y: number
  /** Seconds since the hit. */
  age: number
}

/**
 * Picks how he dies. The normal fall and being spun around suit everybody, so there is always one left.
 * A man who kneels behind a wall always gets one of the deaths made for that. A man who jogs always slides if he has room,
 * even right after a man near him, until there are more ways to do it. Earlier deaths are given oldest first.
 */
export function chooseDeath(man: Dying, earlier: readonly Earlier[], random: () => number = Math.random): Death {
  if (man.headshot) return headshotDeath
  const { often, rare, jogging, behindWall, few, near } = smallArmsDeaths
  const isCalm = earlier.filter(({ age }) => age < few.seconds).length <= few.others
  const last = earlier.findLast(({ x, y }) => Math.hypot(x - man.x, y - man.y) <= near)?.death
  const suits = ({ death }: Choice) => {
    if (death.shots && !man.loaded) return false
    if (death.needsWeapon && !man.armed) return false
    if (death.needsRoom && man.room < death.needsRoom) return false
    return !(death.onFeet && !man.onFeet) && !((death.needsRoom || death.offWalls) && man.climbs)
  }
  const isNew = ({ death }: Choice) => death !== last
  const own: readonly Choice[] = (man.jogs ? jogging : man.behindWall ? behindWall : []).filter(suits)
  const others = [...often, ...(isCalm ? rare : [])].filter((choice) => suits(choice) && isNew(choice))
  const choices = [own.filter(isNew), own, others].find((list) => list.length > 0)!
  let pick = random() * choices.reduce((sum, { share }) => sum + share, 0)
  return (choices.find(({ share }) => (pick -= share) < 0) ?? choices[choices.length - 1]).death
}
