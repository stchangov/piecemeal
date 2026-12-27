import { blownLook } from '../data/blast.ts'
import { bullets as bulletLook, climbing as climbLook, crouching, duckedJog, footwork, jogging, laneAim, stopping, type Lowering } from '../data/effects.ts'
import type { Gait, PartKind } from '../data/types.ts'
import { isGunner, kneelsAtWeapon, liesDown } from '../game/crew.ts'
import { climbing, isInPlace, slotFor } from '../game/line.ts'
import { brakeRoom, jogOf } from '../game/pace.ts'
import { isDucked } from '../game/suppression.ts'
import type { Wall } from '../game/walls.ts'
import { takeEvents, type GameEvent, type Soldier, type Squad, type World } from '../game/world.ts'
import { nearestBlocks } from './blocks.ts'
import { hitEntry, hitMotion, hitZones, type HitForce, type HitZone } from '../data/hits.ts'
import { createBullets, landingAt, type Spot } from './bullets.ts'
import { createCasings, dropMagazine, throwCasing } from './casings.ts'
import { blastDeaths, proneDeath, type Death } from '../data/deaths.ts'
import { chooseDeath } from './deaths.ts'
import { createDebris } from './debris.ts'
import { createDroppedGuns } from './droppedGuns.ts'
import { dazedPose, noticePose, tossesFor, type Blown } from './blown.ts'
import { createGrenades } from './grenades.ts'
import { seesGrenade, type Grenade } from '../game/grenades.ts'
import { dropGunOf, drawFallen, fallingPose, isGone, placeNow, stepFallen, type Fallen } from './fallen.ts'
import { createFeet, stepFeet, type Feet } from './feet.ts'
import { drawFigure, handOf, locate, limbsOf, looseEmpty, muzzleOf, STANDING, type Place, type Pose } from './figure.ts'
import { createHitDebris } from './hitDebris.ts'
import { noWounds, placeOfHit, stepWounds, struckNow, wound, type FallingLook, type Wounds } from './hits.ts'
import { addLowering, createDucking, duckedLowering, jolt, manLowering, mixLowering, NOT_LOW, stepDucking, type Ducking } from './lowering.ts'
import { ease } from './random.ts'
import { nearLeads } from './slide.ts'
import { jointsOf } from './team/joints.ts'
import type { Walking, Where } from './team/scene.ts'
import { createTeams, isDrawnInTeam, unitOf } from './team/teams.ts'
import { cycleLength, feetAt, mixGaits, settleFeet, type Braking } from './walk.ts'
import { wallStartOf } from './wallFall.ts'
import { wallPieces } from './walls.ts'

/** Where a round lands on a man, and how hard. */
interface Round {
  zone: HitZone
  force: HitForce
}

/** What the drawing remembers about one soldier. The rules know nothing of this. */
interface Look {
  lastX: number
  lastAcross: number
  /** How long he has been waiting behind a friend's wall, in seconds, and how low he has crouched. */
  waiting: number
  crouch: number
  /** How far he looks up over his friends meanwhile, from 0 to 1. */
  peek: number
  /** Whether his feet go apart for it. */
  wide: boolean
  /** How high up on a wall he is, from 0 to 1, and where his hand goes. */
  climb: number
  /** How far that lifts him off the ground, in figure units. */
  up: number
  hold: { x: number; y: number }
  /** Position in the walk cycle, counted in whole cycles. */
  phase: number
  /** 0 walking, 1 jogging. Changes at a steady rate. */
  jog: number
  /** Set while he brakes to a stop from a jog, and until he is back in his stride if he moves on after all. */
  braking?: Braking & { stops: boolean }
  /** Where his feet are drawn. */
  feet?: Feet
  /** Seconds since he last moved. */
  still: number
  /** How much of his way goes forward: 1 all of it, 0 sideways, -1 back. */
  ahead: number
  /** 0 feet moving, 1 feet settled. Changes at a steady rate. */
  settled: number
  sinceShot: number
  /** How far his reload was in the last step. */
  reload?: number
  /** Shots he has fired in this burst. */
  inBurst: number
  /** How low he keeps under heavy fire. */
  ducking: Ducking
  /** How long he has been ducked on his way, in seconds, and how far down he is. */
  duckedFor: number
  rush: number
  /** How much a man of a gun team stays ducked while he gets down with it, and how far he has dropped back behind his gunner, in screen pixels. */
  staysLow: number
  back: number
  /** Set while a helper who had dropped back jogs on longer than the rules have him, to get closer before he gets down: how fast he goes, and how far he still has to, in screen pixels. */
  goesOn?: { speed: number; left: number }
  /** Where his gunner is setting the weapon up. */
  setsUp?: Where
  /** How far the weapon is turned toward a neighboring lane. -1 up, 1 down. */
  laneAim: number
  /** What the rounds that hit him have done. */
  wounds: Wounds
  /** The round that is just reaching him: where it lands and how hard. */
  round?: Round
  /** A blast shook him this long ago, and for how long. */
  dazed?: { age: number; lasts: number }
  /** Seconds since a grenade landed at his feet, and whether he has dropped his weapon. */
  noticed?: number
  unarmed?: boolean
  /** Seconds since he began to throw a grenade. */
  throwing?: number
}

