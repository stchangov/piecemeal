import type { ArmsLook, BulletLook, CarryLook, CasingLook, FigurePart, GunAction, HoldLook } from '../types.ts'

// Shapes and colors match the guns in UNITS in docs/animation-reference.html. Each is cut into
// chunky blocks, which only fly apart when a shell or bomb lands right on the man holding it. The
// tip of the barrel comes last.

const block = (x: number, y: number, w: number, h: number, color: string): FigurePart => ({ kind: 'gun', x, y, w, h, color })

/** The handle that slides back and forward with every shot. */
const bolt = (x: number, y: number, w: number, h: number, color: string): FigurePart => ({ ...block(x, y, w, h, color), bolt: true })

/** Turned around the middle of its top edge. Above 0 swings the bottom back toward him. */
const tilted = (tilt: number, part: FigurePart): FigurePart => ({ ...part, tilt })

/** A Garand: stock, wood, the metal the clip goes into, the thick front end with its sight, the barrel. */
export const rifleGun: FigurePart[] = [
  block(-10, -88, 13, 16, '#6b3f07'),
  block(3, -86, 12, 12, '#854f0b'),
  block(15, -82, 18, 8, '#854f0b'),
  block(14, -88, 19, 6, '#696969'),
  block(33, -87, 19, 12, '#9a5f14'),
  block(52, -86, 20, 9, '#854f0b'),
  block(72, -86, 12, 8, '#6f6f6f'),
  bolt(27, -91, 5, 4.5, '#a3a3a3'),
  block(79, -90, 4, 4, '#6f6f6f'),
  block(84, -86, 9, 5, '#878787'),
]

export const rifleAction: GunAction = { travel: 13, time: 0.13, opening: { x: 30, y: -88.4, h: 6.4, color: '#26241f' } }

/** Up and forward. */
export const rifleCasing: CasingLook = { x: 25, y: -90, w: 10, h: 4.5, up: 300, ahead: 70, upSpread: 80, aheadSpread: 50 }

/** At a jog, up across his chest. The carries match CARRY on the page. */
export const rifleCarry: CarryLook = { angle: -0.8, swing: 0.05, low: 15, sag: 1 }

// Arms match STILL and MOVE under TWO HANDS on the page.
const STILL: ArmsLook = { width: 11, upper: 18, fore: 21, farWidth: 11, farShoulder: { x: 8, y: -84 }, farLength: 29 }
const MOVE: ArmsLook = { width: 10, upper: 18, fore: 24, farWidth: 10, farShoulder: { x: 12, y: -85 }, farLength: 24 }

/** One hand on the narrow of the stock, the other well forward under the wood. */
export const rifleHold: HoldLook = { trigger: { x: 10, y: -76 }, front: { x: 52, y: -77 }, push: { x: 8, y: 1 }, ducked: { x: 2, y: -64, angle: 0.42 }, still: STILL, move: MOVE }

/** For the assault troops, a Thompson M1A1. The first block is the magazine, so the gun covers its top. */
export const submachineGun: FigurePart[] = [
  { ...block(33, -79, 8, 29, '#2f2e2b'), magazine: true },
  { kind: 'sling', x: -11, y: -78, w: 70, h: 20, color: '#86702f' },
  block(-15, -87, 11, 17, '#6b3812'),
  block(-4, -86, 11, 11, '#824517'),
  block(13, -79, 7, 15, '#94501c'),
  block(6, -91, 7, 4, '#3a3a3a'),
  block(4, -88, 42, 10, '#4f4f4f'),
  block(14, -80, 20, 4, '#3f3f3f'),
  block(17, -85.5, 22, 2.5, '#2c2c2c'),
  bolt(37, -86.5, 5, 5, '#a8a8a8'),
  block(45, -86, 21, 10, '#94501c'),
  block(49, -82.5, 13, 2.5, '#6b3812'),
  block(66, -85, 8, 5, '#5c5c5c'),
  block(70, -89, 3, 5, '#444444'),
  block(73, -85.5, 4, 6, '#444444'),
]

