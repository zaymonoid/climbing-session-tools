// Pure session logic: no storage, no DOM.
// A log is a day's climbs in order: [{ g: grade, r: result, t: time }]
export const GRADES = [0, 1, 2, 3, 4, 5, 6, 7]
export const TYPES = [
  ['attempt', 'Attempt', 'a'],
  ['flash', 'Flash', 'f'],
  ['send', 'Send', 's'],
]

// Saved text back into sessions, or null if it isn't a history we can read.
export const parseSessions = (text) => {
  try {
    const value = JSON.parse(text)
    const isHistory = value && !Array.isArray(value) && Object.values(value).every(Array.isArray)
    return typeof value === 'object' && isHistory ? value : null
  } catch {
    return null
  }
}

export const addClimb = (sessions, day, climb) => ({
  ...sessions,
  [day]: [...(sessions[day] ?? []), climb],
})
// A day with no climbs left is dropped rather than kept empty.
export const removeLastClimb = (sessions, day) => {
  const { [day]: log = [], ...others } = sessions
  return log.length > 1 ? { ...others, [day]: log.slice(0, -1) } : others
}

export const dayKey = (time) => {
  const d = new Date(time)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const dayLabel = (d) =>
  new Date(d + 'T12:00').toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

// "1 flash", "2 flashes"
const WORDS = {
  climb: ['climb', 'climbs'],
  flash: ['flash', 'flashes'],
  send: ['send', 'sends'],
  attempt: ['attempt', 'attempts'],
}
export const noun = (n, what) => WORDS[what][n === 1 ? 0 : 1]
export const count = (n, what) => `${n} ${noun(n, what)}`

// Each climb counts once: a flash is not also a send.
export const summarize = (log) => {
  const by = (r) => log.filter((e) => e.r === r).length
  const flash = by('flash'),
    send = by('send'),
    attempt = by('attempt')
  const sent = log.filter((e) => e.r !== 'attempt')
  return {
    flash,
    send,
    attempt,
    total: log.length,
    top: sent.length ? Math.max(...sent.map((e) => e.g)) : null,
  }
}

// One summary per grade, in GRADES order.
export const summarizeGrades = (log) =>
  GRADES.map((g) => ({ g, ...summarize(log.filter((e) => e.g === g)) }))

// After a long gap with nothing logged, the visit to the gym is over. A later climb the same day
// starts a new one, so the hours between are never counted.
const IDLE_MS = 90 * 60 * 1000
export const clock = (ms) => {
  const m = Math.floor(ms / 60000),
    h = Math.floor(m / 60)
  return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`
}
export const hms = (ms) => {
  const t = Math.floor(ms / 1000),
    h = Math.floor(t / 3600),
    m = Math.floor(t / 60) % 60,
    s = t % 60
  return `${h ? h + ':' + String(m).padStart(2, '0') : m}:${String(s).padStart(2, '0')}`
}
export const hhmm = (t) =>
  new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

// A day's visits in order: [{ start, end }]
export const visits = (log) =>
  log.reduce((found, { t }) => {
    const last = found.at(-1)
    return last && t - last.end <= IDLE_MS
      ? [...found.slice(0, -1), { ...last, end: t }]
      : [...found, { start: t, end: t }]
  }, [])
export const timeClimbing = (log) => visits(log).reduce((ms, v) => ms + v.end - v.start, 0)

// What the timer shows at `now`: the latest visit, frozen once over; null before the first climb.
export const timer = (log, now) => {
  const visit = visits(log).at(-1)
  if (!visit) return null
  const ended = now - visit.end > IDLE_MS
  return { ended, elapsed: (ended ? visit.end : now) - visit.start }
}

export function asText(day, log) {
  const s = summarize(log)
  const date = new Date(day + 'T12:00').toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const lines = [`Session · ${date}`]
  if (log.length) {
    const times = visits(log).map((v) => `${hhmm(v.start)}–${hhmm(v.end)}`)
    lines.push(`${times.join(', ')} (${clock(timeClimbing(log))})`)
  }
  lines.push(
    `${count(s.total, 'climb')} · ${count(s.flash, 'flash')} · ${count(s.send, 'send')}${s.top == null ? '' : ' · top V' + s.top}`,
    '',
  )
  for (const p of summarizeGrades(log)) {
    if (!p.total) continue
    const parts = ['flash', 'send', 'attempt'].filter((r) => p[r]).map((r) => count(p[r], r))
    lines.push(`V${p.g}: ${parts.join(', ')}`)
  }
  return lines.join('\n')
}
