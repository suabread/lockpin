import { posterior } from './bayesian'
import { profile } from './profiles'
import type { Rng } from '../core/rng'
import type { Action, Observation, Relic, Reward, Stake, Tendencies } from '../core/types'

export { infer } from './bayesian'
export { Learner } from './learner'
export { profiles } from './profiles'

function approximate(view: Observation) {
  const cue = view.plays.at(-1)?.cue
  let mean = 0
  for (const play of view.plays) mean += play.effective ?? 3
  const guess = 0.5 + (mean - view.threshold - 1) * 0.1
  const roar = cue?.dust || cue?.creak === 3
  const tense = cue?.creak === 2 || cue?.tremor === 2
  const estimate = roar ? 0.9 : tense ? 0.5 + (guess - 0.5) / 2 : guess
  const overload = view.self.whisper === undefined
    ? Math.max(0, Math.min(1, estimate))
    : Number(view.self.whisper === 3)
  return { mean, overload }
}

const neutral: Tendencies = { zero: 0, bluff: 0, echo: 0 }
export function decide(view: Observation, rng: Rng, tendencies = neutral): Action {
  const { self, plays, threshold } = view
  const { hand, collateralLost } = self
  const { tier, gimmick, baseCallEV, deception } = profile(view.mode)
  if (!hand.length) return { type: 'CALL' }
  const ready = (r: Relic) => self.relics.includes(r) && !self.used.includes(r)
  const informed = tier !== 'low'
  const echo = tier === 'high' ? Math.min(0.9, 0.32 + 2 * tendencies.echo) : 0.32
  const belief = informed ? posterior(view, echo) : undefined
  const { mean, overload } = belief ?? approximate(view)
  let callEV = baseCallEV
  if (informed) {
    callEV -= Math.min(0.15, tendencies.bluff * 0.18)
    callEV += Math.min(0.10, tendencies.zero * 0.12)
    if (view.rivalRelics.includes('REL_03')) callEV -= 0.03
    if (ready('REL_07') && self.slots > 1) callEV += 0.1
  } else {
    callEV += 0.5 * (rng.next() - 0.5)
  }
  if (plays.length && 2 * overload - 1 >= callEV) return { type: 'CALL' }
  if (ready('REL_10') && !self.pactSpent && Math.min(...hand) >= 4) return { type: 'SWAP' }

  const vanity = gimmick === 'Vanity' && plays.length <= 1 && !collateralLost.length
  const bluff = tier === 'high' && overload < 0.45 && rng.next() < deception
  let index = 0
  let best = -Infinity
  for (let i = 0; i < hand.length; i++) {
    const grams = hand[i] === 0 && ready('REL_02') ? -2 : hand[i]
    let utility = 0
    // Prefer maximally pressuring safe totals, with a much larger cost for crossing.
    if (vanity) utility = hand[i]
    else if (!belief) utility = -Math.abs(mean + grams - threshold) + rng.next() * 4
    else {
      for (let j = 0; j < belief.mass.length; j++) {
        if (!belief.mass[j]) continue
        const gap = threshold - (2 * j - 4 + grams)
        const pressure = gap < 0 ? -1 + 0.04 * gap : 1 - gap * 0.1
        utility += pressure * belief.mass[j]
      }
      if (bluff) utility += rng.next() * 0.75
    }
    if (utility > best) {
      index = i
      best = utility
    }
  }

  const light = hand[index] <= 2
  const risky = mean + hand[index] >= threshold
  const add = { type: 'ADD', index } as const
  if (light && ready('REL_06') && mean >= threshold / 2) return { ...add, active: 'REL_06' }
  if (risky && ready('REL_04')) return { ...add, active: 'REL_04' }
  if (!light && ready('REL_01')) return { ...add, active: 'REL_01' }
  const soft = !collateralLost.includes('CONTROL') && (bluff || rng.next() < (informed ? 0.33 : 0.1))
  return { ...add, soft }
}

export function chooseReward(options: Reward[], view: Observation, rng: Rng): Reward {
  const stakes = options.filter(o => o.type !== 'bonus')
  const seizes = stakes.filter(o => o.type === 'seize')
  const restores = stakes.filter(o => o.type === 'restore')
  const bonus = options.find(o => o.type === 'bonus')
  if (!seizes.length) return rng.pick(options)
  if (seizes.length === 1 && seizes[0].stake === 'SELF') return seizes[0]
  const persona = profile(view.mode).gimmick
  if (persona === 'Bargain') return rng.pick(seizes) // Human choice handled by the UI.
  if (restores.length && view.self.collateralIntact.length === 1 && rng.next() < 0.24) {
    return restores.find(r => r.stake === 'SIGHT') ?? rng.pick(restores)
  }
  if (bonus && view.self.relics.length < view.self.slots && rng.next() < 0.06) return bonus
  if (persona === 'Precision') {
    const usesDropMask = view.rivalRelics.includes('REL_01')
    const reliesOnVisuals = usesDropMask || view.plays.some(p => p.actor !== view.side && p.cue.drop === null)
    const first: Stake = reliesOnVisuals ? 'SIGHT' : 'HEARING'
    return seizes.find(reward => reward.stake === first)
      ?? seizes.find(reward => reward.stake === 'SIGHT' || reward.stake === 'HEARING')
      ?? rng.pick(seizes)
  }
  return rng.pick(seizes)
}

export function chooseRelic(offers: Relic[], view: Observation, rng: Rng) {
  const { self, rivalLost, mode } = view
  const scores: Record<Relic, number> = {
    REL_01: rivalLost.includes('HEARING') ? 0 : 3,
    REL_02: 5,
    REL_03: self.collateralLost.length ? 8 : 6,
    REL_04: rivalLost.includes('SIGHT') ? 0 : 6,
    REL_05: 4,
    REL_06: rivalLost.includes('HEARING') ? 0 : 5,
    REL_07: 2,
    REL_08: self.collateralLost.length * 3,
    REL_09: 5,
    REL_10: self.pactSpent ? 0 : 4,
  }
  function pick(items: Relic[], sign: number) {
    if (mode.aiTier === 'low') return rng.pick(items)
    let best = -Infinity
    let choice = items[0]
    for (const item of items) {
      const score = scores[item] * sign + rng.next() * (mode.aiTier === 'high' ? 1 : 3)
      if (score > best) { choice = item; best = score }
    }
    return choice
  }
  const relic = pick(offers, 1)
  const sacrifice = self.relics.length >= self.slots ? pick(self.relics, -1) : undefined
  return { relic, sacrifice }
}
