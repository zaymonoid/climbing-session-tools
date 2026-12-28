// What a tap on a grade button looks like, quietest to loudest: attempt, send, flash.
// Everything drawn here is temporary, sits on top of the button and never moves the page.
const EASE = 'cubic-bezier(.2,.7,.2,1)'
const PALE = 'color-mix(in oklab, var(--flash) 45%, #fff)'

// Add an element, animate it once, remove it.
function play(host, style, frames, timing) {
  const el = Object.assign(document.createElement('i'), { className: 'fx' })
  Object.assign(el.style, style)
  host.append(el)
  el.animate(frames, { easing: EASE, fill: 'both', ...timing }).onfinish = () => el.remove()
}

// Light the button up, hold for a moment, then let it fade.
const fill = (button, background, duration, hold = 0) =>
  play(
    button,
    { inset: '-1px', borderRadius: 'var(--radius-inset)', background },
    [{ opacity: 1 }, { opacity: 1, offset: hold }, { opacity: 0 }],
    { duration, easing: 'linear' },
  )

// Dark text while the button is brightly lit.
const darkenText = (button, duration) =>
  button
    .querySelectorAll('.lab, sup')
    .forEach((el) =>
      el.animate(
        [{ color: '#0b0b0b' }, { color: '#0b0b0b', offset: 0.55 }, { offset: 0.85 }, {}],
        duration,
      ),
    )

const ring = (button, color, { width, spread, duration }) =>
  play(
    button,
    { border: `${width}px solid ${color}` },
    [
      { inset: '-1px', borderRadius: '14px', opacity: 0.9 },
      { inset: `${-spread}px`, borderRadius: `${14 + spread}px`, opacity: 0 },
    ],
    { duration },
  )

// A point `p` pixels around the edge of a w × h box, and the direction facing out from it.
export const edgePoint = (p, w, h) => {
  if (p < w) return { x: p, y: 0, out: [0, -1] }
  if (p < w + h) return { x: w, y: p - w, out: [1, 0] }
  if (p < 2 * w + h) return { x: 2 * w + h - p, y: h, out: [0, 1] }
  return { x: 0, y: 2 * (w + h) - p, out: [-1, 0] }
}

// Sparks thrown off the button's edge, as if carried by the ring.
function sparks(button, { count, color, distance, size: [min, max], duration, delay = 0 }) {
  const { offsetWidth: w, offsetHeight: h } = button
  for (let i = 0; i < count; i++) {
    const p = ((i + Math.random() * 0.8) / count) * 2 * (w + h)
    const { x, y, out } = edgePoint(p, w, h)
    const far = distance * (0.55 + Math.random() * 0.6)
    const drift = (Math.random() - 0.5) * distance * 0.5
    const dx = out[0] ? out[0] * far : drift
    const dy = out[1] ? out[1] * far : drift
    const d = min + Math.random() * (max - min)
    play(
      button,
      {
        left: `${x - d / 2}px`,
        top: `${y - d / 2}px`,
        width: `${d}px`,
        height: `${d}px`,
        borderRadius: '50%',
        background: color,
      },
      [
        { transform: 'none', opacity: 0 },
        { opacity: 1, offset: 0.08 },
        { transform: `translate(${dx * 0.85}px, ${dy * 0.85}px)`, opacity: 0.9, offset: 0.6 },
        { transform: `translate(${dx}px, ${dy + 5}px) scale(0.3)`, opacity: 0 },
      ],
      { duration, delay },
    )
  }
}

const INK = 'color-mix(in oklab, var(--text-primary) 40%, transparent)'
const GREEN = 'color-mix(in oklab, var(--send) 55%, transparent)'
// Send and flash share one ring; flash stands out by its light and its sparks.
const SPREADING = { width: 2, spread: 12, duration: 480 }
const EFFECTS = {
  attempt(button) {
    ring(button, INK, { width: 1.5, spread: 1, duration: 260 })
  },
  send(button) {
    fill(button, GREEN, 460)
    ring(button, 'var(--send)', SPREADING)
    sparks(button, {
      count: 10,
      color: 'var(--send)',
      distance: 18,
      size: [2.4, 5.2],
      duration: 520,
    })
  },
  flash(button) {
    fill(button, 'var(--flash)', 800, 0.35)
    darkenText(button, 800)
    ring(button, 'var(--flash)', SPREADING)
    sparks(button, {
      count: 26,
      color: 'var(--flash)',
      distance: 36,
      size: [3.3, 5],
      duration: 800,
    })
    sparks(button, {
      count: 10,
      color: PALE,
      distance: 24,
      size: [2.4, 5],
      duration: 650,
      delay: 90,
    })
  },
}
// For phones set to reduce motion: a colour fade and nothing that moves.
const STILL = {
  attempt: (button) =>
    fill(button, 'color-mix(in oklab, var(--text-primary) 12%, transparent)', 260),
  send: (button) => fill(button, GREEN, 460),
  flash(button) {
    fill(button, 'var(--flash)', 800, 0.35)
    darkenText(button, 800)
  },
}

export function celebrate(button, result) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return STILL[result](button)
  EFFECTS[result](button)
  button.querySelector('sup').animate(
    [
      { transform: 'translateY(7px)', opacity: 0 },
      { transform: 'none', opacity: 1 },
    ],
    { duration: 220, easing: EASE },
  )
}
