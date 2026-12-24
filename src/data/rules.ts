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
}

export const squadRules: SquadRules = {
  gap: 14,
  extraReach: 60,
  menPerTarget: 2,
  neighborAccuracy: 0.7,
  closest: 60,
  closestEntering: 14,
}

/** How far up or down soldiers are drawn within their lane. Only for looks. */
export const lineUp = {
  /** One for each squad member, front man first, then repeating. */
  rows: [1, -7, 6, -3, 9],
  /** Each man also differs by up to this much, so no two squads look alike. */
  jitter: 2,
} as const
