import { describe, expect, it } from 'vitest'
import { counters, finish, report } from '../src/sim/report'

function emptyRows() {
  return {
    random: counters(), greedy: counters(), alwaysCall: counters(),
    zeroSpam: counters(), bayesian: counters(),
  }
}

describe('Section 11 KPI classification', () => {
  it('treats both win caps as strict and the round, time and balance ranges as inclusive', () => {
    const rows = emptyRows()
    rows.zeroSpam.matches = 5_000
    rows.zeroSpam.playerWins = 1_750
    rows.alwaysCall.matches = 5_000
    rows.alwaysCall.playerWins = 1_000
    const evaluate = () => report(1,10_000,rows,{attempts:10_000,failures:0},[]).kpis
    expect(evaluate().zeroSpamWinRate.status).toBe('MISS')
    expect(evaluate().alwaysCallWinRate.status).toBe('MISS')
    rows.zeroSpam.playerWins--
    rows.alwaysCall.playerWins--
    for (const [rounds,minutes,exact,comeback] of [[4,8,10,12],[9,18,20,25]]) {
      for (const c of [rows.zeroSpam,rows.alwaysCall]) {
        c.rounds = rounds * c.matches
        c.seconds = minutes * 60 * c.matches
        c.exact = c.rounds * exact / 100
        c.playerReachedOne = 100
        c.playerComebacks = comeback
      }
      expect(Object.values(evaluate()).every(k => k.status === 'PASS')).toBe(true)
    }
  })

  it('counts each side reaching one stake once, including when both reach it', () => {
    const rows = emptyRows()
    finish(rows.random,{player:true,ai:true},'ai')
    finish(rows.greedy,{player:true,ai:false},'ai')
    finish(rows.greedy,{player:false,ai:false},'player')
    const out = report(1,3,rows,{attempts:0,failures:0},[])
    expect(out.aggregate.comebackRate).toBeCloseTo(1/3)
    expect(out.aggregate.playerComebackRate).toBe(0)
    expect(out.aggregate.aiComebackRate).toBe(1)
    expect(out.kpis.zeroSpamWinRate.status).toBe('UNMEASURED')
    expect(out.kpis.hiddenStateFailures.status).toBe('UNMEASURED')
    expect(out.kpis.softlocksOrErrors.status).not.toBe('PASS')
  })

  it('flags even one failed probe or stalled match', () => {
    const rows = emptyRows()
    rows.random.matches = 9_999
    const out = report(1,10_000,rows,{attempts:10_000,failures:1},[
      {strategy:'random',seed:81,reason:'Simulated timeout'}
    ])
    expect(out.kpis.hiddenStateFailures.status).toBe('MISS')
    expect(out.kpis.softlocksOrErrors.status).toBe('MISS')
  })
})
