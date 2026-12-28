import { createStore } from 'jotai/vanilla'
import { celebrate } from './effects.js'
import { GRADES, TYPES, asText, clock, count, dayLabel, hms, noun } from './session.js'
import {
  copyResultAtom,
  dayAtom,
  gradesAtom,
  lastClimbAtom,
  logClimbAtom,
  noticeAtom,
  pastAtom,
  shownAtom,
  shownGradesAtom,
  summaryAtom,
  tickAtom,
  timerAtom,
  toggleDayAtom,
  undoAtom,
  viewingAtom,
} from './state.js'

const store = createStore()
const { get, set } = store
const $ = (id) => document.getElementById(id)
const BOLT =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>'

// --- View: each function draws one part of the page from its atoms ---
function renderDate() {
  $('d').textContent = new Date(get(dayAtom) + 'T12:00').toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  })
}

function renderTimer() {
  const t = get(timerAtom)
  $('timer').className = 'timer ' + (!t || t.ended ? 'idle' : 'live')
  $('tt').textContent = t ? hms(t.elapsed) : '0:00'
}

// Results in bar order, matching the segments in index.html.
const MIX = ['flash', 'send', 'attempt']

function renderSummary() {
  const s = get(summaryAtom)
  $('total').textContent = s.total
    ? `${count(s.total, 'climb')}${s.top == null ? '' : ' · top V' + s.top}`
    : 'Starts with your first climb'
  MIX.forEach((r, i) => {
    const segment = $('mix').children[i]
    segment.classList.toggle('on', s[r] > 0)
    segment.style.flexGrow = s[r]
  })
  $('counts').innerHTML = MIX.map(
    (r) =>
      `<span class="${s[r] ? '' : 'none'}" style="--c: var(--${r})"><b>${s[r]}</b> ${noun(s[r], r)}</span>`,
  ).join('')
}

// The buttons are built once and only their counts change, so a tap's effect is never cut short.
$('grades').innerHTML = GRADES.map(
  (g) =>
    `<div class="r"><span class="g">V${g}</span>${TYPES.map(
      ([r, label, c]) =>
        `<button class="act ${c}" data-g="${g}" data-r="${r}"><span class="lab">${r === 'flash' ? BOLT : ''}${label}</span><sup></sup></button>`,
    ).join('')}</div>`,
).join('')

function renderGrades() {
  get(gradesAtom).forEach((p, i) => {
    for (const b of $('grades').children[i].querySelectorAll('button'))
      b.querySelector('sup').textContent = p[b.dataset.r] || ''
  })
}

function renderUndo() {
  const last = get(lastClimbAtom)
  $('undo').disabled = !last
  $('undo').textContent = last ? `Undo ${last.r} · V${last.g}` : 'Undo'
}

function renderCopy() {
  const viewing = get(viewingAtom),
    result = get(copyResultAtom)
  $('copy').disabled = !get(shownAtom).log.length
  $('copy').textContent =
    result === 'ok'
      ? 'Copied'
      : result === 'failed'
        ? 'Copy failed'
        : viewing
          ? `Copy ${dayLabel(viewing)}`
          : 'Copy'
}

function histogram(per) {
  const max = Math.max(...per.map((p) => p.total))
  if (!max) return '<div class="empty">Log a climb to see the spread</div>'
  const h = (n) => `${(n / max) * 120}px`
  return `<div class="bars">${per
    .map(
      (p) =>
        `<div class="col">${p.total ? `<div class="v">${p.total}</div>` : ''}${[
          ['a', p.attempt],
          ['s', p.send],
          ['f', p.flash],
        ]
          .filter(([, n]) => n)
          .map(([c, n]) => `<div class="seg ${c}" style="height:${h(n)}"></div>`)
          .join('')}</div>`,
    )
    .join('')}</div><div class="xl">${GRADES.map((g) => `<span>V${g}</span>`).join('')}</div>`
}

function renderHistogram() {
  const viewing = get(viewingAtom)
  $('ht').textContent = viewing ? dayLabel(viewing) : ''
  $('hist').innerHTML = histogram(get(shownGradesAtom))
}

function renderPast() {
  const viewing = get(viewingAtom)
  $('past').innerHTML =
    get(pastAtom)
      .map(
        (p) =>
          `<button class="p${p.day === viewing ? ' on' : ''}" data-day="${p.day}"><span><b>${dayLabel(p.day)}</b><br>${clock(p.time)}</span><span>${count(p.flash, 'flash')} · ${count(p.send, 'send')}<br>${count(p.total, 'climb')}${p.top == null ? '' : ' · top V' + p.top}</span></button>`,
      )
      .join('') || '<div class="empty">No past sessions yet</div>'
}

function renderNotice() {
  $('notice').hidden = !get(noticeAtom)
  $('notice').textContent = get(noticeAtom) ?? ''
}

// Draw now, and again whenever any of the atoms change.
function draw(render, ...atoms) {
  render()
  atoms.forEach((a) => store.sub(a, render))
}
draw(renderNotice, noticeAtom)
draw(renderDate, dayAtom)
draw(renderTimer, timerAtom)
draw(renderSummary, summaryAtom)
draw(renderGrades, gradesAtom)
draw(renderUndo, lastClimbAtom)
draw(renderCopy, shownAtom, copyResultAtom)
draw(renderHistogram, shownGradesAtom)
draw(renderPast, pastAtom, viewingAtom)

// --- Events ---
$('grades').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-g]')
  if (!b) return
  const { g, r } = b.dataset
  if (!set(logClimbAtom, { g: +g, r })) return
  navigator.vibrate?.(10)
  celebrate(b, r)
})

$('past').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-day]')
  if (!b) return
  set(toggleDayAtom, b.dataset.day)
  $('hist').parentElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
})

$('notice').addEventListener('click', () => set(noticeAtom, null))

$('undo').addEventListener('click', () => set(undoAtom))

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {}
  const ta = Object.assign(document.createElement('textarea'), { value: text })
  document.body.append(ta)
  ta.select()
  const ok = document.execCommand('copy')
  ta.remove()
  return ok
}

$('copy').addEventListener('click', async () => {
  const { day, log } = get(shownAtom)
  set(copyResultAtom, (await copyText(asText(day, log))) ? 'ok' : 'failed')
  setTimeout(() => set(copyResultAtom, null), 1400)
})

setInterval(() => set(tickAtom), 1000)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') set(tickAtom)
})

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')

// Ask the browser not to evict our data under storage pressure. Granted silently for installed apps;
// harmless if refused. Retried after the first log since some browsers want prior engagement.
const persist = () => navigator.storage?.persist?.().catch(() => {})
persist()
$('grades').addEventListener('click', persist, { once: true })
