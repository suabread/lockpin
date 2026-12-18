import { writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { chooseRelic, chooseReward, decide, infer, Learner } from '../ai'
import { bargain, createMatch, draft, nextRound, observe, play, reward, rewards } from '../core/engine'
import { Rng } from '../core/rng'
import { other, type Match, type Side, type Tendencies, type Weight } from '../core/types'
import { move, strategies, type Strategy } from './bots'
import { counters, finish, report, seconds, type Checks, type Counts, type Failure } from './report'

const sides = ['player', 'ai'] as const

/** Shadow only the inaccessible fields. No mutation of the live match, learner
 * or gameplay random streams. Even inconsistent hidden states must be inert. */
function probe(match: Match, rates: Tendencies, seed: number, checks: Checks) {
  const change = (w: Weight): Weight => ((w + 2) % 8) as Weight
  const { participants, round } = match
  const shadow: Match = {
    ...match,
    participants: { ...participants, player: { ...participants.player, hand: participants.player.hand.map(change) } },
    round: { ...round, hiddenUndealt: round.hiddenUndealt.map(change) },
  }
  function trace(state: Match) {
    const view = observe(state, 'ai')
    return JSON.stringify([view, infer(view), decide(view, new Rng(seed), rates)])
  }
  checks.attempts++
  if (trace(match) !== trace(shadow)) {
    checks.failures++
    checks.firstFailureSeed ??= match.matchSeed
  }
}

function simulate(seed: number, policy: Strategy, checks: Checks) {
  const m = createMatch(seed)
  const bots = {
    player: { rng: new Rng(seed ^ 0x95ef431a), learner: new Learner() },
    ai: { rng: new Rng(seed ^ 0x5ac939d3), learner: new Learner() },
  }
  const c = counters()
  const lastStand = { player: false, ai: false }
  let checked = false
  let transitions = 0
  while (m.phase !== 'over') {
    if (++transitions > 1_000) throw new Error('Softlock guard: 1000 transitions')
    switch (m.phase) {
      case 'turn': {
        if (m.bargain) { bargain(m, false); break }
        for (const side of sides) {
          if (m.participants[side].collateralIntact.length === 1) lastStand[side] = true
        }
        const { turn, playedHistory, threshold, index } = m.round
        const view = observe(m, turn)
        const { rng, learner } = bots[turn]
        const rates = learner.rates()
        if (!checked && turn === 'ai' && (index >= 4 || (index >= 2 && playedHistory.length > 0))) {
          probe(m, rates, rng.state, checks)
          checked = true
        }
        const action = move(turn === 'ai' ? 'bayesian' : policy, view, rng, rates)
        c.actions++
        c.seconds += turn === 'ai' ? seconds.aiDecision
          : view.self.collateralLost.includes('CONTROL') ? seconds.playerWithoutControl : seconds.playerDecision
        play(m, action)
        if (m.result) {
          c.seconds += seconds.vacuumAndReveal
          c.rounds++
          c.exact += Number(m.result.exact)
          c.autoRelease += Number(m.result.caller === null)
          c.suddenDeaths += Number(m.result.winner === null)
          if (m.result.winner) {
            const opener = playedHistory[0]?.actor ?? m.result.caller
            if (opener === m.result.winner) c.openerWins++
            else c.secondMoverWins++
          }
          for (const side of sides) bots[side].learner.record(playedHistory, threshold, other(side))
        }
        break
      }
      case 'reward': {
        const winner = m.result!.winner!
        const side: Side = m.mode.opponentId === 'old' && m.mode.gimmickEnabled ? 'player' : winner
        if (side === 'player') c.seconds += seconds.playerReward
        reward(m, chooseReward(rewards(m), observe(m, side), bots[side].rng))
        break
      }
      case 'draft': {
        const side = m.drafting!
        if (side === 'player') c.seconds += seconds.playerDraft
        const choice = chooseRelic(m.draft, observe(m, side), bots[side].rng)
        draft(m, choice.relic, choice.sacrifice)
        break
      }
      case 'between':
        c.seconds += seconds.nextDeal
        nextRound(m)
        break
    }
  }
  finish(c, lastStand, m.result!.winner!)
  return c
}

const { values } = parseArgs({
  options: {
    matches: { type: 'string', default: '10000' },
    seed: { type: 'string', default: '849201' },
    csv: { type: 'boolean', default: false },
  },
})
const count = Number(values.matches)
const seed = Number(values.seed)
if (!Number.isSafeInteger(count) || count < 1 || !Number.isInteger(seed) || seed < 0 || seed + count > 2 ** 32) {
  throw new Error('Use --matches N --seed S with N > 0 and an unsigned 32-bit seed range')
}
const rows = Object.fromEntries(strategies.map(s => [s, counters()])) as Record<Strategy, Counts>
const failures: Failure[] = []
const checks: Checks = { attempts: 0, failures: 0 }
for (let i = 0; i < count; i++) {
  const strategy = strategies[i % strategies.length]
  try {
    const match = simulate(seed + i, strategy, checks)
    for (const key of Object.keys(match) as (keyof Counts)[]) rows[strategy][key] += match[key]
  } catch (error) {
    failures.push({ strategy, seed: seed + i, reason: String(error) })
  }
}
const result = report(seed, count, rows, checks, failures)
writeFileSync('balance_report.json', JSON.stringify(result, null, 2) + '\n')
if (values.csv) {
  const lines = [['strategy', ...Object.keys(result.aggregate)].join(',')]
  for (const [policy, data] of Object.entries({ ...result.byStrategy, aggregate: result.aggregate })) {
    lines.push([policy, ...Object.values(data)].join(','))
  }
  writeFileSync('balance_report.csv', lines.join('\n') + '\n')
}
console.log(`Completed ${result.aggregate.matches}/${count} matches · ${checks.attempts} hidden-state pairs · seed ${seed}`)
console.table(result.kpis)
console.log('Full counts and assumptions in balance_report.json')
if (failures.length || checks.failures) {
  console.error(failures[0] ?? checks)
  process.exitCode = 1
}
