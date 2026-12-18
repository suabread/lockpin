import { createMatch, draft, play } from '../src/core/engine'
import { POOL, type Match, type Participant, type Side, type Stake, type Weight } from '../src/core/types'

/** Build a legal deal with the specified prefix of alternating placements. */
export function deal(...prefix: Weight[]) {
  const m = createMatch(100)
  const remaining: Weight[] = [...POOL]
  for (const w of prefix) {
    const i = remaining.indexOf(w)
    if (i < 0) throw new Error('Invalid test deal')
    remaining.splice(i, 1)
  }
  const order = [...prefix, ...remaining]
  m.round.turn = 'player'
  m.participants.player.hand = order.filter((_, i) => i < 8 && i % 2 === 0)
  m.participants.ai.hand = order.filter((_, i) => i < 8 && i % 2 === 1)
  m.round.hiddenUndealt = order.slice(8)
  return m
}

export function lose(p: Participant, ...stakes: Stake[]) {
  for (const stake of stakes) {
    const i = p.collateralIntact.indexOf(stake)
    if (i < 0) throw new Error('Stake not available')
    p.collateralIntact.splice(i, 1)
    p.collateralLost.push(stake)
  }
}

export function adds(m: Match, count: number) {
  for (let i = 0; i < count; i++) play(m, {type: 'ADD', index: 0})
}

export function finishDraft(m: Match) {
  const picks: Side[] = []
  while (m.phase === 'draft') {
    if (!m.drafting || picks.length > 10) throw new Error('Draft stalled')
    const p = m.participants[m.drafting]
    picks.push(m.drafting)
    draft(m, m.draft[0], p.relics.length === p.slots ? p.relics[0] : undefined)
  }
  return picks
}
