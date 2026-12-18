import { describe, expect, it } from 'vitest'
import catalog from '../data/relics.json'
import { bargain, createMatch, draft, nextRound, observe, play, reward } from '../src/core/engine'
import { onRoundStart } from '../src/core/relics'
import { band, cueProbabilities, dustProbability } from '../src/core/scale'
import { POOL } from '../src/core/types'
import { adds, deal, finishDraft, lose } from './fixtures'

describe('sensory channels', () => {
  it('uses the prescribed band boundaries but gives exact and slight overload identical creaks', () => {
    expect([-2,0,5,6,8,9,10,11].map(x => band(x,10))).toEqual([0,0,0,1,1,2,2,3])
    expect(cueProbabilities(10,10)).toEqual(cueProbabilities(12,10))
    expect(dustProbability(10,10)).toBe(0)
    expect(dustProbability(12,10)).toBeGreaterThan(0)
    for (const sum of [0,4,8,10,12,14]) {
      expect(cueProbabilities(sum,10).reduce((a,b) => a+b)).toBeCloseTo(1)
    }
  })

  it('dampens sound by one tier and locks soft placement after loss of Control', () => {
    const m = deal(6,0,2)
    play(m,{type:'ADD', index:0, soft:true})
    expect(m.round.playedHistory[0].cue.drop).toBe('medium')
    adds(m,1)
    lose(m.participants.player,'CONTROL')
    expect(() => play(m,{type:'ADD', index:0, soft:true})).toThrow()
    adds(m,1)
    expect(m.round.playedHistory[2].cue.drop).toBe('clatter')
  })

  it('masks earlier evidence after Memory loss and compensates with a fourth draft option', () => {
    const m = createMatch(91,{fiveStakeMode:true})
    lose(m.participants.player,'MEMORY')
    adds(m,5)
    const view = observe(m,'player')
    const forgotten = view.plays.filter(p => p.cue.creak === null)
    expect([1,2]).toContain(forgotten.length)
    expect(forgotten.every(p => p.weight === undefined && p.effective === undefined)).toBe(true)
    expect(view.plays.at(-1)?.cue).toEqual(m.round.playedHistory.at(-1)?.cue)
    play(m,{type:'CALL'})
    reward(m,{type:'seize',stake:'HEARING'})
    if (m.drafting === 'ai') draft(m,m.draft[0])
    expect(m.drafting).toBe('player')
    expect(new Set(m.draft).size).toBe(4)
  })
})

