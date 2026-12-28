/* DEADLINE DAY, pieces every screen of it shares. No rule lives here: numbers come from the view, a preview or an event. */
import * as engine from '../../engine/deadline.js';
import { el, pic } from '../cards.js';
import { countdown } from '../turn.js';
import { ROLE } from './deadline-plays.js';

export const { PLACES, WINDOWS, CALLS, CALL_NAMES, CALL_LINES, LANES } = engine;
export const M = (n) => (n ? `${n}M` : 'free'), kitOf = (mine, place) => `${place === 0 ? 'gk' : ''}${mine ? 'you' : 'rival'}`;
export const FACE = '40 20 120 130', BUST = '20 6 160 160', TALL = '34 4 132 176';
export const names = (l) => l.map((m) => m.name).join(' and '), withRate = (l) => l.map((m) => `${m.name} ${m.rating}`).join(', ');
export const lower = (s) => s[0].toLowerCase() + s.slice(1);
/** Who plays where, for the pitch: { you: { GK: name, ... }, rival } from two lists of men by seat. */
export const squads = (men, me) => { const side = (s) => Object.fromEntries(men[s].slice(0, 11).map((m, i) => [ROLE[i], m.name])); return { you: side(me), rival: side(1 - me) }; };
/** What picks change in goals: '+0.4 for you, -0.3 for them'. was, now: engine totals by seat. Empty when nothing moves. */
export const gain = (was, now, me) => { const d = (s) => Math.round((now[s] - was[s]) * 10) / 10, f = (x) => `${x > 0 ? '+' : ''}${x.toFixed(1)}`; return [[me, 'you'], [1 - me, 'them']].filter(([s]) => d(s)).map(([s, who]) => `${f(d(s))} for ${who}`).join(', '); };
export const top = (ctx) => ctx.stage.parentNode.querySelector('.top');
/** The instruction, coloured when it speaks of one side. tone: 'mine' | 'their' | '' */
export function ask(ctx, title, sub, tone = '') { ctx.ask(title.length > 27 ? `<span class="long">${title}</span>` : title, sub); const a = top(ctx).querySelector('.ask'); if (tone) a.classList.add(tone); return a; }
export const say = (ctx, sub) => { const s = top(ctx).querySelector('.ask small'); if (s) { s.innerHTML = sub; s.classList.remove('nudge'); void s.offsetWidth; s.classList.add('nudge'); } };

/** Man against man. a, b: lists of { name, rating, place, plus }. lead: 'y' | 'r' | ''. size 0 to 3 arrows. */
export function duelRow(a, b, lead, size) {
  const f = (m, mine) => `<span class="face">${pic(m.name, kitOf(mine, m.place), { crop: (mine ? b : a).length > 1 ? FACE : '42 48 116 90' })}</span>`, nm = (m) => `<span class="nm${m.name.length > 9 ? ' longer' : ''}"><i>${m.name}</i>${m.plus ? `<em>+${m.plus}</em>` : ''}</span>`, arrows = `<span class="lead" aria-hidden="true">${(lead === 'y' ? '&#9654;' : '&#9664;').repeat(size)}</span>`;
  const mine = a.length > 1 ? `<div class="pair y">${a.map((m) => `<div>${f(m, true)}${nm(m)}<b>${m.rating}</b></div>`).join('')}</div>` : `<div class="p">${f(a[0], true)}${nm(a[0])}</div><div class="num y">${a[0].rating}</div>`;
  const theirs = b.length > 1 ? `<div class="pair">${b.map((m) => `<div><b>${m.rating}</b>${nm(m)}${f(m, false)}</div>`).join('')}</div>` : `<div class="num r">${b[0].rating}</div><div class="p">${nm(b[0])}${f(b[0], false)}</div>`;
  return `<div class="duel ${lead}${a.length > 1 ? ' two2 lft' : b.length > 1 ? ' two2' : ''}">${mine}${arrows}${theirs}</div>`;
}
/** The same from an engine duel. teams: men by seat, by place. plus, theirs: { place: n } gained in coaching, mine and the rival's. */
export const duelOf = (d, teams, me, plus = {}, theirs = {}) => { const get = (s) => d.places[s].map((p) => ({ ...teams[s][p], place: p, plus: (s === me ? plus : theirs)[p] })); return duelRow(get(me), get(1 - me), d.lead === null ? '' : d.lead === me ? 'y' : 'r', d.size); };

/* STRAY TAPS. One rule for every screen of this game, on top of the shell's own guard:
   a second tap in the same place within 350 ms does nothing, and a new screen takes no taps for its first moments.
   So a double tap on Send, Done, Go on or Rematch can never press what comes up beneath it. */
