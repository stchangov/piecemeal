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
  /** Seconds a man takes to spread out from the row to his place behind a wall, as he walks up. */
  spreadTime: number
  /** Seconds he takes to get back to the row once he is over the wall. */
  regroupTime: number
  /** Men standing next to each other across the lane keep at least this far apart. */
  sideBySide: number
  /** Seconds between one man and the next setting off over their wall. */
  setOffGap: number
  /** Seconds he takes to get up to walking speed then, so he is up on the wall before he moves across it. */
  getGoing: number
  /** Seconds a jogging man takes to brake to a stop, or to get up to speed. 0 is at once. */
  brakeTime: number
  /** The slowest a squad braking for a spot gets before it is there, as a share of walking speed. */
  creep: number
  /** Men set off at a jog if they have at least this far to go, and else walk. */
  jogFrom: number
  /** How fast the front man jogs while the men behind him still have to close up, as a share of his jog speed. */
  holdBack: number
  /** Speed of a man who is still falling in behind the man in front of him, as a share of his walking speed. */
  fallInSpeed: number
  /**
   * Whether a new squad climbs over a wall a friend holds and goes on by itself. Turn it off to have
   * it wait behind the wall for an order instead.
   */
  climbsPastFriends: boolean
  /**
   * Whether a squad without an order waits behind friends if the enemy holds the next wall, or if there is no
   * other wall left. Without friends on a wall to wait behind, it always goes on. Only counts with climbsPastFriends.
   */
  attackNeedsOrder: boolean
  /** Whether a squad leaves the map once its front man gets to the far end of the lane. Turn it off to have it stay there. */
  breaksThrough: boolean
  /** It heads for a spot this far past the end of the lane, so it doesn't brake for the end. */
  runOut: number
  /** A squad this little past its waiting spot still waits there. */
  pastSpot: number
  /** Whether men of a squad that comes past friends on a wall stay there until it is full, if that squad has lost men. */
  fillsGaps: boolean
  /** Whether a lane is full once a side has squadsPerLane squads in it that are not under an order. Only counts with climbsPastFriends. */
  limitsLanes: boolean
  squadsPerLane: number
  /**
   * TRIAL A. Most squads of one side at a wall: the one on it, those waiting behind it and those still on their way to it,
   * but none under an order. Then the lane is full. 0 is no limit.
   */
  squadsPerWall: number
  /**
   * TRIAL S. Whether a team with a heavy weapon and other men share a wall. The team has the middle and counts as two of the five
   * places, even if only one of them is left, and up to manyBeside others stand next to it. On an order only they go.
   */
  sharesWalls: boolean
  manyBeside: number
  /** TRIAL S. Whether men who wait behind a wall keep their weapons down, also those who can fire on the move. They still defend themselves within waitingRange. */
  waitingStaysDown: boolean
  /** TRIAL C. Whether men who stand or hold a wall fire the way they do on the move into the next lanes too, if nobody is in reach in their own. */
  burstsSideways: boolean
  /** TRIAL. Whether an order to one squad sends every friend in its lane who is not on a wall along, without stopping. */
  orderTakesAll: boolean
  /** TRIAL. Whether a squad that climbed past friends goes on like one under an order, without stopping to shoot. */
  climbersRunOn: boolean
  /** Whether a squad waiting behind a friend's wall holds its fire until an enemy is close. Turn it off to play without. */
  waitingHoldsFire: boolean
  /** How close that is. */
  waitingRange: number
  /** Men at the front of a squad in the open who kneel when it stops to shoot. The rest fire over them. */
  kneelers: number
  /** Seconds to kneel or stand up. */
  kneelTime: number
  /** How often a kneeling man hits, compared with a standing one. */
  kneelAccuracy: number
  /** What heavy fire does to a squad. It is an amount from 0 to 1, given to everything below. */
  suppressed: {
    /** Seconds after the last round until it starts to ease, just longer than between two rounds of a burst, and seconds from 1 back to 0. */
    easeAfter: number
    easeTime: number
    /** Men on their way duck once it is this much, and get up once it has eased to this. Nobody is ever stopped by it. */
    duckAt: number
    upAt: number
    /** How often men hit at 1, compared with others. */
    aim: number
    /** How often they are hit at 1 down their own lane from further away than far, compared with others: behind a wall, and in the open. */
    hit: { covered: number; open: number }
    far: number
  }
  /** Squads of one side that fit in a lane up to its first wall if they wait there: one on the wall and one waiting. */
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
  spreadTime: 1.3,
  regroupTime: 1.7,
  sideBySide: 9,
  setOffGap: 0.38,
  getGoing: 0.5,
  brakeTime: 0.4,
  creep: 0.25,
  jogFrom: 30,
  holdBack: 0.85,
  fallInSpeed: 0.6,
  climbsPastFriends: true,
  attackNeedsOrder: true,
  breaksThrough: true,
  runOut: 40,
  pastSpot: 4,
  fillsGaps: true,
  limitsLanes: false,
  squadsPerLane: 2,
  squadsPerWall: 0,
  sharesWalls: false,
  manyBeside: 3,
  waitingStaysDown: false,
  burstsSideways: false,
  climbersRunOn: false,
  orderTakesAll: false,
  waitingHoldsFire: true,
  waitingRange: 150,
  kneelers: 2,
  kneelTime: 0.5,
  // A 55 percent chance becomes about 60.
  kneelAccuracy: 1.09,
  suppressed: { easeAfter: 0.2, easeTime: 4, duckAt: 0.7, upAt: 0.6, aim: 0.3, hit: { covered: 0.75, open: 1 }, far: 150 },
  squadsBeforeFull: 2,
}

/** How far up or down in their lane soldiers walk while in a row. */
export const lineUp = {
  /** One for each squad member, front man first, then repeating. */
  rows: [1, -7, 6, -3, 9],
  /** Each man also differs by up to this much, so no two squads look alike. */
  jitter: 2,
} as const
