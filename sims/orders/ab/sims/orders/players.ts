// The players of the battles in run.ts. Everybody sees the same screen, does at most one thing a second, and it happens half a second later.
import { deploy, type Battle, type Card } from '../../src/game/battle.ts'
import { canOrder, isLaneFull, orderAdvance, squadsToSend } from '../../src/game/orders.ts'
import { besideOf, frontOf } from '../../src/game/walls.ts'
import type { Squad, World } from '../../src/game/world.ts'

type Action = { card: Card; lane: number } | { send: Squad }
export interface PlayerDef { place: 'random' | 'good' | 'save' | number; orders: 'none' | 'random' | 'logic' | 'good'; cards: number[]; pair?: Plan }

const LANES = [0, 1, 2]
export function createPlayer(battle: Battle, def: PlayerDef, random: () => number) {
  const { world } = battle
  let untilLook = 0.3
  const pending: { at: number; action: Action }[] = []
  let time = 0
  const waited = new Map<Squad, number>()
  // refused: times a ready card first met a full lane he wanted. wanted: cards he tried to play. fullFor: seconds that lasted.
  const stats = { sent: 0, used: 0, refused: 0, wanted: 0, fullFor: 0, elsewhere: 0, kept: 0, attacks: 0, attackMen: 0 }
  /** Cards that met a full lane and have not been played since. */
  const stopped = new Set<Card>()
  let bunch: { lane: number; until: number } | undefined
  const pairs = def.pair ? createPairs(battle, def.pair, stats) : undefined
  return {
    stats,
    step(dt: number): void {
      time += dt
      while (pending.length > 0 && pending[0].at <= time) {
        const { action } = pending.shift()!
        if ('send' in action) { if (orderAdvance(world, action.send)) stats.sent++ }
        else if (deploy(battle, action.card, action.lane)) { stats.used++; if (!stopped.delete(action.card)) stats.wanted++ }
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
    if (stopped.size > 0) stats.fullFor++
    const order = pairs ? pairs.order() : chooseOrder()
    // An order is worth more than a card that can wait a second.
    if (order) return { send: order }
    if (ready.length === 0) return undefined
    if (pairs) return pairs.card(ready, refuse)
    if (def.place === 'good' || def.place === 'save') return chooseGood(ready)
    const card = ready[Math.floor(random() * ready.length)]
    const lane = typeof def.place === 'number' ? def.place : Math.floor(random() * 3)
    if (!isLaneFull(world, lane, 1)) return { card, lane }
    refuse(card)
    // Whoever wants one lane keeps the card, and whoever doesn't care takes another lane.
    const open = LANES.filter((one) => !isLaneFull(world, one, 1))
    if (typeof def.place === 'number' || open.length === 0) { stats.kept++; return undefined }
    stats.elsewhere++
    return { card, lane: open[Math.floor(random() * open.length)] }
  }

  /** He wanted to play a card that is ready where the lane is full. Counts once until the card is played. */
  function refuse(card: Card): void {
    if (stopped.has(card)) return
    stopped.add(card)
    stats.refused++
    stats.wanted++
  }

  function chooseGood(ready: Card[]): Action | undefined {
    if (tune.bunch > 1) {
      if (bunch && time < bunch.until) { if (!isLaneFull(world, bunch.lane, 1)) return { card: ready[0], lane: bunch.lane } }
      else if (ready.length < Math.min(tune.bunch, def.cards.length)) return undefined
    }
    const first = goodCard(world, ready, def.place === 'save')
    if (!first || !('card' in first)) return first
    if (!isLaneFull(world, first.lane, 1)) { bunch = { lane: first.lane, until: time + 3 }; return first }
    refuse(first.card)
    const open = LANES.filter((one) => !isLaneFull(world, one, 1))
    const other = goodCard(world, ready, def.place === 'save', open)
    if (!other || other.score < first.score - tune.keep) { stats.kept++; return undefined }
    stats.elsewhere++
    bunch = { lane: other.lane, until: time + 3 }
    return other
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

export const tune = {"attack":1.3,"follow":0.4,"minMen":10,"company":1,"rifles":0.7,"wallGun":0.4,"noAssault":3,"assaults":2.2,"sideGun":0.4,"sideWall":0.2,"support":0.13,"side":0.55,"gun":8.89,"cover":1.04,"run":1.5,"pile":0.74,"need":1.26,"assault":0.51,"empty":1.96,"gunQuiet":2.45,"crew":6,"lost":1,"holderGoes":0,"charge":0,"bunch":0,"keep":99}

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

function goodOrder(world: World, beyondOnly = false): Squad | undefined {
  let best: Squad | undefined, score = 0
  const end = world.map.player.stop
  for (const l of LANES) {
    const { mine, foes, near, far } = look(world, l)
    for (const q of mine) {
      if (q.crew || !canOrder(world, q)) continue
      const x = frontOf(q), men = q.men.length
      if (beyondOnly && (q.wall ?? near) === near && x < near.x + 10) continue
      const behind = mine.filter((o) => o !== q && !o.wall && frontOf(o) < x && frontOf(o) > x - 170 && !o.crew)
      const danger = foes.filter((f) => !f.wall && frontOf(f) * -1 > x && frontOf(f) * -1 < x + 330).reduce((n, f) => n + f.men.length, 0)
      let s = 0
      const gunWaits = mine.some((o) => o.crew && !o.wall && frontOf(o) < near.x && frontOf(o) > near.x - 120)
      const waits = (o: Squad) => !o.crew && !o.ordered && (o.wall ? o.wall === near && (gunWaits || !!besideOf(o)) : o.settled && frontOf(o) < near.x)
      if (waits(q) && far.holder?.direction !== 1 && world.rules.attackNeedsOrder) {
        const all = mine.filter(waits), gone = mine.some((o) => o.ordered && frontOf(o) < x + 230)
        // They follow each other one second apart, front one first.
        const o = chances(world, l, near.x, all)
        const hasAssault = all.some((o) => o.men.filter((m) => m.unit.grenade).length >= 3)
        const enough = gone || all.reduce((n, o) => n + o.men.length, 0) >= tune.minMen
        if (enough && (gone || hasAssault || o >= tune.noAssault) && o >= tune.attack * (gone ? tune.follow : 1)) s = 3 + Math.min(o, 5) + (gone ? 3 : 0) + x / 1000
        // Next to a gun, those who wait go first, or they would only step up to its side.
        if (s > 0 && besideOf(q) && all.some((o) => !o.wall)) s = Math.max(0.5, s - 1)
      } else if (tune.holderGoes && world.rules.attackNeedsOrder && q.wall === near && far.holder?.direction !== 1 && mine.some((o) => o.ordered && !o.crew && frontOf(o) > x && frontOf(o) < x + 200)) {
        // The one on the wall goes along with those he has just sent past it.
        if (chances(world, l, near.x, [q]) >= tune.attack * tune.holderGoes) s = 5
      } else if (tune.charge && !q.wall && x > near.x + 10 && x < far.x - 60 && far.holder?.direction === -1) {
        // Out in the open in front of his wall: run at it, if that looks good.
        s = odds(world, l, x, far.x, worth(q), q) >= tune.charge ? 4 : 0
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

function goodCard(world: World, ready: Card[], saves: boolean, lanes = LANES): { card: Card; lane: number; score: number } | undefined {
  let best: { card: Card; lane: number; score: number } | undefined, score = saves ? 1 : -Infinity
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
      // There is room next to a gun.
      if (world.rules.sharesWalls && holder?.crew && !besideOf(holder) && !coming) s += 0.7
      // Assault men go where there is somebody to throw at, riflemen where a wall is free.
      if (assault) s += (far.holder?.direction === -1 || near.holder?.direction === -1 ? tune.assault : -tune.assault) + (close && holder ? 0.3 : 0)
      else if (!near.holder) s += 0.3
    }
    if (s > score) { score = s; best = { card, lane: l, score: s } }
  }
  return best
}

// ---- Players with one simple plan: when they attack, where, and with whom. Everything else is the same for all of them:
// cards the pair still lacks go to the attack lane, all others go to whichever other lane needs them most, by the good player's rule.
// The squad that waits goes first, then the one on the wall. A gun team stays and fires. Past the first wall squads go on by the good player's rule.
// units: RR, AA, RA, GA or ** (any two). lanes: 0, 1, 2 (always that one), c (another one after each attack), s (all three at once, each card to the lane with the fewest squads).
// when: now (whoever can go, goes), two (once two squads are together), moment (his gun reloads, his men are shaken by a grenade, at most two of them are left, or nobody holds the wall), pick (what the grid of single fights says).
type Stats = { attacks: number; attackMen: number; elsewhere: number; kept: number }
export interface Plan { units: string; lanes: number | 'changing' | 'spread'; when: 'now' | 'two' | 'moment' | 'pick' }
/** What the player sees on the enemy's wall in a lane. */
export function situation(world: World, l: number): 'free' | 'gun' | 'reload' | 'few' | 'two' | 'one' {
  const { foes, near, far } = look(world, l)
  if (far.holder?.direction !== -1) return 'free'
  const on = foes.filter((q) => q.wall === far), gun = on.find((q) => q.crew), men = on.filter((q) => !q.crew).reduce((n, q) => n + q.men.length, 0)
  const isOut = gun?.crew!.gunner.reload !== undefined && gun.crew!.gunner.reload < 0.5
  if (gun && isOut) return 'reload'
  if (gun) return 'gun'
  if (men <= 2) return 'few'
  return foes.some((q) => q.wall !== far && -frontOf(q) > near.x + 30 && -frontOf(q) < far.x + 130) ? 'two' : 'one'
}
export function isGoodMoment(world: World, l: number): boolean {
  const s = situation(world, l), { foes, far } = look(world, l)
  return s === 'free' || s === 'reload' || s === 'few' || foes.some((q) => q.wall === far && q.men.some((m) => m.shaken > 0))
}
/** For the player who picks by situation: when to go against what he sees. Filled in from the grid. */
export const picks: Record<string, 'now' | 'two' | 'moment'> = { free: 'now', reload: 'now', few: 'now', gun: 'moment', one: 'two', two: 'two' }
function createPairs(battle: Battle, plan: Plan, stats: Stats) {
  const { world } = battle, letters = ['R', 'A', 'G'], { units, lanes } = plan
  /** What most men of a squad are. */
  const kind = (q: Squad) => (q.crew ? 'G' : q.men.filter((m) => m.unit.grenade).length * 2 >= q.men.length ? 'A' : 'R')
  let lane = lanes === 'changing' || lanes === 'spread' ? 1 : lanes
  /** Squads still to be sent in this attack, by lane. */
  const going: Squad[][] = [[], [], []]
  const waitsFor = world.rules.attackNeedsOrder
  const atNear = (l: number) => {
    const near = look(world, l).near
    return world.squads.filter((q) => q.lane === l && q.direction === 1 && (q.wall ? q.wall === near : !q.ordered && frontOf(q) < near.x + (waitsFor ? 0 : 40)))
  }
  /** The part of the pair that is there or coming, and who is too many. */
  const sort = (l: number) => {
    const lacks = [...units], extra: Squad[] = [], pair: Squad[] = []
    for (const q of atNear(l).sort((a, b) => frontOf(b) - frontOf(a))) { const k = lacks.findIndex((one) => one === kind(q) || (one === '*' && !q.crew)); if (k >= 0) { lacks.splice(k, 1); pair.push(q) } else extra.push(q) }
    return { lacks, extra, pair }
  }
  const foes = (l: number) => world.squads.filter((q) => q.direction === -1 && q.lane === l).reduce((n, q) => n + q.men.length, 0)
  function orderIn(l: number): Squad | undefined {
    going[l] = going[l].filter((q) => world.squads.includes(q) && !q.ordered)
    if (going[l].length === 0) {
      const { lacks, extra, pair } = sort(l), near = look(world, l).near
      // Where nobody waits, it counts as there once it comes up behind the wall.
      const isThere = (q: Squad) => (q.wall ? q.settled : q.queued || (!waitsFor && frontOf(q) > near.x - 100))
      const when = plan.when === 'pick' ? picks[situation(world, l)] : plan.when
      const here = [...pair, ...extra].filter((q) => !q.crew && isThere(q)), can = here.filter((q) => canOrder(world, q))
      const fighters = pair.filter((q) => !q.crew)
      const first = (a: Squad, b: Squad) => Number(!!a.wall) - Number(!!b.wall) || frontOf(b) - frontOf(a)
      const isPair = lacks.length === 0 && pair.every(isThere) && fighters.some((q) => canOrder(world, q))
      if (when === 'now' && can.length > 0) going[l] = [can.sort(first)[0]]
      else if (when === 'moment' && can.length > 0 && isGoodMoment(world, l)) going[l] = here.sort(first)
      else if (when === 'two' && isPair) going[l] = [...fighters, ...extra.filter((q) => !q.crew && isThere(q) && (!world.rules.squadsPerWall || world.rules.sharesWalls))].sort(first)
      else if (when === 'two' && lacks.length > 0 && isLaneFull(world, l, 1)) {
        // Somebody else takes up the room the pair needs, so he goes on ahead.
        const one = extra.filter((q) => canOrder(world, q)).sort((a, b) => Number(!!b.wall) - Number(!!a.wall))[0]
        if (one) return one
      }
      if (going[l].length > 0) { stats.attacks++; stats.attackMen += going[l].reduce((n, q) => n + q.men.length, 0) }
    }
    const waits = going[l].filter((q) => !q.wall)
    const next = (waits.length > 0 ? waits : going[l]).find((q) => canOrder(world, q))
    if (next && going[l].length === 1 && lanes === 'changing') {
      const others = LANES.filter((o) => o !== l)
      going[l] = []
      lane = foes(others[0]) <= foes(others[1]) ? others[0] : others[1]
    }
    return next
  }
  return {
    order(): Squad | undefined {
      for (const l of lanes === 'spread' ? [...LANES].sort((a, b) => foes(a) - foes(b)) : [lane]) { const q = orderIn(l); if (q) return q }
      return goodOrder(world, true)
    },
    card(ready: Card[], refuse: (card: Card) => void): Action | undefined {
      if (lanes === 'spread') {
        const wanted = [...LANES].sort((a, b) => atNear(a).length - atNear(b).length || foes(b) - foes(a)), open = wanted.filter((l) => !isLaneFull(world, l, 1))
        if (isLaneFull(world, wanted[0], 1)) refuse(ready[0])
        return open.length > 0 ? { card: ready[0], lane: open[0] } : undefined
      }
      const { lacks } = sort(lane)
      const isNeeded = (card: Card) => { const k = letters[battle.cards.indexOf(card)]; return lacks.includes(k) || (k !== 'G' && lacks.includes('*')) }
      for (const card of ready) if (isNeeded(card)) {
        if (!isLaneFull(world, lane, 1)) return { card, lane }
        refuse(card)
      }
      const rest = ready.filter((card) => !isNeeded(card)), open = LANES.filter((l) => l !== lane && !isLaneFull(world, l, 1))
      return rest.length > 0 && open.length > 0 ? goodCard(world, rest, false, open) : undefined
    },
  }
}
