import type { BodyStance, ColorBox, GunnerStance, HelperStance, LegSpots, LoadPlan, RiseKey, StanceKey, TeamLook } from '../teamLook.ts'
import { tracerEvery } from './guns.ts'

// How the machine gun team moves. Every number matches the machine gun part of docs/animation-reference.html.

const LYING = Math.PI / 2
/** The weapon turned once all the way round lies level again. On the shoulder it points back, half a turn before that. */
const LEVEL = 2 * Math.PI

const leg = (knee: LegSpots['knee'], ankle: LegSpots['ankle'], boot: LegSpots['boot']): LegSpots => ({ knee, ankle, boot })

const box = (x: number, y: number, w: number, h: number, color: string): ColorBox => ({ x, y, w, h, color })

// Lying down in the open, the weapon this far ahead and his hips behind it.
const GUN = 44
const HIP = GUN - 70
const prone: GunnerStance = {
  hip: [HIP, -22], tip: 1.33, head: 0.12,
  near: leg([HIP - 18, -14], [HIP - 38, -10], [HIP - 44, -10, LYING]), far: leg([HIP - 17, -22], [HIP - 37, -20], [HIP - 43, -21, LYING]),
  gun: [GUN, -29, 0], nearHand: [6, -66], farHand: [-6, -81], nearShoulder: [2, -34], farShoulder: [-6, -46],
}

/** At the sandbags: taller than a rifleman kneels, so the bipod reaches the top. */
const atWall: GunnerStance = {
  hip: [-4, -32], tip: 0.16, head: 0.1,
  near: leg([16, -31], [19, -11], [22, -7, 0]), far: leg([-9, -13], [-29, -10], [-34, -10, LYING]),
  gun: [4, -84, 0], nearHand: [6, -66], farHand: [-6, -81], nearShoulder: [-12, -43], farShoulder: [8, -42],
}

/** Low on one knee close behind him. */
const helperAtWall: HelperStance = {
  hip: [-94, -32], tip: 0.36, head: 0.06,
  near: leg([-76, -29], [-74, -10], [-71, -6, 0]), far: leg([-100, -14], [-120, -10], [-125, -10, LYING]), nearHand: [-73, -34], farHand: [-84, -36],
}
const helperInOpen: HelperStance = {
  hip: [-92, -28], tip: 0.55, head: 0.08,
  near: leg([-75, -16], [-95, -10], [-100, -10, LYING]), far: leg([-98, -10], [-118, -9], [-124, -9, LYING]), nearHand: [-70, -22], farHand: [-80, -24],
}

const sunk: BodyStance = {
  hip: [-8, -17], tip: 0.3, head: 0.46,
  near: leg([17, -29], [19, -11], [22, -7, 0]), far: leg([0, -9], [-21, -10], [-26, -10, LYING]),
}

// Going prone in a hurry: one motion. The first stance is however he was moving.
const dropping: StanceKey<GunnerStance>[] = [
  [0.13, {
    hip: [4, -33], tip: 0.5, head: -0.12, near: leg([23, -30], [25, -10], [28, -7, 0]), far: leg([-9, -16], [-28, -18], [-33, -19, 1.2]),
    gun: [2, -103, 4.45], nearHand: [0, -74], farHand: [-2, -74], nearShoulder: [-12, -43], farShoulder: [8, -42],
  }],
  [0.27, {
    hip: [0, -25], tip: 0.86, head: -0.05, near: leg([16, -13], [-4, -11], [-8, -9, 0.6]), far: leg([-18, -13], [-37, -19], [-42, -20, 1.4]),
    gun: [26, -70, 6.05], nearHand: [0, -74], farHand: [26, -84], nearShoulder: [-10, -42], farShoulder: [6, -43],
  }],
  [0.42, {
    hip: [-16, -20], tip: 1.36, head: 0.2, near: leg([-35, -14], [-54, -20], [-60, -21, 1.5]), far: leg([-34, -27], [-48, -41], [-52, -45, 2]),
    gun: [42, -30, 6.38], nearHand: [4, -68], farHand: [26, -90], nearShoulder: [0, -36], farShoulder: [-4, -45],
  }],
  [0.56, { ...prone, hip: [HIP + 2, -18], tip: 1.45, head: 0.24, gun: [GUN, -31, 6.25] }],
  [0.72, { ...prone, gun: [GUN, -29, LEVEL] }],
]

