// Options for the assault squad, by name. Join them with +, e.g. march+nade, or give JSON for the unit ({"rules":{...},"weapon":{...}} work too).
import { squadRules } from '../../src/data/rules.ts'
import { assaultTrooper } from '../../src/data/ww2/units.ts'
const burst = { min: 3, max: 3, pauseMin: 0.9, pauseMax: 1.3 }
const march = (o: any = {}) => ({ marching: { range: 300, accuracy: 0.3, burst, rounds: 40, area: 60, most: 0.6, ...o } })
const nade = (o: any = {}) => ({ grenades: { count: 1, from: 150, release: 0.62, fuse: 0.8, damage: 110, full: 8, reach: 30, shakes: 60, shaken: 2.2, ...o } })
export const options: Record<string, any> = {
  now: {},
  march: march(), marchFar: march({ range: 360 }), marchHard: march({ rounds: 24 }), marchFull: march({ rounds: 24, most: 1 }), marchFarFull: march({ range: 360, rounds: 24, most: 1 }),
  bursts: march({ always: true, range: 360 }), burstsHard: march({ always: true, range: 360, rounds: 24 }), burstsMid: march({ always: true, range: 360, rounds: 24, most: 0.8 }), burstsFull: march({ always: true, range: 360, rounds: 24, most: 1 }), burstsMax: march({ always: true, range: 360, rounds: 12, most: 1 }),
  bursts18: march({ always: true, range: 360, rounds: 18, most: 0.6 }), bursts18Full: march({ always: true, range: 360, rounds: 18, most: 1 }), marchFarHard: march({ range: 360, rounds: 24 }),
  nade2Far: nade({ count: 2, from: 220 }), nadeOpen: nade({ from: 150, shaken: 3.5 }),
  // the two finalists and their parts
  P: { ...march({ always: true, range: 360, rounds: 24 }), squadSize: 5, nerve: 1, ...nade() },
  Q: { ...march({ always: true, range: 360, rounds: 18, most: 1 }), nerve: 1, ...nade({ count: 2 }) },
  Q6: { ...march({ always: true, range: 360, rounds: 18, most: 0.6 }), nerve: 1, ...nade({ count: 2, shaken: 3 }) },
  S: { ...march({ always: true, range: 360, rounds: 18, most: 0.6 }), nerve: 1, ...nade({ count: 2 }) },
  Q1: { ...march({ always: true, range: 360, rounds: 15, most: 1 }), nerve: 1, ...nade() },
  nerve15: { nerve: 1.5 }, noNade: { grenades: undefined }, noBursts: { marching: undefined }, four: { squadSize: 4 },
  nerve1: { nerve: 1 }, nerve12: { nerve: 1.2 }, quick: { rules: { setOffGap: 0.1 } },
  nade: nade(), nade2: nade({ count: 2 }), nadeFar: nade({ from: 220 }), nadeBig: nade({ damage: 160, reach: 40 }),
  five: { squadSize: 5 }, six: { squadSize: 6 }, fast: { jogSpeed: 42 }, dodge: { jogShare: 0.8 }, dodge7: { jogShare: 0.7 }, dodge6: { jogShare: 0.6 }, dodge5: { jogShare: 0.5 },
  dodgeAll: { rules: { jogShare: 0.7 } }, close: { rules: { closest: 40 } }, duck: { rules: { duckShare: 0.4 } },
}
export function applyOption(name: string): any {
  const rules: any = { ...squadRules }
  for (const o of name.startsWith('{') ? [JSON.parse(name)] : name.split('+').map((n) => { if (!options[n]) throw new Error('No option ' + n); return options[n] })) {
    const { rules: r, weapon, ...unit } = o
    Object.assign(rules, r); Object.assign(assaultTrooper, unit, { weapon: { ...assaultTrooper.weapon, ...weapon } })
  }
  return rules
}
