import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { beforeEach, test } from 'node:test'
import { createStore } from 'jotai/vanilla'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

const KEY = 'volume.sessions.v1'
const saved = new Map()
let room = Infinity // characters a single value may hold, to stand in for a full phone
globalThis.localStorage = {
  getItem: (key) => saved.get(key) ?? null,
  setItem: (key, text) => {
    if (text.length > room) throw new Error('QuotaExceededError')
    saved.set(key, text)
  },
  removeItem: (key) => saved.delete(key),
}
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
const events = new EventTarget()
globalThis.addEventListener = events.addEventListener.bind(events)
globalThis.removeEventListener = events.removeEventListener.bind(events)

// Open the app as if for the first time: fresh atoms over whatever is saved.
let opened = 0
const open = async () => {
  const state = await import(`../src/state.js?${opened++}`)
  const store = createStore()
  store.sub(state.pastAtom, () => {})
  return { ...state, ...store }
}
const history = () => JSON.parse(saved.get(KEY))
const grades = () => Object.values(history()).flatMap((log) => log.map((climb) => climb.g))
const comeBack = () => document.dispatchEvent(new Event('visibilitychange'))

beforeEach(() => {
  saved.clear()
  room = Infinity
})

test('logging and undoing save each step, and undoing the last climb drops the day', async () => {
  const app = await open()
  assert.equal(app.set(app.logClimbAtom, { g: 2, r: 'flash' }), true)
  app.set(app.logClimbAtom, { g: 4, r: 'send' })
  assert.deepEqual(grades(), [2, 4])
  app.set(app.undoAtom)
  assert.deepEqual(grades(), [2])
  app.set(app.undoAtom)
  assert.deepEqual(history(), {})
})

test('unreadable history survives coming back to the app, and logging', async () => {
  for (const text of ['{"2026-12-20":[{"g":3', 'null', '[]', '"x"', '{"2026-12-20":5}']) {
    saved.clear()
    saved.set(KEY, text)
    const app = await open()
    assert.match(app.get(app.noticeAtom), /Couldn't read/)
    comeBack()
    assert.equal(saved.get(KEY), text)
    app.set(app.logClimbAtom, { g: 1, r: 'send' })
    assert.deepEqual(grades(), [1])
    const kept = [...saved].filter(([key]) => key.startsWith(`${KEY}.unreadable.`))
    assert.deepEqual(
      kept.map(([, value]) => value),
      [text],
    )
  }
})

test('a climb that could not be saved is not shown, so undo cannot remove an earlier one', async () => {
  const app = await open()
  app.set(app.logClimbAtom, { g: 2, r: 'flash' })
  room = saved.get(KEY).length
  assert.equal(app.set(app.logClimbAtom, { g: 4, r: 'send' }), false)
  assert.equal(app.get(app.lastClimbAtom).g, 2)
  assert.match(app.get(app.noticeAtom), /Couldn't save/)
  assert.deepEqual(grades(), [2])
  room = Infinity
  app.set(app.logClimbAtom, { g: 5, r: 'send' })
  assert.equal(app.get(app.noticeAtom), null)
  assert.deepEqual(grades(), [2, 5])
})

test('climbs saved by another tab are kept, and shown on coming back', async () => {
  const [a, b] = [await open(), await open()]
  a.set(a.logClimbAtom, { g: 1, r: 'send' })
  b.set(b.logClimbAtom, { g: 2, r: 'send' })
  assert.deepEqual(grades(), [1, 2])
  comeBack()
  assert.equal(a.get(a.summaryAtom).total, 2)
})

test('the service worker caches every file the app loads', () => {
  const worker = read('../src/sw.js')
  for (const file of readdirSync(new URL('../src', import.meta.url)))
    if (file.endsWith('.js') && file !== 'sw.js') assert.ok(worker.includes(`'/${file}'`), file)
  const { jotai } = JSON.parse(read('../package.json')).devDependencies
  assert.ok(worker.includes(`jotai@${jotai}/`))
  assert.equal(read('../src/index.html').split(`jotai@${jotai}/es2022/`).length, 3)
})
