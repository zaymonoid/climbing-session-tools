import { atom } from 'jotai/vanilla'
import { atomWithStorage, createJSONStorage } from 'jotai/vanilla/utils'
import { dayKey, span, summarize, summarizeGrades, timer } from './session.js'

// --- State ---
// Every climb ever logged, one log per local day: { "2026-12-01": [{ g, r, t }] }
// This is the climber's only copy: keep the key and the shape.
const KEY = 'volume.sessions.v1'
const storage = createJSONStorage()
const sessionsAtom = atomWithStorage(KEY, {}, storage, { getOnInit: true })
const nowAtom = atom(Date.now()) // advanced every second by tickAtom
const selectedDayAtom = atom(null) // the past day tapped, if any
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
    .map(([day, log]) => ({ day, ...span(log), ...summarize(log) }))
    .toSorted((a, b) => (a.day < b.day ? 1 : -1)),
)

// --- Actions ---
export const tickAtom = atom(null, (_get, set) => set(nowAtom, Date.now()))

// Catch up with the clock and with anything another tab saved while this one was asleep.
export const refreshAtom = atom(null, (_get, set) => {
  set(tickAtom)
  set(sessionsAtom, storage.getItem(KEY, {}))
})

export const logClimbAtom = atom(null, (get, set, { g, r }) => {
  set(refreshAtom)
  set(selectedDayAtom, null)
  const climb = { g, r, t: get(nowAtom) }
  set(sessionsAtom, { ...get(sessionsAtom), [get(dayAtom)]: [...get(logAtom), climb] })
})

export const undoAtom = atom(null, (get, set) => {
  set(refreshAtom)
  const { [get(dayAtom)]: log = NO_CLIMBS, ...others } = get(sessionsAtom)
  if (!log.length) return
  // A day with no climbs left is dropped rather than kept empty.
  set(sessionsAtom, log.length > 1 ? { ...others, [get(dayAtom)]: log.slice(0, -1) } : others)
})

export const toggleDayAtom = atom(null, (get, set, day) =>
  set(selectedDayAtom, get(viewingAtom) === day ? null : day),
)
