import { atom } from 'jotai/vanilla'
import { atomWithStorage } from 'jotai/vanilla/utils'
import {
  addClimb,
  dayKey,
  removeLastClimb,
  summarize,
  summarizeGrades,
  timeClimbing,
  timer,
} from './session.js'
import { historyStorage, isUnreadable } from './storage.js'

// --- State ---
// Every climb ever logged, one log per local day: { "2026-12-01": [{ g, r, t }] }
// This is the climber's only copy: keep the key and the shape.
const KEY = 'volume.sessions.v1'
const sessionsAtom = atomWithStorage(KEY, {}, historyStorage, { getOnInit: true })
const nowAtom = atom(Date.now()) // advanced every second by tickAtom
const selectedDayAtom = atom(null) // the past day tapped, if any
// A problem with saved data to tell the climber about, or null.
export const noticeAtom = atom(
  isUnreadable(KEY) ? "Couldn't read your past sessions. The saved data has been kept." : null,
)
export const copyResultAtom = atom(null) // 'ok' or 'failed' just after copying

// --- Derived state ---
const NO_CLIMBS = []
export const dayAtom = atom((get) => dayKey(get(nowAtom))) // rolls over at midnight
const logAtom = atom((get) => get(sessionsAtom)[get(dayAtom)] ?? NO_CLIMBS)
export const summaryAtom = atom((get) => summarize(get(logAtom)))
export const gradesAtom = atom((get) => summarizeGrades(get(logAtom)))
export const lastClimbAtom = atom((get) => get(logAtom).at(-1))
export const timerAtom = atom((get) => timer(get(logAtom), get(nowAtom)))

// The past day being looked at; null means today.
export const viewingAtom = atom((get) => {
  const day = get(selectedDayAtom)
  return day !== get(dayAtom) && get(sessionsAtom)[day] ? day : null
})
// The day and log that the histogram and Copy use.
export const shownAtom = atom((get) => {
  const viewing = get(viewingAtom)
  return viewing
    ? { day: viewing, log: get(sessionsAtom)[viewing] }
    : { day: get(dayAtom), log: get(logAtom) }
})
export const shownGradesAtom = atom((get) => summarizeGrades(get(shownAtom).log))
export const pastAtom = atom((get) =>
  Object.entries(get(sessionsAtom))
    .filter(([day, log]) => day !== get(dayAtom) && log.length)
    .map(([day, log]) => ({ day, time: timeClimbing(log), ...summarize(log) }))
    .toSorted((a, b) => (a.day < b.day ? 1 : -1)),
)

// --- Actions ---
export const tickAtom = atom(null, (_get, set) => set(nowAtom, Date.now()))

// Change the history: start from what is saved now, save the result, and only then show it.
const changeSessions = (set, change) => {
  const next = change(historyStorage.getItem(KEY, {}))
  try {
    historyStorage.setItem(KEY, next)
  } catch {
    set(noticeAtom, "Couldn't save. Your phone may be out of storage.")
    return false
  }
  set(noticeAtom, null)
  set(sessionsAtom, next) // saves the same text again, which is harmless
  return true
}

// Returns whether the climb was saved.
export const logClimbAtom = atom(null, (get, set, { g, r }) => {
  set(tickAtom)
  const climb = { g, r, t: get(nowAtom) }
  const saved = changeSessions(set, (sessions) => addClimb(sessions, get(dayAtom), climb))
  if (saved) set(selectedDayAtom, null)
  return saved
})

export const undoAtom = atom(null, (get, set) => {
  set(tickAtom)
  changeSessions(set, (sessions) => removeLastClimb(sessions, get(dayAtom)))
})

export const toggleDayAtom = atom(null, (get, set, day) =>
  set(selectedDayAtom, get(viewingAtom) === day ? null : day),
)