/** Shows all soldiers, living and dead, and the pieces that break off them. */
export function createSoldierView() {
  const looks = new Map<number, Look>()
  let fallen: { body: Fallen; look: Look; shows: Omit<FallingLook, 'age'> }[] = []
  let jogsOff: Squad[] = []
  const debris = createDebris()
  const hitDebris = createHitDebris()
  const guns = createDroppedGuns()
  const casings = createCasings()
  const teams = createTeams({ debris, guns, casings })
  const bullets = createBullets()
  const grenades = createGrenades()

  function lookOf(soldier: Soldier): Look {
    let look = looks.get(soldier.id)
    if (!look) {
      look = {
        lastX: soldier.x, lastAcross: soldier.across, waiting: 0, crouch: 0, peek: 0, wide: false, climb: 0, up: 0, hold: { x: 0, y: 0 }, phase: startingPhase(soldier), jog: soldier.jogs ? 1 : 0, settled: 0, still: 0, ahead: 1,
        sinceShot: Infinity, inBurst: 0, ducking: createDucking(), duckedFor: 0, rush: 0, staysLow: 0, back: 0, laneAim: 0, wounds: noWounds(),
      }
      looks.set(soldier.id, look)
    }
    return look
  }

  /** Where a man is drawn. */
  function placeOf(soldier: Soldier, world: World): Place {
    const place = standsAt(soldier, world)
    return { ...place, x: place.x - (looks.get(soldier.id)?.back ?? 0) * soldier.direction }
  }

  /** Call once after every rules step. */
  function step(world: World, dt: number): void {
    for (const soldier of everyone(world)) {
      const look = lookOf(soldier)
      age(look, dt)
      look.throwing = throwingNow(soldier, look, dt)
      if (look.dazed && (look.dazed.age += dt) >= look.dazed.lasts) look.dazed = undefined
      // Whoever works a gun together just keeps low.
      stepDucking(look.ducking, isDrawnInTeam(soldier) && look.dazed ? { ...soldier.squad.suppression, level: 1 } : soldier.squad.suppression, soldier.inLine && soldier.squad.wall !== undefined, dt)
      if (isDrawnInTeam(soldier)) rushInTeam(look, soldier, world, teams.phaseOf(soldier), dt)
      else rush(look, soldier, dt)
      const x = soldier.x - look.back * soldier.direction
      look.jog = toward(look.jog, soldier.jogs || look.goesOn ? 1 : 0, dt / jogging.changeTime)
      const { gaits } = soldier.unit
      const gait = mixGaits(gaits.walk, gaits.jog, look.jog)
      const forward = (x - look.lastX) * soldier.direction
      const moved = Math.hypot(forward, soldier.across - look.lastAcross)
      look.phase += moved / cycleLength(soldier.unit, gait)
      const wasStanding = isStanding(look)
      look.still = moved > 0 ? 0 : look.still + dt
      if (moved > 0) look.ahead = toward(look.ahead, forward / moved, dt / footwork.turnTime)
      const changed = stop(look, soldier, world, forward, dt)
      look.lastX = x
      look.lastAcross = soldier.across
      crouch(look, soldier, dt)
      climb(look, soldier, world)
      look.laneAim = toward(look.laneAim, laneSide(soldier), dt / laneAim.time)
      look.settled = toward(look.settled, isStanding(look) ? 1 : 0, dt / soldier.unit.settleTime)
      plant(look, soldier, gait, changed || wasStanding !== isStanding(look), dt)
      followReload(soldier, look, world)
    }
    for (const { body, look, shows } of fallen) {
      age(look, dt)
      const pose = livingPose(body.soldier, look)
      stepFallen(body, { ...pose, struck: struckNow(look.wounds, pose.kneel, { ...shows, age: body.age + dt }) }, { debris, guns, casings }, dt)
    }
    fallen = fallen.filter(({ body }) => !isGone(body))
    // Whoever has jogged off the picture is forgotten.
    for (const squad of jogsOff) if (!world.through.includes(squad)) for (const { id } of squad.men) looks.delete(id)
    jogsOff = [...world.through]
    debris.step(dt)
    hitDebris.step(dt)
    guns.step(dt)
    casings.step(dt)
    bullets.step(dt)
    noticeGrenades(world)
    grenades.step(world, ({ thrower }) => handOf(thrower.unit, placeOf(thrower, world), livingPose(thrower, lookOf(thrower))), dt)
    const events = takeEvents(world)
    for (const event of events) show(event, events, world)
    teams.step(world, {
      placeOf: (man) => placeOf(man, world),
      walkingOf: (man, stoops) => walkingOf(man, lookOf(man), world, stoops),
      laneTurnOf: (man) => lookOf(man).laneAim * laneAim.angle,
      duckingOf,
    }, dt)
  }

  /** Drops his empty magazine at the moment he lets go of it. */
  function followReload(soldier: Soldier, look: Look, world: World): void {
    const letsGo = soldier.unit.weapon.reloadLook?.drops?.from ?? Infinity
    if ((soldier.reload ?? 0) > letsGo && (look.reload ?? 0) <= letsGo) dropMagazine(casings, soldier.unit, placeOf(soldier, world), livingPose(soldier, look))
    look.reload = soldier.reload
  }

  const duckingOf = (man: Soldier): Ducking => lookOf(man).ducking

  /** How he is drawn now, wherever his body is if he works a heavy weapon. */
  function shownPose(soldier: Soldier, look: Look): Pose {
    const pose = livingPose(soldier, look)
    if (!isDrawnInTeam(soldier)) return pose
    const body = teams.bodyOf(soldier, look.ducking)
    // They show less of a hit, and their hips and feet stay.
    const struck = struckNow(look.wounds, pose.kneel, { age: 0, strength: 1, tips: flinchOf(soldier), hips: false })
    return { ...pose, struck, limbs: body?.limbs, low: teams.lowOf(soldier, look.ducking) }
  }

  function show(event: GameEvent, events: readonly GameEvent[], world: World): void {
    const { soldier } = event
    if (event.type === 'left') return
    // Whoever threw it can be long dead, so he gets no look.
    if (event.type === 'blast') {
      goOff(event.grenade, world)
      return
    }
    const look = lookOf(soldier)
    if (event.type === 'shot') {
      look.inBurst = look.sinceShot < bulletLook.burstGap ? look.inBurst + 1 : 0
      look.sinceShot = 0
      const place = placeOf(soldier, world)
      if (isDrawnInTeam(soldier)) fly(event, events, look, teams.shoot(soldier, place), world)
      else {
        const pose = livingPose(soldier, look)
        throwCasing(casings, soldier.unit, place, pose)
        fly(event, events, look, muzzleOf(soldier.unit, place, pose), world)
      }
    }
    if (event.type === 'hit') {
      // The death decides where the killing round lands. A round into a man who is already falling changes nothing.
      if (!event.fatal && soldier.health > 0) strike(soldier, look, world, takeRound(soldier, look))
    }
    if (event.type === 'died') {
      if (event.blast) blowAway(soldier, look, world, event.blast, events)
      else die(soldier, look, world, event.headshot)
    }
  }

  /** A blast, and whoever it shakes. */
  function goOff(grenade: Grenade, world: World): void {
    grenades.goOff(world, grenade)
    const { lane, direction, def } = grenade
    for (const man of world.soldiers) {
      if (man.lane !== lane || man.direction === direction || man.shaken !== def.shaken) continue
      const look = lookOf(man)
      look.dazed = { age: 0, lasts: def.shaken }
      // With another one at his feet he has already dropped his weapon.
      if (!seesGrenade(world, man)) Object.assign(look, { noticed: undefined, unarmed: undefined })
    }
  }

  /** The man a grenade has landed next to drops his weapon and throws himself back. */
  function noticeGrenades(world: World): void {
    for (const { seenBy: man, time, flight } of world.grenades) {
      if (!man || man.health <= 0 || isDrawnInTeam(man)) continue
      const look = lookOf(man)
      const place = placeOf(man, world)
      if (!look.unarmed && time - flight >= blownLook.drops) {
        dropGunOf(man.unit, place, livingPose(man, look), { vx: blownLook.lets.ahead * place.direction, vy: -blownLook.lets.up, spin: 0 }, guns)
        look.unarmed = true
      }
      look.noticed = time - flight
    }
  }

  /** A blast kills him: the closest man goes out of his boots, the next one onto the bags and the others away from it, each a different way. */
  function blowAway(soldier: Soldier, look: Look, world: World, blast: Grenade, events: readonly GameEvent[]): void {
    const away = ({ x, across }: Soldier) => Math.hypot(x - blast.to.x, across - blast.to.across)
    const dead = events.flatMap((event) => (event.type === 'died' && event.blast === blast ? [event.soldier] : [])).sort((a, b) => away(a) - away(b))
    const inTeam = isDrawnInTeam(soldier)
    const nth = dead.indexOf(soldier)
    const { boots, draped, tossed, pieces } = blownLook
    const kindOf = (man: Soldier, place: number): Blown => (place === 0 ? 'boots' : place === 1 && man.inLine && !isDrawnInTeam(man) ? 'draped' : 'tossed')
    const kind = kindOf(soldier, nth)
    const thrown = dead.filter((man, place) => kindOf(man, place) === 'tossed')
    const toss = kind === 'tossed' ? tossesFor(thrown.map((man) => ({
      ahead: (man.x - blast.to.x) * man.direction, across: man.across - blast.to.across, from: man.across,
      hasRoom: roomToWall(world, man) > tossed.far * 2,
    })))[thrown.indexOf(soldier)] : undefined
    const way = toss && toss.ahead > 0 ? 1 : -1
    const unit = unitOf(soldier)
    const { parts, height } = unit.figure
    const place = placeOf(soldier, world)
    const scale = unit.height / height
    const before = shownPose(soldier, look)
    const missing = look.wounds.missing
    const lost = nearestBlocks(unit.figure, 'torso', missing, blownLook.from.x, blownLook.from.y, { boots, draped, tossed }[kind].blocks)
    const colorOf = (part: PartKind) => parts.find((one) => one.kind === part)?.color ?? ''
    const fly = (w: number, h: number, color: string, x: number, y: number, ahead: number, up: number, spin: number) =>
      debris.add({ x: place.x + x * scale * place.direction, y: place.groundY + y * scale, groundY: place.groundY, scale, w, h, color, vx: ahead * place.direction, vy: -up, spin: spin * place.direction, hot: pieces.hot })
    lost.forEach(({ id, x, y, w, h }, n) => {
      missing.add(id)
      const [least, more] = kind === 'boots' ? pieces.boots : pieces.others
      const speed = (kind === 'boots' && n % 3 === 0 ? pieces.ahead : way) * (least + Math.random() * more)
      fly(w, h, n % 3 ? colorOf('body') : colorOf('vest'), x + w / 2, y + h / 2, speed, pieces.up[0] + Math.random() * pieces.up[1], n % 2 ? pieces.spin : -pieces.spin)
    })
    if (kind === 'boots') {
      for (const { part, w, h, x, y, ahead, up, spin } of boots.loses) fly(w, h, colorOf(part), x, y, ahead, up, spin)
      // The weapon he has dropped is flung up again.
      if (look.unarmed) guns.fling(place.x, place.groundY, boots.gun.high, { vx: boots.gun.ahead * place.direction, vy: -boots.gun.up, spin: boots.gun.spin * place.direction })
    }
    looks.delete(soldier.id)
    const forward = Math.max(0, roomToWall(world, soldier) - draped.behind) / scale
    fallen.push({
      look, shows: { strength: 0, tips: 0, hips: false },
      body: {
        soldier, death: blastDeaths[kind !== 'tossed' ? kind : way > 0 ? 'forward' : 'back'], place, pose: before, missing, age: 0, shots: 0,
        droppedWeapon: inTeam || look.unarmed === true, lostHelmet: look.wounds.bare, landed: false,
        blownFrom: { kind, from: limbsOf(unit, before), forward, toss },
      },
    })
  }

  /** A bullet on its way, and whoever it lands close to flinches. */
  function fly(shot: Extract<GameEvent, { type: 'shot' }>, events: readonly GameEvent[], { inBurst }: Look, from: Spot | undefined, world: World): void {
    const { soldier, target, hit } = shot
    const { bullet, magazine } = soldier.unit.weapon
    if (!bullet || !from) return
    const struck = lookOf(target)
    const round = hit ? roundFor(shot, events, struck, bullet.force) : undefined
    // The round that kills him counts, whoever else hits him in the same moment.
    if (struck.round?.force !== 'kill') struck.round = round
    const to = landingAt(world, soldier, target, hit, inBurst, round && heightOf(target, struck, round.zone))
    if (hit) to.x -= struck.back * target.direction
    // This round is already gone from his magazine.
    bullets.add(bullet, from, to, magazine - soldier.rounds - 1)
    for (const man of world.soldiers) {
      if (man.lane === target.lane && man.direction === target.direction) jolt(lookOf(man).ducking, Math.abs(man.x - to.x))
    }
  }

  function die(soldier: Soldier, look: Look, world: World, headshot: boolean): void {
    const { x, groundY: y } = placeOf(soldier, world)
    const climbs = look.climb > 0
    const inTeam = isDrawnInTeam(soldier)
    const unit = unitOf(soldier)
    const body = inTeam ? teams.bodyOf(soldier, look.ducking) : undefined
    const death = body?.lies ? proneDeath : chooseDeath(
      {
        headshot, x, y, climbs,
        onFeet: soldier.kneel === 0 && !climbs,
        room: roomToWall(world, soldier),
        jogs: soldier.jogs && soldier.speed >= soldier.unit.walkSpeed,
        behindWall: soldier.kneel === 1 && soldier.inLine && soldier.squad.wall !== undefined,
        // The weapon of a team is not his to lean on, to drop or to fire on his way down.
        armed: !inTeam,
        loaded: !inTeam && soldier.rounds > 0 && soldier.reload === undefined,
      },
      fallen.map(({ body }) => ({ death: body.death, x: body.place.x, y: body.place.groundY, age: body.age })),
    )
    // He can let go of it in the very step he is killed.
    followReload(soldier, look, world)
    // A bullet ends whatever a grenade had him doing: he falls as anyone else does.
    Object.assign(look, { dazed: undefined, noticed: undefined, throwing: undefined })
    // Some falls start from exactly how he was, still jolted by earlier hits.
    const before = livingPose(soldier, look)
    if (death.headBlocks) for (const block of nearestBlocks(unit.figure, 'head', look.wounds.missing, hitEntry.ahead, FACE, death.headBlocks)) look.wounds.missing.add(block.id)
    const { zone } = takeRound(soldier, look)
    strike(soldier, look, world, { zone: death.headBlocks ? 'head' : deadly(zone), force: 'kill' })
    const place = placeOf(soldier, world)
    looks.delete(soldier.id)
    const shows = fallingLook(soldier, death, inTeam)
    const empty = looseEmpty(unit, place, livingPose(soldier, look))
    if (empty) debris.add({ ...empty, groundY: place.groundY, scale: soldier.unit.height / soldier.unit.figure.height })
    const dead: Fallen = {
      soldier, death, place, pose: { ...before, struck: struckNow(look.wounds, before.kneel, { ...shows, age: 0 }), low: inTeam ? { ...teams.lowOf(soldier, look.ducking), gun: 0 } : lowOf(soldier, look) }, missing: look.wounds.missing,
      age: 0, shots: 0, droppedWeapon: inTeam || look.unarmed === true, lostHelmet: look.wounds.bare, landed: false,
    }
    if (death.slide) {
      const speed = (soldier.speed * soldier.unit.figure.height) / soldier.unit.height
      dead.slideFrom = { limbs: limbsOf(unit, { ...before, low: dead.pose.low }), speed, nearLeads: nearLeads(look.phase) }
    }
    if (death.wallFall) dead.wallFrom = wallStartOf(unit, { ...before, low: dead.pose.low, limbs: body?.limbs })
    if (death.limp) dead.limpFrom = body?.limbs
    fallen.push({ body: dead, look, shows })
  }

  /** A round goes into him: he answers it, and pieces of him fly out of his back. */
  function strike(soldier: Soldier, look: Look, world: World, { zone, force }: Round): void {
    const unit = unitOf(soldier)
    const { parts, height } = unit.figure
    const place = placeOf(soldier, world)
    const pose = shownPose(soldier, look)
    const body = parts.find(({ kind }) => kind === 'body')!
    const helmet = parts.find(({ kind }) => kind === 'helmet')!
    const colorOf = (kind: PartKind) => parts.find((part) => part.kind === kind)?.color
    const scale = unit.height / height
    // From before it jolts him.
    const spot = locate(unit, place, pose, body, 0, hitZones[zone].y)
    const hat = locate(unit, place, pose, helmet, helmet.x + helmet.w / 2, helmet.y + helmet.h / 2)
    hitDebris.add({
      force, onHead: zone === 'head', ...place, scale, at: { x: ((spot.x - place.x) * place.direction) / scale, y: (spot.y - place.groundY) / scale },
      colors: { cloth: body.color, gear: colorOf('vest') ?? helmet.color, skin: colorOf('head') ?? body.color },
    })
    if (!wound(look.wounds, unit.figure, zone, force, soldier.inLine)) return
    const { back, up, spin } = hitMotion.helmet
    debris.add({ ...hat, groundY: place.groundY, scale, vx: -back * place.direction, vy: -up, spin: -spin * place.direction, w: helmet.w, h: helmet.h, color: helmet.color })
  }

  /** Where a round that hits lands, and how hard. What happens to him in this step is already known. */
  function roundFor(shot: Extract<GameEvent, { type: 'shot' }>, events: readonly GameEvent[], look: Look, force: HitForce): Round {
    const { target } = shot
    const zone = placeOfHit(postureOf(target, look))
    const next = events[events.indexOf(shot) + 1]
    if (next?.type !== 'hit' || !next.fatal) return { zone, force }
    const died = events.find((event) => event.type === 'died' && event.soldier === target)
    const onHead = isLying(target) || (died?.type === 'died' && died.headshot)
    return { zone: onHead ? 'head' : deadly(zone), force: 'kill' }
  }

  const postureOf = (man: Soldier, look: Look) => (isLying(man) ? 'lying' : man.kneel > 0 || man.inLine || look.climb > 0 ? 'low' : 'standing')

  /** The round that just reached him. */
  function takeRound(man: Soldier, look: Look): Round {
    const round = look.round ?? { zone: placeOfHit(postureOf(man, look)), force: 'single' }
    look.round = undefined
    return round
  }

  /** How high above his feet that is on the screen. */
  function heightOf(man: Soldier, look: Look, zone: HitZone): number {
    const unit = unitOf(man)
    const body = unit.figure.parts.find(({ kind }) => kind === 'body')!
    return -locate(unit, { x: 0, groundY: 0, direction: 1 }, shownPose(man, look), body, 0, hitZones[zone].y).y
  }

  function draw(ctx: CanvasRenderingContext2D, world: World): void {
    const men = everyone(world).filter((soldier) => !isDrawnInTeam(soldier)).map((soldier) => {
      const place = placeOf(soldier, world)
      const look = lookOf(soldier)
      return { y: place.groundY, draw: () => drawFigure(ctx, soldier.unit, place, livingPose(soldier, look), look.wounds.missing) }
    })
    // Everything goes in one order, from the top of the screen to the bottom, so whatever is nearer is in front.
    const layers = [
      ...fallen.map(({ body }) => ({ y: placeNow(body).groundY + (body.blownFrom?.kind === 'draped' ? blownLook.draped.over : 0), draw: () => drawFallen(ctx, body) })),
      ...men,
      ...teams.layers(world, (man) => placeOf(man, world), (man) => {
        const { wounds } = lookOf(man)
        return { figure: unitOf(man).figure, missing: wounds.missing, struck: struckNow(wounds, man.kneel), bare: wounds.bare }
      }, duckingOf),
      ...world.map.lanes.flatMap((_, lane) => wallPieces(world.map, lane).map((piece) => {
        const jump = grenades.jumpAt(lane, piece.wall, piece.y)
        if (jump === 0) return piece
        return {
          y: piece.y,
          draw: () => {
            ctx.save()
            ctx.translate(0, -jump)
            piece.draw(ctx)
            ctx.restore()
          },
        }
      })),
      ...grenades.layers(world),
      ...hitDebris.layers(),
      ...debris.layers(),
      ...guns.layers((x, groundY, reach) => hitDebris.lowestNear(x, debris.lowestNear(x, groundY, reach), reach)),
      ...casings.layers(),
      ...bullets.layers(),
    ]
    for (const { draw } of layers.sort((a, b) => a.y - b.y)) draw(ctx)
    bullets.draw(ctx)
  }

  /** The dead who still show, and how a living man is drawn now, for tests. */
  const bodies = (): readonly Fallen[] => fallen.map(({ body }) => body)

  const poseOf = (soldier: Soldier): Pose => livingPose(soldier, lookOf(soldier))

  return { step, draw, shake: grenades.shake, grenades, bodies, bodyPose: fallingPose, poseOf, looks: () => looks.size, droppedGuns: () => guns.all().length, casings: () => casings.all().length, teams, bullets, duckingOf }
}

