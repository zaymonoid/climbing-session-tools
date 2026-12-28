import { parseSessions } from './session.js'

// The climber's only copy of their history, so reading never writes, and a failed write throws.
// Shaped for Jotai's atomWithStorage.
const readText = (key) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null // storage is blocked
  }
}

export const isUnreadable = (key) => {
  const text = readText(key)
  return text !== null && parseSessions(text) === null
}

export const historyStorage = {
  getItem: (key, initial) => parseSessions(readText(key)) ?? initial,
  setItem: (key, sessions) => {
    // Keep anything we couldn't read before writing over it.
    if (isUnreadable(key)) localStorage.setItem(`${key}.unreadable.${Date.now()}`, readText(key))
    localStorage.setItem(key, JSON.stringify(sessions))
  },
  removeItem: (key) => localStorage.removeItem(key),
  // Pick up what another tab saved: as it happens, or on coming back if this one was asleep.
  subscribe: (key, callback, initial) => {
    const reread = () => callback(historyStorage.getItem(key, initial))
    const onStorage = (e) => e.key === key && reread()
    const onVisible = () => document.visibilityState === 'visible' && reread()
    addEventListener('storage', onStorage)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  },
}
