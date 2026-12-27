import { climbing } from './line.ts'
import { easeSuppression } from './suppression.ts'
import { frontOf, laneEnd } from './walls.ts'
import type { World } from './world.ts'

// A squad whose front man gets to the far end of its lane has broken through. It is out of the battle: nobody can
// shoot it, it shoots nobody, and nobody has to make room for it. Its men only jog on until they are off the map.

/** Takes every squad that has got through out of the battle. */
export function breakThrough(world: World): void {
  if (!world.rules.breaksThrough) return
  const through = world.squads.filter((squad) => !squad.wall && frontOf(squad) >= laneEnd(world, squad.direction))
  if (through.length === 0) return
  for (const squad of through) {
    Object.assign(squad, { halted: false, settled: false, passingTo: undefined, throwing: undefined })
    for (const man of squad.men) Object.assign(man, { target: undefined, burst: 0, setOff: 0, shift: undefined, stopping: false, stepping: false, idle: false })
    world.events.push({ type: 'left', squad, soldier: squad.men[0] })
  }
  world.squads = world.squads.filter((squad) => !through.includes(squad))
  world.soldiers = world.soldiers.filter((man) => !through.includes(man.squad))
  for (const { faced } of world.squads) for (const squad of through) faced.delete(squad)
  world.through.push(...through)
}

/** Has them jog on, and forgets them once the last man is off the map. */
export function stepThrough(world: World, dt: number): void {
  const { map, rules, through } = world
  if (through.length === 0) return
  easeSuppression(world, through, dt)
  for (const { men, direction } of through) {
    const jog = Math.min(...men.map(({ unit }) => unit.jogSpeed))
    men.forEach((man, place) => {
      const { unit } = man
      const { raiseTime, reloadTime, magazine } = unit.weapon
      man.raised = Math.max(0, man.raised - dt / raiseTime)
      man.kneel = Math.max(0, man.kneel - dt / rules.kneelTime)
      man.prone = Math.max(0, man.prone - dt / (unit.weapon.team?.riseTime ?? rules.kneelTime))
      man.shaken = Math.max(0, man.shaken - dt)
      if (man.reload !== undefined && (man.reload += dt / reloadTime) >= 1) Object.assign(man, { reload: undefined, rounds: magazine })
      if (man.kneel > 0 || man.prone > 0) {
        Object.assign(man, { speed: 0, jogs: false, state: 'lowering' })
        return
      }
      const isUp = climbing(world, man) !== undefined
      const top = isUp ? unit.walkSpeed : jog
      man.speed = Math.min(top, Math.max(unit.walkSpeed, man.speed) + (rules.brakeTime > 0 ? (jog / rules.brakeTime) * dt : jog))
      Object.assign(man, { state: 'walking', jogs: !isUp, pace: 1 })
      // Nobody runs into the man in front of him.
      const ahead = men[place - 1]
      const room = ahead ? (ahead.x - man.x) * direction - rules.gap : Infinity
      man.x += direction * Math.max(0, Math.min(man.speed * dt, room))
    })
  }
  const end = { 1: map.enemy.enter, [-1]: map.player.enter }
  world.through = through.filter(({ men, direction }) => men.some(({ x }) => (end[direction] - x) * direction > 0))
}