/** All living men who show: those in the battle, and those who have broken through and jog off the map. */
const everyone = ({ soldiers, through }: World): Soldier[] => [...soldiers, ...through.flatMap(({ men }) => men)]

/** The middle of his face, in figure units. */
const FACE = -124

/** A round that kills lands on the head only if the way he dies says so. */
const deadly = (zone: HitZone): HitZone => (zone === 'head' ? 'chest' : zone)

/** How much of a hit a man of a gun team shows, compared with others. */
const flinchOf = ({ unit }: Soldier): number => unit.weapon.team?.look?.flinch ?? 1

/** How a man shows his hits as he falls. Falls that start from exactly how he was have the earlier ones in them already. */
function fallingLook(soldier: Soldier, death: Death, inTeam: boolean): Omit<FallingLook, 'age'> {
  const isIn = !inTeam && (death.slide !== undefined || death.wallFall !== undefined)
  return { strength: death.jolt, tips: inTeam ? flinchOf(soldier) : isIn ? 0 : 1, hips: !inTeam && !isIn }
}

const isLying = ({ prone }: Soldier): boolean => prone > 0.5

/** How far it is to the middle of the next wall ahead of a man, whoever holds it. The walls lean. */
function roomToWall({ walls, map }: World, { lane, x, across, direction }: Soldier, only?: Wall): number {
  const ahead = walls.filter((wall) => wall.lane === lane && (!only || wall === only)).map((wall) => (wall.x - across * map.cover.slant - x) * direction)
  return Math.min(...ahead.filter((room) => room > 0))
}

