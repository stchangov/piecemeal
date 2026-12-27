// How a thrown grenade, its blast and the men near it look. Only for the drawing: the rules decide where it lands and who
// is hurt. Every number comes from GRENADE in docs/animation-reference.html. Distances are screen pixels, a man is 36
// tall, unless a comment says figure units, where he is 147. Times are seconds, angles radians, up is above 0.

/** A value at each of some moments, passed through smoothly. */
export type Keys<T> = readonly (readonly [time: number, value: T])[]

/** One flat block of a grenade, in tenths of an inch from its middle. */
export type GrenadeBlock = readonly [x: number, y: number, w: number, h: number, color: string]

/** Matches "Grenade: the throw". Figure units. He keeps his weapon in his far hand. */
export const throwLook = {
  /** Upper arm and forearm, from hanging down, on round behind him. Before the first moment and after the last his hand is on his weapon, one full turn later. */
  arm: [
    [0.13, [0.85, -0.35]], [0.2, [0.85, -0.3]], [0.32, [1.4, 1.4]], [0.43, [1.85, 2.35]], [0.52, [1.95, 2.4]],
    [0.578, [3, 2.75]], [0.62, [3.95, 3.85]], [0.71, [5, 5.35]], [0.79, [5.5, 5.75]],
  ] as Keys<readonly [number, number]>,
  /** How much further forward his body leans than at his jog. */
  lean: [[0, 0], [0.2, -0.05], [0.5, -0.28], [0.62, 0.05], [0.72, 0.16], [1, 0]] as Keys<number>,
  /** Winding up and following through move his shoulder and his weapon by this much. */
  wind: { from: 0.25, to: 0.5, back: [0.52, 0.66], shoulder: { x: -3, y: -3 }, weapon: { x: 5, y: -3, angle: 0.18 } },
  follow: { from: 0.54, to: 0.68, back: [0.74, 1], shoulder: { x: 9, y: -5 }, weapon: { x: -1, y: 4, angle: -0.1 }, nod: 0.05 },
  shoulder: { x: -12, y: -88 },
  /** He takes it off his belt at this moment. */
  takes: 0.2,
  belt: { x: -19, y: -54, size: 0.7 },
  /** It sits this far past his wrist. */
  grip: 10,
} as const

/** Matches "Grenade: up close". */
export const flightLook = {
  /** Figure units for a tenth of an inch: about twice life size, so it can be seen. */
  size: 0.64,
  arc: { least: 22, perPixel: 0.15 },
  spin: 14,
  /** Two hops: seconds, height and how far on. */
  hops: [[0.22, 5, 4], [0.11, 1.5, 1.5]],
  /** Its middle above the ground as it lies there. */
  rest: 1.8,
  /** Three pale blocks follow it in the air, this long after it. */
  trail: { after: [0.1, 0.07, 0.04], color: '#fff8e4' },
  smoke: ['#8d877c', '#fff8e4'],
  shadow: '#a89b70',
  /** The lever drops where he threw. Figure units and speeds a second. */
  lever: { ahead: 190, up: 230, gravity: 1100, lasts: 1.2 },
} as const

/** Matches C in "Stronger blast": at the bags, and in the open. Here two numbers are the least and how much more it can be, unless it says otherwise. */
export const blastLook = {
  /** The page's blast reaches this far. A grenade that reaches further looks that much bigger. */
  reach: 38,
  /** How long loose dirt lies there at most. Then the dark patch and the ripped bags stay a while longer before they fade. */
  lasts: 3.7,
  stays: 45,
  fade: 3,
  /** Most blasts whose marks still show. */
  limit: 24,
  scar: { wide: 22, colors: ['#8a7448', '#5c4326'] },
  /** Straight flat blocks, smaller after each of these shares of its time. */
  flare: { size: 17, time: 0.067, steps: [[0.5, 1], [0.76, 0.76], [1, 0.46]], outer: ['#d85a30', '#ef9f27'], colors: ['#ef9f27', '#ffd56b', '#fffbe8'] },
  /** Planks of dirt that shoot straight up, dark at the root and lit at the tip, and the lumps on top. Wide is half its angle. */
  column: { count: 10, high: 48, time: 0.44, wide: 0.25, colors: ['#5c4326', '#7a5a34', '#6b4c2a'], tips: ['#c29a5e', '#a8814c'] },
  crown: { count: 5, ahead: [12, 46], high: [0.72, 0.3], size: [4.2, 2.6], lasts: [1.6, 0.6], gravity: 900 },
  /** Low blocks of dirt and sand that run out along the ground as far as it reaches, each with a slab of dust behind it. Some stay for a while. */
  ring: { count: 22, reach: [0.8, 0.24], time: 0.46, flat: 0.46, rests: 2.6, dust: '#a48c58', sand: ['#a98c52', '#f3e6bf'], inks: ['#4a3620', '#6b4c2a', '#5c4326'], lit: '#a8814c' },
  /** The ring stops this far from the middle of a wall, and sand puffs out on the other side from there, that much further. */
  through: { stops: 13.5, count: 9, from: 13, far: 15, time: [0.3, 0.16], colors: ['#8a6d3a', '#f3e6bf'] },
  /** Planks of dirt that shoot out low to both sides. */
  kicks: { count: 7, reach: 24, time: 0.34, colors: ['#4a3620', '#6b4c2a', '#8a6334'] },
  /** Lumps that fly high, and long splinters. Speeds are a second. */
  lumps: { count: 5, size: 5.4, splinters: 3, speed: 0.85, lasts: [1.5, 0.7], ahead: [16, 92], up: [140, 150], gravity: 700, colors: { dark: '#3f2d19', middle: ['#5c4326', '#6b4c2a'], lit: '#8a6334', splinter: ['#4a3620', '#96703f'] } },
  dirt: { count: 10, speed: 0.92, lasts: [2.6, 1], ahead: [12, 78], up: [75, 120], gravity: 330, colors: ['#7a5a34', '#a8814c'] },
  /** Scraps of sackcloth and a spray of sand, only out of bags. */
  cloth: { count: 4, out: 14, colors: ['#eedfb4', '#bd9f60', '#d3b672', '#7d6231'] },
  spray: { count: 16, time: 0.5, lasts: [0.7, 0.6], ahead: [-14, 66], up: [60, 75], gravity: 420, colors: ['#f3e6bf', '#dcc48a', '#8a6d3a'] },
  /** The bags tear if it goes off this close to the middle of a wall. */
  tearsWithin: 30,
  /**
   * Tears in the bags closest to it: how many rows up or down from there, how far toward the blast from the middle
   * of the wall, how high, and whether sand runs out.
   */
  rips: [
    [-2, 6, 18.6, false], [-1, 3.6, 19.2, true], [0, 5, 18.8, true], [1, 5, 18.6, false], [-2, 9.5, 9.6, true], [-1, 10, 9.5, false], [0, 9, 9.4, false],
  ] as readonly (readonly [row: number, out: number, high: number, runs: boolean])[],
  rip: { cloth: '#fff3cf', hole: '#33260f', edge: '#5a4420' },
  sand: { from: 0.08, time: 1.2, pile: ['#a98c52', '#ead9a8'], stream: ['#f3e6bf', '#b89a5c'] },
  /** The wall jolts this high for a moment. */
  jump: { high: 1.4, time: 0.2 },
  /** The picture shakes this many pixels, a new way this many times a second. */
  shake: { by: 2, time: 0.15, often: 30, ways: [[0.7, -1], [-0.8, 0.8], [0.5, -0.7], [-0.4, 0.5], [0.2, -0.3]] },
} as const

