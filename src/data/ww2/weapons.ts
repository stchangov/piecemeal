import type { WeaponDef } from '../types.ts'
import { rifleAction, rifleCarry, rifleCasing } from './guns.ts'
import { clipReload } from './reloads.ts'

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
  magazine: 8,
  reloadTime: 2.4,
  firstMagazine: 3,
  reloadLook: clipReload,
  action: rifleAction,
  casing: rifleCasing,
  carry: rifleCarry,
  recoil: 1,
}
