// Options for the assault squad, by name. Join them with +, e.g. noGrenade+four, or give JSON: {"unit":{...},"weapon":{...},"marching":{...},"grenade":{...},"aim":{...},"rules":{...}}.
// The options the Game Designer tried before it was built are in the history of this file, with prototype.patch.
import { squadRules } from '../../src/data/rules.ts'
import { assaultTrooper } from '../../src/data/ww2/units.ts'
export const options: Record<string, any> = {
  now: {},
  noGrenade: { unit: { grenade: undefined } }, noMarching: { weapon: { marching: undefined } }, four: { unit: { squadSize: 4 } },
  exact: { aim: { scatter: { along: 0, across: 0 }, short: { chance: 0, before: [18, 28] } } }, neverShort: { aim: { short: { chance: 0, before: [18, 28] } } }, alwaysShort: { aim: { short: { chance: 1, before: [18, 28] } } },
}
export function applyOption(name: string): any {
  const rules: any = { ...squadRules }, unit = assaultTrooper as any
  for (const o of name.startsWith('{') ? [JSON.parse(name)] : name.split('+').map((n) => { if (!options[n]) throw new Error('No option ' + n); return options[n] })) {
    Object.assign(rules, o.rules); Object.assign(unit, o.unit)
    unit.weapon = { ...unit.weapon, ...o.weapon }
    if (o.marching) unit.weapon.marching = { ...unit.weapon.marching, ...o.marching }
    if (o.grenade || o.aim) unit.grenade = { ...unit.grenade, ...o.grenade, aim: { ...unit.grenade.aim, ...o.aim } }
  }
  return rules
}
