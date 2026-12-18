import { describe, expect, it } from 'vitest'
import { chooseRelic, chooseReward, decide, Learner } from '../src/ai'
import { bargain, createMatch, draft, nextRound, observe, play, reward, rewards } from '../src/core/engine'
import { Rng } from '../src/core/rng'
import { other, POOL, type Mode } from '../src/core/types'

function* modes(): Generator<Mode> {
  for (const opponentId of ['gentleman','lady','old'] as const)
    for (const aiTier of ['low','standard','high'] as const)
      for (const gimmickEnabled of [true,false])
        for (const thresholdMultiplier of [0.8,1,1.25] as const)
          for (const fiveStakeMode of [true,false])
            yield {opponentId, aiTier, gimmickEnabled, thresholdMultiplier, fiveStakeMode}
}

function selfPlay(seed: number, mode: Mode) {
  const m = createMatch(seed, mode)
  const rng = new Rng(seed ^ 0xabcd)
  const learners = {player: new Learner(), ai: new Learner()}
  const stakes = mode.fiveStakeMode ? 5 : 4
  expect(m.mode).toEqual(mode)
  expect(m.round.threshold).toBe(2 * Math.round(5 * mode.thresholdMultiplier))
  const log: string[] = []
  for (let step = 0; step < 500; step++) {
    const { player, ai } = m.participants
    const { turn, hiddenUndealt, playedHistory, pinLocked, threshold } = m.round
    const pool = [...player.hand,...ai.hand,...hiddenUndealt,...playedHistory.map(p => p.weight)]
    if (pool.sort().join() !== POOL.join() || hiddenUndealt.length !== 2) throw new Error('Lost weight')
    for (const p of [player,ai]) {
      if (new Set([...p.collateralIntact,...p.collateralLost]).size !== stakes ||
          p.collateralIntact.length + p.collateralLost.length !== stakes) throw new Error('Invalid collateral')
      if (p.relics.length > p.slots || new Set(p.relics).size !== p.relics.length) throw new Error('Invalid relics')
    }
    if (pinLocked !== !m.result) throw new Error('Inconsistent lock state')
    log.push([m.round.index,threshold,m.phase,turn,m.drafting,playedHistory.length].join('/'))
    if (m.bargain) {
      expect(mode.opponentId).toBe('old')
      expect(mode.gimmickEnabled).toBe(true)
      bargain(m, rng.next() < 0.5)
    } else if (m.phase === 'turn') {
      const action = decide(observe(m,turn),rng,learners[turn].rates())
      log.push(JSON.stringify(action))
      play(m,action)
      if (!m.round.pinLocked) {
        for (const side of ['player','ai'] as const) learners[side].record(playedHistory,threshold,other(side))
      }
    } else if (m.phase === 'reward') {
      const options = rewards(m)
      const winner = m.result!.winner!
      if (mode.opponentId === 'old' && mode.gimmickEnabled && winner === 'ai') {
        expect(options.every(r => r.type === 'seize')).toBe(true)
      }
      const choice = chooseReward(options,observe(m,winner),rng)
      log.push(JSON.stringify(choice))
      reward(m,choice)
    } else if (m.phase === 'draft') {
      const pick = chooseRelic(m.draft,observe(m,m.drafting!),rng)
      log.push(JSON.stringify(pick))
      draft(m,pick.relic,pick.sacrifice)
    } else if (m.phase === 'between') {
      nextRound(m)
    } else if (m.phase === 'over') {
      expect(m.participants[m.result!.loser!].collateralIntact).toHaveLength(0)
      expect(m.participants[m.result!.winner!].collateralIntact).toContain('SELF')
      return {log, m}
    }
  }
  throw new Error('Failed to reach final stake in 500 transitions, seed ' + seed)
}

describe('complete matches', () => {
  it('replays decisions, exchanges and the terminal state deterministically', () => {
    const mode = {opponentId:'old', aiTier:'high', gimmickEnabled:true, thresholdMultiplier:1, fiveStakeMode:true} as const
    expect(selfPlay(42,mode)).toEqual(selfPlay(42,mode))
  })

  it('terminates across all 108 custom rule combinations', () => {
    let tested = 0
    for (const mode of modes()) {
      try {
        selfPlay(++tested,mode)
      } catch (cause) {
        throw new Error('Mode ' + JSON.stringify(mode) + ' at seed ' + tested, {cause})
      }
    }
    expect(tested).toBe(108)
  }, 20000)
})
