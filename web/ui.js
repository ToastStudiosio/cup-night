/* Small markup builders lifted from the mockup, and the canvas helper. All return HTML strings unless noted. */
import { DPR } from './art.js';

/** HTML string to one element. */
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const low = (s) => s.charAt(0).toLowerCase() + s.slice(1);
export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* result words: G good for the reader, B bad, M in between */
export const res = (kind, word, sub) => `<span class="res ${kind}"><span>${word}${sub ? `<em>${sub}</em>` : ''}</span></span>`;
export const G = (w, e) => res('good', w, e), B = (w, e) => res('bad', w, e), M = (w, e) => res('mid', w, e);
/** Rating badge. side 'you' or 'rival'. */
export const pip = (side, v, cls = '') => `<span class="pip ${side} ${cls}">${v}</span>`;

/* the matrix (Build-Up, The Gaffer): <div class="matrix">theirs(...)option(...)option(...)option(...)</div> */
export const theirs = (rows) => `<div class="theirs">${rows.map(([n, v, extra]) => `<p>${n}${v != null && v !== '' ? pip('rival', v) : ''}${extra || ''}</p>`).join('')}</div>`;
export const option = (name, sub, cells, o = {}) => `<button class="option ${o.on ? 'on' : ''}" data-opt ${o.attr || ''}>${o.tag ? `<span class="tag">${o.tag}</span>` : ''}<header><h3>${name}</h3>${sub || ''}</header>${cells.join('')}</button>`;
export const mine = (v, mod) => `<span>${pip('you', v)}${mod ? ` ${mod}` : ''}</span>`;
export const bars = (kind, a, b) => `<span class="bars ${kind}">${pip('you', a, a === 'Goal' ? 'goal' : '')}${pip('rival', b, b === 'Goal' ? 'goal' : '')}</span>`;

/** The rival's real past choices, newest first (at most 6). order: a small line that says so, once there are two. */
export const sofar = (list, label = 'Rival so far', order = '') => `<div class="sofar"><span>${label}${list.length ? '' : ': nothing yet'}${order && list.length > 1 ? `<small>${order}</small>` : ''}</span>${list.slice(0, 6).map((x) => `<i>${x}</i>`).join('')}</div>`;
export const steps = (names, on) => `<span class="steps">${names.map((z, i) => `<i class="${i === on ? 'on' : ''}">${z}</i>`).join('')}</span>`;

/**
 * Put a canvas under everything else in `parent` and keep it painted.
 * draw(c, W, H, t): CSS pixels, t in ms. loop: every frame. Otherwise painted once and again on resize.
 * Returns { canvas, paint(), stop() }. Stops by itself when it leaves the page.
 */
export function scene(parent, draw, { loop = false, time } = {}) {
  const canvas = document.createElement('canvas'); parent.prepend(canvas);
  const c = canvas.getContext('2d'), t0 = performance.now(); let W = 0, H = 0, dead = false, raf = 0, told = false;
  const paint = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const d = DPR(), pw = Math.round(w * d), ph = Math.round(h * d);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; } W = w; H = h;
    c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); c.save();
    try { draw(c, W, H, time ? time() : performance.now() - t0); } catch (e) { if (!told) console.error(e); told = true; canvas.width = pw; return; } c.restore(); // one bad frame is thrown away, the next one is drawn again
  };
  const tick = () => { if (dead) return; if (canvas.isConnected) paint(); else return stop(); raf = requestAnimationFrame(tick); };
  const ro = new ResizeObserver(() => { if (!dead) paint(); }); ro.observe(canvas);
  function stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); }
  if (loop) raf = requestAnimationFrame(tick);
  return { canvas, paint, stop };
}
/** Paint a small canvas already in the markup, such as a sticker. draw(c, W, H). Call after it is on the page. */
export function still(canvas, draw) { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const d = DPR(); canvas.width = w * d; canvas.height = h * d; const c = canvas.getContext('2d'); c.scale(d, d); draw(c, w, h); }
