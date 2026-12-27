import type { UnitDef } from './types.ts'

/** Made up numbers for tests, so tuning the real units never breaks them. */
export const testUnit: UnitDef = {
  id: 'fake',
  name: 'Fake',
  squadSize: 1,
  cooldown: 5,
  height: 10,
  walkSpeed: 20,
  jogSpeed: 20,
  health: 100,
  kneels: true,
  weapon: {
    id: 'fake',
    range: 40,
    damageMin: 50,
    damageMax: 50,
    hitChance: 1,
    headshotChance: 0,
    interval: 1,
    intervalSpread: 0,
    raiseTime: 0.5,
    magazine: 1000,
    reloadTime: 1,
    firstMagazine: 1000,
    carry: { angle: -0.5, swing: 0, low: 2, sag: 0 },
    hold: {
      trigger: { x: 0, y: 0 }, front: { x: 5, y: 0 }, push: { x: 0, y: 0 },
      still: { width: 1, upper: 5, fore: 5, farWidth: 1, farShoulder: { x: 0, y: 0 }, farLength: 5 },
      move: { width: 1, upper: 5, fore: 5, farWidth: 1, farShoulder: { x: 0, y: 0 }, farLength: 5 },
    },
    recoil: 1,
  },
  carryAngle: 0,
  gaits: {
    walk: { reach: 10, planted: 0.6, shift: 1, tilt: 0.4, lift: 2, lead: 0, sit: 0, bounce: 0, lean: 0 },
    jog: { reach: 12, planted: 0.4, shift: 1, tilt: 0.4, lift: 4, lead: -1, sit: 0, bounce: 0, lean: 0.1 },
  },
  settleTime: 0.2,
  figure: { height: 20, farSleeve: '', parts: [] },
}
