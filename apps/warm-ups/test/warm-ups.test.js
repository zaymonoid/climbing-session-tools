import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { createStore } from 'jotai/vanilla';
import { DRILLS, LIST, dailyLists, isWall } from '../src/drills.js';

const days = Array.from({ length: 365 }, (_, i) => `day-${i}`);

test('both lists hold ten different drills and differ only where a wall drill was swapped', () => {
  for (const day of days) {
    const { withWall, withoutWall } = dailyLists(day);
    assert.equal(new Set(withWall).size, LIST);
    assert.equal(new Set(withoutWall).size, LIST);
    assert.ok(!withoutWall.some(isWall));
    assert.ok(withWall.every((id, i) => isWall(id) || id === withoutWall[i]));
  }
});

test('ids are unique, and removing a drill replaces only that one in a list', () => {
  assert.equal(new Set(DRILLS.map((d) => d.id)).size, DRILLS.length);
  const before = days.map((day) => dailyLists(day).withWall);
  const removed = DRILLS.shift();
  try {
    days.forEach((day, i) => {
      const after = dailyLists(day).withWall;
      const kept = before[i].filter((id) => id !== removed.id);
      assert.deepEqual(after.slice(0, kept.length), kept);
    });
  } finally {
    DRILLS.unshift(removed);
  }
});

test('rolling just after midnight rolls the new day', async () => {
  const saved = new Map();
  globalThis.localStorage = {
    getItem: (key) => saved.get(key) ?? null,
    setItem: (key, text) => saved.set(key, text),
    removeItem: (key) => saved.delete(key),
  };
  globalThis.window = { localStorage };
  mock.timers.enable({ apis: ['Date'], now: new Date(2027, 0, 5, 23, 59) });
  const state = await import('../src/state.js');
  const { get, set } = createStore();
  assert.deepEqual(set(state.rollAtom), [0, 1, 2, 3, 4]);
  for (const row of [0, 1, 2, 3, 4]) set(state.landAtom, row);
  mock.timers.setTime(new Date(2027, 0, 6, 0, 1).getTime());
  assert.deepEqual(set(state.rollAtom), [0, 1, 2, 3, 4]);
  assert.equal(get(state.dayAtom), '2027-01-06');
  assert.equal(get(state.rowsAtom).length, 5);
});
