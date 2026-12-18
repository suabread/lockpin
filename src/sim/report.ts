import { strategies, type Strategy } from './bots'
import { DEFAULT_MODE, type Side } from '../core/types'

/** Explicit planning assumptions, not timings measured from browser sessions. */
export const seconds = {
  playerDecision: 16,
  playerWithoutControl: 10,
  aiDecision: 1.2,
  vacuumAndReveal: 4,
  playerReward: 10,
  playerDraft: 25,
  nextDeal: 2,
}

export function counters() {
  return {
    matches: 0, playerWins: 0, rounds: 0, exact: 0, autoRelease: 0, suddenDeaths: 0,
    openerWins: 0, secondMoverWins: 0,
    playerReachedOne: 0, aiReachedOne: 0, playerComebacks: 0, aiComebacks: 0,
    seconds: 0, actions: 0,
  }
}

export type Counts = ReturnType<typeof counters>
export type Failure = { strategy: Strategy, seed: number, reason: string }
export type Checks = { attempts: number, failures: number, firstFailureSeed?: number }

export function finish(c: Counts, lastStand: Record<Side, boolean>, winner: Side) {
  c.matches++
  c.playerWins += Number(winner === 'player')
  c.playerReachedOne += Number(lastStand.player)
  c.aiReachedOne += Number(lastStand.ai)
  c.playerComebacks += Number(lastStand.player && winner === 'player')
  c.aiComebacks += Number(lastStand.ai && winner === 'ai')
}

function ratio(num: number, denom: number) { return denom === 0 ? null : num / denom }

function summarize(c: Counts) {
  return {
    ...c,
    seconds: Math.round(c.seconds * 10) / 10,
    playerWinRate: ratio(c.playerWins, c.matches),
    averageRounds: ratio(c.rounds, c.matches),
    estimatedMinutes: ratio(c.seconds, c.matches * 60),
    exactRate: ratio(c.exact, c.rounds),
    openerWinRate: ratio(c.openerWins, c.openerWins + c.secondMoverWins),
    comebackRate: ratio(c.playerComebacks + c.aiComebacks, c.playerReachedOne + c.aiReachedOne),
    playerComebackRate: ratio(c.playerComebacks, c.playerReachedOne),
    aiComebackRate: ratio(c.aiComebacks, c.aiReachedOne),
  }
}

function metric(value: number | null, target: string, pass: (n: number) => boolean) {
  return { value, target, status: value === null ? 'UNMEASURED' : pass(value) ? 'PASS' : 'MISS' }
}

export function report(firstSeed: number, count: number, rows: Record<Strategy, Counts>,
  checks: Checks, failures: Failure[]) {
  const total = counters()
  for (const strategy of strategies) {
    const row = rows[strategy]
    for (const key of Object.keys(row) as (keyof Counts)[]) total[key] += row[key]
  }
  const aggregate = summarize(total)
  const byStrategy = Object.fromEntries(strategies.map(strategy => [strategy, summarize(rows[strategy])]))
  const kpis = {
    zeroSpamWinRate: metric(byStrategy.zeroSpam.playerWinRate, '< 0.35', n => n < 0.35),
    alwaysCallWinRate: metric(byStrategy.alwaysCall.playerWinRate, '< 0.20', n => n < 0.20),
    averageRounds: metric(aggregate.averageRounds, '4–9', n => n >= 4 && n <= 9),
    estimatedMinutes: metric(aggregate.estimatedMinutes, '8–18', n => n >= 8 && n <= 18),
    comebackRate: metric(aggregate.comebackRate, '0.12–0.25', n => n >= 0.12 && n <= 0.25),
    exactRate: metric(aggregate.exactRate, '0.10–0.20', n => n >= 0.10 && n <= 0.20),
    hiddenStateFailures: metric(checks.attempts ? checks.failures : null, '0', n => n === 0),
    softlocksOrErrors: metric(failures.length || (total.matches >= 10_000 ? 0 : null), '0 in 10,000', n => n === 0),
  }
  return {
    firstSeed, requested: count, mode: DEFAULT_MODE, aggregate, byStrategy, kpis,
    anomalies: Object.entries(kpis).filter(([, k]) => k.status !== 'PASS').map(([key]) => key),
    pairedHiddenStateChecks: checks,
    failures,
    methodology: {
      opponents: 'Rotating strategies vs Standard Lady. Same reward and draft logic on both sides.',
      policies: {
        random: 'Call with probability 0.33, else play a random weight.',
        greedy: 'Treat unknown adds as 3g. Play the heaviest fitting weight or call.',
        zeroSpam: 'Always lead with zeros, then play lightest until high tremor, groan or overload whisper.',
        alwaysCall: 'Call on first opportunity (turn one or two).',
        bayesian: 'Standard posterior agent vs Standard posterior agent.',
      },
      rates: 'Fractions, not percentages. Aggregate is over all completed matches including degenerate policies.',
      comeback: 'Each side entering a round at one stake counted once per match. Wins by those sides divided by qualifying side-matches.',
      exact: 'All exact releases divided by all completed rounds, including automatic releases.',
      opener: 'Round wins by the first mover divided by decisive rounds. The player starts odd rounds.',
      hiddenState: 'One paired observation, posterior and action check per match. Vary rival hand and sealed tray, hold earned clues and decision RNG fixed. Vitest suite runs separately.',
      time: 'Estimated real minutes from decision counts and fixed timing assumptions. No player telemetry.',
      seconds,
    },
  }
}