/** A different point in the walk for each man of a squad, so they never march in time. */
const startingPhase = ({ rank }: Soldier): number => rank * 0.38 + Math.random() * 0.15

/** How far he is in a throw. If he keeps the grenade after all, his arm goes back the way it came. */
function throwingNow(man: Soldier, { throwing }: Look, dt: number): number | undefined {
  const { squad, unit } = man
  if (squad.throwing?.man === man) return squad.throwing.time
  if (!unit.grenade || throwing === undefined || throwing >= unit.grenade.release) return undefined
  const left = throwing - dt * unit.grenade.putsBack
  return left > 0 ? left : undefined
}

/** Which way his target's lane is drawn from his own. -1 above, 0 the same, 1 below. */
const laneSide = ({ lane, target }: Soldier): number => (target ? Math.sign(target.lane - lane) : 0)

/** Moves a value toward a goal by at most one step. */
const toward = (value: number, goal: number, step: number): number =>
  value + Math.min(step, Math.max(-step, goal - value))

/** Goes low while his squad waits behind a friend's wall with nobody to fight. */
function crouch(look: Look, soldier: Soldier, dt: number): void {
  const { squad, state, rank } = soldier
  const waits = squad.settled && !squad.wall && !squad.halted && state === 'standing'
  look.waiting = waits ? look.waiting + dt : 0
  // Never at once, even if he sets off in the middle of it.
  look.peek = toward(look.peek, peekOf(look, soldier), dt / crouching.upTime)
  look.wide = waits && look.waiting > rank * crouching.apart
  if (!waits) look.crouch = toward(look.crouch, 0, dt / crouching.upTime)
  else if (look.wide) look.crouch = toward(look.crouch, 1, dt / crouching.downTime)
}

