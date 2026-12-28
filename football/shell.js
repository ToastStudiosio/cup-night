/* THE SHELL. The frame every game shares and everything around a game: menu, how-to, clock, choice, waiting, sheets, result.
   match.js decides what happens next; this file shows it. A game plugs in through the contract in README.md. */
import { GAMES, load, playable } from './games/index.js';
import { runMatch, Left } from './match.js';
import { el, icon, pic, third, solo } from './cards.js';
import { Scene } from './pitch.js';
import { podium } from './plays.js';
import { timeoutReason } from '../engine/shared.js';
import { snd } from './sound.js';
import { loadFaces } from './rig.js';
import { SQUADS } from './cast.js';
import { chooser, countdown, tapGate } from './turn.js';
import { saves } from './save.js';

const $g = document.getElementById('game'), Q = new URLSearchParams(location.search);
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname); // test hooks work nowhere else
const num = (k) => (LOCAL && Q.has(k) && Q.get(k) !== '' && Number.isFinite(Number(Q.get(k))) ? Number(Q.get(k)) : null);
const TEST = { seed: num('seed'), fast: LOCAL && Q.get('fast') === '1', auto: LOCAL && Q.get('auto') === '1', back: num('end'), clock: num('clock'), variant: LOCAL ? Q.get('variant') : null, level: LOCAL ? Q.get('level') : null, seat: num('seat') };
const SPEED = TEST.fast ? 6 : 1;
const mem = { get(k, d) { try { return localStorage.getItem(`football-1v1-${k}`) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`football-1v1-${k}`, v); } catch { /* storage may be blocked */ } } };
const media = matchMedia('(prefers-reduced-motion: reduce)');
let calmSet = mem.get('calm', null), buzzOn = mem.get('buzz', '1') === '1', level = ['easy', 'hard'].includes(TEST.level) ? TEST.level : mem.get('level', 'easy') === 'hard' ? 'hard' : 'easy';
const calm = () => (calmSet === null ? media.matches : calmSet === '1');
const paintCalm = () => { $g.classList.toggle('calm', calm()); if (F.scene) { F.scene.calm = calm(); if (calm()) F.scene.jump(1200); } };
const store = saves();
const buzz = (p) => { try { if (buzzOn && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch { /* not on this phone */ } };

/* ---------------------------------------------------------------- the frame */
const F = { scene: null }; let abort = null, cur = null, skip = null; const gate = tapGate();
function buildFrame() {
  F.scene?.stop(); F.scene = null; $g.replaceChildren();
  F.field = el('<div class="field"></div>'); F.bug = el(`<header class="bug"><button data-exit>Exit</button><div class="score"><span class="t y">You</span><span class="n y" aria-label="Your score">0</span><span class="c wd"></span><span class="n r" aria-label="Their score">0</span><span class="t r">Rival</span></div><button data-help aria-label="How to play and settings" style="font-size:22px">?</button></header>`);
  F.top = el('<div class="top"></div>'); F.status = el('<div class="status"></div>'); fresh(); F.act = el('<div class="act"></div>'); $g.append(F.field, F.bug, F.top, F.status, F.stage, F.dock, F.act); $g.className = `phone g-${cur.game.id}`; paintCalm();
  F.bug.querySelector('[data-exit]').onclick = leaveSheet; F.bug.querySelector('[data-help]').onclick = helpSheet; F.ro?.disconnect(); F.ro = new ResizeObserver(room); F.ro.observe(F.stage); shown.clear();
}
/** A new stage and dock for every screen: nothing of the last one can stay behind. */
function fresh() { gate.change(); const s = el('<div class="stage clear"></div>'), d = el('<div class="dock"></div>'); if (F.stage?.isConnected) { F.ro?.unobserve(F.stage); F.stage.replaceWith(s); F.dock.replaceWith(d); F.ro?.observe(s); } F.stage = s; F.dock = d; }
function room(quiet) { if (F.scene && F.stage.isConnected && F.stage.clientHeight) { const t = F.stage.offsetTop, b = $g.clientHeight - t - F.stage.offsetHeight; F.scene.room(t, b + (F.under || 0), !F.scene.insetNow); if (quiet !== true && cur) cur.game.fit?.(ctx0()); } }
const nums = () => F.bug.querySelectorAll('.n');
function score(a, b, turn = false) { [[nums()[0], a], [nums()[1], b]].forEach(([n, v]) => { v = String(v); if (n.textContent !== v) { n.textContent = v; n.classList.toggle('dec', /\.|\d{3}/.test(v)); if (turn) { n.classList.remove('turn'); void n.offsetWidth; n.classList.add('turn'); } } }); }
const moment = (html) => { F.bug.querySelector('.c').innerHTML = html.replace('|', '<br>'); };
function ask(title, sub = '') { const a = el(`<div class="ask"><div class="w"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div></div>`); if (F.clock) a.append(F.clock); F.top.replaceChildren(a); if (F.last) F.top.append(el('<p class="lastone">Choose before the clock runs out, or you lose the match.</p>')); }
function clockFace(left, total) { const n = Math.max(0, Math.ceil(left)); if (!F.clock) { F.clock = el('<div class="clock" role="timer"></div>'); F.top.querySelector('.ask')?.append(F.clock); } F.clock.textContent = n; F.clock.style.setProperty('--left', Math.max(0, Math.min(1, left / total))); F.clock.classList.toggle('low', n <= 5); return n; }
const noClock = () => { F.clock?.remove(); F.clock = null; };
function button(text, off = false) { let b = F.act.querySelector('.btn'); if (text == null) { F.act.replaceChildren(); return null; } if (!b) { b = el('<button class="btn"></button>'); F.act.replaceChildren(b); } b.innerHTML = text; b.classList.toggle('off', off); return b; }

/* ---------------------------------------------------------------- time, taps, and leaving in the middle of it */
/** Resolves like p, or stops the match at once if the player has left. */
const live = (p) => { const s = abort.signal; if (s.aborted) return Promise.reject(new Left()); return new Promise((ok, no) => { const out = () => no(new Left()); s.addEventListener('abort', out, { once: true }); Promise.resolve(p).then((v) => { s.removeEventListener('abort', out); ok(v); }, no); }); };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms / SPEED));
const stopTap = (e) => { e.stopImmediatePropagation(); e.preventDefault(); };
const onBar = (e) => e.target instanceof Element && !!e.target.closest('.bug > button'); // Exit and "?" stand still and choose nothing: they always answer
document.addEventListener('pointerdown', (e) => { const ok = gate.down(e.clientX, e.clientY); if (skip && e.target instanceof Element && F.stage && !e.target.closest('.bug, .veil')) skip(); else if (!ok && !skip && !onBar(e)) e.stopImmediatePropagation(); }, true);
/* A tap meant for the last screen does nothing on this one (turn.js, tapGate). Keys and scripts (detail 0) are not taps. */
document.addEventListener('click', (e) => { if (e.detail !== 0 && !gate.click() && !onBar(e)) stopTap(e); }, true);
/** Wait. A tap ends it, once `min` has passed. */
const wait = (ms, { min = 0 } = {}) => live(new Promise((ok) => { const t0 = performance.now(), end = () => { clearInterval(id); if (skip === tap) skip = null; ok(); }, tap = () => { if ((performance.now() - t0) * SPEED >= min) end(); }, id = setInterval(() => { if ((performance.now() - t0) * SPEED >= ms) end(); }, 16); skip = tap; }));
/** Let the picture play for ms of its own time. A tap jumps to the end, after `min`. With less motion it is there at once. */
function play(ms, { min = 600 } = {}) {
  const S = F.scene, end = S.now + ms / 1000, t0 = performance.now(); if (calm()) { S.jump(ms); return live(sleep(60)); }
  return live(new Promise((ok) => { const done = () => { clearInterval(id); if (skip === tap) skip = null; ok(); }, tap = () => { if (performance.now() - t0 >= min && S.now < end) { S.jump((end - S.now) * 1000); done(); } }, id = setInterval(() => { if (document.hidden) S.advance(); if (S.now >= end || S.dead) done(); }, 16); skip = tap; }));
}
/** Hold a finished reveal: everything stays readable for at least `min`. */
const hold = (ms = 1500, min = 850) => wait(ms, { min });

