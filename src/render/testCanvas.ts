/** One rectangle as it lands on the screen. */
export interface Drawn {
  color: string
  /** Its middle. */
  x: number
  y: number
  /** Size before any turning, in screen pixels. */
  w: number
  h: number
}

/** Stands in for a canvas in tests and notes every rectangle and line, in drawing order. */
export function testCanvas() {
  let at = [1, 0, 0, 1, 0, 0]
  const saved: (typeof at)[] = []
  const rects: Drawn[] = []
  /** The corners of every line drawn, on the screen. Its width is as it was set, before any scaling. */
  const lines: { color: string; width: number; points: { x: number; y: number }[] }[] = []
  /** The corners of every filled shape, on the screen. */
  const shapes: { x: number; y: number }[][] = []
  let path: { x: number; y: number }[] = []
  const onScreen = (x: number, y: number) => ({ x: at[0] * x + at[2] * y + at[4], y: at[1] * x + at[3] * y + at[5] })
  const ctx = {
    fillStyle: '', strokeStyle: '', globalAlpha: 1, lineWidth: 1, lineJoin: '',
    save: () => saved.push([...at]),
    restore: () => (at = saved.pop()!),
    translate(x: number, y: number) {
      const to = onScreen(x, y)
      at = [at[0], at[1], at[2], at[3], to.x, to.y]
    },
    scale: (x: number, y: number) => (at = [at[0] * x, at[1] * x, at[2] * y, at[3] * y, at[4], at[5]]),
    rotate(angle: number) {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
      at = [at[0] * cos + at[2] * sin, at[1] * cos + at[3] * sin, at[2] * cos - at[0] * sin, at[3] * cos - at[1] * sin, at[4], at[5]]
    },
    getTransform: () => ({ a: at[0] }),
    fillRect(x: number, y: number, w: number, h: number) {
      const size = Math.hypot(at[0], at[1])
      rects.push({ color: ctx.fillStyle, ...onScreen(x + w / 2, y + h / 2), w: w * size, h: h * size })
    },
    beginPath: () => (path = []),
    moveTo: (x: number, y: number) => path.push(onScreen(x, y)),
    lineTo: (x: number, y: number) => path.push(onScreen(x, y)),
    stroke: () => lines.push({ color: ctx.strokeStyle, width: ctx.lineWidth, points: path }),
    closePath() {},
    fill: () => shapes.push(path),
    rect: (x: number, y: number, w: number, h: number) => path.push(onScreen(x, y), onScreen(x + w, y + h)),
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, lines, shapes }
}
