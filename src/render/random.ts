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

/** Looks random from 0 to 1, but the same number always gives the same answer. */
export function fixedRandom(key: number): number {
  const value = Math.sin(key * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

/** A #rrggbb color part of the way to white, from 0 to 1. */
export const whiten = (color: string, by: number): string =>
  by === 0 ? color : `#${[1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)).map((part) => Math.round(part + (255 - part) * by).toString(16).padStart(2, '0')).join('')}`

/** A #rrggbb color made lighter, or darker below 0. */
export const shade = (color: string, by: number): string =>
  by === 0 ? color : `#${[1, 3, 5].map((at) => Math.min(255, Math.round(parseInt(color.slice(at, at + 2), 16) * (1 + by))).toString(16).padStart(2, '0')).join('')}`

/** A #rrggbb color part of the way to another one, from 0 to 1. */
export const blend = (from: string, to: string, by: number): string =>
  `#${[1, 3, 5].map((at) => [from, to].map((color) => parseInt(color.slice(at, at + 2), 16))).map(([a, b]) => Math.round(a + (b - a) * by).toString(16).padStart(2, '0')).join('')}`