/* ---------------------------------------------------------------- what a game is given */
const relative = (v) => [v.score[cur.seat], v.score[1 - cur.seat]];
const base = {
  el, icon, pic, snd, buzz, play, hold, wait, live, score, moment, ask, button,
  get stage() { return F.stage; }, get dock() { return F.dock; }, get W() { return F.stage.clientWidth; }, get H() { return F.stage.clientHeight; }, get speed() { return SPEED; }, get calm() { return calm(); },
  /** The live pitch behind the frame. The same one for the whole match unless you ask for another kind. */
  field(Kind = Scene) { if (!(F.scene instanceof Kind)) { F.scene?.stop(); F.scene = new Kind(F.field, { calm: calm(), sound: (n) => snd.play(n) }); F.scene.rate = SPEED; room(); } return F.scene; },
  /** Say that what lies under the finger is now something else: taps on the way are dropped. clear() does it by itself. */
  changed: () => gate.change(true),
  /** px of the stage that something of yours covers from below (the reveal panel). The pitch moves up by it. */
  cover(px) { F.under = px; room(); },
  layout: () => room(true),
  status(node) { F.status.replaceChildren(...(node ? [node] : [])); },
  clear() { F.under = 0; fresh(); F.act.replaceChildren(); room(); },
  /** Both choices, in the place of the instruction. */
  calls(a, b, late = false) { noClock(); F.top.replaceChildren(el(`<div class="calls"><div><small>${late ? 'You, time up' : 'You'}</small>${a}</div><div><small>Rival</small>${b}</div></div>`)); snd.play('slap'); },
  /** The result panel over the bottom of the stage. Returns it. */
  third(who, kit, word, why, mood) { const n = who ? third(who, kit, word, why, mood) : solo(word, why); F.stage.querySelector('.third')?.remove(); F.stage.append(n); return n; },
};
const ctx0 = (extra = {}) => Object.defineProperties({}, { ...Object.getOwnPropertyDescriptors(base), ...Object.getOwnPropertyDescriptors({ game: cur.game, engine: cur.game.engine, me: cur.seat, them: 1 - cur.seat, level, memo: cur.memo }), ...Object.getOwnPropertyDescriptors(extra) });
const shown = new Set();

