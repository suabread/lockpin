import '@fontsource/cinzel/latin-600.css'
import '@fontsource/eb-garamond/latin-400.css'
import '@fontsource/ibm-plex-sans/latin-400.css'
import './ui/style.css'
import { createScene } from './presentation/scene'
import { GameAudio } from './presentation/audio'
import { Rng } from './core/rng'
import { createMatch, play, observe, rewards, reward, draft, nextRound, bargain } from './core/engine'
import { DEFAULT_MODE, type Action, type Mode, type Relic, type Reward, type Stake } from './core/types'
import { decide, Learner, chooseRelic, chooseReward } from './ai'
import { bar, custom, guide, isActive, label, table } from './ui/table'
import { icon, symbols } from './ui/icons'
import characters from '../data/characters.json'
import dialogue from '../data/dialogue.json'
import relics from '../data/relics.json' with { type: 'json' }

const el = (id: string) => document.getElementById(id)!
const room = createScene(document.querySelector('canvas')!)
const audio = new GameAudio()
const modal = el('overlay')
const fresh = () => crypto.getRandomValues(new Uint32Array(1))[0]
const initial = new URLSearchParams(location.search).get('seed')
let match = createMatch(initial === null ? fresh() : Number(initial) >>> 0)
let rng = new Rng(match.matchSeed ^ 0x5ac939d3)
let learner = new Learner()
let selected = 0,
  active: Relic | undefined,
  pending: Relic | undefined
let ready = false,
  muted = false,
  paused = false,
  locked = false
let clock = 0,
  wait = 0,
  remaining = 0
const player = () => match.participants.player
const view = () => observe(match, 'player')
const rival = () => characters[match.mode.opponentId].name
const lost = (s: Stake) => player().collateralLost.includes(s)
const button = (action: string, text: string, style = 'primary') =>
  `<button class="${style}" data-do="${action}">${text}</button>`
