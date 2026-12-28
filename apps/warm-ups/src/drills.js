// The drills and the rule that picks each day's lists. No storage, no DOM.
export const LIST = 10; // drills in a day's list
export const BATCH = 5; // how many each roll reveals
// Tags drills that need a board or spray wall; only used if the climber opts in. Short, so it fits beside any title.
const WALL = 'Board';
// Ticks are saved by id: give new drills the next number, and never renumber or reuse one.
export const DRILLS = [
  { id: 1, t: 'Hover hands' },
  { id: 2, t: 'Toe screwing' },
  { id: 3, t: 'Pull on and do a single move', g: WALL, b: 'Heinous tension.' },
  { id: 4, t: 'Single leg climbing' },
  { id: 5, t: 'Single arm climbing' },
  { id: 6, t: 'Both hands at the same time' },
  { id: 7, t: 'Lemay, drop lemay', b: 'Drop lemay = lemay with heel.' },
  { id: 8, t: 'Flag every move' },
  {
    id: 9,
    t: 'Deadpoint accuracy ladder',
    b: "Same deadpoint to a small hold, extending further each round by moving to lower feet or a worse starting hold. Then work backwards and do it as statically as you can. The aim is control. Pregrip too: shape your hand into the grip the hold needs while it's still in the air.",
  },
  { id: 10, t: 'Progressive hold removal' },
  { id: 11, t: 'Pregrip every hold' },
  {
    id: 12,
    t: 'Toe stab',
    g: 'Floor',
    b: 'Stand ~2 ft from the wall on one leg. With the other foot, place your big toe on a foothold quietly, first time, then bring it back. 20 per foot. Harder: high or awkward holds.',
  },
  {
    id: 13,
    t: 'Sloth / monkey',
    b: 'Climb a problem as a sloth: slow and controlled but always moving, no real pauses. Then as a monkey: fast tempo, experimenting with different sequences.',
  },
  {
    id: 14,
    t: 'The robot',
    b: "On an easy climb, move one limb at a time and nothing else. Lift it, hover it, then place it. If you can't hover, your position is off: fix it first. Only shift your body while all four points are on.",
    v: 'https://youtu.be/MSoKP919jxo?t=36',
  },
  {
    id: 15,
    t: 'Pogoing limbs',
    b: 'Climb a route four times, picking a different limb each lap. That limb never touches the wall; swing it to drive you to the next position. Aim to land a foot first rather than grabbing straight for a hand: the catch is smoother.',
    v: 'https://youtu.be/MSoKP919jxo?t=230',
  },
  {
    id: 16,
    t: 'One touch',
    b: 'Climb a boulder where every hand and foot stays exactly where you first place it: no bumping, no readjusting. Game: a partner watches and calls any bump or shuffle, and you start again. Harder: on a boulder around your flash grade, do three attempts and count your readjustments; each attempt, readjust one fewer time.',
  },
  {
    id: 17,
    t: 'Low gear traverse',
    g: WALL,
    b: 'Stay at the bottom of the wall and traverse side to side, using every handhold with small moves. Falling off is fine.',
  },
  {
    id: 18,
    t: 'Low gear full extension',
    g: WALL,
    b: 'Feet low, climb until your hands are nearly at full reach. Hold it and move hands 1–2 more times, then bring feet up and repeat. Slow, no cutting loose, rest 2–3 min.',
  },
  {
    id: 19,
    t: 'Max velocity deadpoints',
    g: WALL,
    b: 'On a 35–45° board or spray wall, start matched on a jug and drive with your legs to near-max span. Stop as soon as speed drops.',
  },
];
export const byId = new Map(DRILLS.map((d) => [d.id, d]));
export const isWall = (id) => byId.get(id).g === WALL;

// --- Today's lists (pure: the same day always gives the same two lists) ---
export const dayKey = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function fnv(s) {
  let h = 0x811c9dc5;
  for (const ch of s) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Both lists hold LIST ids. They match except that `withoutWall` has another drill in each wall drill's place.
export function dailyLists(day) {
  // Rank each drill by its own id and the day, so adding or moving a drill barely changes a day's list.
  const rank = new Map(DRILLS.map((d) => [d.id, mulberry(fnv(`${day}:${d.id}`))()]));
  const order = [...rank.keys()].toSorted((a, b) => rank.get(a) - rank.get(b));
  const withWall = order.slice(0, LIST),
    spares = order.slice(LIST).filter((id) => !isWall(id));
  return { withWall, withoutWall: withWall.map((id) => (isWall(id) ? spares.shift() : id)) };
}
