import type { Play, Side, Tendencies } from '../core/types'

type Counts = Tendencies & { adds: number }

/** Consume the public reveal only after the pin has been pulled. */
export class Learner {
  private rounds: Counts[] = []

  record(plays: Play[], threshold: number, rival: Side) {
    const sample = { adds: 0, bluff: 0, zero: 0, echo: 0 }
    let sum = 0
    for (const play of plays) {
      sum += play.effective
      if (play.actor !== rival) continue
      sample.adds++
      if (sum > threshold) sample.bluff++
      if (play.weight === 0) sample.zero++
      if (play.fakeEcho) sample.echo++
    }
    this.rounds.push(sample)
    if (this.rounds.length > 3) this.rounds.shift()
  }

  rates(): Tendencies {
    let bluff = 0, zero = 0, echo = 0, adds = 0
    for (const sample of this.rounds) {
      adds += sample.adds
      bluff += sample.bluff
      zero += sample.zero
      echo += sample.echo
    }
    if (!adds) return { bluff: 0, zero: 0, echo: 0 }
    return { bluff: bluff / adds, zero: zero / adds, echo: echo / adds }
  }
}