const hideTip = () => (el('hint').style.display = 'none')
function panel(title: string, body: string, subtitle = '', kind = '') {
  hideTip()
  el('table').inert = true
  el('bar').inert = true
  modal.className = 'open ' + kind
  modal.innerHTML = `<section role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1" class="panel">
    ${paused ? '<button class="close" data-do="close" aria-label="Close">' + icon('close') + '</button>' : ''}
    <div class="eyebrow">${subtitle || 'The Lock-Pin Scale'}</div><h2>${title}</h2>${body}</section>`
  modal.querySelector('section')!.focus()
}
function close() {
  modal.className = ''
  modal.innerHTML = ''
  el('table').inert = false
  el('bar').inert = locked
}
function show(turn: string, canAct = false) {
  ready = canAct
  hideTip()
  const v = view()
  el('bar').innerHTML = bar(v, muted)
  el('bar').inert = locked
  el('table').innerHTML = table(v, turn, ready, selected, active)
  document.body.classList.toggle('blind', lost('SIGHT'))
  document.body.classList.toggle('final', player().collateralIntact.length === 1)
  document.body.classList.toggle('clumsy', lost('CONTROL'))
  el('announce').textContent = turn
  room.sync(v)
}
function stopClock() {
  clearInterval(clock)
  clock = 0
}
function startClock() {
  if (!lost('CONTROL') || clock) return
  remaining = 120
  clock = window.setInterval(() => {
    if (paused) return
    const timer = el('timer')
    if (timer) timer.textContent = ' · ' + Math.ceil(remaining / 10) + 's'
    if (--remaining <= 0) act({ type: 'CALL' })
  }, 100)
}
function begin(mode: Mode = DEFAULT_MODE) {
  clearTimeout(wait)
  stopClock()
  audio.reset()
  match = createMatch(fresh(), mode)
  learner = new Learner()
  rng = new Rng(match.matchSeed ^ 0x5ac939d3)
  room.opponent(mode.opponentId)
  paused = locked = false
  pending = undefined
  deal()
}
function deal() {
  room.reset()
  close()
  selected = 0
  active = undefined
  audio.senses(lost('HEARING'), player().collateralIntact.length === 1)
  run()
}
function run() {
  if (match.bargain) {
    show('A bargain')
    panel(
      'A price for sight',
      `<p>Surrender Sight for an immediate rare relic. Your next turn follows the draft.</p><div class="row">${button('accept', 'Surrender sight', 'danger')}${button('refuse', 'Decline')}</div>`,
      rival(),
    )
    return
  }
  if (match.round.turn === 'player') {
    locked = false
    show(match.round.sudden ? 'Sudden death · Your turn' : 'Your turn', true)
    startClock()
  } else {
    locked = true
    show('Opponent’s turn')
    wait = window.setTimeout(() => act(decide(observe(match, 'ai'), rng, learner.rates())), 1200)
  }
}
function act(a: Action) {
  if (paused || match.phase !== 'turn' || match.bargain) return
  if (a.type !== 'SWAP') stopClock()
  ready = false
  active = undefined
  selected = 0
  play(match, a)
  if (a.type === 'SWAP') {
    audio.chime()
    run()
    return
  }
  if (a.type === 'ADD') {
    const v = view()
    room.sync(v, true)
    audio.drop(v.plays.at(-1)!.cue)
  }
  if (!match.result) {
    run()
    return
  }
  locked = true
  show('Pin released')
  const pull = () => {
    audio.vacuum()
    room.vacuum()
    wait = window.setTimeout(() => {
      const r = match.result!
      room.snap(r.loser, r.overload)
      audio.snap(r.overload)
      wait = window.setTimeout(reveal, 540)
    }, 2180)
  }
  if (a.type === 'ADD') wait = window.setTimeout(pull, 430)
  else pull()
}
function reveal() {
  const r = match.result!
  const { threshold, playedHistory } = match.round
  const result = r.overload ? 'Overload' : r.exact ? 'Exact balance' : 'Safe'
  const title = !r.winner
    ? 'Sudden death'
    : r.winner === 'player'
      ? 'You win the round'
      : 'You lose the round'
  const trigger =
    r.caller === null ? 'Automatic release' : (r.caller === 'ai' ? rival() : 'You') + ' pulled the pin'
  const loads = playedHistory
    .map(
      (p) =>
        `<span>${p.actor === 'ai' ? 'Rival' : 'You'} <b>${p.effective}g</b>${p.fakeEcho ? ' (echo)' : ''}</span>`,
    )
    .join('')
  let body = `<p>${trigger}. ${!r.winner ? 'All eight placed safely. No stake lost.' : r.overload ? 'The last to add loses.' : 'The caller loses.'}</p><div class="reveal">${loads}</div>`
  if (match.phase === 'reward') {
    const human = r.winner === 'player'
    const selfChoice = !human && match.mode.gimmickEnabled && match.mode.opponentId === 'old'
    if (human || selfChoice) {
      const options = rewards(match)
      body += `<p>${human ? 'Choose one reward' : 'Choose your sacrifice'}</p><div class="choices">`
      for (const [i, o] of options.entries()) {
        const verb = o.type === 'seize' ? (selfChoice ? 'Give up' : 'Seize') : 'Restore'
        body += button(
          'reward:' + i,
          o.type === 'bonus' ? icon('gem') + ' Extra relic' : icon(o.stake) + verb + ' ' + label[o.stake],
          'option',
        )
      }
      body += '</div>'
    } else body += button('aiReward', 'Settle the stakes')
  } else body += button('next', 'Next round')
  panel(title, body, result + ' · ' + r.sum + 'g / ' + threshold + 'g', 'settle')
  learner.record(playedHistory, threshold, 'player')
}
function exchange(choice: Reward) {
  const win = match.result!.winner === 'player'
  const lines = dialogue[match.mode.opponentId]
  reward(match, choice)
  audio.senses(lost('HEARING'), player().collateralIntact.length === 1)
  let line = '',
    head = ''
  if (choice.type === 'seize') {
    if (win) room.react(choice.stake)
    head = label[choice.stake] + (win ? ' seized' : ' lost')
    line = win
      ? lines[choice.stake]
      : 'You surrender ' + label[choice.stake].toLowerCase() + ' to ' + rival() + '.'
  } else if (choice.type === 'restore' && choice.stake !== 'SELF') {
    head = label[choice.stake] + ' restored'
    line = win
      ? dialogue.restore[choice.stake]
      : rival() + ' reclaims ' + label[choice.stake].toLowerCase() + '.'
  } else {
    head = 'Extra relic'
    line = (win ? 'You take' : rival() + ' takes') + ' another pick in the draft.'
  }
  show(head)
  if (match.phase === 'over') {
    audio.vacuum()
    showEnding()
    return
  }
  audio.chime()
  panel(
    head,
    `<blockquote>${line}</blockquote>${button('continue', 'Draft relics')}`,
    win && choice.type === 'restore' ? 'Your senses' : rival(),
    'settle',
  )
}
function processDraft() {
  close()
  while (match.phase === 'draft' && match.drafting === 'ai') {
    const pick = chooseRelic(match.draft, observe(match, 'ai'), rng)
    draft(match, pick.relic, pick.sacrifice)
  }
  if (match.phase === 'draft') {
    const list = pending ? player().relics : match.draft
    const cards = list
      .map((id) => {
        const r = relics[id]
        return button(
          'card:' + id,
          `<small>${r.rarity}</small>${icon(symbols[id])}<strong>${r.name}</strong><span>${r.description}</span>`,
          'card ' + r.rarity,
        )
      })
      .join('')
    panel(
      pending ? 'Sacrifice a relic' : 'Choose a relic',
      `
      ${pending ? '<p>Replace one for ' + relics[pending].name + '. Next threshold +2g.</p>' : ''}
      <div class="cards">${cards}</div>${pending ? button('back', 'Back', 'text') : ''}`,
      match.result ? 'Round ' + match.round.index + ' · Relic draft' : 'A rare bargain',
    )
    return
  }
  if (match.phase === 'between') nextRound(match)
  deal()
}
function pick(id: Relic) {
  if (!pending && player().relics.length >= player().slots) {
    pending = id
  } else {
    draft(match, pending ?? id, pending ? id : undefined)
    pending = undefined
    audio.chime()
  }
  processDraft()
}
function place(soft: boolean) {
  if (!ready) return
  if (active === 'REL_06' && player().hand[selected] > 2) {
    el('announce').textContent = 'Choose 0g or 2g for False Echo'
    document.querySelector('.instruction')!.textContent = 'Choose 0g or 2g for False Echo'
    return
  }
  const action: Action = {
    type: 'ADD',
    index: selected,
    active: active && isActive(active) ? active : undefined,
    soft: soft && !lost('CONTROL'),
  }
  if (lost('CONTROL')) {
    ready = false
    locked = true
    stopClock()
    show('Committed')
    wait = window.setTimeout(() => act(action), 300)
  } else act(action)
}
function select(i: number) {
  if (!ready || i >= player().hand.length) return
  selected = i
  if (lost('CONTROL')) place(false)
  else show(match.round.sudden ? 'Sudden death · Your turn' : 'Your turn', true)
}
function use(id: Relic) {
  if (!ready || !player().relics.includes(id) || player().used.includes(id)) return
  if (id === 'REL_10' && !player().pactSpent) {
    act({ type: 'SWAP' })
    return
  }
  if (isActive(id)) {
    active = active === id ? undefined : id
    show('Your turn', true)
  }
}
let fromEnd = false
function dispatch(key: string, soft = false) {
  const [cmd, arg] = key.split(':')
  switch (cmd) {
    case 'sound':
      muted = !muted
      audio.mute(muted)
      el('bar').innerHTML = bar(view(), muted)
      hideTip()
      break
    case 'custom':
    case 'lobby':
    case 'help':
      fromEnd = cmd === 'lobby'
      paused = true
      if (cmd === 'help') panel('How to play', guide + button('close', 'Return to table'))
      else panel('Custom mode', custom(match.mode), 'New match')
      break
    case 'close':
      paused = false
      close()
      if (fromEnd) showEnding()
      break
    case 'restart':
      begin(match.mode)
      break
    case 'pick':
      select(+arg)
      break
    case 'add':
      if (ready) place(soft)
      break
    case 'call':
      if (ready) act({ type: 'CALL' })
      break
    case 'relic':
      use(arg as Relic)
      break
    case 'reward':
      exchange(rewards(match)[+arg])
      break
    case 'aiReward':
      exchange(chooseReward(rewards(match), observe(match, 'ai'), rng))
      break
    case 'accept':
    case 'refuse':
      bargain(match, cmd === 'accept')
      audio.senses(lost('HEARING'), player().collateralIntact.length === 1)
      processDraft()
      break
    case 'card':
      pick(arg as Relic)
      break
    case 'back':
      pending = undefined
      processDraft()
      break
    case 'continue':
    case 'next':
      processDraft()
      break
  }
}
function showEnding() {
  const win = match.result!.winner === 'player'
  const lines = dialogue[match.mode.opponentId]
  panel(
    win ? 'The table is yours' : 'Your name is lost',
    `<blockquote>“${win ? lines.SELF : lines.victory}”</blockquote>
    <div class="row">${button('restart', 'Play again')}${button('lobby', 'Custom mode', 'option')}</div>`,
    rival() + ' · Round ' + match.round.index,
    'end',
  )
}

