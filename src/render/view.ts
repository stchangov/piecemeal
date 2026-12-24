/** The game is always drawn at this size, then scaled to fit the window. */
export const VIEW_WIDTH = 960
export const VIEW_HEIGHT = 540

export interface Camera {
  /** Map position shown at the left edge of the view. */
  x: number
}

/** Keeps the camera inside the map. A map no wider than the view never scrolls. */
export function clampCamera(x: number, mapWidth: number): number {
  return Math.min(Math.max(x, 0), Math.max(0, mapWidth - VIEW_WIDTH))
}

/**
 * Sizes the canvas to the window and returns how many real pixels one view pixel covers. One canvas
 * pixel is exactly one screen pixel, in size and place, or the browser would blur the edges.
 */
export function fitCanvas(canvas: HTMLCanvasElement): number {
  const { innerWidth, innerHeight, devicePixelRatio } = window
  const scale = Math.min(innerWidth / VIEW_WIDTH, innerHeight / VIEW_HEIGHT) * devicePixelRatio
  const width = Math.max(1, Math.round(VIEW_WIDTH * scale))
  const height = Math.max(1, Math.round(VIEW_HEIGHT * scale))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  // Browser zoom changes these without changing the real pixel size, so set them every time.
  canvas.style.width = `${width / devicePixelRatio}px`
  canvas.style.height = `${height / devicePixelRatio}px`
  const middle = (space: number, size: number) => Math.max(0, Math.floor((space * devicePixelRatio - size) / 2)) / devicePixelRatio
  canvas.style.left = `${middle(innerWidth, width)}px`
  canvas.style.top = `${middle(innerHeight, height)}px`
  return scale
}

/** Turns a pointer position into a point on the view. */
export function toView(canvas: HTMLCanvasElement, event: { clientX: number; clientY: number }): { x: number; y: number } {
  const box = canvas.getBoundingClientRect()
  return {
    x: ((event.clientX - box.left) / box.width) * VIEW_WIDTH,
    y: ((event.clientY - box.top) / box.height) * VIEW_HEIGHT,
  }
}
