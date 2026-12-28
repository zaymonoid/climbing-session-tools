import assert from 'node:assert/strict'
import { test } from 'node:test'
import { asText, timer } from '../src/session.js'

const MIN = 60_000
const start = new Date(2026, 11, 23, 17).getTime()
const log = [
  { g: 2, r: 'flash', t: start },
  { g: 5, r: 'attempt', t: start + 20 * MIN },
  { g: 4, r: 'send', t: start + 80 * MIN },
]

test('the timer runs from the first climb and stops at the last after a long gap', () => {
  assert.equal(timer([], start), null)
  assert.equal(timer(log, start + 90 * MIN).elapsed, 90 * MIN)
  const over = timer(log, start + 300 * MIN)
  assert.equal(over.ended, true)
  assert.equal(over.elapsed, 80 * MIN)
})

test('copied text counts a flash and a send separately, and attempts are not a top grade', () => {
  const text = asText('2026-12-23', log)
  assert.match(text, /3 climbs · 1 flash · 1 send · top V4/)
  assert.match(text, /V2: 1 flash\nV4: 1 send\nV5: 1 attempt$/)
})