const ui = {
  live, sleep,
  async begin(view, again) {
    buildFrame(); score(...relative(view)); moment('First|match'); snd.match(true); cur.view = view;
    const seen = `how-${cur.game.howKey ?? cur.game.id}`; if (!TEST.auto && !again && mem.get(seen, '') !== 'seen') { await live(cur.game.first ? cur.game.first(ctx0({ view })) : howScreen()); mem.set(seen, 'seen'); }
    snd.play('start'); cur.begun = true; base.clear(); await cur.game.begin?.(ctx0({ view }));
  },
  /** Resolves { choice, timedOut }. */
  pick({ view, turn, seconds, auto }) {
    cur.view = view; base.clear(); noClock(); score(...relative(view)); if (TEST.clock) seconds = TEST.clock; if (cur.resume) { seconds = Math.min(seconds, Math.max(10, cur.resume)); cur.resume = null; } F.last = lastMiss(view);
    return live(new Promise((ok, no) => {
      let said = null, stopClock = () => {}; const { signal } = abort, one = !!cur.game.oneTap, prompt = turn.prompt ?? 'Pick one'; // oneTap: the game's own cards play at once, there is no button
      const finish = (c, timedOut, rang) => {
        stopClock(); F.last = false; cur.left = null; signal.removeEventListener('abort', kill); for (const n of [F.stage, F.dock, F.act]) n.classList.add('locked'); F.dock.classList.add('dim');
        if (!timedOut && !one) { snd.play('lock'); buzz(18); } try { cur.game.locked?.(ctx, c, timedOut); } catch (e) { console.error(e); } ok({ choice: c, timedOut, rang });
      };
      const kill = () => turnChoice.stop();
      const turnChoice = chooser({ fallback: view.default, done: finish, paint({ picked, ready, label, sound }) { if (one) return; button(picked ? label || 'Go' : prompt, !ready); if (sound) { snd.play('tap'); buzz(6); } } });
      const ctx = ctx0({ view, turn, select: turnChoice.select, commit: turnChoice.commit, get choice() { return turnChoice.choice; }, get over() { return turnChoice.over; }, lockIn() {} }); // only the button locks: a second tap on a chosen card does nothing (games/deadline-plan.js still calls this)
      F.act.classList.remove('locked'); if (!one) button(prompt, true);
      if (!turn.free || TEST.clock) stopClock = countdown(seconds, { signal, paint: (left) => { cur.left = left; const n = cur.game.clock ? cur.game.clock(ctx, left, seconds) : clockFace(left, seconds); if (n <= 5 && n > 0 && n !== said) { said = n; snd.play('tick'); } }, done: turnChoice.timeout });
      try { cur.game.pick(ctx); } catch (e) { console.error(e); }
      if (!one) F.act.onclick = (e) => { if (e.target.closest('.btn')) turnChoice.lock(); }; room();
      signal.addEventListener('abort', kill, { once: true }); if (auto) Promise.all([auto, sleep(1100)]).then(([c]) => { cur.game.shown?.(ctx, c); return sleep(500).then(() => turnChoice.commit(c)); }).catch(no);
      const a = $g.querySelector('.alarm'); if (a) a.hidden = false;
    }));
  },
  waiting({ timedOut, rang, choice } = {}) {
    if (cur.game.oneTap) { if (timedOut) snd.play('groan'); return; } // its cards show it
    noClock(); const b = F.act.querySelector('.btn'); if (b) { b.innerHTML = icon('lock') + (b.classList.contains('off') ? 'Your choice is in' : `${b.innerHTML}`); b.classList.add('off'); } const v = cur.view, name = timedOut || rang ? (cur.game.say?.(v, choice) ?? '').replace(/,$/, '') : ''; // Deadline Day writes its own line
    if (timedOut) { if (cur.game.wait !== false) ask('Time up', `${name ? `${name} was chosen for you.` : 'It was chosen for you.'}${lastMiss(v, 1) ? ' <b class="warn">One more and you lose the match.</b>' : ''}`); else if (lastMiss(v, 1)) F.top.append(el('<p class="lastone">Time up. One more and you lose the match.</p>')); snd.play('groan'); }
    else if (cur.game.wait !== false) ask(rang ? 'Time up' : 'Your choice is in', rang ? `${name ? `${name}, as you marked.` : 'Your pick was sent.'} That is not a miss.` : 'Waiting for your rival. They cannot see it.');
  },
  save(o) { cur.saved = o; keepMatch(); },
  async reveal(info) {
    noClock(); cur.view = info.after; ui.last = info; if (info.after.result?.how === 'timeouts') return; F.act.onclick = null; F.act.classList.remove('locked'); // a game may put its own button here
    await cur.game.reveal(ctx0({ ...info, view: info.after, event: (t) => info.events.find((e) => e.type === t), eventsOf: (t) => info.events.filter((e) => e.type === t), late: info.timedOut ? lateWords(info.after) : '' })); score(...relative(info.after));
  },
  cards: () => [], card: async () => {}, async finish(view) { if (!ui.last) return; await cur.game.finish?.(ctx0({ view, events: ui.last?.events ?? [] })); },
  debug(o) { cur.state = o.state; if (LOCAL) window.__cup = { ...window.__cup, ...o, ui, snd, TEST, F, view: o.engine.getPlayerView(o.state, o.seat), rivalView: o.engine.getPlayerView(o.state, 1 - o.seat) }; },
};
/** Would one more miss lose the match? more: misses not counted in the view yet. */
const lastMiss = (v, more = 0) => v.myTimeouts + more === v.config.maxTimeouts - 1 || v.myTimeoutsTotal + more === v.config.maxTimeoutsTotal - 1;
const lateWords = (v) => (lastMiss(v) ? 'Time up. One more and you lose the match. ' : 'Time up. ');

