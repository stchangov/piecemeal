// Tunable rules shared by every setting. Distances are pixels.

export interface SquadRules {
  /** Space between squad members, and between two squads standing in one lane. */
  gap: number
  /** How much further than their weapon's range men shoot once their squad has stopped. Covers a squad of five. */
  extraReach: number
  /** Most men of one squad on the same enemy, unless every enemy has that many. */
  menPerTarget: number
  /** How often a shot into a neighboring lane hits, compared with one down the same lane. */
  neighborAccuracy: number
  /** A squad comes no closer than this to an enemy ahead in its lane. */
  closest: number
  /** The same, while the squad is still walking onto the map. */
  closestEntering: number
  /**
   * Cover does nothing between two squads once their front men have been this close.
   * A little more than closest, because squads stop just before they get there.
   */
  faceToFace: number
  /**
   * Room a squad under orders needs ahead before it stops fighting and walks on. It also walks on
   * once it has edged forward this far, so it never follows a friend with weapons up.
   */
  moveOnRoom: number
  /** Seconds a squad under orders stands behind a friend before it gives up walking and fights from there. */
  patience: number
  /** Men at the front of a squad who kneel when it stops to shoot. The rest fire over them. */
  kneelers: number
  /** Seconds to kneel or stand up. */
  kneelTime: number
  /** How often a kneeling man hits, compared with a standing one. */
  kneelAccuracy: number
  /** Squads of one side that fit in a lane up to its first wall: one on the wall and one waiting. */
  squadsBeforeFull: number
}

export const squadRules: SquadRules = {
  gap: 14,
  extraReach: 60,
  menPerTarget: 2,
  neighborAccuracy: 0.7,
  closest: 60,
  closestEntering: 14,
  faceToFace: 62,
  moveOnRoom: 30,
  patience: 0.5,
  kneelers: 2,
  kneelTime: 0.5,
  // A rifle's 55 percent becomes about 60.
  kneelAccuracy: 1.09,
  squadsBeforeFull: 2,
}

/** How far up or down soldiers are drawn within their lane. Only for looks. */
export const lineUp = {
  /** One for each squad member, front man first, then repeating. */
  rows: [1, -7, 6, -3, 9],
  /** Each man also differs by up to this much, so no two squads look alike. */
  jitter: 2,
} as const

/** How far below its lane's line the bottom of a wall is drawn, so it is in front of every man. Only for looks. */
export const wallBase = 12