/** What it does to the men behind the wall. Figure units. */
export const blownLook = {
  /** He drops his weapon this long after it has landed at his feet. */
  drops: 0.34,
  /** How fast it leaves his hands. */
  lets: { ahead: 50, up: 90 },
  /** What he does until it goes off, each from one moment to another: looks down, throws himself back, dips on his knees and up again, lifts his arm. */
  notice: { sees: [0.1, 0.24], back: [0.34, 0.8], dips: [0.26, 0.44], rises: [0.52, 0.8], bends: [0.26, 0.36], lifts: [0.36, 0.66], letsGo: [0.3, 0.42], starts: { standing: 0.1, kneeling: 0.35 } },
  /** "Out of his boots", for the closest man: how far, how high and for how long he flies, how many turns, and how many blocks he loses. */
  boots: {
    far: 187.8, high: 147, time: 0.76, turns: 1.25, slide: 16, blocks: 9,
    /** What comes off him, and how his weapon is flung up again. */
    loses: [{ part: 'arm', w: 11, h: 42, x: -16, y: -80, ahead: -87, up: 515, spin: -10 }, { part: 'leg', w: 16, h: 18, x: 14, y: -22, ahead: 55, up: 276, spin: -12 }],
    gun: { high: 40, ahead: 110, up: 515, spin: 9 },
  },
  /** Pitched forward onto the bags, where he hangs. In place he lies this many pixels behind the middle of the wall. */
  draped: { time: 0.46, up: 34, kick: 42.3, blocks: 4, behind: 9.2, over: 13 },
  /**
   * Thrown away from the blast, everybody a different way. Screen pixels: how far he goes in all, how much of that at
   * least forward or back and at most up or down the screen, and how high. More than so far down the screen he lands on his face.
   */
  tossed: { far: 24, least: 17, side: 17, high: [15, 19], time: 0.56, blocks: 4, rolls: 12, ends: 44 },
  /** Blocks fly off him from around this spot, most of them back. Out of the closest man a third goes ahead, slower by this share. Speeds are the least and how much more it can be. */
  from: { x: 22, y: -60 },
  pieces: { boots: [110, 230], others: [60, 180], ahead: 0.5, up: [200, 250], spin: 6, hot: 0.09 },
  /** Whoever is further off is knocked back and stands there dazed, until this long before he can shoot again. */
  shaken: {
    recovers: 0.4,
    /** Times: the jolt, how long until he is dazed, his steps back and home again, and how fast he sways and shakes his head. */
    standing: {
      times: { hit: [0, 0.08], eases: [0.14, 0.42], dazes: [0.2, 0.5], hips: [[0, 0.3], [0, 0.32]], far: [[0, 0.17], [0.15, 0.32]], near: [[0.13, 0.32], [0, 0.17]], sway: 5.2, wag: 17, calms: 1.1 },
      back: 25.8, tip: 0.2, nod: 0.2, neck: 5, sink: 11, hand: [-2.75, -3.05], grip: { x: -2, y: -70, angle: 0.5 },
    },
    kneeling: {
      times: { hit: [0, 0.07], eases: [0.12, 0.4], dazes: [0.15, 0.45], back: [0, 0.2], sway: 5.6, wag: 18, calms: 1.2 },
      back: 18.4, hip: 4, tip: 0.2, neck: 9, nod: 0.2, gunLow: 9,
    },
  },
} as const