/* ---------------------------------------------------------------- how to play, sheets */
function howRows(game, box) { game.how.rows.forEach((r) => { const n = el(`<div class="how"><div class="art"></div><div class="tx"><b>${r.title}</b><p>${r.text}</p></div></div>`); box.append(n); r.art?.(n.firstElementChild); }); }
function howScreen() {
  return new Promise((ok) => { ask(cur.game.how.title, cur.game.how.sub || ''); const box = el('<div class="hows"></div>'); F.stage.append(box); howRows(cur.game, box); button('Start'); F.act.onclick = (e) => { if (!e.target.closest('.btn')) return; F.act.onclick = null; snd.play('tap'); ok(); }; });
}
function sheet(html, { onclose, stay = false } = {}) {
  closeSheet(); gate.change(); const veil = el(`<div class="veil"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`), back = document.activeElement; $g.append(veil); veil.querySelector('.btn')?.focus({ preventScroll: true });
  const close = () => { gate.change(); veil.remove(); if (closeSheet.now === close) closeSheet.now = null; back?.focus?.({ preventScroll: true }); onclose?.(); }; closeSheet.now = close; veil.onclick = (e) => { if (e.target === veil && !stay) close(); }; return veil;
}
function closeSheet() { closeSheet.now?.(); }
const ALARM = '<p class="alarm" hidden>Your turn has started.</p>';
function leaveSheet() {
  if (!abort) return menu(); if (!cur.begun) return abort.abort(); if (cur.state?.phase === 'over') return abort.abort(); // nothing to lose yet, or decided already
  const v = sheet(`<h2>Leave the match?</h2><p>You will lose it. The clock is still running.</p>${ALARM}<div class="two"><button class="btn quiet" style="flex:1">Leave</button><button class="btn" style="flex:2">Stay</button></div>`), [go, stay] = v.querySelectorAll('.btn'); stay.focus({ preventScroll: true }); stay.onclick = closeSheet; go.onclick = () => { closeSheet(); abort?.abort(); };
}
const SETS = [['Sound', () => snd.on, () => snd.toggle()], ['Vibration', () => buzzOn, () => { buzzOn = !buzzOn; mem.set('buzz', buzzOn ? '1' : '0'); }], ['Less motion', () => calm(), () => { calmSet = calm() ? '0' : '1'; mem.set('calm', calmSet); paintCalm(); }]];
function settings(box) { SETS.forEach(([name, is, flip]) => { const b = el(`<button class="set" role="switch">${name}<i></i></button>`), p = () => { b.setAttribute('aria-checked', is()); b.lastElementChild.className = is() ? '' : 'no'; }; p(); b.onclick = () => { flip(); p(); }; box.append(b); }); }
function helpSheet() {
  const g = cur?.game, playing = !!abort && cur?.begun, v = sheet(`<h2>${g ? g.how.title.replace(/ in three pictures$/, '') : 'Settings'}</h2>${playing ? ALARM : ''}${g?.help ? g.help() : g ? `<ul class="hl">${g.how.rows.map((r) => `<li><b>${r.title}</b>${r.text}</li>`).join('')}</ul>` : ''}<div class="sets"></div><div style="padding-top:10px"><button class="btn">${playing ? 'Back to the match' : 'Done'}</button></div>`);
  settings(v.querySelector('.sets')); v.querySelector('.btn').onclick = closeSheet;
}