/** A beat behind: he drops to a knee and settles close behind him. */
const helperDropping: StanceKey<HelperStance>[] = [
  [0.22, {
    hip: [-104, -36], tip: 0.45, head: -0.08, near: leg([-86, -30], [-88, -10], [-85, -6, 0]), far: leg([-112, -18], [-130, -14], [-135, -14, 1.3]),
    nearHand: [-72, -36], farHand: [-80, -42],
  }],
  [0.46, { ...helperInOpen, hip: [-93, -25], tip: 0.66 }],
  [0.68, helperInOpen],
]

const helpedOnWall: LoadPlan = {
  lasts: 4,
  gunner: [
    [0, 'grip'], [0.25, 'grip'], [0.8, 'cover'], [1.2, 'up'], [1.5, 'up'], [2.15, 'meet'], [2.35, 'meet'], [2.85, 'feed'],
    [3.12, 'shut'], [3.42, 'bolt'], [3.75, 'back'], [4, 'grip'],
  ],
  helper: [
    [0, 'rest'], [0.2, 'rest'], [0.75, 'top'], [0.9, 'top'], [1.3, 'flip'], [1.65, 'mouth'], [1.75, 'mouth'], [2.2, 'meet'],
    [2.35, 'meet'], [3.2, 'rest'],
  ],
  coverOpens: [0.8, 1.2], coverShuts: [2.9, 3.1], bolt: [3.42, 3.75, 3.77, 3.9], canOpens: [0.9, 1.3],
  belt: [[1.7, 'helper'], [2.3, 'gunner'], [2.85, 'feed']],
}

const aloneOnWall: LoadPlan = {
  lasts: 4.5,
  gunner: [
    [0, 'grip'], [0.2, 'grip'], [0.7, 'cover'], [1.05, 'up'], [1.15, 'up'], [1.8, 'top'], [2.1, 'flip'], [2.4, 'mouth'],
    [2.5, 'mouth'], [3.05, 'lift'], [3.45, 'feed'], [3.65, 'shut'], [3.92, 'bolt'], [4.25, 'back'], [4.5, 'grip'],
  ],
  coverOpens: [0.7, 1.05], coverShuts: [3.45, 3.65], bolt: [3.92, 4.25, 4.27, 4.4], canOpens: [1.8, 2.1],
  belt: [[2.45, 'gunner'], [3.45, 'feed']],
  sinks: { down: [1.05, 1.85], up: [2.75, 3.45] },
}

const helpedOpen: LoadPlan = {
  lasts: 5.5,
  gunner: [
    [0.72, 'grip'], [1.2, 'cover'], [1.6, 'up'], [2, 'up'], [2.45, 'grip'], [2.75, 'grip'], [3.3, 'meet'], [3.6, 'meet'],
    [4, 'feed'], [4.15, 'press'], [4.3, 'feed'], [4.55, 'cover'], [4.75, 'shut'], [4.95, 'bolt'], [5.15, 'back'], [5.25, 'back'],
    [5.45, 'grip'],
  ],
  helper: [
    [0.72, 'rest'], [1.4, 'top'], [1.6, 'top'], [2.05, 'flip'], [2.5, 'mouth'], [2.75, 'mouth'], [3.3, 'meet'], [3.6, 'meet'],
    [4.1, 'rest'],
  ],
  coverOpens: [1.2, 1.6], coverShuts: [4.6, 4.75], bolt: [4.98, 5.15, 5.25, 5.35], canOpens: [1.65, 2.05],
  belt: [[2.65, 'helper'], [3.45, 'gunner'], [4, 'feed']],
}