export function tapFilter() {
  let until = -1e9, last = { t: -1e9, x: 0, y: 0 }, bad = false;
  return {
    hush(ms, now) { until = Math.max(until, now + ms); },
    /** True when this tap must do nothing. A blocked tap counts as the last one too, so a drumming finger stays blocked. */
    down(x, y, now) { bad = now < until || (now - last.t < 350 && Math.hypot(x - last.x, y - last.y) < 30); last = { t: now, x, y }; return bad; },
    get bad() { return bad; },
  };
}
const taps = tapFilter();
export const hush = (ms = 400) => taps.hush(ms, performance.now());
if (globalThis.document?.addEventListener) {
  const mine = (e) => e.target instanceof Element && e.target.closest('.g-deadline :is(.stage, .dock, .act, .status)'), end = (e) => { e.stopPropagation(); e.preventDefault(); };
  document.addEventListener('pointerdown', (e) => { if (mine(e) && taps.down(e.clientX, e.clientY, performance.now())) end(e); }, true);
  document.addEventListener('click', (e) => { if (e.detail !== 0 && taps.bad && mine(e)) end(e); }, true); // detail 0: the keyboard
}

/** A screen that only shows something: it goes on by itself after `seconds`. buttons: [[id, html, quiet]]. handle(id) returning false keeps it open. */
export async function passive(ctx, seconds, buttons, handle = () => true) {
  const stop = new AbortController(), box = el(`<div class="act ${buttons.length > 1 ? 'two' : ''}" style="padding:0 0 8px">${buttons.map(([id, html, quiet]) => `<button class="btn${quiet ? ' quiet' : ''}" data-go="${id}" style="flex:${quiet ? 1 : 1.4}">${html}</button>`).join('')}</div>`), face = el('<div class="clock" role="timer"></div>');
  hush(); ctx.dock.append(box); const put = () => { const a = top(ctx).querySelector('.ask'); if (a && face.parentNode !== a) a.append(face); }; const secs = globalThis.__cup?.TEST?.clock ?? (globalThis.__cup?.TEST?.auto ? 2 : seconds);
  try {
    await ctx.live(new Promise((ok) => {
      const go = (id) => { if (handle(id) !== false) ok(); }; box.onclick = (e) => { const b = e.target.closest('[data-go]'); if (b) { ctx.snd.play('tap'); go(b.dataset.go); } };
      countdown(secs / ctx.speed, { signal: stop.signal, paint: (left) => { put(); const n = Math.max(0, Math.ceil(left * ctx.speed)); face.textContent = n; face.style.setProperty('--left', Math.max(0, left * ctx.speed / secs)); face.classList.toggle('low', n <= 5); }, done: ok });
    }));
  } finally { stop.abort(); face.remove(); }
}

/** Something behind one tap, over the stage only: the clock stays in sight and it goes away with the turn. */
export function over(ctx, html, back = 'Back', onclose) {
  const was = ctx.stage.querySelector('.over'); if (was) was.remove(); else ctx.changed?.(); // drawn anew after a tap inside it: the finger is in the right place already
  const n = el(`<div class="over">${html}<div class="ovb"><button class="btn quiet" data-back>${back}</button></div></div>`); ctx.stage.append(n);
  n.addEventListener('click', (e) => { if (e.target.closest('[data-back]')) { ctx.snd.play('tap'); close(ctx); onclose?.(); } }); return n;
}
export const close = (ctx) => { const o = ctx.stage.querySelector('.over'); if (o) { o.remove(); ctx.changed?.(); } };

const AT = [[10.5, 50], [31, 37], [31, 63], [31, 11], [31, 89], [59, 14], [59, 50], [59, 86], [86, 14], [86, 50], [86, 86]];
/** The team of seat `of` (mine if left out) seen from above, playing to the right. Colour: who wins that duel. Size: by how much. */
export const teamMap = (team, duels, me, now = [], of = me) => `<div class="team">${AT.map(([x, y], p) => { const d = duels.find((q) => q.places[of].includes(p)), cls = d.lead === null ? '' : d.lead === me ? 'w' : 'l'; return `<i class="d${Math.max(1, d.size)} ${cls} ${now.includes(p) ? 'nowp' : ''}" style="left:${x}%;top:${y}%">${team[p].name} ${team[p].rating}</i>`; }).join('')}</div>`;
const long = (m) => (m.name.length > 9 ? ' class="long"' : '');
export const forSale = (v) => `<div class="sale">${WINDOWS.map((w, i) => `<div class="lab"><b class="h">Window ${i + 1}</b><span>${i < v.window ? 'closed' : w.name}</span></div><div class="srow${i < v.window ? ' shut' : ''}">${w.places.map((p) => { const { star, solid } = v.market[p]; return `<div class="card all"><b${long(star)}>${star.name}</b><i>${star.rating}</i><u>${star.price}M</u><b${long(solid)}>${solid.name}</b><i>${solid.rating}</i><u>${solid.price}M</u></div>`; }).join('')}</div>`).join('')}</div>`;
