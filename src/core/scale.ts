import type { Rng } from './rng'
import { other, type Band, type Cue, type Play, type Result, type Side, type Weight } from './types'

export function band(sum: number, threshold: number): Band {
  if (sum > threshold) return 3
  if (10 * sum >= 9 * threshold) return 2
  if (10 * sum >= 6 * threshold) return 1
  return 0
}

type Probabilities = readonly [number, number, number, number]
const quiet: Probabilities = [1, 0, 0, 0]
const steady: Probabilities = [0.91, 0.09, 0, 0]
const strain: Probabilities = [0.09, 0.82, 0.09, 0]
const taut: Probabilities = [0, 0.08, 0.92, 0]
const groan: Probabilities = [0, 0, 0.2, 0.8]

/** Shared with inference. Up through 2g over the limit, the ear can't
 * distinguish a slight overload from perfect balance. */
export function cueProbabilities(sum: number, threshold: number): Probabilities {
  switch (band(sum, threshold)) {
    case 0: return sum < 0.4 * threshold ? quiet : steady
    case 1: return strain
    case 2: return taut
    case 3: return sum <= threshold + 2 ? taut : groan
  }
}

export function dustProbability(sum: number, threshold: number): number {
  return sum <= threshold ? 0 : sum <= threshold + 2 ? 0.38 : 0.8
}

function draw(p: Probabilities, rng: Rng): Band {
  const x = rng.next()
  if (x < p[0]) return 0
  if (x < p[0] + p[1]) return 1
  return x < p[0] + p[1] + p[2] ? 2 : 3
}

const drops = [null, 'light', 'medium', 'heavy'] as const
export function dropSound(weight: Weight, soft: boolean): Cue['drop'] {
  const tier = weight === 0 ? 1 : weight === 6 ? 3 : 2
  return drops[tier - Number(soft)]
}

export function emitCue(sum: number, threshold: number, drop: Cue['drop'], rng: Rng): Cue {
  const distribution = cueProbabilities(sum, threshold)
  const visible = draw(distribution, rng)
  return {
    tremor: visible === 3 ? 2 : visible,
    dust: rng.next() < dustProbability(sum, threshold),
    creak: draw(distribution, rng),
    drop,
  }
}

export function total(plays: readonly Play[]): number {
  let sum = 0
  for (const play of plays) sum += play.effective
  return sum
}

export function resolve(plays: readonly Play[], threshold: number, caller: Side | null): Result {
  const sum = total(plays)
  const overload = sum > threshold
  const loser = overload ? plays[plays.length - 1].actor : caller
  return { sum, exact: sum === threshold, overload, caller, loser, winner: loser && other(loser) }
}