/** Whether his feet should be side by side. While he brakes, the stop puts them there. */
const isStanding = ({ still, braking }: Look): boolean => still > footwork.stillAfter && !braking

/**
 * Follows a stop from a jog, in which his feet come down where he will stand. If he moves on after all, he gets
 * back into his stride from however far the stop had come. Returns whether he started or gave up a stop just now.
 */
function stop(look: Look, soldier: Soldier, world: World, forward: number, dt: number): boolean {
  const { unit } = soldier
  const scale = unit.figure.height / unit.height
  const { speed, left } = look.goesOn ?? { speed: soldier.speed, left: brakeRoom(world, soldier) }
  const stops = look.goesOn ? left <= fullStop(world, soldier) : soldier.stopping && speed > 0
  const { braking } = look
  if (!braking) {
    if (stops) look.braking = { go: 1, left: left * scale, nearFirst: look.phase - Math.floor(look.phase) >= 0.5, stops }
    return stops
  }
  // Once he stands, the stop plays out.
  const wasStopping = braking.stops
  braking.stops = stops || (wasStopping && speed === 0)
  braking.left = stops ? left * scale : Math.max(0, braking.left - forward * scale)
  const goal = braking.stops ? Math.min(1, speed / jogOf(soldier)) : 1
  braking.go = toward(braking.go, goal, (dt / world.rules.brakeTime) * stopping.catchUp)
  if (braking.go === 0) {
    look.settled = 1
    look.still = Infinity
    look.jog = 0
  }
  if (braking.go === 0 || (braking.go === 1 && !braking.stops)) look.braking = undefined
  return wasStopping !== braking.stops || !look.braking
}

