import { squadRules, type SquadRules } from '../../src/data/rules.ts'
import type { MapDef } from '../../src/data/types.ts'
import { enemyAssaultTrooper as A, enemyMachineGunner as G, enemyRifleman as R } from '../../src/data/ww2/units.ts'
const holds = (lanes: number[]) => lanes.map((lane) => ({ unit: G, lane }))
const pile = (r: number, a: number, g: number) => [...Array(r).fill(R), ...Array(a).fill(A), ...Array(g).fill(G)]
/**
 * rules, waves and map are laid over the real ones. "now" is the game as it is, and "best" says the same out loud.
 * The options with push, groups, takesBack, allFollow, waitsFor, e5 and gf are only for the code in designer-trial.tar.gz.
 */
export const options: Record<string, any> = {
  // The recommendation, all parts in one name.
  best: { rules: { attackNeedsOrder: true, breaksThrough: true }, waves: { interval: 5.45, intervalSpread: 0.5, pile: pile(6, 3, 2), focus: 2, gathers: { squads: 3, withoutGrenades: 5 } } },
  gf: { rules: { waitingGunsFire: true } }, g20: { gunWait: 20 }, e5: { waves: { interval: 5, pile: pile(6, 3, 3) } }, g15: { gunWait: 15 },
  now: {},
  // The full lane: one or two squads wait. The enemy goes with everybody who waits, and the squad on the wall right after them.
  B: { rules: { waitingPerLane: 1 }, waves: { gathers: { squads: 1, withoutGrenades: 1, wallGoes: true } } },
  C: { rules: { waitingPerLane: 2 }, waves: { gathers: { squads: 2, withoutGrenades: 2, wallGoes: true } } },
  // Changes to the enemy to compare: the wall squad stays, goes only if another squad is due, or the next squad takes the empty wall. nf: no main lane.
  // pt: without grenades they wait 15 seconds for a better moment. ptC the same with two waiting.
  pt: { gathers: { withoutGrenades: 9, patience: 15 } }, pt8: { gathers: { withoutGrenades: 9, patience: 8 } }, pt30: { gathers: { withoutGrenades: 9, patience: 30 } },
  fit: { waves: { fits: true } },
  stay: { gathers: { wallGoes: false } }, due: { gathers: { wallGoesIfNextIn: 2 } }, refill: { gathers: { refills: true } }, nf: { waves: { focus: undefined } }, f3: { waves: { focus: 3 } }, m3: { morale: { man: 0.2, out: 1, zone: 1 } }, m2: { morale: { man: 0.2, out: 2 } },
  guns3: { map: { enemyHolds: holds([0, 1, 2]) } },
  half: { waves: { pile: pile(1, 0, 1) } }, third: { waves: { pile: pile(2, 0, 1) } },
  even: { waves: { interval: 5.45, intervalSpread: 0.5 } },
  mix: { waves: { pile: pile(6, 3, 2) } },
  back: { waves: { takesBack: true } },
  g3: { waves: { groups: [1, 1, 1, 3], target: 'lost' } }, g4: { waves: { groups: [1, 1, 1, 1, 4], target: 'lost' } }, g3any: { waves: { groups: [1, 1, 1, 3], target: 'any' } },
  out: { rules: { breaksThrough: true } },
  all: { rules: { breaksThrough: true, allFollow: true } }, hold0: { map: { enemyHolds: [] } }, holdR: { map: { enemyHolds: [{ unit: R, lane: 0 }, { unit: G, lane: 1 }, { unit: R, lane: 2 }] } }, edge: { rules: { waitsFor: 'edge' } }, attack: { rules: { attackNeedsOrder: true } }, fires: { rules: { waitingHoldsFire: false } }, p2: { waves: { push: [2] } }, p3: { waves: { push: [3] } }, s12: { waves: { push: [3], pushOdds: 1.2, pushMost: 5, pushNeeds: true } }, s0: { waves: { push: [3], pushMost: 5, pushNeeds: true } }, s8: { waves: { push: [3], pushOdds: 0.8, pushMost: 5, pushNeeds: true } }, s2: { waves: { push: [2], pushOdds: 0.8, pushMost: 5, pushNeeds: true } }, o1: { waves: { push: [2], pushOdds: 1, pushMost: 5 } }, o15: { waves: { push: [2], pushOdds: 1.5, pushMost: 5 } }, f2: { waves: { focus: 2 } }, m5: { morale: { man: 0.1, out: 3 } }, m4: { morale: { man: 0.2, out: 3 } }, p4: { waves: { push: [4] } }, p5: { waves: { push: [5] } }, grow: { waves: { push: [2, 2, 3, 3, 3, 4, 4, 5] } }, p23: { waves: { push: [2, 3] } }, wait: { rules: { climbsPastFriends: false } },
}
export function setUp(name: string, base: MapDef): { map: MapDef; rules: SquadRules; morale: { man: number; out: number; wall: number; zone: number } } {
  const rules: any = { ...squadRules }, map: any = { ...base, waves: { ...base.waves } }, morale = { man: 0.4, out: 1, wall: 0, zone: 0 }
  for (const o of name.split('+')) {
    const option = o.startsWith('{') ? JSON.parse(o) : options[o]
    if (!option) throw new Error('No option ' + o)
    if (option.gathers) map.waves.gathers = { ...map.waves.gathers, ...option.gathers }
    Object.assign(rules, option.rules); Object.assign(map, option.map); Object.assign(map.waves, option.waves); Object.assign(morale, option.morale)
    if (option.gunWait) map.cards = map.cards.map((u: any) => (u.weapon.team ? { ...u, cooldown: option.gunWait } : u))
  }
  return { map, rules, morale }
}
