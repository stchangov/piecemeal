/** Seconds of game time in one rules step. */
export const STEP = 1 / 60
/** Longest stretch of real time caught up at once, such as after the tab was hidden. */
const MAX_CATCH_UP = 0.25

/** Turns uneven frame times into equal rules steps, so the rules play out the same on any screen. */
export function createClock(step: (dt: number) => void): (elapsed: number) => void {
  let owed = 0
  return (elapsed) => {
    owed += Math.min(Math.max(elapsed, 0), MAX_CATCH_UP)
    while (owed >= STEP) {
      step(STEP)
      owed -= STEP
    }
  }
}
