import { headshotDeath, smallArmsDeaths, type Death } from '../data/deaths.ts'

/** What matters about a man who has just been killed. */
export interface Dying {
  headshot: boolean
  x: number
  y: number
  /** Neither kneeling nor climbing. */
  onFeet: boolean
  climbs: boolean
  /** Whether a wall is right in front of him. */
  behindWall: boolean
  /** Whether his weapon could still fire. */
  loaded: boolean
}

/** An earlier death that still shows. */
export interface Earlier {
  death: Death
  x: number
  y: number
  /** Seconds since the hit. */
  age: number
}

/** Picks how he dies. The normal fall and being spun around suit everybody, so there is always one left. Earlier deaths are given oldest first. */
export function chooseDeath(man: Dying, earlier: readonly Earlier[], random: () => number = Math.random): Death {
  if (man.headshot) return headshotDeath
  const { often, rare, few, near } = smallArmsDeaths
  const isCalm = earlier.filter(({ age }) => age < few.seconds).length <= few.others
  const last = earlier.findLast(({ x, y }) => Math.hypot(x - man.x, y - man.y) <= near)?.death
  const fits = ({ death }: { death: Death }) => {
    if (death === last) return false
    if (death.shots && !man.loaded) return false
    if (death.needsRoom && man.behindWall) return false
    return !(death.onFeet && !man.onFeet) && !((death.needsRoom || death.offWalls) && man.climbs)
  }
  const choices = [...often, ...(isCalm ? rare : [])].filter(fits)
  let pick = random() * choices.reduce((sum, { share }) => sum + share, 0)
  return (choices.find(({ share }) => (pick -= share) < 0) ?? choices[choices.length - 1]).death
}
