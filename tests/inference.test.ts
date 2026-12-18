import { describe, expect, it } from 'vitest'
import { decide, infer, Learner } from '../src/ai'
import { createMatch, observe, play } from '../src/core/engine'
import { Rng } from '../src/core/rng'
import { POOL, type Match, type Observation } from '../src/core/types'
import { adds, deal, lose } from './fixtures'

function blindRead(): Observation {
  const m = deal(0,2,6,4,0,2,2,4)
  lose(m.participants.ai,'SIGHT','HEARING')
  adds(m,4)
  return observe(m, 'ai')
}

describe('Bayesian inference', () => {
  it('counts multiplicities, samples without replacement and excludes exact balance', () => {
    // Own 2+4 on pan, 2+4 in hand leaves 0,0,2,4,6,6. Of 15 pairs,
    // 00, 02 (twice) and 04 (twice) do not overload a 10g threshold.
    const view = blindRead()
    expect(infer(view)).toBeCloseTo(10/15, 10)
    // A legitimately exposed 6 leaves ten equally likely pairs, five safe.
    view.self.relics.push('REL_09')
    view.self.exposed = 6
    expect(infer(view)).toBeCloseTo(5/10, 10)
  })

  it('respects a true-band clue despite loss of both senses', () => {
    const view = blindRead()
    view.self.relics.push('REL_03')
    view.self.whisper = 3
    expect(infer(view)).toBeCloseTo(1, 12)
    view.self.whisper = 2
    expect(infer(view)).toBe(0)
  })

  it('forgets the fourth-oldest round when learning about bluffing, echoes and zeroes', () => {
    const learner = new Learner()
    const recent = new Learner()
    const initial = deal(6,6,0)
    initial.participants.player.relics.push('REL_06')
    adds(initial,2)
    play(initial, {type: 'ADD', index: 0, active: 'REL_06'})
    play(initial, {type: 'CALL'})
    learner.record(initial.round.playedHistory, 10, 'player')
    const first = learner.rates()
    expect(first.bluff).toBeGreaterThan(0)
    expect(first.zero).toBeGreaterThan(0)
    expect(first.echo).toBeGreaterThan(0)
    for (let i = 0; i < 3; i++) {
      const m = deal(2)
      adds(m,1)
      play(m, {type:'CALL'})
      learner.record(m.round.playedHistory, 10, 'player')
      recent.record(m.round.playedHistory, 10, 'player')
    }
    expect(learner.rates()).toEqual(recent.rates())
    expect(learner.rates().zero).toBeLessThan(first.zero)
  })
})

function runAI(m: Match, seed: number) {
  const view = observe(m,'ai')
  const probability = infer(view)
  const action = decide(view, new Rng(seed))
  return {view, probability, action}
}

describe('hidden information boundary', () => {
  it('never dereferences rival hand, sealed tray, or private placement details', () => {
    const m = deal(0,6,2)
    m.participants.player.relics.push('REL_06')
    play(m, {type:'ADD', index:0, active:'REL_06'})
    adds(m,2)
    const expected = runAI(m, 12)
    function denyRead(target: object, field: string) {
      Object.defineProperty(target, field, {get() { throw new Error('Forbidden read of ' + field) }})
    }
    denyRead(m.participants.player,'hand')
    denyRead(m.participants.player,'exposed')
    denyRead(m.round,'hiddenUndealt')
    for (const p of m.round.playedHistory.filter(p => p.actor === 'player')) {
      for (const field of ['weight','effective','softPlaced','fakeEcho']) denyRead(p,field)
    }
    expect(runAI(m, 12)).toStrictEqual(expected)
    for (const p of expected.view.plays.filter(p => p.actor === 'player')) {
      expect(p.weight).toBeUndefined()
      expect(p.effective).toBeUndefined()
      expect(p).not.toHaveProperty('fakeEcho')
      expect(p).not.toHaveProperty('softPlaced')
    }
    expect(expected.view).not.toHaveProperty('hiddenUndealt')
    expect(expected.view).not.toHaveProperty('participants')
  })

  it('detaches observation objects from mutable engine state', () => {
    const m = deal(0,2,6)
    adds(m,3)
    const original = structuredClone(observe(m,'ai'))
    const copy = observe(m,'ai')
    copy.self.hand.pop()
    copy.mode.gimmickEnabled = !copy.mode.gimmickEnabled
    copy.rivalLost.push('CONTROL')
    copy.rivalRelics.push('REL_01')
    copy.plays[0].cue.drop = 'clatter'
    expect(observe(m,'ai')).toStrictEqual(original)
  })

  it('keeps the complete view, posterior and seeded decision invariant across 1,024 private mutations', () => {
    const rng = new Rng(0x5eed)
    for (let seed = 0; seed < 1024; seed++) {
      const m = createMatch(seed, {
        opponentId: rng.pick(['gentleman','lady','old'] as const),
        aiTier: rng.pick(['low','standard','high'] as const),
        thresholdMultiplier: rng.pick([0.8,1,1.25] as const),
        fiveStakeMode:true, gimmickEnabled: !!(seed & 1)
      })
      const {player, ai} = m.participants
      const senses = ['SIGHT','HEARING','CONTROL','MEMORY'] as const
      for (let i = 0; i < senses.length; i++) if (seed & (1 << i)) lose(ai, senses[i])
      if (seed % 3 === 0) player.relics.push('REL_02','REL_06')
      if (seed % 5 === 0) ai.relics.push('REL_03','REL_10')
      // Keep at least one weight in the rival hand so each mutation changes it.
      adds(m, 1 + 2 * (seed % 3))
      const originalState = m.rng.state
      const before = runAI(m, seed)
      const oldWeight = player.hand[0]
      player.hand = player.hand.map(() => rng.pick(POOL))
      player.hand[0] = rng.pick(POOL.filter(w => w !== oldWeight))
      const check = (label: string) => {
        const actual = runAI(m, seed)
        expect(actual, label + ' at seed ' + seed).toStrictEqual(before)
      }
      check('changed player hand')
      m.round.hiddenUndealt = [rng.pick(POOL), rng.pick(POOL)]
      check('changed sealed tray')
      expect(m.rng.state).toBe(originalState)
      expect(before.probability).toBeGreaterThanOrEqual(0)
      expect(before.probability).toBeLessThanOrEqual(1)
    }
  }, 20000)
})