describe('starter relics', () => {
  it('Silent Hand consumes its charge even against a deaf rival', () => {
    const m = deal(6,2,4)
    m.participants.player.relics.push('REL_01')
    lose(m.participants.ai,'HEARING')
    play(m,{type:'ADD', index:0, active:'REL_01'})
    expect(m.round.playedHistory[0].cue.drop).toBeNull()
    adds(m,1)
    expect(() => play(m,{type:'ADD', index:0, active:'REL_01'})).toThrow()
    expect(m.round.playedHistory).toHaveLength(2)
    expect(m.participants.player.hand).toHaveLength(3)
  })

  it('Hollow Core permits a negative revealed sum and changes only the first zero', () => {
    const m = deal(0,2,0)
    m.participants.player.relics.push('REL_02')
    adds(m,1)
    play(m,{type:'CALL'})
    expect(m.result).toMatchObject({sum:-2, loser:'ai', overload:false})
    const second = deal(0,2,0)
    second.participants.player.relics.push('REL_02')
    adds(second,3)
    expect(second.round.playedHistory.map(p => p.effective)).toEqual([-2,2,0])
  })

  it('Brass Whisper ignores sensory loss once, then expires', () => {
    const m = deal(6,6,2)
    lose(m.participants.ai,'SIGHT','HEARING')
    m.participants.ai.relics.push('REL_03')
    adds(m,1)
    expect(observe(m,'ai').self.whisper).toBe(1)
    adds(m,2)
    expect(observe(m,'ai').self.whisper).toBeUndefined()
  })

  it('Dust Veil hides tremor and dust but leaves the real load unchanged', () => {
    const m = deal(6,6)
    m.participants.ai.relics.push('REL_04')
    adds(m,1)
    play(m,{type:'ADD', index:0, active:'REL_04'})
    expect(observe(m,'player').plays[1].cue).toMatchObject({dust:false, tremor:0, drop:'heavy'})
    play(m,{type:'CALL'})
    expect(m.result).toMatchObject({sum:12, overload:true, loser:'ai'})
  })

  it('Balanced Tithe pays an extra draft to the exact winner', () => {
    const m = deal(4,6)
    m.participants.ai.relics.push('REL_05')
    adds(m,2)
    play(m,{type:'CALL'})
    reward(m,{type:'seize',stake:'CONTROL'})
    expect(finishDraft(m).sort()).toEqual(['ai','ai','player'])
  })

  it('False Echo requires a light weight, imitates a heavy one, and preserves the load', () => {
    const m = deal(4,6,2)
    m.participants.player.relics.push('REL_06')
    expect(() => play(m,{type:'ADD', index:0, active:'REL_06'})).toThrow()
    play(m,{type:'ADD', index:1, active:'REL_06'})
    expect(m.round.playedHistory[0]).toMatchObject({weight:2,effective:2,fakeEcho:true, cue:{drop:'heavy'}})
  })

  it('Double-Edged Pin raises the threshold and charges its holder for a false call', () => {
    const m = deal(6,6)
    const p = m.participants.player
    p.relics.push('REL_07','REL_02','REL_03','REL_04')
    onRoundStart(m)
    expect(m.round.threshold).toBe(12)
    adds(m,2)
    play(m,{type:'CALL'})
    expect(m.result).toMatchObject({exact:true,loser:'player'})
    expect(p.slots).toBe(3)
    expect(p.relics).toHaveLength(3)
  })

  it('Underdog’s Lever masks more cues as its owner loses senses', () => {
    const masked = [0,0,0,0]
    for (let n = 0; n <= 3; n++) {
      for (let seed = 0; seed < 256; seed++) {
        const m = createMatch(seed)
        const p = m.participants.player
        p.relics.push('REL_08')
        lose(p,...p.collateralIntact.slice(0,n))
        adds(m,1)
        if (observe(m,'ai').plays[0].cue.creak === null) masked[n]++
      }
    }
    expect(masked[0]).toBe(0)
    for (let n = 1; n <= 3; n++) expect(masked[n]).toBeGreaterThan(masked[n-1])
  })

  it('Borrowed Ledger follows the sealed tray after a once-per-match Pact swap', () => {
    const m = deal()
    const p = m.participants.player
    p.relics.push('REL_09','REL_10')
    onRoundStart(m)
    expect(observe(m,'player').self.exposed).toBe(6)
    expect(observe(m,'ai').self.exposed).toBeUndefined()
    play(m,{type:'SWAP'})
    expect(m.round.turn).toBe('player')
    expect(m.round.playedHistory).toHaveLength(0)
    expect(p.hand).toContain(6)
    expect(observe(m,'player').self.exposed).toBe(m.round.hiddenUndealt[0])
    expect([...p.hand,...m.participants.ai.hand,...m.round.hiddenUndealt].sort()).toEqual(POOL)
    onRoundStart(m)
    expect(() => play(m,{type:'SWAP'})).toThrow()
  })
})

describe('draft structure', () => {
  it('requires sacrifice at capacity, excludes owned relics, and grants a one-round adjustment', () => {
    const m = deal(0)
    const p = m.participants.player
    p.relics.push('REL_01','REL_02','REL_03','REL_04')
    adds(m,1)
    play(m,{type:'CALL'})
    reward(m,{type:'seize', stake:'SIGHT'})
    const offers = [...m.draft]
    expect(new Set(offers).size).toBe(3)
    expect(offers.every(r => !p.relics.includes(r))).toBe(true)
    expect(() => draft(m,offers[0])).toThrow()
    expect(() => draft(m,offers[0],'REL_10')).toThrow()
    expect(m.draft).toEqual(offers)
    draft(m,offers[0],'REL_01')
    expect(p.relics).toHaveLength(4)
    expect(p.relics).not.toContain('REL_01')
    expect(p.relics).toContain(offers[0])
    expect(m.nextThresholdBonus).toBe(2)
    finishDraft(m)
    nextRound(m)
    expect(m.nextThresholdBonus).toBe(0)
    expect(m.round.threshold).toBeGreaterThanOrEqual(12)
  })

  it('offers only rare relics for the old gentleman’s bargain and resumes without a redeal', () => {
    const m = createMatch(24,{opponentId:'old'})
    for (const stake of ['CONTROL','HEARING'] as const) {
      play(m,{type:'CALL'})
      reward(m,{type:'seize',stake})
      finishDraft(m)
      nextRound(m)
    }
    expect(m.bargain).toBe(true)
    const hand = [...m.participants.player.hand]
    expect(() => play(m,{type:'CALL'})).toThrow()
    bargain(m,true)
    expect(m.participants.player.collateralLost).toContain('SIGHT')
    expect(m.draft.length).toBeGreaterThan(0)
    expect(m.draft.every(r => catalog[r].rarity === 'Rare')).toBe(true)
    finishDraft(m)
    expect(m.phase).toBe('turn')
    expect(m.bargain).toBe(false)
    expect(m.round.index).toBe(3)
    expect(m.participants.player.hand).toEqual(hand)
  })
})
