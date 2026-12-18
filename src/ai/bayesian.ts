import { band, cueProbabilities, dropSound, dustProbability } from '../core/scale'
import { POOL, type Cue, type Observation } from '../core/types'

interface Distribution {
  overload: number
  mean: number
  /** Successive indices count two grams from −4g up to the pool's 30g. */
  mass: Float64Array
}

const VEIL = 1, ECHO = 2, SILENT = 4, OWN_VEIL = 8
const grams = [0, 2, 4, 6] as const

function scaleLikelihood(cue: Cue, sum: number, threshold: number, veil: boolean) {
  if (cue.tremor === null && cue.creak === null) return 1
  const p = cueProbabilities(sum, threshold)
  const acoustic = cue.creak === null ? 1 : p[cue.creak]
  if (!acoustic || cue.tremor === null) return acoustic
  if (veil) return cue.tremor === 0 && !cue.dust ? acoustic : 0
  const dust = dustProbability(sum, threshold)
  const tremor = cue.tremor === 2 ? p[2] + p[3] : p[cue.tremor]
  const visual = tremor * (cue.dust ? dust : 1 - dust)
  return acoustic * visual
}

/** Enumerate ordered plays without replacement. Unknown cards still in a hand
 * or sealed in the tray integrate out. Multiplicity is essential here: e.g.
 * 3 remaining 2g tokens represent triple the prior mass of one remaining 0g. */
export function posterior(view: Observation, echoRate = 0.32): Distribution {
  const { self, plays, threshold } = view
  const pool = [0, 0, 0, 0]
  for (const w of POOL) pool[w / 2]++
  for (const w of self.hand) pool[w / 2]--
  if (self.exposed !== undefined) pool[self.exposed / 2]--
  for (const p of plays) if (p.weight !== undefined) pool[p.weight / 2]--

  const mass = new Float64Array(18)
  const charges = (view.rivalRelics.includes('REL_04') ? VEIL : 0)
    | (view.rivalRelics.includes('REL_06') ? ECHO : 0)
    | (view.rivalRelics.includes('REL_01') ? SILENT : 0)
    | (self.used.includes('REL_04') ? OWN_VEIL : 0)
  const clumsy = view.rivalLost.includes('CONTROL')
  let total = 0

  function enumerate(i: number, sum: number, likelihood: number, hollow: number, ready: number, useCues: boolean) {
    if (!likelihood) return
    if (i === plays.length) {
      if (ready & OWN_VEIL) return // Exactly one own placement used it.
      if (self.whisper !== undefined && band(sum, threshold) !== self.whisper) return
      mass[2 + sum / 2] += likelihood
      total += likelihood
      return
    }
    const p = plays[i]
    const rival = p.actor !== view.side
    const bit = rival ? 2 : 1
    const known = p.weight !== undefined
    const start = known ? p.weight! / 2 : 0
    const end = known ? start : 3
    for (let j = start; j <= end; j++) {
      const count = known ? 1 : pool[j]
      if (count < 1) continue
      const core = j === 0 && (hollow & bit) !== 0
      const next = sum + (p.effective ?? (core ? -2 : j * 2))
      const nextHollow = core ? hollow ^ bit : hollow
      const weight = likelihood * count
      if (!known) pool[j]--
      if (!useCues) {
        enumerate(i + 1, next, weight, nextHollow, 0, false)
      } else if (!rival) {
        const physical = scaleLikelihood(p.cue, next, threshold, false)
        enumerate(i + 1, next, weight * physical, nextHollow, ready, true)
        if (ready & OWN_VEIL) {
          const veiled = scaleLikelihood(p.cue, next, threshold, true)
          enumerate(i + 1, next, weight * veiled, nextHollow, ready ^ OWN_VEIL, true)
        }
      } else {
        // Marginalize unobserved actions. These are behavioral priors, while
        // vibration, dust and creak likelihoods come directly from the emitter.
        // No hypothesis may activate the same charge twice.
        const { drop, creak } = p.cue
        const muted = creak === null && drop === null
        const sound = muted ? 1 : clumsy ? Number(drop === 'clatter')
          : 0.72 * Number(drop === dropSound(grams[j], false))
            + 0.28 * Number(drop === dropSound(grams[j], true))
        const echo = (ready & ECHO) && j <= 1 ? echoRate : 0
        const veil = ready & VEIL ? (1 - echo) * 0.25 : 0
        const silent = ready & SILENT ? (1 - echo - veil) * 0.25 : 0
        const physical = weight * scaleLikelihood(p.cue, next, threshold, false)
        if (echo && (muted || drop === 'heavy')) {
          enumerate(i + 1, next, physical * echo, nextHollow, ready ^ ECHO, true)
        }
        if (silent && drop === null) {
          enumerate(i + 1, next, physical * silent, nextHollow, ready ^ SILENT, true)
        }
        if (veil && sound) {
          const veiled = scaleLikelihood(p.cue, next, threshold, true)
          enumerate(i + 1, next, weight * veiled * veil * sound, nextHollow, ready ^ VEIL, true)
        }
        const ordinary = (1 - echo - veil - silent) * sound
        enumerate(i + 1, next, physical * ordinary, nextHollow, ready, true)
      }
      if (!known) pool[j]++
    }
  }
  const hollow = Number(self.relics.includes('REL_02')) + 2 * Number(view.rivalRelics.includes('REL_02'))
  enumerate(0, 0, 1, hollow, charges, true)
  if (!total) enumerate(0, 0, 1, hollow, 0, false) // Conflicting clues: retain hard evidence only.
  if (!total) return { mass, mean: threshold, overload: self.whisper === 3 ? 1 : 0 }

  let mean = 0
  let overloadMass = 0
  for (let i = 0; i < mass.length; i++) {
    const sum = 2 * i - 4
    if (sum > threshold) overloadMass += mass[i]
    mass[i] /= total
    mean += mass[i] * sum
  }
  const overload = self.whisper !== undefined ? Number(self.whisper === 3)
    : Math.min(1, overloadMass / total)
  return { mass, mean, overload }
}

export function infer(view: Observation): number {
  return posterior(view).overload
}