/* ---------------------------------------------------------------- menu, play, result */
function menu() {
  closeSheet(); gate.change(); store.clear(); abort = null; cur = null; skip = null; F.last = false; F.ro?.disconnect(); F.scene?.stop(); F.scene = null; F.stage = null; F.clock = null; snd.match(false); snd.hush(); $g.className = 'phone'; $g.classList.toggle('calm', calm());
  const n = el(`<div class="menu"><div class="mtop"><div><div class="h">Pick your match</div><p>Out-think one rival. No lucky goals.</p></div><button data-set>Settings</button></div><div class="mlist">${GAMES.map((g) => `<button class="mg ${g.ready ? '' : 'soon'}" data-id="${g.id}" ${g.ready ? '' : 'disabled'}><div class="art"></div><div class="tx"><b>${g.title}</b><span>${g.line}</span><small>${g.ready ? `About ${g.minutes} min` : 'Coming'}</small></div></button>`).join('')}</div><div class="lvl"><span>Rival</span><button class="btn" data-l="easy">Easy</button><button class="btn" data-l="hard">Hard</button></div></div>`);
  $g.replaceChildren(n); const paint = () => n.querySelectorAll('[data-l]').forEach((b) => { b.classList.toggle('quiet', b.dataset.l !== level); b.setAttribute('aria-pressed', b.dataset.l === level); }); paint();
  n.querySelectorAll('.mg').forEach((b, i) => Promise.resolve(GAMES[i].art(b.firstElementChild)).catch((e) => console.error(e)));
  n.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.l) { level = b.dataset.l; mem.set('level', level); snd.play('tap'); paint(); } else if ('set' in b.dataset) helpSheet(); else if (b.dataset.id) { snd.play('tap'); start(b.dataset.id, TEST.seat === 1 ? 1 : 0); } };
}
let busy = false;
async function start(id, seat, saved = null) {
  if (busy) return; busy = true; let game; try { game = await load(id); } catch (e) { console.error(e); busy = false; return menu(); } busy = false;
  closeSheet(); abort = new AbortController(); cur = { game, seat, memo: {}, resume: saved?.left ?? null }; if (saved) level = saved.level; const lv = cur.level = level; F.last = false; F.clock = null; F.under = 0; const mine = abort, seed = cur.seed = saved?.seed ?? TEST.seed ?? (crypto.getRandomValues(new Uint32Array(1))[0] >>> 1);
  try {
    const { view } = await runMatch({ variant: game, engine: game.engine, level: lv, seed, seat, ui, saved, test: { back: TEST.back, auto: TEST.auto, botDelay: TEST.fast ? 250 : undefined } }); abort = null; result(view, id, seat);
  } catch (e) {
    if (!(e instanceof Left)) console.error(e); if (abort !== mine && abort !== null) return; const { state, begun } = cur ?? {}; if (!(e instanceof Left) || !begun || !state) return menu();
    abort = null; const end = state.phase === 'over' ? state : game.engine.leave(state, seat).state; result(game.engine.getPlayerView(end, seat), id, seat);
  }
}
function result(view, id, seat) {
  store.clear(); closeSheet(); skip = null; F.last = false; noClock(); snd.match(false); const r = view.result, won = r.winner === null ? null : r.winner === seat, [a, b] = relative(view), g = cur.game; base.clear(); F.top.replaceChildren(); F.status.replaceChildren(); moment('Final'); score(a, b);
  if (g.over) { F.act.replaceChildren(); g.over(ctx0({ view }), { won, again: () => start(id, 1 - seat), menu }); return ended(id, seat, won, a, b, r); }
  const sq = g.faces?.(ctx0({ view })) ?? { mine: ['Vask', 'Adeyo', 'Ruiz'], theirs: ['Ito', 'Kone'] }; let rows = [];
  if (r.how === 'timeouts') rows = [{ title: timeoutReason(r) + '.', text: 'Every turn has a clock. Make your choice before it runs out.' }]; else if (r.how === 'left') rows = [{ title: 'You left the match.', text: 'Leaving counts as a loss.' }];
  else try { rows = g.result(ctx0({ view, events: ui.last?.events ?? [] })) || []; } catch (e) { console.error(e); }
  F.scene?.stop(); F.scene = null; const S = base.field(); F.stage.append(el(`<div class="rtitle" role="status">${r.how === 'left' ? 'You left' : r.how === 'timeouts' && won !== null ? `${won ? 'You win' : 'You lose'}, time ran out` : won === null ? `Draw ${a}-${b}` : `You ${won ? 'win' : 'lose'} ${a}-${b}`}</div>`));
  F.dock.className = 'rwhy'; F.dock.innerHTML = `<div class="h">${won === null ? 'Why a draw' : won ? 'Why you won' : 'Why you lost'}</div>${rows.map((x) => `<div class="whyr" ${x.who ? '' : 'style="grid-template-columns:1fr"'}>${x.who ? `<div class="face">${pic(x.who, x.kit, { crop: '26 14 148 148', mood: x.mood })}</div>` : ''}<div><b>${x.title}</b><br>${x.text}</div></div>`).join('')}`; 
  F.act.className = 'act two white'; F.act.innerHTML = '<button class="btn quiet" style="flex:1">Exit</button><button class="btn" style="flex:2">Rematch</button>'; gate.change(); room(); S.insetNow = S.inset.slice(); podium(S, won, sq); if (calm()) S.jump(1600); else { S.run(0.02); S.draw(); }
  const [out, again] = F.act.querySelectorAll('button'); F.act.onclick = null; again.onclick = () => start(id, 1 - seat); out.onclick = menu; ended(id, seat, won, a, b, r);
}
function ended(id, seat, won, a, b, r) {
  snd.play(won === null ? 'draw' : won ? 'win' : 'lose'); buzz(won ? [50, 60, 30, 60, 80] : 15);
  if (LOCAL) { window.__cup.done = (window.__cup.done || 0) + 1; window.__cup.last = { id, seat, won, score: [a, b], how: r.how }; }
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abort) closeSheet.now ? closeSheet() : leaveSheet(); });
loadFaces([...Object.values(SQUADS.you), ...Object.values(SQUADS.rival)]);
media.addEventListener?.('change', () => paintCalm()); if (LOCAL) window.__cup = {};
/* The browser may stop sending frames to a page it still calls visible. The picture then goes on from here. */
setInterval(() => { const S = F.scene; if (S && !S.dead && !S.calm && !document.hidden && performance.now() - S.last > 250) { S.advance(); S.draw(); } }, 60);

