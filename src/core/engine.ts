import { Rng } from './rng'
import { resolve } from './scale'
import { eligible, offers, onAdd, onCall, onRoundStart, onWin, swap } from './relics'
import {
  DEFAULT_MODE, POOL, other,
  type Action, type Match, type Mode, type Observation, type Participant,
  type Relic, type Reward, type Side, type Stake,
} from './types'

function participant(full: boolean): Participant {
  const stakes: Stake[] = ['SIGHT', 'HEARING', 'CONTROL']
  if (full) stakes.push('MEMORY')
  stakes.push('SELF')
  return {
    hand: [], collateralIntact: stakes, collateralLost: [], relics: [],
    used: [], pactSpent: false, slots: 4,
  }
}

function oldGimmick(m: Match): boolean {
  return m.mode.opponentId === 'old' && m.mode.gimmickEnabled
}

export function createMatch(seed: number, overrides: Partial<Mode> = {}): Match {
  const mode = { ...DEFAULT_MODE, ...overrides }
  const m: Match = {
    matchSeed: seed, mode, rng: new Rng(seed),
    participants: { player: participant(mode.fiveStakeMode), ai: participant(mode.fiveStakeMode) },
    round: {
      index: 0, turn: 'player', hiddenUndealt: [], threshold: 0,
      playedHistory: [], pinLocked: false, sudden: false,
    },
    phase: 'between', result: null, drafting: null, queue: [], draft: [],
    nextThresholdBonus: 0, bargain: false,
  }
  nextRound(m)
  return m
}

export function nextRound(m: Match): void {
  if (m.phase !== 'between') throw new Error('Finish the current round first')
  const index = m.round.index + 1
  const sudden = m.result?.winner === null
  // Preserve exact-balance play by rounding custom limits to even grams.
  const base = 2 * Math.round(5 * m.mode.thresholdMultiplier)
  const escalation = 2 * Math.min(2, Math.floor((index - 1) / 4))
  const threshold = sudden ? Math.max(6, m.round.threshold - 2)
    : base + escalation + m.nextThresholdBonus
  const deck = m.rng.shuffle(POOL)
  const { player, ai } = m.participants
  player.hand = deck.slice(0, 4)
  ai.hand = deck.slice(4, 8)
  m.round = {
    index, threshold, hiddenUndealt: deck.slice(8), sudden,
    turn: index % 2 ? 'player' : 'ai', playedHistory: [], pinLocked: true,
  }
  m.nextThresholdBonus = 0
  m.result = null
  m.phase = 'turn'
  onRoundStart(m)
  m.bargain = oldGimmick(m) && index % 3 === 0 && player.collateralIntact.includes('SIGHT')
    && eligible({ ...player, collateralLost: [...player.collateralLost, 'SIGHT'] }, true).length > 0
}

export function play(m: Match, action: Action): void {
  if (m.phase !== 'turn' || !m.round.pinLocked || m.bargain) throw new Error('Turn unavailable')
  const r = m.round
  if (action.type === 'SWAP') return swap(m)
  if (action.type === 'ADD') {
    const placement = onAdd(m, action)
    m.participants[r.turn].hand.splice(action.index, 1)
    r.playedHistory.push(placement)
    if (r.playedHistory.length < 8) {
      r.turn = other(r.turn)
      return
    }
  } else if (action.type !== 'CALL') throw new Error('Unknown action')

  r.pinLocked = false
  m.result = resolve(r.playedHistory, r.threshold, action.type === 'CALL' ? r.turn : null)
  onCall(m)
  m.phase = m.result.winner ? 'reward' : 'between'
}

/** The old gentleman delegates the seizure to the player. The controller
 * selects who answers the prompt, the engine limits the choices. */
export function rewards(m: Match): Reward[] {
  if (m.phase !== 'reward' || !m.result?.winner || !m.result.loser) return []
  const winner = m.participants[m.result.winner]
  const remaining = m.participants[m.result.loser].collateralIntact
  const options: Reward[] = []
  for (const stake of remaining) {
    if (stake !== 'SELF' || remaining.length === 1) options.push({ type: 'seize', stake })
  }
  if (m.result.winner === 'ai' && oldGimmick(m)) return options
  for (const stake of winner.collateralLost) options.push({ type: 'restore', stake })
  if (winner.collateralLost.length || m.result.exact) options.push({ type: 'bonus' })
  return options
}