const aloneOpen: LoadPlan = {
  lasts: 7.5,
  gunner: [
    [0.72, 'grip'], [1.2, 'cover'], [1.65, 'up'], [1.9, 'up'], [2.6, 'top'], [2.9, 'top'], [3.5, 'flip'], [4.1, 'mouth'],
    [4.45, 'mouth'], [5, 'lift'], [5.65, 'feed'], [5.9, 'press'], [6.05, 'feed'], [6.45, 'cover'], [6.7, 'shut'], [6.95, 'bolt'],
    [7.15, 'back'], [7.25, 'back'], [7.45, 'grip'],
  ],
  coverOpens: [1.2, 1.65], coverShuts: [6.55, 6.7], bolt: [6.98, 7.15, 7.25, 7.35], canOpens: [3, 3.5],
  belt: [[4.3, 'gunner'], [5.65, 'feed']],
}

const helpedAgain: LoadPlan = {
  lasts: 7.5,
  gunner: [
    [0, 'grip'], [0.55, 'cover'], [1, 'up'], [1.35, 'up'], [1.85, 'grip'], [4.6, 'grip'], [5.15, 'meet'], [5.45, 'meet'],
    [5.85, 'feed'], [6, 'press'], [6.1, 'feed'], [6.3, 'cover'], [6.55, 'shut'], [6.9, 'bolt'], [7.22, 'back'], [7.5, 'grip'],
  ],
  helper: [
    [0, 'rest'], [0.6, 'rest'], [1.05, 'top'], [1.2, 'top'], [1.45, 'fling'], [1.75, 'fling'], [2.15, 'rest'], [2.45, 'pack'],
    [2.7, 'pack'], [3.03, 'high'], [3.2, 'top'], [3.55, 'top'], [3.95, 'flip'], [4.35, 'mouth'], [4.6, 'mouth'], [5.15, 'meet'],
    [5.45, 'meet'], [5.95, 'rest'],
  ],
  coverOpens: [0.55, 1], coverShuts: [6.4, 6.55], bolt: [6.9, 7.22, 7.25, 7.38], canOpens: [3.55, 3.95],
  belt: [[4.5, 'helper'], [5.3, 'gunner'], [5.9, 'feed']],
  canOff: 1.2, freshCan: [2.7, 3.2],
}

const aloneAgain: LoadPlan = {
  lasts: 10.5,
  gunner: [
    [0, 'grip'], [0.6, 'cover'], [1.1, 'up'], [1.4, 'up'], [2.1, 'top'], [2.35, 'top'], [2.6, 'shove'], [2.75, 'shove'],
    [3.7, 'hip'], [4, 'hip'], [4.6, 'high'], [4.78, 'top'], [5.4, 'top'], [6, 'flip'], [6.6, 'mouth'], [6.95, 'mouth'],
    [7.6, 'lift'], [8.35, 'feed'], [8.6, 'press'], [8.75, 'feed'], [9.05, 'cover'], [9.35, 'shut'], [9.8, 'bolt'],
    [10.18, 'back'], [10.5, 'grip'],
  ],
  coverOpens: [0.6, 1.1], coverShuts: [9.2, 9.35], bolt: [9.8, 10.18, 10.22, 10.36], canOpens: [5.45, 5.95],
  belt: [[6.8, 'gunner'], [8.35, 'feed']],
  canOff: 2.35, freshCan: [4, 4.78],
  // Only at a wall. Lying down he is already at the ground.
  sinks: { down: [1.4, 2.25], up: [7.1, 8] },
}

/** Both feet under him, half way up. */
const feetUnder = { near: leg([8, -27], [7, -10], [10, -7, 0]), far: leg([-2, -27], [-9, -10], [-7, -7, 0]) }
const [tucked, gathered, low] = dropping.map(([, stance]) => stance)
const upFromWall: RiseKey[1] = { hip: [-3, -33], tip: 0.12, head: 0, gun: [6, -108, 5.6] }
const outOfWall: RiseKey = [1.02, { ...tucked, hip: [-1, -37], tip: 0.2, ...feetUnder }]