document.addEventListener('submit', (event) => {
  event.preventDefault()
  const data = new FormData(event.target as HTMLFormElement)
  begin({
    opponentId: data.get('opponent') as Mode['opponentId'],
    aiTier: data.get('tier') as Mode['aiTier'],
    thresholdMultiplier: Number(data.get('multiplier')) as Mode['thresholdMultiplier'],
    gimmickEnabled: data.has('gimmick'),
    fiveStakeMode: data.has('five'),
  })
})
document.addEventListener('change', (event) => {
  const target = event.target as HTMLSelectElement
  if (target.name === 'opponent')
    el('quirk').textContent = characters[target.value as Mode['opponentId']].description
})
document.addEventListener('keydown', (e) => {
  audio.unlock()
  if (e.key === 'Escape' && paused) dispatch('close')
  if (!ready || paused || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
  if (e.key.toLowerCase() === 'p') act({ type: 'CALL' })
  if (e.key.toLowerCase() === 'a') place(e.shiftKey)
  if (/^[1-4]$/.test(e.key)) select(+e.key - 1)
})
let down = 0,
  dragging = -1,
  startY = 0
const target = (e: Event) => (e.target as Element).closest<HTMLElement>('[data-do]')
document.addEventListener('pointerdown', (e) => {
  audio.unlock()
  down = performance.now()
  const key = target(e)?.dataset.do
  if (ready && key?.startsWith('pick:')) {
    dragging = +key.split(':')[1]
    startY = e.clientY
    if (lost('CONTROL')) {
      select(dragging)
      dragging = -1
      return
    }
    el('drag').innerHTML = target(e)!.innerHTML
    target(e)!.setPointerCapture(e.pointerId)
  }
})
document.addEventListener('pointermove', (e) => {
  if (dragging < 0 || !ready) return
  Object.assign(el('drag').style, {
    display: Math.abs(startY - e.clientY) > 12 ? 'block' : 'none',
    left: e.clientX + 'px',
    top: e.clientY + 'px',
  })
})
function cancelDrag() {
  dragging = -1
  el('drag').style.display = 'none'
}
document.addEventListener('pointercancel', cancelDrag)
document.addEventListener('pointerup', (e) => {
  const i = dragging
  cancelDrag()
  if (!ready || i < 0) return
  const hold = performance.now() - down >= 500
  if (e.clientY < innerHeight * 0.69 || hold) {
    selected = i
    place(hold)
  }
})
document.addEventListener('click', (e) => {
  const key = target(e)?.dataset.do
  if (key) dispatch(key, e.detail > 0 && performance.now() - down >= 500)
})
for (const name of ['pointerover', 'focusin']) {
  document.addEventListener(name, (e) => {
    const o = (e.target as Element).closest<HTMLElement>('[data-tip]')
    const hint = el('hint')
    if (!o) {
      hideTip()
      return
    }
    const r = o.getBoundingClientRect()
    hint.textContent = o.dataset.tip!
    hint.style.display = 'block'
    hint.style.left =
      Math.max(10, Math.min(innerWidth - hint.offsetWidth - 10, r.x + (r.width - hint.offsetWidth) / 2)) +
      'px'
    hint.style.top = (r.y > innerHeight * 0.5 ? r.y - hint.offsetHeight - 10 : r.bottom + 10) + 'px'
  })
}
document.addEventListener('pointerout', hideTip)
document.addEventListener('focusout', hideTip)
deal()
