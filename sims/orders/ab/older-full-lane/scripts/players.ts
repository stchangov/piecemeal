// The players of the battles in run.ts. Everybody sees the same screen, does at most one thing a second, and it happens half a second later.
import { deploy, type Battle, type Card } from '../../src/game/battle.ts'
import { canOrder, isLaneFull, isPast, orderAdvance, squadsToSend } from '../../src/game/orders.ts'
import { frontOf } from '../../src/game/walls.ts'
import type { Squad, World } from '../../src/game/world.ts'

type Action = { card: Card; lane: number } | { send: Squad }
export interface PlayerDef { place: 'random' | 'good' | 'save' | number; orders: 'none' | 'random' | 'logic' | 'good'; cards: number[] }

const LANES = [0, 1, 2]
export function createPlayer(battle: Battle, def: PlayerDef, random: () => number) {
  const { world } = battle
  let untilLook = 0.3
  const pending: { at: number; action: Action }[] = []
  let time = 0
  const waited = new Map<Squad, number>()
  // refused: clicks on a lane that filled up before they landed (a spammer: every try). noLane: looks with a ready card and all lanes full.
  const stats = { sent: 0, used: 0, refused: 0, noLane: 0, looks: 0, waits: [] as number[] }
  const readyFor = new Map<Card, number>()
  const open = () => LANES.filter((l) => !isLaneFull(world, l, 1))
  return {
    stats,
    step(dt: number): void {
      time += dt
      for (const c of def.cards) if (battle.cards[c].wait <= 0) readyFor.set(battle.cards[c], (readyFor.get(battle.cards[c]) ?? 0) + dt)
      while (pending.length > 0 && pending[0].at <= time) {
        const { action } = pending.shift()!
        if ('send' in action) { if (orderAdvance(world, action.send)) stats.sent++ }
        else if (deploy(battle, action.card, action.lane)) { stats.used++; stats.waits.push(readyFor.get(action.card) ?? 0); readyFor.delete(action.card) }
        else if (isLaneFull(world, action.lane, 1)) stats.refused++
      }
      untilLook -= dt
      if (untilLook > 0) return
      untilLook = 1
      const action = choose()
      if (action) pending.push({ at: time + 0.5, action })
    },
  }

  function choose(): Action | undefined {
    const ready = def.cards.map((c) => battle.cards[c]).filter(({ wait }) => wait <= 0.5)
    const order = chooseOrder()
    // An order is worth more than a card that can wait a second.
    if (order) return { send: order }
    if (ready.length === 0) return undefined
    stats.looks++
    // He sees which lanes are full. Only a spammer tries his lane anyway.
    const lanes = open()
    if (lanes.length === 0) { stats.noLane++; if (typeof def.place !== 'number') return undefined }
    if (def.place === 'good' || def.place === 'save') return goodCard(world, ready, def.place === 'save', lanes)
    const card = ready[Math.floor(random() * ready.length)]
    return { card, lane: typeof def.place === 'number' ? def.place : lanes.length === 3 ? Math.floor(random() * 3) : lanes[Math.floor(random() * lanes.length)] }
  }

  function chooseOrder(): Squad | undefined {
    if (def.orders === 'none') return undefined
    if (def.orders === 'random') {
      const all = world.squads.filter((q) => q.direction === 1 && canOrder(world, q))
      return all.length > 0 && random() < 0.25 ? all[Math.floor(random() * all.length)] : undefined
    }
    if (def.orders === 'logic') {
      const all = squadsToSend(world, 1)
      for (const k of waited.keys()) if (!all.includes(k)) waited.delete(k)
      for (const k of all) waited.set(k, (waited.get(k) ?? -1) + 1)
      return all.find((k) => waited.get(k)! >= 1)
    }
    return goodOrder(world)
  }
}

// ---- The good player. He only uses what the screen shows: who stands where, how many men, who reloads, who is ducked, and which wall is whose.

export const tune = {"attack":1.3,"follow":0.4,"minMen":10,"company":1,"rifles":0.7,"wallGun":0.4,"noAssault":3,"assaults":2.2,"sideGun":0.4,"sideWall":0.2,"support":0.13,"side":0.55,"gun":8.89,"cover":1.04,"run":1.5,"pile":0.74,"need":1.26,"assault":0.51,"empty":1.96,"gunQuiet":2.45,"crew":6,"lost":1,"wallGoes":0,"one":0.9,"behind":0.8}