export const submachineAction: GunAction = { travel: 13, time: 0.08 }

/** Up and back. */
export const submachineCasing: CasingLook = { x: 24, y: -90, w: 6.5, h: 4.5, up: 230, ahead: -45, upSpread: 80, aheadSpread: 70 }

export const submachineCarry: CarryLook = { angle: -0.7, swing: 0.07, low: 15, sag: 1 }

/** One hand on the grip behind the trigger, the other on the wood in front. Up, the stock sits against his shoulder. */
export const submachineHold: HoldLook = {
  trigger: { x: 16, y: -73 }, front: { x: 52, y: -77 }, push: { x: 10, y: 1 }, pushMoving: { x: 0, y: 0 }, still: STILL, move: MOVE,
  ducked: { x: 0, y: -65, angle: 0.42 },
  fromHip: {
    x: -3, y: -60, angle: -0.05, lean: 0.25, steady: 0.8, rocks: 0.01, body: 0.25, decay: 20,
    jumps: [{ angle: -0.035, y: -1.2 }, { angle: 0.014, y: 1 }, { angle: -0.026, y: -1 }],
  },
}

/** For the machine gun team, a Browning M1919A6. The first block is the top cover. The two tilted ones are its legs. */
export const machineGun: FigurePart[] = [
  block(12, -93, 32, 6, '#363636'),
  block(-13, -84, 8, 20, '#363636'),
  block(-8, -85, 11, 7, '#4f4f4f'),
  tilted(-0.36, block(95, -78, 6, 29, '#363636')),
  block(2, -88, 21, 17, '#4f4f4f'),
  block(23, -88, 21, 17, '#585858'),
  block(8, -82, 32, 4, '#363636'),
  bolt(36, -84, 7, 8, '#a3a3a3'),
  block(44, -88, 6, 15, '#3f3f3f'),
  block(50, -86, 45, 11, '#707070'),
  block(62, -97, 6, 24, '#363636'),
  block(47, -101, 19, 6, '#854f0b'),
  ...[54, 71, 78.5, 86].map((x) => block(x, -83, 5, 5, '#2f2f2f')),
  tilted(0.36, block(95, -78, 6, 31, '#4f4f4f')),
  block(93, -88, 7, 14, '#3f3f3f'),
  block(100, -86, 13, 11, '#7c7c7c'),
]

export const machineGunAction: GunAction = { travel: 22, time: 0.095 }

/** Down, out of the bottom. Smaller than from a rifle, as there are so many. */
export const machineGunCasing: CasingLook = { x: 30, y: -71, w: 7, h: 3.5, up: -30, ahead: 15, upSpread: 80, aheadSpread: 75 }

/** Too heavy to hold up, so it hangs low, rocks little and sinks a lot. */
export const machineGunCarry: CarryLook = { angle: 0.02, swing: 0.025, low: 9, sag: 3 }

// Bullets in the air. They started from B under "Bullets" in docs/animation-reference.html, but the trails are the user's own, see Look and feel in docs/SPEC.md.
const pale = '#fff8e4'
/** Every third round of a belt is a tracer, in the air and on the belt. */
export const tracerEvery = 3

/** Short and faint, so it does not look like a tracer. */
export const rifleBullet: BulletLook = { streak: { length: 30, wide: 1, alpha: 0.35, head: pale, tail: pale }, puff: 1, force: 'single' }

/** The same trail as a rifle's. The rounds kick up a little less dirt. */
export const submachineBullet: BulletLook = { ...rifleBullet, puff: 0.75, force: 'burst' }

/** Only the tracers draw a trail. */
export const machineGunBullet: BulletLook = {
  tracer: { every: tracerEvery, length: 90, wide: 2, alpha: 1, head: pale, tail: '#e8641b' },
  puff: 1.15,
  force: 'burst',
  walksIn: [44, 26, 12],
}
