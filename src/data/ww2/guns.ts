import type { FigurePart } from '../types.ts'

// Shapes and colors match the guns in UNITS in docs/animation-reference.html. Each is cut into
// chunky blocks, which fly apart when the man holding it dies. The tip of the barrel comes last.

const block = (x: number, y: number, w: number, h: number, color: string): FigurePart => ({ kind: 'gun', x, y, w, h, color })

/** Blocks side by side in two colors, taking turns. */
const row = (x: number, y: number, w: number, h: number, count: number, first: string, second: string): FigurePart[] =>
  Array.from({ length: count }, (_, index) => block(x + index * w, y, w, h, index % 2 ? second : first))

export const rifleGun: FigurePart[] = [
  block(-8, -87, 14, 15, '#6b3f07'),
  ...row(6, -85, 12, 11, 4, '#854f0b', '#9a5f14'),
  ...row(54, -84, 12, 7, 3, '#878787', '#6f6f6f'),
]

/** For the assault troops. The fourth block is the magazine. */
export const submachineGun: FigurePart[] = [
  ...row(2, -87, 13, 14, 3, '#5f5e5a', '#73726d'),
  block(35, -74, 11, 22, '#4a4945'),
  ...row(41, -84, 9, 7, 2, '#73726d', '#5f5e5a'),
]

/** For the machine gun team. The first block is the top cover. */
export const machineGun: FigurePart[] = [
  block(12, -93, 32, 6, '#3f3f3f'),
  block(-8, -88, 14, 16, '#3f3f3f'),
  ...row(6, -88, 14, 15, 4, '#555555', '#696969'),
  block(72, -77, 8, 24, '#444444'),
  ...row(62, -85, 11, 8, 3, '#696969', '#555555'),
]
