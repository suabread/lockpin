import type { Cue } from '../core/types'

/** Crossfade even when a previous transition was interrupted by a restart. */
function fade(param: AudioParam, to: number, now: number, seconds: number) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now)
  else {
    const value = param.value
    param.cancelScheduledValues(now)
    param.setValueAtTime(value, now)
  }
  param.linearRampToValueAtTime(to, now + seconds)
}

/** Every layer runs on the audio clock. The pin has its own path through
 * the hearing filter so a vacuum can silence the table, including its tails. */
export class GameAudio {
  private ctx?: AudioContext
  private master!: GainNode
  private hearing!: BiquadFilterNode
  private room!: GainNode
  private pulse!: GainNode
  private table!: GainNode
  private pin!: GainNode
  private noise!: AudioBuffer
  private voices = new Set<AudioScheduledSourceNode>()
  private muted = false
  private deaf = false
  private final = false
  private pulling = false

  unlock(): void {
    if (typeof AudioContext === 'undefined') return
    if (!this.ctx || this.ctx.state === 'closed') {
      let c: AudioContext
      try {
        c = new AudioContext()
      } catch {
        return
      }
      this.ctx = c
      this.master = c.createGain()
      this.master.gain.value = 0
      this.master.connect(c.destination)
      this.hearing = c.createBiquadFilter()
      this.hearing.type = 'lowpass'
      this.hearing.Q.value = -4
      this.hearing.connect(this.master)
      const bus = () => {
        const node = c.createGain()
        node.gain.value = 0
        node.connect(this.hearing)
        return node
      }
      this.room = bus()
      this.table = bus()
      this.pulse = bus()
      this.pin = bus()
      this.pin.gain.value = 1
      this.noise = c.createBuffer(1, c.sampleRate * 4, c.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      this.ambience(c)
      this.mute(this.muted)
      this.senses(this.deaf, this.final)
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
  }

  private ambience(c: AudioContext) {
    const loop = (buffer: AudioBuffer, output: AudioNode) => {
      const sound = c.createBufferSource()
      sound.buffer = buffer
      sound.loop = true
      sound.connect(output)
      sound.start()
    }
    const rain = c.createBiquadFilter()
    rain.type = 'lowpass'
    rain.frequency.value = 880
    const distant = c.createGain()
    distant.gain.value = 0.055
    rain.connect(distant).connect(this.room)
    loop(this.noise, rain)

    const clock = c.createBuffer(1, 2 * c.sampleRate, c.sampleRate)
    const heart = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const ticks = clock.getChannelData(0)
    const beats = heart.getChannelData(0)
    for (let i = 0; i < beats.length; i++) {
      const t = i / c.sampleRate
      const tap = Math.exp(-115 * t) * 0.052
      ticks[i] = tap * Math.sin(2 * Math.PI * 1400 * t)
      ticks[i + beats.length] = tap * Math.sin(2 * Math.PI * 1050 * t)
      const beat = t < 0.18 ? t : t - 0.18
      beats[i] = (t < 0.18 ? 0.17 : 0.1) * Math.exp(-21 * beat) * Math.sin(110 * Math.PI * beat)
    }
    loop(clock, this.room)
    loop(heart, this.pulse)
  }

  mute(muted: boolean): void {
    this.muted = muted
    if (this.ctx) fade(this.master.gain, muted ? 0 : 0.68, this.ctx.currentTime, 0.04)
  }

  senses(hearingLost: boolean, finalStake: boolean): void {
    const restoring = this.deaf && !hearingLost
    this.deaf = hearingLost
    this.final = finalStake
    if (!this.ctx) return
    const t = this.ctx.currentTime
    fade(this.hearing.frequency, this.deaf ? 400 : 20000, t, restoring ? 1.2 : 0.08)
    this.mix(restoring ? 1.2 : 0.08)
  }

  private mix(seconds: number) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    fade(this.room.gain, this.pulling || this.final || this.deaf ? 0 : 1, t, seconds)
    fade(this.pulse.gain, this.final && !this.pulling ? 1 : 0, t, seconds)
    fade(this.table.gain, this.pulling ? 0 : 1, t, seconds)
  }

  /** A decaying partial or a swept band of filtered noise. */
  private voice(
    start: number,
    duration: number,
    from: number,
    to: number,
    level: number,
    attack = 0.003,
    noisy = false,
  ) {
    const c = this.ctx!
    const end = start + duration
    const env = c.createGain()
    const node = noisy ? c.createBiquadFilter() : c.createOscillator()
    const source = 'start' in node ? node : c.createBufferSource()
    if ('buffer' in source && 'Q' in node) {
      source.buffer = this.noise
      node.type = 'bandpass'
      node.Q.value = 1.8
      source.connect(node)
    }
    node.frequency.setValueAtTime(from, start)
    node.frequency.exponentialRampToValueAtTime(to, end)
    env.gain.setValueAtTime(0, start)
    env.gain.linearRampToValueAtTime(level, start + attack)
    env.gain.exponentialRampToValueAtTime(0.00001, end)
    node.connect(env).connect(this.pulling ? this.pin : this.table)
    this.voices.add(source)
    source.onended = () => {
      this.voices.delete(source)
      source.disconnect()
      if (source !== node) node.disconnect()
      env.disconnect()
    }
    source.start(start)
    source.stop(end)
  }

  drop(cue: Cue): void {
    if (!this.ctx || this.pulling || this.deaf) return
    const t = this.ctx.currentTime
    if (cue.drop === 'light' || cue.drop === 'clatter') {
      const count = cue.drop === 'light' ? 1 : 3
      for (let i = 0; i < count; i++) {
        const at = t + i * 0.068
        this.voice(at, 0.48, 1130 + 87 * i, 1115, 0.094)
        this.voice(at, 0.22, 2670, 2650, 0.061)
      }
    }
    if (cue.drop === 'medium' || cue.drop === 'heavy' || cue.drop === 'clatter') {
      const heavy = cue.drop === 'heavy'
      this.voice(t, heavy ? 0.55 : 0.32, heavy ? 116 : 224, heavy ? 44 : 105, heavy ? 0.53 : 0.3)
      this.voice(t, 0.19, 1550, 550, 0.34, 0.002, true)
    }
    if (!cue.creak) return
    const length = cue.creak === 1 ? 0.38 : 1.45
    const at = t + 0.16
    this.voice(at, length, 373, 290, 0.06, length * 0.24)
    this.voice(at, length, 381, 299, 0.038, length * 0.3)
    this.voice(at, length, 1280, 610, 0.15, length * 0.3, true)
    if (cue.creak === 3) this.voice(at, 0.83, 5600, 2200, 0.21, 0.05, true)
  }

  vacuum(): void {
    if (!this.ctx || this.pulling) return
    this.pulling = true
    this.mix(0.08)
    const t = this.ctx.currentTime
    this.voice(t + 0.5, 1.3, 720, 2160, 0.17, 0.88, true)
    this.voice(t + 0.52, 1.28, 455, 641, 0.042, 0.92)
    for (const [offset, level] of [
      [0.52, 0.14],
      [1.1, 0.23],
      [1.56, 0.37],
    ]) {
      this.voice(t + offset, 0.42, 68, 55, level, 0.018)
    }
  }

  snap(overload: boolean): void {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    // Route the impact through the pin before fading the room back up.
    this.voice(t, 0.18, 3200, 840, overload ? 0.58 : 0.19, 0.002, true)
    if (overload) {
      this.voice(t, 0.9, 140, 43, 0.54)
      this.voice(t, 1.45, 318, 280, 0.21)
      this.voice(t + 0.055, 0.94, 872, 790, 0.13)
    } else {
      this.voice(t, 2.2, 880, 880, 0.15)
      this.voice(t, 1.6, 1764, 1764, 0.062)
    }
    this.pulling = false
    this.mix(0.8)
  }

  chime(): void {
    if (!this.ctx || this.pulling) return
    this.voice(this.ctx.currentTime, 0.64, 740, 738, 0.084)
    this.voice(this.ctx.currentTime + 0.04, 0.85, 1110, 1109, 0.046)
  }

  reset(): void {
    for (const voice of this.voices) voice.stop()
    this.voices.clear()
    this.pulling = false
    this.senses(false, false)
  }
}
