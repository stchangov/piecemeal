import { describe, expect, it } from 'vitest'
import { fallDeath, headshotDeath, kneeDeath, lastShotsDeath, leanDeath, rollingHelmetDeath, slideDeath, smallArmsDeaths, spinDeath, type Death } from '../data/deaths.ts'
import { chooseDeath, type Dying, type Earlier } from './deaths.ts'

const man: Dying = { headshot: false, x: 100, y: 300, onFeet: true, climbs: false, jogs: false, behindWall: false, room: Infinity, armed: true, loaded: true }
const rare: Death[] = [lastShotsDeath, leanDeath, rollingHelmetDeath]
const often: Death[] = [fallDeath, kneeDeath, spinDeath]

/** Every death he could get. */
const possible = (dying: Dying, earlier: Earlier[] = []) =>
  new Set(Array.from({ length: 400 }, (_, i) => chooseDeath(dying, earlier, () => i / 400)))

const died = (death: Death, more: Partial<Earlier> = {}): Earlier => ({ death, x: 500, y: 300, age: 0.5, ...more })

describe('choosing how a man dies', () => {
  it('can give every death when it is calm', () => {
    expect(possible(man)).toEqual(new Set([...often, ...rare]))
  })

  it('always gives a headshot its own death', () => {
    expect(possible({ ...man, headshot: true })).toEqual(new Set([headshotDeath]))
  })

  it('gives the rare ones only when few men are dying', () => {
    const { others, seconds } = smallArmsDeaths.few
    const many = Array.from({ length: others + 1 }, () => died(headshotDeath))
    expect(possible(man, many)).toEqual(new Set(often))
    expect(possible(man, many.slice(1))).toEqual(new Set([...often, ...rare]))
    expect(possible(man, many.map((one) => ({ ...one, age: seconds + 1 })))).toEqual(new Set([...often, ...rare]))
  })

  it('never gives a man the same death as the last one near him', () => {
    for (const death of [...often, ...rare]) {
      expect(possible(man, [died(death, { x: man.x + 20 })])).not.toContain(death)
      expect(possible(man, [died(death, { x: man.x + smallArmsDeaths.near + 1 })])).toContain(death)
    }
    // Only the latest one near him counts.
    expect(possible(man, [died(fallDeath, { x: 110 }), died(spinDeath, { x: 110 })])).toContain(fallDeath)
  })

  it('leaves out what does not suit him', () => {
    expect(possible({ ...man, loaded: false })).not.toContain(lastShotsDeath)
    expect(possible({ ...man, armed: false, loaded: false })).toEqual(new Set([...often, rollingHelmetDeath]))
    const covered = possible({ ...man, room: 40 })
    for (const death of [kneeDeath, leanDeath]) expect(covered).not.toContain(death)
    const climbing = possible({ ...man, onFeet: false, climbs: true })
    for (const death of [kneeDeath, leanDeath, lastShotsDeath, rollingHelmetDeath]) expect(climbing).not.toContain(death)
  })

  it('makes a man who jogs slide, even after one near him, unless a wall is in the way or it is a headshot', () => {
    const jogger = { ...man, jogs: true }
    expect(possible(jogger)).toEqual(new Set([slideDeath]))
    expect(possible(jogger, [died(slideDeath, { x: man.x + 14 })])).toEqual(new Set([slideDeath]))
    expect(possible({ ...jogger, headshot: true })).toEqual(new Set([headshotDeath]))
    expect(possible({ ...jogger, room: slideDeath.needsRoom! - 1 })).not.toContain(slideDeath)
    expect(possible(man)).not.toContain(slideDeath)
  })

  it('gives a man kneeling behind a wall one of the three made for that, never the same as the last man near him', () => {
    const kneeler = { ...man, onFeet: false, behindWall: true, room: 12 }
    const three = smallArmsDeaths.behindWall.map(({ death }) => death as Death)
    expect(possible(kneeler)).toEqual(new Set(three))
    for (const death of three) {
      expect(possible(man)).not.toContain(death)
      expect(possible(kneeler, [died(death, { x: man.x + 20 })])).toEqual(new Set(three.filter((one) => one !== death)))
    }
    expect(possible({ ...kneeler, headshot: true })).toEqual(new Set([headshotDeath]))
  })

  it('always finds one, even for a man climbing a wall next to one who just fell', () => {
    const climber = { ...man, onFeet: false, climbs: true, jogs: true, room: 40, loaded: false }
    for (const death of often) {
      const near = [died(death, { x: man.x }), died(headshotDeath), died(headshotDeath)]
      for (const choice of possible(climber, near)) expect(choice).toBeDefined()
    }
  })

  it('gives the often ones much more often than the rare ones', () => {
    const count = (list: Death[]) => Array.from({ length: 1000 }, (_, i) => chooseDeath(man, [], () => i / 1000)).filter((death) => list.includes(death)).length
    expect(count(often)).toBeGreaterThan(3 * count(rare))
  })
})