/** Moves his feet, and keeps them where they are while they are on the ground. */
function plant(look: Look, soldier: Soldier, gait: Gait, changed: boolean, dt: number): void {
  const { unit, direction } = soldier
  const x = soldier.x - look.back * direction
  const still = isStanding(look)
  const wanted = settleFeet(feetAt(look.phase, gait, look.braking, look.ahead), still ? 1 : 0)
  if (look.wide) Object.assign(wanted, { near: { ...wanted.near, x: wanted.near.x + crouching.spread }, far: { ...wanted.far, x: wanted.far.x - crouching.spread } })
  const along = (x * direction * unit.figure.height) / unit.height
  if (look.feet) stepFeet(look.feet, { along, ...wanted, changed, still, lifted: look.up > footwork.lifted }, dt)
  else look.feet = createFeet(along, wanted.near, wanted.far)
}

function climb(look: Look, soldier: Soldier, world: World): void {
  const spot = climbing(world, soldier)
  const { hand, sinkIn, upBy } = climbLook
  look.climb = spot ? ease(spot.height, 0, 1) * ease(soldier.pace, 0, upBy) : 0
  const scale = soldier.unit.figure.height / soldier.unit.height
  const { height } = world.map.cover
  look.up = (height - sinkIn) * scale * look.climb
  if (!spot) return
  // The wall stays where it is while he is lifted.
  look.hold = { x: (hand.past - spot.past) * scale, y: look.up - (height + hand.above) * scale }
}

