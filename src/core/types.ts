import type { Rng } from './rng'

export const POOL = [0,0,2,2,2,4,4,4,6,6] as const
export type Weight = typeof POOL[number]
export type Side = 'player' | 'ai'
export const other = (side: Side): Side => side === 'player' ? 'ai' : 'player'
export type Stake = 'SIGHT' | 'HEARING' | 'CONTROL' | 'MEMORY' | 'SELF'
export type Relic = `REL_0${1|2|3|4|5|6|7|8|9}` | 'REL_10'
export type Mode = {
  opponentId: 'gentleman' | 'lady' | 'old'
  aiTier: 'low' | 'standard' | 'high'
  gimmickEnabled: boolean
  thresholdMultiplier: 0.8 | 1 | 1.25
  fiveStakeMode: boolean
}
export const DEFAULT_MODE: Mode = {
  opponentId: 'lady', aiTier: 'standard', gimmickEnabled: true,
  thresholdMultiplier: 1, fiveStakeMode: false
}
export interface Participant {
  hand: Weight[]
  collateralIntact: Stake[]
  collateralLost: Stake[]
  relics: Relic[]
  used: Relic[] // this round
  pactSpent: boolean
  slots: number
  exposed?: Weight // authorized Borrowed Ledger clue only
  whisper?: Band
}
export type Band = 0 | 1 | 2 | 3
export interface Cue {
  tremor: 0 | 1 | 2 | null
  dust: boolean
  creak: 0 | 1 | 2 | 3 | null
  drop: 'light' | 'medium' | 'heavy' | 'clatter' | null
}
export interface Play {
  actor: Side
  weight: Weight
  effective: number
  softPlaced: boolean
  fakeEcho: boolean
  cue: Cue
}
export type Action = { type: 'CALL' } | {
  type: 'ADD'
  index: number
  soft?: boolean
  active?: 'REL_01' | 'REL_04' | 'REL_06'
} | { type: 'SWAP' }
export type Reward = { type: 'restore' | 'seize', stake: Stake } | { type: 'bonus' }
export interface Result {
  sum: number
  exact: boolean
  overload: boolean
  caller: Side | null
  loser: Side | null
  winner: Side | null
}
export interface Round {
  index: number
  threshold: number
  hiddenUndealt: Weight[]
  playedHistory: Play[]
  pinLocked: boolean
  turn: Side
  sudden: boolean
}
export interface Match {
  matchSeed: number
  rng: Rng
  mode: Mode
  round: Round
  participants: Record<Side, Participant>
  phase: 'turn' | 'reward' | 'draft' | 'between' | 'over'
  result: Result | null
  draft: Relic[]
  drafting: Side | null
  queue: Side[]
  nextThresholdBonus: number
  bargain: boolean
}
/** The only input accepted by inference. Never pass a Match to a bot. */
export interface Observation {
  side: Side
  mode: Mode
  threshold: number
  index: number
  self: Participant
  rivalRelics: Relic[]
  rivalLost: Stake[]
  plays: {actor: Side, weight?: Weight, effective?: number, cue: Cue}[]
}
export interface Tendencies { bluff: number, zero: number, echo: number }

// Mutable core API, exported by engine.ts:
// createMatch(seed:number, mode?:Partial<Mode>): Match
// observe(m:Match, side:Side): Observation
// play(m:Match, action:Action): void   (resolves on CALL or eighth ADD)
// rewards(m:Match): Reward[] ; reward(m:Match, choice:Reward): void
// draft(m:Match, relic:Relic, sacrifice?:Relic): void
// nextRound(m:Match): void ; bargain(m:Match, accept:boolean): void
// Each exchange drafts for both sides. Only 'between' advances to nextRound.
// AI API exported by ai/index.ts:
// infer(view:Observation): number  (overload probability)
// decide(view:Observation, rng:Rng, tendencies?:Tendencies): Action
// new Learner().record(plays:Play[], threshold:number, rival:Side) after reveal, .rates(): Tendencies
// chooseReward(options:Reward[], view:Observation, rng:Rng): Reward
// chooseRelic(offers:Relic[], view:Observation, rng:Rng): {relic:Relic, sacrifice?:Relic}
