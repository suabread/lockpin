import { describe, expect, it } from 'vitest'
import { createMatch, nextRound, observe, play, reward, rewards } from '../src/core/engine'
import { POOL, type Match, type Weight } from '../src/core/types'
import { adds, deal, finishDraft, lose } from './fixtures'

describe('lock pin', () => {
  it('deals four each plus two sealed from the same reproducible multiset', () => {
    const a = createMatch(0)
    expect(a).toEqual(createMatch(0))
    const { player, ai } = a.participants
    expect([player.hand.length, ai.hand.length, a.round.hiddenUndealt.length]).toEqual([4,4,2])
    expect([...player.hand, ...ai.hand, ...a.round.hiddenUndealt].sort()).toEqual(POOL)
    expect(a.round.threshold).toBe(10)
    expect(a.round.pinLocked).toBe(true)
    expect(a.round.playedHistory).toEqual([])
  })

  it.each([
    { weights: [] as Weight[], sum: 0, loser: 'player', exact: false },
    { weights: [4] as Weight[], sum: 4, loser: 'ai', exact: false },
    { weights: [6, 4] as Weight[], sum: 10, loser: 'player', exact: true },
    { weights: [6, 6] as Weight[], sum: 12, loser: 'ai', exact: false },
    { weights: [6, 6, 0] as Weight[], sum: 12, loser: 'player', exact: false }
  ])('defers $weights until release, then charges $loser', ({ weights, sum, loser, exact }) => {
    const m = deal(...weights)
    adds(m, weights.length)
    expect(m.result).toBeNull()
    expect(m.round.pinLocked).toBe(true)
    const caller = m.round.turn
    play(m, {type: 'CALL'})
    expect(m.round.pinLocked).toBe(false)
    expect(m.phase).toBe('reward')
    expect(m.result).toEqual({sum, loser, exact, caller, winner: loser === 'ai' ? 'player' : 'ai', overload: sum > 10})
    expect(() => play(m, {type: 'CALL'})).toThrow()
  })

  it('automatically releases on the eighth weight and charges the last adder on overload', () => {
    const m = deal()
    adds(m, 7)
    expect(m.round.pinLocked).toBe(true)
    adds(m, 1)
    expect(m.result).toMatchObject({sum: 18, caller: null, loser: 'ai', overload: true})
    expect(m.phase).toBe('reward')
  })

  it('chains safe exhaustion without trading stakes, then breaks on overload', () => {
    const m = deal()
    m.round.threshold = 24
    for (const limit of [24,22,20,18]) {
      expect(m.round.threshold).toBe(limit)
      // A legal minimal deal with both 6g weights sealed.
      m.participants.player.hand = [0,2,2,4]
      m.participants.ai.hand = [0,2,4,4]
      m.round.hiddenUndealt = [6,6]
      adds(m, 8)
      expect(m.result).toMatchObject({sum:18, caller:null, loser:null, winner:null, exact:limit === 18})
      expect(m.phase).toBe('between')
      expect(m.draft).toHaveLength(0)
      nextRound(m)
      expect(m.round.sudden).toBe(true)
      expect(m.round.pinLocked).toBe(true)
      expect(m.round.playedHistory).toHaveLength(0)
      expect(m.participants.player.collateralLost).toEqual([])
      expect(m.participants.ai.collateralLost).toEqual([])
    }
    expect(m.round.threshold).toBe(16)
    adds(m, 8)
    expect(m.result?.overload).toBe(true)
    expect(m.phase).toBe('reward')
  })

  it('enforces the 6g Sudden Death floor even for an artificial all-zero deal', () => {
    // The starter pool cannot naturally exhaust at 6g. Exercise the guard independently.
    const m = deal()
    m.round.threshold = 6
    for (let i = 0; i < 3; i++) {
      m.participants.ai.hand = [0,0,0,0]
      m.participants.player.hand = [0,0,0,0]
      adds(m, 8)
      nextRound(m)
      expect(m.round.threshold).toBe(6)
      expect(m.round.sudden).toBe(true)
    }
  })
})

describe('collateral exchange', () => {
  function playerWins(m: Match) {
    adds(m, 1)
    play(m, {type: 'CALL'})
    expect(m.result?.winner).toBe('player')
  }

  it('keeps SELF locked behind the other senses and drafts for both sides', () => {
    const m = deal(4)
    playerWins(m)
    expect(rewards(m)).toHaveLength(3)
    expect(rewards(m).every(r => r.type === 'seize' && r.stake !== 'SELF')).toBe(true)
    expect(() => reward(m, {type: 'seize', stake:'SELF'})).toThrow()
    reward(m, {type: 'seize', stake:'SIGHT'})
    expect(m.participants.ai.collateralLost).toEqual(['SIGHT'])
    expect(m.draft).toHaveLength(3)
    expect(finishDraft(m).sort()).toEqual(['ai','player'])
    nextRound(m)
    expect(m.round.index).toBe(2)
    expect(m.phase).toBe('turn')
  })

  it('restores a lost sense when the winner chooses stabilization', () => {
    const m = deal(0)
    lose(m.participants.player, 'CONTROL')
    playerWins(m)
    expect(rewards(m)).toContainEqual({type:'bonus'})
    reward(m, {type:'restore', stake:'CONTROL'})
    expect(m.participants.player.collateralIntact).toContain('CONTROL')
    expect(m.participants.player.collateralLost).toEqual([])
    expect(m.participants.ai.collateralLost).toEqual([])
    expect(finishDraft(m).sort()).toEqual(['ai','player'])
  })

  it('trades an exact win for an extra draft', () => {
    const m = deal(6,4)
    adds(m,2)
    play(m, {type:'CALL'})
    expect(rewards(m)).toContainEqual({type:'bonus'})
    reward(m, {type:'bonus'})
    expect(finishDraft(m).sort()).toEqual(['ai','ai','player'])
    expect(m.participants.player.collateralLost).toEqual([])
  })

  it('ends on seizure of the last stake and permits no further actions', () => {
    const m = deal(2)
    lose(m.participants.ai, 'SIGHT','HEARING','CONTROL')
    playerWins(m)
    reward(m, {type:'seize', stake:'SELF'})
    expect(m.phase).toBe('over')
    expect(m.participants.ai.collateralIntact).toHaveLength(0)
    expect(() => nextRound(m)).toThrow()
    expect(() => play(m, {type:'CALL'})).toThrow()
  })

  it('filters sight and hearing independently for the observer', () => {
    const m = deal(6)
    adds(m,1)
    const p = m.participants.ai
    expect(observe(m,'ai').plays[0].cue.drop).toBe('heavy')
    lose(p,'SIGHT')
    expect(observe(m,'ai').plays[0].cue).toMatchObject({tremor:null, dust:false, drop:'heavy'})
    lose(p,'HEARING')
    expect(observe(m,'ai').plays[0].cue).toEqual({tremor:null, dust:false, creak:null, drop:null})
    expect(m.round.playedHistory[0].cue.drop).toBe('heavy')
  })
})
