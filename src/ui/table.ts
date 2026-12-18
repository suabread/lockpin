import { infer } from '../ai'
import { POOL, type Mode, type Observation, type Side, type Stake, type Relic } from '../core/types'
import characters from '../../data/characters.json'
import relics from '../../data/relics.json' with { type: 'json' }
import { icon, symbols, weight } from './icons'

export const label: Record<Stake, string> = {
  SIGHT: 'Sight',
  HEARING: 'Hearing',
  CONTROL: 'Control',
  MEMORY: 'Memory',
  SELF: 'Self',
}
const penalties: Record<Stake, string> = {
  SIGHT: 'Lose needle movement, dust and precise odds.',
  HEARING: 'Lose the sound of drops and creaks.',
  CONTROL: 'No soft placement. Picking commits you. Act in 12 seconds.',
  MEMORY: 'The ledger fades. Choose from one more relic.',
  SELF: 'Your final stake. Lose it and the match ends.',
}
const all = Object.keys(label) as Stake[]
export function bar(v: Observation, muted: boolean) {
  return `<div class="round">
    ${icon('scale')}
    <div><b>${v.plays.length === 8 ? 'Release' : 'Round ' + String(v.index).padStart(2, '0')}</b>
    <div>Threshold <strong>${v.threshold}g</strong></div></div>
    </div>
    <h1>The Lock-Pin Scale</h1>
    <nav><button data-do="help" aria-label="How to play" data-tip="How to play">${icon('book')}</button>
    <button data-do="sound" aria-label="${muted ? 'Enable' : 'Mute'} sound" data-tip="${muted ? 'Enable' : 'Mute'} sound">${icon(muted ? 'mute' : 'sound')}</button>
    <button data-do="custom" aria-label="Custom mode" data-tip="Custom mode & restart">${icon('sliders')}</button></nav>`
}

function stakes(v: Observation, side: Side) {
  const own = side === 'player'
  const lost = own ? v.self.collateralLost : v.rivalLost
  const active = all.filter((s) => s !== 'MEMORY' || v.mode.fiveStakeMode)
  const who = own ? 'Your stakes' : characters[v.mode.opponentId].name
  return `<aside class="stakes ${side}">
    <h3>${who}</h3>
    <div class="stake-list">${active.map((s) => `<span tabindex="0" class="stake ${s} ${lost.includes(s) ? 'lost' : ''}" data-tip="${label[s]}${lost.includes(s) ? ' · Lost' : ''} — ${penalties[s]}">${icon(s)}</span>`).join('')}</div>
    ${!own ? `<div class="enemy">${v.rivalRelics.map((r) => `<span tabindex="0" data-tip="${relics[r].name} — ${relics[r].description}">${icon(symbols[r])}</span>`).join('')}</div>` : ''}
    </aside>`
}
function ledger(v: Observation) {
  const { self, plays } = v
  const odds = Math.round(infer(v) * 100)
  const low = Math.min(80, Math.floor(odds / 20) * 20)
  const blind = self.collateralLost.includes('SIGHT')
  const remaining: number[] = [...POOL]
  for (const n of [...self.hand, ...plays.map((p) => p.weight), self.exposed]) {
    if (n !== undefined) remaining.splice(remaining.indexOf(n), 1)
  }
  const ink = self.collateralLost.includes('MEMORY')
  return `<aside class="ledger corner">
    <h3>${icon('book')} Table ledger</h3>
    <div class="records ${ink ? 'ink' : ''}">${
      ink
        ? 'Memory lost'
        : `
    <div class="entry">Placed <b>${plays.length} / 8</b></div>
    <div class="history">${Array.from({ length: 8 }, (_, i) => `<span class="${plays[i] ? 'marked' : ''}">${plays[i]?.actor === 'player' ? plays[i].weight + 'g' : plays[i] ? '?' : '·'}</span>`).join('')}</div>
    <div class="entry" tabindex="0" data-tip="Unseen weights including sealed and hidden plays">Unseen <b>${remaining.join(' · ')} g</b></div>
    `
    }</div>
    <div class="entry odds" tabindex="0" data-tip="Estimated chance of overload from your hand and available cues">Overload odds <b>${blind ? low + '–' + (low + 20) : odds}%</b></div>
  </aside>`
}
export function isActive(r: Relic): r is 'REL_01' | 'REL_04' | 'REL_06' {
  return r === 'REL_01' || r === 'REL_04' || r === 'REL_06'
}
function inventory(v: Observation, active?: Relic) {
  const { self } = v
  return `<aside class="inventory corner">
    <h3>${icon('gem')} Relics <small>${self.relics.length} / ${self.slots}</small></h3>
    <div class="slots">${Array.from({ length: self.slots }, (_, i) => {
      const r = self.relics[i]
      if (!r) return '<span class="socket">' + icon('star') + '</span>'
      const spent = self.used.includes(r) || (r === 'REL_10' && self.pactSpent)
      const usable = !spent && (isActive(r) || r === 'REL_10')
      return `<button class="socket filled ${active === r ? 'selected' : ''} ${spent ? 'spent' : ''}" aria-label="${relics[r].name}" data-tip="${relics[r].name} · ${spent ? 'Spent' : usable ? 'Click to use' : 'Passive'} — ${relics[r].description}" data-do="relic:${r}">${icon(symbols[r])}</button>`
    }).join('')}</div>
    <div class="relic-info">${active ? relics[active].name + ' armed' : self.whisper !== undefined ? 'True load · ' + ['< 60%', '60–89%', '90–100%', '> 100%'][self.whisper] : self.relics.length ? 'Inspect relics to see effects' : 'Draft after each exchange'}</div>
    ${self.exposed !== undefined ? '<div>Sealed weight · ' + self.exposed + 'g</div>' : ''}
  </aside>`
}
export function table(v: Observation, turn: string, ready: boolean, selected: number, active?: Relic) {
  const clumsy = v.self.collateralLost.includes('CONTROL')
  const hand = v.self.hand
  return `${stakes(v, 'player')}${stakes(v, 'ai')}${ledger(v)}${inventory(v, active)}
    <div class="controls">
      <div class="turn">${turn}<span id="timer"></span></div>
      <div class="hand">${hand.map((w, i) => `<button class="piece ${i === selected ? 'selected' : ''}" data-do="pick:${i}" aria-pressed="${i === selected}" aria-label="${w}g weight ${i + 1}" ${ready ? '' : 'disabled'}>${weight(w, i)}</button>`).join('')}</div>
      <div class="actions">
        <button class="primary" data-do="add" ${ready && hand.length ? '' : 'disabled'}>${icon('weight')} Add weight</button>
        <button class="danger" data-do="call" ${ready ? '' : 'disabled'}>${icon('pin')} Pull the pin</button>
      </div>
      <div class="instruction">${clumsy ? 'Picking commits you · 12 seconds' : active === 'REL_06' ? 'False Echo requires 0g or 2g' : 'Select or drag a weight · Hold to soft-place'}</div>
    </div>`
}

