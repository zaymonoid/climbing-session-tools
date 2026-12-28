import assert from 'node:assert/strict'
import { test } from 'node:test'
import { edgePoint } from '../src/effects.js'

test('points run clockwise around the button edge and face outwards', () => {
  assert.deepEqual(edgePoint(10, 90, 50), { x: 10, y: 0, out: [0, -1] })
  assert.deepEqual(edgePoint(100, 90, 50), { x: 90, y: 10, out: [1, 0] })
  assert.deepEqual(edgePoint(150, 90, 50), { x: 80, y: 50, out: [0, 1] })
  assert.deepEqual(edgePoint(240, 90, 50), { x: 0, y: 40, out: [-1, 0] })
})
