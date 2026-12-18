import catalog from '../../data/relics.json' with { type: 'json' }
import { band, dropSound, emitCue, total } from './scale'
import { other, type Action, type Match, type Participant, type Play, type Relic, type Side } from './types'

const ids = Object.keys(catalog) as Relic[]
const sides = ['player', 'ai'] as const
const charged = (p: Participant, id: Relic) => p.relics.includes(id) && !p.used.includes(id)

// Keep the one licensed clue consistent across swaps. In particular, the
// observation builder never reads from the tray, even to provide this clue.
function refreshLedger(m: Match): void {
  for (const side of sides) {
    const p = m.participants[side]
    p.exposed = p.relics.includes('REL_09') ? m.round.hiddenUndealt[0] : undefined
  }
}

export function onRoundStart(m: Match): void {
  for (const side of sides) {
    const p = m.participants[side]
    p.used = []
    p.whisper = undefined
    if (!m.round.sudden && p.relics.includes('REL_07')) m.round.threshold += 2
  }
  refreshLedger(m)
}

export function swap(m: Match): void {
  const p = m.participants[m.round.turn]
  if (!p.hand.length || p.pactSpent || !charged(p, 'REL_10')) throw new Error('No pact available')
  const tray = m.round.hiddenUndealt
  const handIndex = m.rng.int(p.hand.length)
  const trayIndex = m.rng.int(tray.length)
  ;[p.hand[handIndex], tray[trayIndex]] = [tray[trayIndex], p.hand[handIndex]]
  p.pactSpent = true
  p.used.push('REL_10')
  refreshLedger(m)
}

export function onAdd(m: Match, action: Extract<Action, {type: 'ADD'}>): Play {
  const { index, active, soft = false } = action
  const { turn: actor, playedHistory, threshold } = m.round
  const p = m.participants[actor]
  const rival = m.participants[other(actor)]
  const clumsy = p.collateralLost.includes('CONTROL')
  const weight = p.hand[index]
  if (!Number.isInteger(index) || weight === undefined) throw new Error('Weight unavailable')
  if (clumsy && soft) throw new Error('Soft placement needs Control')
  if (active && (!['REL_01', 'REL_04', 'REL_06'].includes(active) || !charged(p, active))) {
    throw new Error('Active relic unavailable')
  }
  if (active === 'REL_06' && weight > 2) throw new Error('False Echo requires 0g or 2g')

  let effective: number = weight
  if (weight === 0 && charged(p, 'REL_02')) {
    effective = -2
    p.used.push('REL_02')
  }
  if (active) p.used.push(active)
  const sum = total(playedHistory) + effective
  const fakeEcho = active === 'REL_06'
  const sound = active === 'REL_01' ? null : fakeEcho ? 'heavy'
    : clumsy ? 'clatter' : dropSound(weight, soft)
  const cue = emitCue(sum, threshold, sound, m.rng)
  if (active === 'REL_04') {
    cue.dust = false
    cue.tremor = 0
  }
  // A whisper reads this load only. It does not update with later placements.
  p.whisper = undefined
  if (charged(rival, 'REL_03')) {
    rival.used.push('REL_03')
    rival.whisper = band(sum, threshold)
  }
  return { actor, weight, effective, softPlaced: soft, fakeEcho, cue }
}

export function onCall(m: Match): void {
  const result = m.result
  if (!result?.caller || result.overload) return
  const p = m.participants[result.caller]
  const pin = p.relics.indexOf('REL_07')
  if (pin < 0) return
  p.slots = Math.max(1, p.slots - 1)
  if (p.relics.length > p.slots || p.slots === 1) p.relics.splice(pin, 1)
}

/** Decide bonuses before the winner restores any senses. */
export function onWin(m: Match, winner: Side, bonus: boolean): void {
  const p = m.participants[winner]
  m.queue = [winner, other(winner)]
  if (bonus) m.queue.push(winner)
  if (m.result?.exact && p.relics.includes('REL_05')) m.queue.push(winner)
  if (p.collateralIntact.length === 1) m.queue.push(winner)
}

export function eligible(p: Participant, rareOnly = false): Relic[] {
  return ids.filter(id => !p.relics.includes(id)
    && (id !== 'REL_10' || !p.pactSpent)
    && (id !== 'REL_08' || p.collateralLost.length > 0)
    && (!rareOnly || catalog[id].rarity === 'Rare'))
}

/** Weighted sampling without replacement. Sight, hearing and a successful
 * impaired call improve the winner's rare draws, not the size of the pool. */
export function offers(m: Match, side: Side, rareOnly = false): Relic[] {
  const p = m.participants[side]
  const pool = eligible(p, rareOnly)
  const count = p.collateralLost.includes('MEMORY') ? 4 : 3
  let rareWeight = m.mode.thresholdMultiplier
  if (m.result?.winner === side) {
    if (p.collateralLost.includes('SIGHT')) rareWeight *= 1.5
    if (p.collateralLost.includes('HEARING')) rareWeight *= 1.5
    if (p.collateralLost.includes('CONTROL') && m.result.caller === side) rareWeight += 0.5
  }
  const weights = pool.map(id => {
    const rarity = catalog[id].rarity
    return rarity === 'Common' ? 5 : rarity === 'Uncommon' ? 3 : rareWeight
  })
  let sum = weights.reduce((a, b) => a + b, 0)
  const result: Relic[] = []
  while (result.length < count && pool.length) {
    let x = m.rng.next() * sum
    let i = 0
    while (i < pool.length - 1 && x >= weights[i]) x -= weights[i++]
    result.push(pool.splice(i, 1)[0])
    sum -= weights.splice(i, 1)[0]
  }
  return result
}
