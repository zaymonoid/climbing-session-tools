import { createStore } from 'jotai/vanilla';
import { BATCH } from './drills.js';
import {
  dayAtom,
  expandAtom,
  landAtom,
  namesAtom,
  nextAtom,
  refreshDayAtom,
  revealedAtom,
  rollAtom,
  rollingAtom,
  rowsAtom,
  tickAtom,
  useWallAtom,
} from './state.js';

// --- View ---
const store = createStore(),
  { get, set } = store;
const $ = (id) => document.getElementById(id),
  l = $('l'),
  btn = $('go'),
  more = $('more'),
  wallToggle = $('wall');
const icon = (path, size = 16) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const CHECK = icon('m5 12.5 4.5 4.5L19 7.5', 13),
  PLAY = icon('M7 4v16l13-8z', 12),
  ROLL = icon('M20 12a8 8 0 1 1-2.5-5.8M20 3v4.5h-4.5');
const words = ['', 'one', 'two', 'three', 'four', 'five'];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lastHtml = new Map(); // skip identical rewrites, which would drop focus and restart animations
const setHtml = (el, html) => {
  if (lastHtml.get(el) !== html) {
    lastHtml.set(el, html);
    el.innerHTML = html;
  }
};
function untilMidnight() {
  const m = new Date();
  m.setHours(24, 0, 0, 0);
  const s = Math.max(0, ((m - new Date()) / 1000) | 0);
  return `${(s / 3600) | 0}h ${((s % 3600) / 60) | 0}m`;
}
const hiddenRow = (i) =>
  `<div class="r hidden"><div class="c">?</div><div class="m"><div class="bar" style="width:${[62, 48, 70, 40, 55][i]}%"></div></div></div>`;
const spinningRow =
  '<div class="r rolling"><div class="c"></div><div class="m"><div class="t"></div></div></div>';
const isLong = (d) => !!d.v || d.b?.length > 45;
const drillRow = (d, how) =>
  `<div class="r ${how}${isLong(d) ? ' has' : ''}" data-id="${d.id}"><div class="c">${CHECK}</div><div class="m"><div class="t"><span class="n">${d.t}</span>${d.g ? `<span class="g">${d.g}</span>` : ''}</div>${d.b ? `<div class="b">${d.b}</div>` : ''}${d.v ? `<a class="v" href="${d.v}" target="_blank" rel="noopener">${PLAY}See a demo</a>` : ''}</div>${isLong(d) ? '<span class="x" role="button" aria-label="Show more"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span>' : ''}</div>`;

// Rebuild only the rows whose content changed, so ticking doesn't replay animations and a list switch flashes just the swaps.
let drawn = [];
function renderRows(how) {
  const rows = get(rowsAtom);
  const next = rows.length
    ? rows.map((r) => (r.spinning ? 'spinning' : r.drill.id))
    : Array(BATCH).fill('hidden');
  while (l.children.length > next.length) l.lastElementChild.remove();
  next.forEach((key, i) => {
    if (drawn[i] !== key || !l.children[i]) {
      const html =
        key === 'hidden'
          ? hiddenRow(i)
          : key === 'spinning'
            ? spinningRow
            : drillRow(rows[i].drill, how);
      if (l.children[i]) l.children[i].outerHTML = html;
      else l.insertAdjacentHTML('beforeend', html);
    }
    if (rows[i] && !rows[i].spinning) {
      l.children[i].classList.toggle('done', rows[i].done);
      l.children[i].classList.toggle('open', rows[i].open);
    }
  });
  drawn = next;
}
function renderControls() {
  const rolling = get(rollingAtom),
    revealed = get(revealedAtom),
    n = get(nextAtom);
  more.hidden = !n;
  more.textContent = `Roll another ${words[n]}`;
  const first = rolling && revealed <= BATCH;
  btn.disabled = revealed > 0;
  btn.classList.toggle('spinning', first);
  setHtml(
    btn,
    first
      ? `<span class="ic">${ROLL}</span>Rolling…`
      : revealed
        ? `New drills in ${untilMidnight()}`
        : "Reveal today's drills",
  );
}
function renderToggle() {
  const wall = !!get(useWallAtom);
  wallToggle
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', (b.dataset.s === '1') === wall));
}
function renderDate() {
  $('d').textContent = new Date(`${get(dayAtom)}T00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

// Flick names through each new row, landing them one after another.
function roll() {
  const added = set(rollAtom),
    names = get(namesAtom);
  l.lastElementChild.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  added.forEach((row, i) => {
    const t = l.children[row].querySelector('.t'),
      dur = reduce ? 0 : 550 + i * 260,
      start = performance.now();
    let last;
    const tick = () => {
      const el = performance.now() - start;
      if (el >= dur) {
        set(landAtom, row);
        return;
      }
      let n;
      do n = names[(Math.random() * names.length) | 0];
      while (n === last);
      last = n;
      t.textContent = n;
      t.classList.remove('tick');
      void t.offsetWidth;
      t.classList.add('tick');
      setTimeout(tick, 45 + Math.pow(el / dur, 2) * 140);
    };
    tick();
  });
}

l.addEventListener('click', (e) => {
  const r = e.target.closest('[data-id]');
  if (!r || e.target.closest('a')) return;
  set(e.target.closest('.x') ? expandAtom : tickAtom, +r.dataset.id);
});
wallToggle.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) set(useWallAtom, b.dataset.s === '1');
});
btn.addEventListener('click', roll);
more.addEventListener('click', roll);
// Move to the new day's lists at midnight, or when a page left open is looked at again.
function refresh() {
  set(refreshDayAtom);
  renderControls();
}
setInterval(refresh, 30000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});

renderRows('idle');
renderControls();
renderToggle();
renderDate();
store.sub(rowsAtom, () => renderRows('land'));
store.sub(useWallAtom, renderToggle);
[rollingAtom, revealedAtom, nextAtom].forEach((a) => store.sub(a, renderControls));
store.sub(dayAtom, renderDate);
