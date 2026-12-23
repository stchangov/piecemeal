import type { Range } from '../data/effects.ts'

export function between([min, max]: Range): number {
  return min + Math.random() * (max - min)
}

/** A whole number from min to max, both included. */
export function wholeBetween([min, max]: Range): number {
  return min + Math.floor(Math.random() * (max - min + 1))
}

/** 0 before the start, 1 after the end, easing in and out between. */
export function ease(time: number, start: number, end: number): number {
  const k = Math.min(1, Math.max(0, (time - start) / (end - start)))
  return k * k * (3 - 2 * k)
}