/** 0 most of the time, and up to 1 while a waiting man looks up. Each man has his own moment. */
function peekOf({ waiting }: Look, { id }: Soldier): number {
  const { after, every, time } = crouching.peek
  const at = (waiting + ((id * 0.618) % 1) * every) % every
  return waiting > after && at < time ? Math.sin((at / time) * Math.PI) ** 2 : 0
}

function age(look: Look, dt: number): void {
  look.sinceShot += dt
  stepWounds(look.wounds, dt)
}

const standsAt = (soldier: Soldier, world: World): Place => ({
  x: soldier.x,
  groundY: world.map.lanes[soldier.lane].groundY + soldier.across,
  direction: soldier.direction,
})

/** How low he keeps under heavy fire, on his own legs. Crouched behind friends or up on a wall he already is as low as he can. */
function lowOf({ kneel, unit }: Soldier, look: Look): Lowering {
  const low = manLowering(look.ducking, ease(kneel, 0, 1), rushOf(look), unit.gaits.jog.lean)
  const left = onOwnFeet(look)
  return low === NOT_LOW || left === 1 ? low : mixLowering(NOT_LOW, low, left)
}

const onOwnFeet = ({ crouch, climb }: Look): number => (1 - ease(crouch, 0, 1)) * (1 - climb)

/** How much of a jog is in the way he moves now: 1 at full speed, and 0 standing or walking. */
const joggingShare = ({ settled, braking, jog }: Look): number => (1 - ease(settled, 0, 1)) * (braking ? ease(braking.go, 0, 1) : 1) * jog

/** How much he shows of ducking on the jog. */
const rushOf = (look: Look): number => (look.rush === 0 ? 0 : ease(look.rush, 0, 1) * Math.max(joggingShare(look), look.staysLow))

/** Ducks on his way under heavy fire, each man a little after another. He gets up to throw. */
function rush(look: Look, soldier: Soldier, dt: number): void {
  look.duckedFor = isDucked(soldier) ? look.duckedFor + dt : 0
  const down = look.duckedFor > duckedJog.late[soldier.id % duckedJog.late.length] && look.throwing === undefined
  look.rush = toward(look.rush, down ? 1 : 0, dt / duckedJog.time)
}

/** How far a man of a team goes while he brakes from his full jog. */
const fullStop = (world: World, { unit }: Soldier): number => (unit.jogSpeed * world.rules.brakeTime) / 2

/**
 * Has a helper who dropped back jog on when his gunner stops to set the weapon up, and brake for the spot where he gets down.
 * Keeps is how far behind his place that is. The rules already have him in his place, or on his last steps to it.
 */
function goOn(look: Look, soldier: Soldier, world: World, keeps: number, dt: number): void {
  const { x, direction, speed, stopping, unit } = soldier
  if (!look.goesOn && (look.back <= keeps || (speed > 0 && !stopping))) return
  const ahead = x * direction
  const left = ahead + brakeRoom(world, soldier) - keeps - look.lastX * direction
  // As fast as he can still stop from.
  const before = look.goesOn?.speed ?? speed
  const now = Math.min(unit.jogSpeed, before + (unit.jogSpeed / world.rules.brakeTime) * dt, unit.jogSpeed * Math.sqrt(Math.max(0, left) / fullStop(world, soldier)))
  const step = Math.min(left, now * dt)
  const isThere = left - step < 0.02
  look.back = isThere ? keeps : ahead - look.lastX * direction - step
  look.goesOn = isThere ? undefined : { speed: now, left: left - step }
}

