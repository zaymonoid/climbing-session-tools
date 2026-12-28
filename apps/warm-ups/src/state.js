import { atom } from 'jotai/vanilla';
import { atomWithStorage, createJSONStorage } from 'jotai/vanilla/utils';
import { BATCH, DRILLS, LIST, byId, dailyLists, dayKey, isWall } from './drills.js';

// --- State ---
const storage = createJSONStorage(undefined, {
  // JSON has no Set, so store one as {set:[...]}
  replacer: (_, v) => (v instanceof Set ? { set: [...v] } : v),
  reviver: (_, v) => (Array.isArray(v?.set) ? new Set(v.set) : v),
});
const stored = (key, initial) => atomWithStorage(key, initial, storage, { getOnInit: true });
export const dayAtom = atom(dayKey(new Date()));
// A stored value that belongs to one day and reads as `initial` on any other.
function storedToday(key, initial) {
  const record = stored(key, { day: '', value: initial });
  return atom(
    (get) => {
      const r = get(record);
      return r.day === get(dayAtom) ? r.value : initial;
    },
    (get, set, value) => set(record, { day: get(dayAtom), value }),
  );
}
export const useWallAtom = stored('warm-ups-spray', false); // off by default: these drills can intimidate beginners
export const revealedAtom = storedToday('warm-ups-revealed', 0); // how many of the day's list have been rolled
const tickedAtom = storedToday('warm-ups-ticked', new Set()); // drill ids, shared by both lists
const openAtom = atom(new Set()); // drill ids with their details expanded
const spinningAtom = atom(new Set()); // row indexes still rolling

// --- Derived state ---
const listsAtom = atom((get) => dailyLists(get(dayAtom)));
const listAtom = atom((get) =>
  get(useWallAtom) ? get(listsAtom).withWall : get(listsAtom).withoutWall,
);
export const rowsAtom = atom((get) =>
  get(listAtom)
    .slice(0, get(revealedAtom))
    .map((id, i) => ({
      drill: byId.get(id),
      done: get(tickedAtom).has(id),
      open: get(openAtom).has(id),
      spinning: get(spinningAtom).has(i),
    })),
);
// Titles to flick through while a row spins.
export const namesAtom = atom((get) =>
  DRILLS.filter((d) => get(useWallAtom) || !isWall(d.id)).map((d) => d.t),
);
export const rollingAtom = atom((get) => get(spinningAtom).size > 0);
// How many drills "Roll another" would add; 0 until everything showing is ticked.
export const nextAtom = atom((get) => {
  const rows = get(rowsAtom);
  return rows.length && !get(rollingAtom) && rows.every((r) => r.done)
    ? Math.min(BATCH, LIST - rows.length)
    : 0;
});

// --- Actions ---
const flip = (set, x) => {
  const s = new Set(set);
  if (!s.delete(x)) s.add(x);
  return s;
};
export const tickAtom = atom(null, (get, set, id) => set(tickedAtom, flip(get(tickedAtom), id)));
export const expandAtom = atom(null, (get, set, id) => set(openAtom, flip(get(openAtom), id)));
export const landAtom = atom(null, (get, set, i) =>
  set(spinningAtom, new Set([...get(spinningAtom)].filter((x) => x !== i))),
);
// Move to today's lists, unless rows are still landing on the old ones.
export const refreshDayAtom = atom(null, (get, set) => {
  if (!get(rollingAtom)) set(dayAtom, dayKey(new Date()));
});
// Reveal the next batch, spinning; returns the row indexes to animate.
export const rollAtom = atom(null, (get, set) => {
  set(refreshDayAtom); // in case midnight passed since the last check
  const from = get(revealedAtom),
    to = Math.min(LIST, from + BATCH),
    added = Array.from({ length: to - from }, (_, i) => from + i);
  set(spinningAtom, new Set(added));
  set(revealedAtom, to);
  return added;
});