interface Lane { mine: Squad[]; foes: Squad[]; near: World['walls'][number]; far: World['walls'][number] }
function look(world: World, lane: number): Lane {
  const here = world.squads.filter((q) => q.lane === lane)
  const walls = world.walls.filter((w) => w.lane === lane).sort((a, b) => a.x - b.x)
  const front = (q: Squad) => frontOf(q) * q.direction
  return {
    mine: here.filter((q) => q.direction === 1).sort((a, b) => front(b) - front(a)),
    foes: here.filter((q) => q.direction === -1).sort((a, b) => front(a) - front(b)),
    near: walls[0], far: walls[1],
  }
}
/** How dangerous a squad is to somebody walking at it for the next few seconds. */
function threat(q: Squad): number {
  if (q.crew) {
    const { gunner } = q.crew
    const left = gunner.reload === undefined ? 0 : (1 - gunner.reload) * 8.5
    const busy = left > 4 || !(q.settled || q.halted)
    return busy ? tune.gunQuiet : tune.gun * (1 - 0.6 * q.suppression.level)
  }
  const men = q.men.reduce((n, m) => n + (m.shaken > 0 ? 0.3 : 0.4 + 0.6 * m.health / 100), 0)
  return men * (1 - 0.6 * q.suppression.level)
}
const worth = (q: Squad): number => q.men.reduce((n, m) => n + (0.4 + 0.6 * m.health / 100) * (m.unit.grenade ? 1.35 : 1), 0) * (1 - 0.3 * q.suppression.level)

/** My strength against theirs for going from one place to another in a lane. */
export function odds(world: World, lane: number, from: number, to: number, force: number, going?: Squad): number {
  let foe = 0, me = force
  for (const q of world.squads) {
    const x = frontOf(q) * q.direction, side = Math.abs(q.lane - lane)
    if (side > 1) continue
    if (q.direction === -1) {
      if (side === 0 && x > from - 20 && x < to + 40) foe += threat(q) * (q.wall && q.settled ? tune.cover : 1)
      else if (side === 0 && x >= to + 40 && x < to + 300) foe += threat(q) * 0.5
      else if (side === 1 && x > from - 40 && x < to + 250) foe += threat(q) * tune.side
    } else if (q !== going) {
      if (side === 0 && !q.wall && x > from - 10 && x < to) me += worth(q)
      else if ((q.settled || q.halted) && to - x < 380 && x < to) me += (q.crew ? (q.crew.gunner.reload === undefined && q.settled ? 4 : 0.5) : worth(q)) * tune.support
    }
  }
  return foe < 0.2 ? 20 : me / foe
}

/** What an attack on the enemy in a lane is likely to bring, learned from single attacks: assault men count double, a gun on its wall is weak once they are close, and guns in the next lanes hurt. */
export function chances(world: World, lane: number, from: number, going: Squad[]): number {
  const health = (q: Squad) => q.men.reduce((n, m) => n + 0.4 + 0.6 * m.health / 100, 0) / 5
  let me = 0, foe = 0.1
  for (const q of world.squads) {
    if (q.direction === 1) { if (q.lane === lane && !q.crew && (going.includes(q) || (q.ordered && frontOf(q) > from))) me += health(q) * (q.men.some((m) => m.unit.grenade) ? tune.assaults : tune.rifles) }
    else if (q.lane === lane) foe += (q.crew ? tune.wallGun : health(q) * (q.wall && q.settled ? 1.2 : 1)) * (-frontOf(q) > 900 ? 0.5 : 1)
    else if (Math.abs(q.lane - lane) === 1) foe += q.crew ? (threat(q) > 2 ? tune.sideGun : 0) : q.wall && q.settled ? tune.sideWall * health(q) : 0
  }
  return me / foe
}

