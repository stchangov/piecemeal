import type { CasingLook, FigurePart, GunAction } from '../types.ts'

// Shapes and colors match the guns in UNITS in docs/animation-reference.html. Each is cut into
// chunky blocks, which fly apart when the man holding it dies. The tip of the barrel comes last.

const block = (x: number, y: number, w: number, h: number, color: string): FigurePart => ({ kind: 'gun', x, y, w, h, color })

/** Blocks side by side in two colors, taking turns. */
const row = (x: number, y: number, w: number, h: number, count: number, first: string, second: string): FigurePart[] =>
  Array.from({ length: count }, (_, index) => block(x + index * w, y, w, h, index % 2 ? second : first))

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

/** For the assault troops. The fourth block is the magazine. */
export const submachineGun: FigurePart[] = [
  ...row(2, -87, 13, 14, 3, '#5f5e5a', '#73726d'),
  block(35, -74, 11, 22, '#4a4945'),
  ...row(41, -84, 9, 7, 2, '#73726d', '#5f5e5a'),
]

export const submachineAction: GunAction = { travel: 13, time: 0.08 }

/** Up and back. */
export const submachineCasing: CasingLook = { x: 24, y: -90, w: 6.5, h: 4.5, up: 230, ahead: -45, upSpread: 80, aheadSpread: 70 }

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

/** Down, out of the bottom. */
export const machineGunCasing: CasingLook = { x: 30, y: -71, w: 10, h: 4.5, up: -30, ahead: 15, upSpread: 80, aheadSpread: 75 }
