import type { GrenadeDef, WeaponDef } from '../types.ts'
import { machineGunAction, machineGunBullet, machineGunCarry, machineGunCasing, rifleAction, rifleBullet, rifleCarry, rifleCasing, rifleHold, submachineAction, submachineBullet, submachineCarry, submachineCasing, submachineHold } from './guns.ts'
import { machineGunTeam } from './machineGunTeam.ts'
import { clipReload, magazineReload } from './reloads.ts'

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
  bullet: rifleBullet,
  carry: rifleCarry,
  hold: rifleHold,
  recoil: 1,
}

/** Short range and light rounds, but a lot of them: about three a second in bursts of three. */
export const submachineGun: WeaponDef = {
  id: 'submachine-gun',
  range: 120,
  damageMin: 15,
  damageMax: 21,
  hitChance: 0.5,
  headshotChance: 0.02,
  interval: 0.11,
  intervalSpread: 0,
  burst: { min: 3, max: 3, pauseMin: 0.6, pauseMax: 0.9, startsWithin: 0.6 },
  marching: {
    range: 360, accuracy: 0.3, burst: { min: 3, max: 3, pauseMin: 0.9, pauseMax: 1.3 },
    // Less than what stops a squad.
    suppresses: { rounds: 24, area: 60, tooClose: 0, sideShare: 0, most: 0.6 },
  },
  raiseTime: 0.5,
  magazine: 20,
  reloadTime: 2.3,
  firstMagazine: 11,
  reloadLook: magazineReload,
  action: submachineAction,
  casing: submachineCasing,
  bullet: submachineBullet,
  carry: submachineCarry,
  hold: submachineHold,
  recoil: 0.5,
}

/** A Mk 2. The throw, the flight and the fuse match GRENADE in docs/animation-reference.html. */
export const handGrenade: GrenadeDef = {
  count: 1,
  within: 150,
  throwTime: 1,
  release: 0.62,
  flight: { least: 0.55, perPixel: 0.004 },
  fuse: 0.8,
  aim: { spots: [-20, 0, 20], scatter: { along: 8, across: 10 }, closest: 12, edge: 27, short: { chance: 0.12, before: [18, 28] } },
  damage: 110,
  full: 8,
  reach: 30,
  shakes: 60,
  shaken: 2.2,
}

/** It holds men down more than it kills, so one alone loses to a rifle squad. */
export const beltGun: WeaponDef = {
  id: 'belt-gun',
  range: 300,
  damageMin: 13,
  damageMax: 17,
  hitChance: 0.45,
  headshotChance: 0.01,
  // Eight steps of the rules.
  interval: 0.133,
  intervalSpread: 0,
  burst: { min: 10, max: 18, pauseMin: 0.7, pauseMax: 1.5 },
  suppresses: { rounds: 12, area: 60, tooClose: 100, sideShare: 0.7 },
  raiseTime: 0.5,
  magazine: 50,
  reloadTime: 8.5,
  firstMagazine: 50,
  team: {
    helperBehind: 23,
    dropTime: 0.7,
    riseTime: 1.3,
    loadInOpen: { helped: 4, alone: 5.8 },
    loadOnWall: { helped: 4, alone: 4.5 },
    reloadAlone: 11.5,
    takeOverTime: 1.5,
    holdFireNear: 80,
    // On sandbags, a rifle's 55 percent becomes about 13 from the front and 22 from a neighboring lane.
    hitShare: { prone: { front: 0.6, side: 0.85 }, onWall: { front: 0.6, side: 0.75 } },
    look: machineGunTeam,
  },
  action: machineGunAction,
  casing: machineGunCasing,
  bullet: machineGunBullet,
  carry: machineGunCarry,
  hold: rifleHold,
  recoil: 0.65,
}