/* ---------------------------------------------------------------- a match that a reload cut off */
/** Kept after every step, with the seconds left on the clock. Never shown: it holds both sides' secrets. */
function keepMatch(gone = false) { if (!abort || !cur?.saved || TEST.auto) return; store.set({ id: cur.game.id, seat: cur.seat, seed: cur.seed, level: cur.level, left: cur.left ?? null, ...cur.saved, gone }); }
let leaving = false; setInterval(() => keepMatch(leaving), 1500); // the browser tells of a hidden page after pagehide: that must not undo it
addEventListener('pagehide', () => { leaving = true; keepMatch(true); }); addEventListener('pageshow', () => { leaving = false; }); document.addEventListener('visibilitychange', () => { if (document.hidden) keepMatch(leaving); });
function offer(s) {
  const g = GAMES.find((x) => x.id === s.id), [a, b] = [s.state.score[s.seat], s.state.score[1 - s.seat]], at = a === b ? `It is ${a}-${b}.` : a > b ? `You lead ${a}-${b}.` : `You trail ${a}-${b}.`; menu(); store.set(s);
  const v = sheet(`<h2>Go on with your match?</h2><p>${g.title}. ${at} The clock starts again when you go on. If you give up, you lose the match.</p><div class="two"><button class="btn quiet" style="flex:1">Give up</button><button class="btn" style="flex:2">Continue</button></div>`, { stay: true }), [no, yes] = v.querySelectorAll('.btn'); yes.focus({ preventScroll: true }); // never on Give up
  yes.onclick = () => { closeSheet(); start(s.id, s.seat, s); }; no.onclick = () => { store.clear(); closeSheet(); };
}
const left = TEST.auto ? null : store.find((s) => playable(s) && (!TEST.variant || TEST.variant === s.id));
if (left) offer(left); else if (GAMES.some((t) => t.id === TEST.variant && t.ready)) start(TEST.variant, TEST.seat === 1 ? 1 : 0); else menu();
