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

/** Sizes the canvas to the window and returns how many real pixels one view pixel covers. */
export function fitCanvas(canvas: HTMLCanvasElement): number {
  const fit = Math.min(window.innerWidth / VIEW_WIDTH, window.innerHeight / VIEW_HEIGHT)
  const scale = fit * window.devicePixelRatio
  const width = Math.max(1, Math.round(VIEW_WIDTH * scale))
  const height = Math.max(1, Math.round(VIEW_HEIGHT * scale))
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
  }
  // Browser zoom changes these without changing the real pixel size, so set them every time.
  canvas.style.width = `${VIEW_WIDTH * fit}px`
  canvas.style.height = `${VIEW_HEIGHT * fit}px`
  return scale
}
