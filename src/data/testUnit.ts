import type { UnitDef } from './types.ts'

/** Made up numbers for tests, so tuning the real units never breaks them. */
export const testUnit: UnitDef = {
  id: 'fake',
  name: 'Fake',
  squadSize: 1,
  height: 10,
  walkSpeed: 20,
  carryAngle: 0,
  walk: {
    reach: 10,
    planted: 0.6,
    heelUpAt: 0.5,
    comeDownAt: 0.5,
    footLift: 2,
    footTilt: 0.4,
    toeUp: 0.2,
    bob: 0,
    settleTime: 0.2,
  },
  figure: { height: 20, parts: [] },
}