export function custom(mode: Mode) {
  const options = (arr: (string | number)[][], value: string | number) =>
    arr
      .map(([id, text]) => `<option value="${id}" ${id === value ? 'selected' : ''}>${text}</option>`)
      .join('')
  return `<form id="settings">
    <label>Opponent<select name="opponent">${options(
      Object.entries(characters).map(([id, ch]) => [id, ch.name]),
      mode.opponentId,
    )}</select></label>
    <p id="quirk">${characters[mode.opponentId].description}</p>
    <label>Intelligence<select name="tier">${options(
      [
        ['low', 'Low'],
        ['standard', 'Standard'],
        ['high', 'High'],
      ],
      mode.aiTier,
    )}</select></label>
    <label>Threshold & rarity<select name="multiplier">${options(
      [
        [0.8, 'Relaxed · 0.8×'],
        [1, 'Standard · 1×'],
        [1.25, 'Cutthroat · 1.25×'],
      ],
      mode.thresholdMultiplier,
    )}</select></label>
    <label>Character gimmick<input name="gimmick" type="checkbox" ${mode.gimmickEnabled ? 'checked' : ''}></label>
    <label>Five stakes · Add Memory<input name="five" type="checkbox" ${mode.fiveStakeMode ? 'checked' : ''}></label>
    <button class="primary">Start new match</button>
  </form>`
}

export const guide = `<article>
  <p>Take your opponent’s senses, then their final stake. Each round you both draw four weights. Two stay sealed.</p>
  <p><b>Add weight</b> to the shared load. Select a weight and press Add, or drag it to the balance. Hold for half a second to soften the sound. The pin holds even during overload.</p>
  <p><b>Pull the pin</b> to reveal the load. Above the threshold, the last to add loses. At or below it, the caller loses. Eight weights release the pin automatically. A safe release starts sudden death.</p>
  <p>Watch the needle and listen. A hollow clink suggests 0g, a thud 2g or 4g, a deep impact 6g. Both exact balance and overload can make the brass groan.</p>
  <p><b>Pool</b> · 0g × 2, 2g × 3, 4g × 3, 6g × 2. The ledger counts unknowns, including weights your rival has played.</p>
  <p>Win to seize a stake, restore one you lost, or take an extra relic when impaired or exactly balanced. Both sides draft after each exchange. Click an active relic before placing.</p>
  <p><b>Keys</b> · 1–4 select, A adds, Shift+A soft-places, P pulls.</p>
</article>`