function moveStake(from: Stake[], into: Stake[], stake: Stake): void {
  const index = from.indexOf(stake)
  if (index < 0) throw new Error('Missing stake')
  from.splice(index, 1)
  // Keep the final stake last in the visible tray after a restoration.
  into.splice(into.at(-1) === 'SELF' ? into.length - 1 : into.length, 0, stake)
}

export function reward(m: Match, choice: Reward): void {
  const winner = m.result?.winner
  const loser = m.result?.loser
  const valid = rewards(m).some(option => option.type === choice.type
    && (option.type === 'bonus' || (choice.type !== 'bonus' && option.stake === choice.stake)))
  if (!winner || !loser || !valid) throw new Error('Reward unavailable')
  const w = m.participants[winner]
  const l = m.participants[loser]
  if (choice.type === 'seize') {
    moveStake(l.collateralIntact, l.collateralLost, choice.stake)
    if (choice.stake === 'SELF') {
      m.phase = 'over'
      return
    }
  }
  onWin(m, winner, choice.type === 'bonus')
  if (choice.type === 'restore') moveStake(w.collateralLost, w.collateralIntact, choice.stake)
  advanceDraft(m)
}

function advanceDraft(m: Match): void {
  m.drafting = m.queue.shift() ?? null
  if (m.drafting) {
    m.draft = offers(m, m.drafting)
    m.phase = 'draft'
  } else {
    m.draft = []
    m.phase = m.result ? 'between' : 'turn'
  }
}

export function draft(m: Match, relic: Relic, sacrifice?: Relic): void {
  if (m.phase !== 'draft' || !m.drafting || !m.draft.includes(relic)) throw new Error('Relic unavailable')
  const p = m.participants[m.drafting]
  if (p.relics.length >= p.slots) {
    if (!sacrifice || !p.relics.includes(sacrifice)) throw new Error('Choose a relic to sacrifice')
    p.relics.splice(p.relics.indexOf(sacrifice), 1)
    if (sacrifice === 'REL_09') p.exposed = undefined
    m.nextThresholdBonus += 2
  } else if (sacrifice !== undefined) throw new Error('Sacrifice requires full slots')
  p.relics.push(relic)
  advanceDraft(m)
}

export function bargain(m: Match, accept: boolean): void {
  if (!m.bargain || m.phase !== 'turn') throw new Error('No bargain pending')
  m.bargain = false
  if (!accept) return
  const p = m.participants.player
  moveStake(p.collateralIntact, p.collateralLost, 'SIGHT')
  m.drafting = 'player'
  m.draft = offers(m, 'player', true)
  m.phase = 'draft'
}

/** The information boundary. No opponent hand, tray, actual total, raw
 * opponent weight, reveal flags or engine RNG may reach a decision maker.
 * The separate noise stream keeps repeated observations stable and free. */
export function observe(m: Match, side: Side): Observation {
  const { index, threshold, playedHistory } = m.round
  const p = m.participants[side]
  const rival = m.participants[other(side)]
  const blind = p.collateralLost.includes('SIGHT')
  const deaf = p.collateralLost.includes('HEARING')
  const lostMemory = p.collateralLost.includes('MEMORY')
  const confusion = rival.relics.includes('REL_08') ? rival.collateralLost.length * 0.15 : 0
  const salt = side === 'player' ? 0xf27c3191 : 0x623af144
  const noise = new Rng(m.matchSeed ^ salt ^ Math.imul(index, 0x9e3779b9))
  const forgotten = lostMemory ? Math.min(playedHistory.length - 1, noise.int(2) + 1) : 0
  const plays: Observation['plays'] = []
  for (let i = 0; i < playedHistory.length; i++) {
    const play = playedHistory[i]
    const own = play.actor === side
    const obscure = i < forgotten || (!own && confusion > 0 && noise.next() < confusion)
    const cue = {
      tremor: obscure || blind ? null : play.cue.tremor,
      dust: !obscure && !blind && play.cue.dust,
      creak: obscure || deaf ? null : play.cue.creak,
      drop: obscure || deaf ? null : play.cue.drop,
    }
    plays.push(own && !obscure
      ? { actor: side, cue, weight: play.weight, effective: play.effective }
      : { actor: play.actor, cue })
  }
  return {
    side, index, threshold, plays, mode: { ...m.mode },
    self: {
      ...p, hand: [...p.hand], collateralIntact: [...p.collateralIntact],
      collateralLost: [...p.collateralLost], relics: [...p.relics], used: [...p.used],
    },
    rivalLost: [...rival.collateralLost],
    rivalRelics: [...rival.relics],
  }
}