/** The same for the men of a gun team. They stay low while they get down with their gun, and the helper drops back so the barrel stays clear of him. */
function rushInTeam(look: Look, soldier: Soldier, world: World, { phase, isFirst, late, dropsBack }: ReturnType<ReturnType<typeof createTeams>['phaseOf']>, dt: number): void {
  look.duckedFor = isDucked(soldier) ? look.duckedFor + dt : 0
  const { height, figure } = soldier.unit
  const scale = height / figure.height
  // Close to a wall he closes up again: part of the way if they stop there, and all of it if they climb over.
  const { squad } = soldier
  const isClose = roomToWall(world, soldier) < dropsBack.closes * scale
  const stopsThere = squad.wall !== undefined && Math.abs(roomToWall(world, soldier, squad.wall) - roomToWall(world, soldier)) < 1
  const to = !isClose ? dropsBack.to : stopsThere ? dropsBack.near : 0
  const by = Math.max(0, to * scale - (squad.men[0].x - soldier.x) * soldier.direction)
  const down = look.duckedFor > (isFirst ? 0 : late)
  const { gunner } = squad.crew!
  const setsUp = !isFirst && phase !== 'down' && gunner.prone + gunner.kneel === 0 ? setsUpAt(world, gunner) : undefined
  if (setsUp) look.setsUp = setsUp
  if (phase === 'settingUp' || setsUp) {
    look.staysLow = toward(Math.max(look.staysLow, joggingShare(look)), 1, dt / duckedJog.time)
    if (!isFirst) {
      if (look.setsUp) goOn(look, soldier, world, dropsBack.stops[look.setsUp] * scale, dt)
      return
    }
  } else if (phase === 'down') Object.assign(look, { rush: 0, staysLow: 0 })
  else {
    look.rush = toward(look.rush, down ? 1 : 0, dt / duckedJog.time)
    look.staysLow = toward(look.staysLow, 0, dt / duckedJog.time)
  }
  look.goesOn = look.setsUp = undefined
  // A helper who has become the gunner closes up. Else he keeps his distance while he gets down, and is in his place after that.
  if (!isFirst && phase === 'down') look.back = 0
  else if (isFirst || phase === 'onHisWay') {
    const goal = down && !isFirst && soldier.jogs && look.climb === 0 ? by : 0
    // He never walks backward for it.
    if (goal < look.back || soldier.speed > 0) look.back = toward(look.back, goal, dt * dropsBack.speed * scale)
  }
}

/** Where a gunner sets his weapon up, from the moment he brakes for it. */
function setsUpAt(world: World, man: Soldier): Where | undefined {
  const { squad, stopping, state, x, direction } = man
  if (state === 'fighting' && liesDown(world, man)) return 'open'
  if (kneelsAtWeapon(man)) return 'wall'
  const isBrakingThere = stopping && squad.wall !== undefined && isGunner(man) && Math.abs(slotFor(world, squad.wall, man) - x * direction - brakeRoom(world, man)) < 1
  return isBrakingThere ? 'wall' : undefined
}

/** How his legs carry him, for whoever is drawn with his team. Stoops is how much lower he bends. */
function walkingOf(soldier: Soldier, look: Look, world: World, stoops: Lowering = NOT_LOW): Walking {
  const { unit, stopping, speed } = soldier
  const { walk, jog } = unit.gaits
  // The team shows its flinches in its own way.
  const calm = livingPose(soldier, look)
  const low = { ...calm, struck: undefined, low: addLowering(calm.low, stoops) }
  const pose = { ...low, kneel: 0 }
  const body = jointsOf(limbsOf(unit, pose))
  const beat = 4 * Math.PI * (look.phase - mixGaits(walk, jog, look.jog).planted / 2)
  const steps = 1 - pose.stand
  const back = (look.back * unit.figure.height) / unit.height
  return {
    body, low: low.kneel > 0 ? jointsOf(limbsOf(unit, low)) : body, isInPlace: isInPlace(world, soldier), isStill: isStanding(look),
    moves: { bob: Math.cos(beat) * steps, sag: Math.cos(beat - 1) * steps, duck: rushOf(look) },
    along: (soldier.x * soldier.direction * unit.figure.height) / unit.height - back, back,
    setsUp: setsUpAt(world, soldier), stopsIn: stopping ? (speed / unit.jogSpeed) * world.rules.brakeTime : 0,
    left: stopping ? (brakeRoom(world, soldier) * unit.figure.height) / unit.height : 0,
  }
}

/** How he is now, with whatever a grenade does to him. */
function livingPose(soldier: Soldier, look: Look): Pose {
  const pose = calmPose(soldier, look)
  if (isDrawnInTeam(soldier)) return pose
  if (look.noticed !== undefined) return noticePose(soldier.unit, pose, look.noticed)
  return look.dazed ? dazedPose(soldier.unit, pose, look.dazed.age, look.dazed.lasts) : pose
}

function calmPose(soldier: Soldier, look: Look): Pose {
  const { peek } = look
  // A heavy weapon is never held up like a rifle.
  const inTeam = isDrawnInTeam(soldier)
  const raised = inTeam ? 0 : ease(soldier.raised, 0, 1)
  const rush = rushOf(look) * onOwnFeet(look)
  // On the jog it goes from his shoulder to his hip.
  const fromHip = soldier.unit.weapon.hold.fromHip ? joggingShare(look) : 0
  return {
    ...STANDING,
    phase: look.phase,
    jog: look.jog,
    braking: look.braking,
    feet: look.feet && { near: look.feet.near.shown, far: look.feet.far.shown },
    stand: ease(look.settled, 0, 1),
    aim: raised * (1 - fromHip),
    hip: raised * fromHip * (1 - rush),
    shotOfBurst: look.inBurst,
    rush,
    kneel: ease(soldier.kneel, 0, 1),
    // A team is lowered all together.
    low: inTeam ? mixLowering(NOT_LOW, duckedLowering(soldier.unit.gaits.jog.lean), rush) : lowOf(soldier, look),
    crouch: ease(look.crouch, 0, 1) * (1 - peek * crouching.peek.up),
    look: peek * crouching.peek.look,
    climb: look.climb,
    hold: look.hold,
    up: look.up,
    reload: inTeam ? undefined : soldier.reload,
    hideWeapon: inTeam || look.unarmed === true,
    throwing: look.throwing,
    laneAim: look.laneAim * laneAim.angle,
    sinceShot: look.sinceShot,
    struck: struckNow(look.wounds, ease(soldier.kneel, 0, 1)),
    hideHelmet: look.wounds.bare,
  }
}
