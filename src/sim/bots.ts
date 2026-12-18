import { decide } from '../ai'
import type { Rng } from '../core/rng'
import type { Action, Observation, Tendencies } from '../core/types'

export const strategies = ['random', 'greedy', 'zeroSpam', 'alwaysCall', 'bayesian'] as const
export type Strategy = typeof strategies[number]

/** Only the in-round playing policy varies. Reward and draft policy are shared
 * so that individual cohorts do not get different quality relic selections. */
export function move(policy: Strategy, view: Observation, rng: Rng, rates: Tendencies): Action {
  const { self, plays } = view
  if (policy === 'bayesian') return decide(view, rng, rates)
  if (!self.hand.length || policy === 'alwaysCall') return { type: 'CALL' }
  if (policy === 'random') {
    if (rng.next() < 0.33) return { type: 'CALL' }
    return { type: 'ADD', index: rng.int(self.hand.length) }
  }
  if (policy === 'zeroSpam') {
    const zero = self.hand.indexOf(0)
    if (zero >= 0) return { type: 'ADD', index: zero }
    const cue = plays.at(-1)?.cue
    if (cue?.tremor === 2 || (cue?.creak ?? 0) >= 2 || self.whisper === 3) return { type: 'CALL' }
    const lightest = Math.min(...self.hand)
    return { type: 'ADD', index: self.hand.findIndex(w => w === lightest) }
  }
  // Greedy approximates each unseen token at the pool mean and maximizes
  // immediate load without crossing. If nothing fits, pull the pin.
  const room = view.threshold - plays.reduce((sum, play) => sum + (play.effective ?? 3), 0)
  let index = -1
  for (let i = 0; i < self.hand.length; i++) {
    if (self.hand[i] <= room && (index === -1 || self.hand[i] > self.hand[index])) index = i
  }
  return index < 0 ? { type: 'CALL' } : { type: 'ADD', index }
}
