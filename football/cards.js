/* SHARED PIECES made of HTML: portraits, cards, bars, duels, the reveal panel. All return a string or an element. README.md shows each. */
import { Draw } from './draw.js';
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const icon = Draw.icon;
/** A face. kit: 'you' | 'rival' | 'free' | 'gkyou' | 'gkrival'. mood: calm smile smirk grim roar. crop: 'x y w h' of 200 x 200. */
export const pic = (name, kit = 'free', o = {}) => Draw.portrait(name, { kit, ...o });
export const legs = Draw.legs;
/** Fill an element with a portrait that covers it. */
export const im = (name, kit, o = {}) => `<span class="im">${pic(name, kit, o)}</span>`;
/** The reveal panel: who, one word, one reason. */
export const third = (who, kit, word, why, mood = 'calm') => el(`<div class="third in" role="status">${who ? pic(who, kit, { mood }) : ''}<div class="tx"><b>${word}</b><p>${why}</p></div></div>`);
export const solo = (word, why) => el(`<div class="third solo in" role="status"><div class="tx"><b>${word}</b><p>${why}</p></div></div>`);
/** Small dots: n of the last total. */
export const dots = (n, total = 6) => `<span class="dots" aria-label="${n} of the last ${total}">${Array.from({ length: total }, (_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</span>`;

/**
 * Two bars that fill to a goal. The words and numbers stand beside the bar, so its edge never cuts them.
 * const b = pressureBars({ full: [100, 100], names: ['Your pressure', 'Their pressure'] }); ctx.status(b.node); b.set([62, 71]); await b.grow([31, 84], { goals: [1, 0], ms: 900 })
 */
export function pressureBars({ full = 100, names = ['You', 'Them'], of = true } = {}) {
  const F = Array.isArray(full) ? full : [full, full], node = el(`<div class="pbars">${[0, 1].map((i) => `<div class="pb ${i ? 'r' : ''}"><span>${names[i]}</span><div class="bar"><i class="add"></i><i class="v"></i></div><b></b></div>`).join('')}</div>`), row = [...node.children]; let now = [0, 0];
  const paint = (i, v, add = 0) => { const q = row[i]; q.querySelector('.v').style.width = `${Math.min(100, v / F[i] * 100)}%`; q.querySelector('.v').style.opacity = v > 0 ? 1 : 0; q.querySelector('.add').style.width = `${Math.min(100, (v + add) / F[i] * 100)}%`; q.querySelector('b').innerHTML = `${Math.round(v + add)}${of ? `<small> of ${F[i]}</small>` : ''}`; };
  return { node, get now() { return now; },
    set(v) { now = v.slice(); row.forEach((q) => q.classList.remove('full')); v.forEach((x, i) => paint(i, x)); return this; },
    /** Show what would be added, pale. */
    ghost(add) { now.forEach((x, i) => paint(i, x, add[i])); },
    /** Grow to the new values; a bar that is passed fills, flashes and starts again. ms 0 = at once. Resolves at the end. */
    grow(to, { goals = [0, 0], ms = 900, onFull = () => {}, speed = 1 } = {}) {
      const from = now.slice(), t0 = performance.now(), total = to.map((v, i) => v + goals[i] * F[i] - from[i]), done = [0, 0];
      return new Promise((ok) => { const f = () => { const q = ms <= 0 ? 1 : Math.min(1, (performance.now() - t0) * speed / ms), e = 1 - (1 - q) ** 2.2; [0, 1].forEach((i) => { let v = from[i] + total[i] * e, n = 0; while (v >= F[i] && n < goals[i]) { v -= F[i]; n++; } if (n > done[i]) { done[i] = n; row[i].classList.remove('full'); void row[i].offsetWidth; row[i].classList.add('full'); onFull(i, n); } paint(i, Math.max(0, v)); }); if (q < 1) setTimeout(f, 16); else { now = to.slice(); to.forEach((v, i) => paint(i, v)); ok(); } }; f(); });
    } };
}

/** A man to choose, in a row of three. */
export const manRow = ({ who, kit = 'free', rate, title = who, lines = [], foot = '', attr = '' }) => `<button class="mrow" data-opt ${attr}><div class="im">${pic(who, kit, { crop: '24 6 152 176' })}</div><div class="in"><b class="h">${title}</b>${lines.map((l) => `<p>${l}</p>`).join('')}${foot}</div><div class="big">${rate}</div></button>`;
/** A small card: face, rating, name, one line. For three or more next to each other inside <div class="cards">. */
export const card = ({ who, kit = 'free', rate, line = '', star = false, attr = '' }) => `<button class="card pcard${star ? ' star' : ''}" data-opt ${attr}><span class="im">${pic(who, kit, { crop: '30 6 140 170' })}</span>${rate != null ? `<span class="rate">${rate}</span>` : ''}<span class="ft"><b>${who}</b>${line ? `<small>${line}</small>` : ''}</span></button>`;
/** Two men against each other. The side that leads is solid. */
export const duel = (a, b) => { const w = a.rate === b.rate ? '' : a.rate > b.rate ? 'y' : 'r'; return `<div class="dl ${w}"><span class="face">${pic(a.who, a.kit || 'you', { crop: '40 20 120 130' })}</span><b class="nm">${a.who}</b><b class="n y">${a.rate}</b><b class="n r">${b.rate}</b><b class="nm">${b.who}</b><span class="face">${pic(b.who, b.kit || 'rival', { crop: '40 20 120 130' })}</span></div>`; };
/** Your team so far: slots with a face or empty. list: [{ who, rate, label }] or { label }. */
export const slots = (list, title, note = '') => `<div class="lab">${title}<span>${note}</span></div><div class="row">${list.map((q) => `<div class="chip slot${q.who ? '' : ' empty'}">${q.who ? `<div class="sl"><div class="face">${pic(q.who, q.kit || 'you')}</div><b>${q.rate}</b></div>` : ''}<span>${q.label}</span></div>`).join('')}</div>`;