const rising: TeamLook['rising'] = {
  open: {
    helped: [
      [0.3, { tip: 1.36, head: 0.2 }], [0.66, { hip: [-21, -23], tip: 0.98, head: 0.05, gun: [36, -42, LEVEL + 0.05], near: low.near, far: low.far }],
      [0.93, gathered], [1.12, tucked],
    ],
    alone: [[0.25, { hip: [HIP + 3, -19], tip: 1.44, head: 0.28 }], [0.55, low], [0.85, gathered], [1.08, tucked]],
  },
  wall: {
    helped: [[0.28, { hip: [-3, -29], tip: 0.24, head: 0.18 }], [0.68, upFromWall], outOfWall],
    alone: [[0.28, { sinks: 0.55 }], [0.58, { sinks: 1 }], [0.84, upFromWall], outOfWall],
  },
}

const again = { helped: helpedAgain, alone: aloneAgain }

/** For the Browning M1919A6. */
export const machineGunTeam: TeamLook = {
  dropTime: 0.72,
  riseTime: 1.3,
  // The receiver on his shoulder, the barrel up behind him and a hand holding the stock down in front.
  carry: { rests: [30, -70], shoulder: [-10, -44], turn: 0.42, nearHand: [-6, -70], farHand: [30, -50] },
  helperCarry: { tip: 0.18, head: 0.04, nearHand: [18, -46], farHand: [2, -50] },
  ducked: {
    tip: 0.62, head: 0.36, hand: [39, -65], turn: Math.PI + 0.4, canHand: [22, -38], otherHand: [28, -42],
    late: 0.12, dropsBack: { to: 130, speed: 64, near: 110, closes: 260, stops: { open: 35, wall: 6 } },
    dropping: [
      [0.13, { ...tucked, hip: [1, -31], tip: 0.68, head: 0.12, near: leg([14, -22], [-4, -10], [-1, -7, 0]) }],
      [0.27, { ...gathered, tip: 0.92, head: 0.05, near: leg([16, -13], [-2, -11], [-6, -9, 0.6]) }],
    ],
    helperDropping: [[0.22, { ...helperDropping[0][1], hip: [-104, -33], tip: 0.62, head: 0.1, farHand: [-80, -40] }]],
    neckBy: 0.6,
  },
  open: {
    gunner: prone, helper: helperInOpen, can: { helped: -43, alone: 72 }, spare: -30, meet: [-29, -58],
    toss: { helped: -150, alone: -78, spread: 26 }, first: { helped: helpedOpen, alone: aloneOpen }, again,
  },
  wall: {
    gunner: atWall, helper: helperAtWall, can: { helped: -52, alone: 8 }, spare: -36, meet: [-48, -80],
    toss: { helped: -160, alone: -100, spread: 26 }, first: { helped: helpedOnWall, alone: aloneOnWall }, again,
  },
  dropping, helperDropping, helperLag: 0.14,
  // The game brakes first and goes down after that, so the swing starts in the last part of the braking and is as long as on the page.
  swing: {
    wall: { helped: { before: 0.2, lasts: 0.7, lands: 1 }, alone: { before: 0.1, lasts: 0.6, lands: 1 } },
    open: { helped: { before: 0.18, lasts: 0.68, lands: 0.7 }, alone: { before: 0.1, lasts: 0.6, lands: 0.7 } },
    way: [{ at: 0.36, hand: [13, 40], turn: 4.25 }, { at: 0.64, hand: [14, 36], turn: 5.3 }],
    settles: [0.9, 1.2], dust: { swung: 0.95, down: 0.64 },
    farHand: [0.14, 0.42], grip: [0.05, 0.4], rolls: [0.12, 0.88],
    top: { front: 54, back: -6, low: -81, high: -97, between: [20, 46], arm: 50 },
    gives: { back: { tip: 0.07, at: [0.05, 0.62] }, forward: { tip: 0.06, at: [0.5, 1] }, head: 0.4, sinks: { by: 1.5, at: [0.7, 1] } },
    elbowIn: { by: 11, goes: [0.12, 0.3], returns: [0.6, 0.85] },
  },
  putsDown: { before: 0.4, lasts: 0.3, by: 0.15, lets: { open: [44, -32], wall: [3, -32] }, stoops: { hip: 10, tip: 0.45, neck: 0, nod: -0.1, gun: 0 }, falls: 0.15, skids: 0.6 },
  heave: {
    open: { helped: { lift: [0.5, 0.92], turn: [0.56, 1.2] }, alone: { lift: [0.42, 0.88], turn: [0.5, 1.2] } },
    wall: { helped: { lift: [0.12, 0.6], turn: [0.34, 1.18] }, alone: { lift: [0.6, 0.9], turn: [0.62, 1.2] } },
  },
  rising,
  // He leans down for his can first, then comes up with it.
  helperRising: {
    lag: 0.1, takes: [0.34, 0.66],
    keys: [
      [0.28, { tip: 0.84, head: 0.2, lifts: 27 }], [0.52, { tip: 0.74, lifts: 30 }],
      [0.9, {
        hip: [-102, -36], tip: 0.42, head: 0, nearHand: [-68, -38], farHand: [-84, -42],
        near: leg([-86, -30], [-88, -10], [-85, -6, 0]), far: leg([-108, -18], [-124, -12], [-129, -12, 1]),
      }],
    ],
  },
  slides: 22,
  sunk,
  sinksLow: { from: -17, over: 15 },
  freeHand: [5, -13],
  pushesOff: { open: [35, -6], wall: [50, -66] },
  spots: { cover: [12, -95], up: [14, -101], feed: [27, -80], press: [27, -86], shut: [14, -94], bolt: [36, -81], back: [10, -81] },
  bipod: { hinge: [95, -78], feet: [[108, -51], [87, -49]] },
  grip: { kind: 'gun', x: 3, y: -72, w: 7, h: 14, color: '#2f2f2f' },
  legs: [3, 16, 17],
  farBlocks: [0, 11],
  // The M1 can for .30 caliber belts: olive steel, a rim, a pressed panel with yellow stencil and a folding handle.
  can: {
    box: [
      box(-16, -19, 32, 19, '#4b5a2a'), box(-12, -14, 24, 10, '#586a30'), box(-16, -2.5, 32, 2.5, '#313c1a'), box(-17, -20.5, 34, 3.5, '#36431d'),
      box(-9, -12, 12, 3, '#d3b84e'), box(5, -12, 4, 3, '#d3b84e'), box(-9, -7.5, 8, 2, '#d3b84e'),
    ],
    open: [box(-14, -21, 28, 3, '#171b0e'), box(-10, -19, 20, 1.5, '#8a7a4c')],
    lid: [
      box(-1, -5, 34, 5, '#47562a'), box(-1, -5, 34, 1.5, '#66773a'), box(9, -10, 2.5, 5, '#1f2414'), box(22.5, -10, 2.5, 5, '#1f2414'), box(9, -10, 16, 2.5, '#1f2414'),
    ],
    latch: { open: box(31, -5, 4, 7, '#1f2414'), shut: box(31, -5, 4, 10, '#1f2414') },
  },
  thrown: { stay: 2.5, fade: 0.7, high: { helped: 34, alone: 78 }, swing: 0.11, flies: 0.42, hops: 0.2, skids: 0.2, lid: 0.35 },
  dust: { pieces: 6, size: [5, 10], speed: [-95, 95], rise: [30, 120], color: '#a8a294', stay: 0.2, fade: 0.2 },
  grit: { time: 0.09, size: 4, color: '#b9b3a2' },
  times: { blend: 0.25, slide: 0.13, level: 0.2 },
  hop: { air: 0.075, wall: 0.45, push: 9, up: 5, turn: 0.03, decay: 22, gives: { back: 1, up: 0.4, head: 1.2, nod: 0.07 } },
  belt: { color: '#d0a03a', wide: 6.5, tracer: '#b8432c', every: tracerEvery, perRound: 3.6 },
  flinch: 0.4,
  flash: {
    time: 0.035,
    boxes: [
      { x: 13, y: -99, w: 13, h: 11, color: '#ef9f27' }, { x: 13, y: -73, w: 13, h: 11, color: '#ef9f27' }, { x: 23, y: -85, w: 20, h: 10, color: '#ffd56b' },
    ],
  },
}
