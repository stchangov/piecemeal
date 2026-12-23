import type { WeaponDef } from '../types.ts'

export const rifle: WeaponDef = {
  id: 'rifle',
  range: 300,
  damageMin: 28,
  damageMax: 38,
  hitChance: 0.55,
  headshotChance: 0.05,
  interval: 1.2,
  intervalSpread: 0.2,
  raiseTime: 0.5,
  recoil: 1,
}
