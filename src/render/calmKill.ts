import { afterEach, beforeEach } from 'vitest'
import { hitForces } from '../data/hits.ts'

/** For tests of how a fall starts and goes on: the killing round adds no jolt of its own on top. Earlier hits still count. */
export function withoutKillJolt(): void {
  const kill = hitForces.kill as { strength: number; shove: number }
  const { strength, shove } = kill
  beforeEach(() => Object.assign(kill, { strength: 0, shove: 0 }))
  afterEach(() => Object.assign(kill, { strength, shove }))
}