function goodOrder(world: World): Squad | undefined {
  let best: Squad | undefined, score = 0
  const end = world.map.player.stop
  for (const l of LANES) {
    const { mine, foes, near, far } = look(world, l)
    for (const q of mine) {
      if (q.crew || !canOrder(world, q)) continue
      const x = frontOf(q), men = q.men.length
      const behind = mine.filter((o) => o !== q && !o.wall && frontOf(o) < x && frontOf(o) > x - 170 && !o.crew)
      const danger = foes.filter((f) => !f.wall && frontOf(f) * -1 > x && frontOf(f) * -1 < x + 330).reduce((n, f) => n + f.men.length, 0)
      let s = 0
      const gunWaits = mine.some((o) => o.crew && !o.wall && frontOf(o) < near.x && frontOf(o) > near.x - 120)
      const limited = world.rules.waitingPerLane !== undefined
      // With a full lane the squad on the wall can go along, right after the one that waited. If it went first, that one would take its wall.
      if (limited && far.holder?.direction !== 1 && !q.ordered && !gunWaits) {
        const force = mine.filter((o) => !o.crew && !o.ordered && (o.wall === near || (!o.wall && o.queued && frontOf(o) < near.x)))
        const gone = mine.some((o) => o.ordered && isPast(world, o, near) && frontOf(o) < x + 230)
        const together = tune.wallGoes ? force : force.filter((o) => !o.wall)
        if (q.wall === near && (!tune.wallGoes || !gone)) continue
        if (!together.includes(q)) continue
        const o = chances(world, l, near.x, together)
        const enough = gone || together.filter((o) => !o.wall).some((o) => o.men.length >= 3)
        // A full lane takes no more, so there is nothing to wait for but a better moment.
        if (enough && o >= tune.one * (gone ? tune.follow : 1)) { const v = 3 + Math.min(o, 5) + (gone ? 3 : 0) + x / 1000; if (v > score) { score = v; best = q } }
        continue
      }
      const waits = (o: Squad) => !o.crew && !o.ordered && (o.wall ? o.wall === near && gunWaits : o.settled && frontOf(o) < near.x)
      if (waits(q) && far.holder?.direction !== 1 && world.rules.attackNeedsOrder) {
        const all = mine.filter(waits), gone = mine.some((o) => o.ordered && frontOf(o) < x + 230)
        // They follow each other one second apart, front one first.
        const o = chances(world, l, near.x, all)
        const hasAssault = all.some((o) => o.men.filter((m) => m.unit.grenade).length >= 3)
        const enough = gone || all.reduce((n, o) => n + o.men.length, 0) >= tune.minMen
        if (enough && (gone || hasAssault || o >= tune.noAssault) && o >= tune.attack * (gone ? tune.follow : 1)) s = 3 + Math.min(o, 5) + (gone ? 3 : 0) + x / 1000
      } else if (x < near.x + 10 && far.holder?.direction !== 1) {
        // From my first wall to his. Only with at least three men, and if the odds are good.
        const o = odds(world, l, x, far.x, worth(q), q)
        const others = mine.some((m) => m !== q && !m.wall && frontOf(m) > x)
        if (!far.holder && danger === 0 && men >= 3 && !others && behind.length >= tune.company) s = 3 + Math.min(o, 5)
        else if (men >= 3 && o >= tune.attack && (behind.length > 0 || o >= tune.attack * 1.6)) s = 2 + Math.min(o, 5)
      } else if (x < near.x + 10) {
        // Both walls are mine. Go on if somebody comes for this one, or nothing threatens it.
        if (q.settled && !q.wall && men >= 3) s = odds(world, l, x, end, worth(q), q) >= tune.run ? 2 : 0
        else if (behind.length > 0 && men >= 3 && odds(world, l, far.x, end, worth(q), q) >= tune.run * 1.2) s = 1
      } else {
        // From his wall, or past it, to the far end.
        const o = odds(world, l, x, end, worth(q), q)
        if (q.wall) s = behind.length > 0 && men >= 3 && o >= tune.run ? 2 + Math.min(o, 5) * 0.3 : 0
        else s = o >= tune.run && men >= 2 ? 2 + Math.min(o, 5) * 0.3 : 0
      }
      if (s > score) { score = s; best = q }
    }
  }
  return best
}

/** How strong each side is in a lane, with everybody on his way there. */
function balance(world: World, l: number): { me: number; foe: number } {
  const { mine, foes } = look(world, l)
  const value = (q: Squad) => (q.crew ? tune.crew * q.men.length / 2 : worth(q)) * (q.wall ? 1.3 : 1)
  return { me: mine.reduce((n, q) => n + value(q), 0), foe: foes.reduce((n, q) => n + value(q), 0) }
}

function goodCard(world: World, ready: Card[], saves: boolean, lanes: number[]): Action | undefined {
  let best: Action | undefined, score = saves ? 1 : -Infinity
  for (const card of ready) for (const l of lanes) {
    const { mine, foes, near, far } = look(world, l), { me, foe } = balance(world, l)
    const gun = !!card.unit.weapon.team, assault = !!card.unit.grenade
    const coming = mine.some((q) => !q.wall && !q.crew && frontOf(q) < near.x)
    const holder = near.holder?.direction === 1 ? near.holder : undefined
    const close = foes.some((f) => -frontOf(f) < near.x + 150)
    let s = tune.need * (foe - me) / 5
    if (far.holder?.direction !== 1 && foe > 0) s += tune.pile * Math.max(0, Math.min(2, me / foe) - 1)
    if (!holder && !coming) s += near.holder ? tune.lost : tune.empty
    if (gun) {
      if (mine.some((q) => q.crew)) s -= 4
      if (!holder && !close) s += 1.5
      if (close) s -= 2
    } else {
      if (holder && !holder.crew && holder.men.length <= 3 && !coming) s += 0.7
      // With a lane limit the one squad that waits had better have grenades.
      if (world.rules.waitingPerLane !== undefined && holder && far.holder?.direction === -1) s += assault ? tune.behind : -tune.behind
      // Assault men go where there is somebody to throw at, riflemen where a wall is free.
      if (assault) s += (far.holder?.direction === -1 || near.holder?.direction === -1 ? tune.assault : -tune.assault) + (close && holder ? 0.3 : 0)
      else if (!near.holder) s += 0.3
    }
    if (s > score) { score = s; best = { card, lane: l } }
  }
  return best
}
