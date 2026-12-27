/* THE SHELL. Every screen outside a variant, and everything around a variant's own stage and dock.
   match.js decides what happens next; this file shows it. A variant plugs in through web/README.md. */
import { TICKETS, load } from './variants/index.js';
import { runMatch, Left } from './match.js';
import { el, scene, still, plural, low } from './ui.js';
import { timeoutReason } from '../engine/shared.js';
import { snd } from './sound.js';
import { give, chooser, countdown } from './turn.js';
import { goalScene, resultScene, startScene, dimScene, TICKET_ART } from './show.js';

const $game = document.getElementById('game'), Q = new URLSearchParams(location.search);
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname); // test hooks work nowhere else
const num = (k) => (LOCAL && Q.has(k) && Q.get(k) !== '' && Number.isFinite(Number(Q.get(k))) ? Number(Q.get(k)) : null);
const TEST = { seed: num('seed'), fast: LOCAL && Q.get('fast') === '1', auto: LOCAL && Q.get('auto') === '1', back: num('end'), clock: num('clock'), variant: LOCAL ? Q.get('variant') : null, level: LOCAL ? Q.get('level') : null, seat: num('seat') };
const SPEED = TEST.fast ? 6 : 1;
const mem = { get(k, d) { try { return localStorage.getItem(`cup-night-${k}`) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(`cup-night-${k}`, v); } catch { /* storage may be blocked */ } } };
const media = matchMedia('(prefers-reduced-motion: reduce)');
let calmSet = mem.get('calm', null), level = ['easy', 'hard'].includes(TEST.level) ? TEST.level : mem.get('level', 'easy') === 'hard' ? 'hard' : 'easy';
const calm = () => (calmSet === null ? media.matches : calmSet === '1');
const paintCalm = () => $game.classList.toggle('calm', calm()); media.addEventListener?.('change', paintCalm);
const buzz = (p) => { try { if (!calm() && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch { /* not on this phone */ } };

/* ---------------------------------------------------------------- the frame */
let hud, job, strip, stage, dock, abort = null, current = null, lastTap = -1e9;
const frame = () => { $game.replaceChildren(hud, job, strip, stage, dock); };
function buildFrame() {
  hud = el(`<div class="hud"><button class="hud-btn" data-exit>Exit</button><div class="score"><div class="scarf you"><b>0</b><span>You</span></div><div class="board blank" role="timer"><b></b><s></s></div><div class="scarf rival"><b>0</b><span>Rival</span></div></div><button class="hud-btn" data-help aria-label="How to play and sound" style="font-size:24px">?</button></div>`);
  job = el('<div class="job"></div>'); strip = el('<div class="strip"></div>'); fresh(); frame();
  hud.querySelector('[data-exit]').onclick = () => exitSheet(); hud.querySelector('[data-help]').onclick = () => howSheet(false);
}
/** A new stage and dock for every screen: nothing of the last one can stay behind. */
function fresh(cls = '') {
  const s = el(`<div class="stage ${cls}"></div>`), d = el(`<div class="dock ${cls}"></div>`);
  if (stage?.isConnected) { stage.replaceWith(s); dock.replaceWith(d); } stage = s; dock = d;
}
const nums = () => hud.querySelectorAll('.scarf b');
function score(a, b, flip) { const [x, y] = nums(); for (const [n, v] of [[x, a], [y, b]]) { if (n.textContent !== String(v)) { n.textContent = v; if (flip) { const p = n.parentNode; p.classList.remove('flip'); void p.offsetWidth; p.classList.add('flip'); } } } }
const rivalSays = (t) => { const s = hud.querySelector('.scarf.rival'); s.classList.toggle('think', t === 'Thinking'); s.querySelector('span').textContent = t; };
function setJob(t) { job.innerHTML = `<span class="role ${t.def ? 'def' : ''}">${t.role}</span>${t.where ? (String(t.where).startsWith('<') ? t.where : `<span class="where">${t.where}</span>`) : ''}`; }
const board = () => hud.querySelector('.board');
const blankClock = () => { const b = board(); b.classList.add('blank'); b.classList.remove('low'); };
function showClock(left, total) { const b = board(), n = Math.max(0, Math.ceil(left)); b.classList.remove('blank'); b.classList.toggle('low', n <= 3); b.firstElementChild.textContent = n; b.lastElementChild.style.setProperty('--t', `${Math.max(0, Math.min(100, left / total * 100))}%`); return n; }

/* ---------------------------------------------------------------- waiting, and leaving in the middle of it */
/** Resolves like p, or stops the match at once if the player has left. */
const live = (p) => { const s = abort.signal; if (s.aborted) return Promise.reject(new Left()); return new Promise((ok, no) => { const out = () => no(new Left()); s.addEventListener('abort', out, { once: true }); Promise.resolve(p).then((v) => { s.removeEventListener('abort', out); ok(v); }, no); }); };
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms / SPEED));
const inPlay = (t) => !!stage && t instanceof Element && (stage.contains(t) || dock.contains(t));
document.addEventListener('pointerdown', (e) => { if (skip && inPlay(e.target)) { lastTap = performance.now(); skip(); } }, true);
let skip = null;
/** Runs a timeline. steps: [[ms, fn]]. A tap after `skipAfter` jumps to the next stop, or to the end. time() is for the drawing. */
function timeline(end, steps, { skipAfter = 600, stops = [] } = {}) {
  let t0 = performance.now(), jump = 0, id = 0, done; const list = steps.slice().sort((a, b) => a[0] - b[0]);
  const time = () => (performance.now() - t0) * SPEED + jump;
  const run = () => { const t = time(); while (list.length && list[0][0] <= t) { try { list.shift()[1](); } catch (e) { console.error(e); } } if (t >= end) stop(); };
  const stop = () => { clearInterval(id); if (skip === onTap) skip = null; done(); };
  const onTap = () => { const t = time(); if (t < skipAfter) return; const next = stops.find((s) => s > t + 30) ?? end; jump += next - t; run(); };
  const promise = new Promise((ok) => { done = ok; });
  id = setInterval(run, 16); skip = onTap; run();
  return { time, promise: live(promise).catch((e) => { clearInterval(id); if (skip === onTap) skip = null; throw e; }) };
}
/** With less motion the drawing only ever shows the start or the end. */
const settle = (time, hit) => () => { const t = time(); return calm() ? (t < hit ? 0 : 1e5) : t; };

/* Taps meant for the last screen must not choose on this one: ignore the first 300 ms, and a burst of skipping until it pauses. */
function guard() {
  const born = performance.now(); let burst = born - lastTap < 600, last = lastTap, bad = false;
  const early = () => { const n = performance.now(); if (n - born > 3000) return false; if (n - born < 300) return true; if (burst && n - last > 500) burst = false; return burst; };
  const block = (e) => { if (e.type === 'pointerdown') { bad = early(); if (bad) last = performance.now(); } else if (e.type === 'click' && e.detail === 0) return; if (bad) { e.stopPropagation(); e.preventDefault(); } };
  for (const n of [stage, dock]) for (const t of ['pointerdown', 'pointerup', 'pointermove', 'click']) n.addEventListener(t, block, true);
}

/* ---------------------------------------------------------------- what a variant is given */
const cues = (list = []) => list.map(([ms, what, arg]) => [ms, typeof what === 'function' ? what : () => snd.play(what, arg)]);
function context(extra) {
  const { variant, seat } = current, c = {
    variant, engine: variant.engine, me: seat, them: 1 - seat, level, get calm() { return calm(); }, stage, dock, strip, snd, buzz, hud,
    scene: (draw, o) => scene(stage, draw, { ...o, loop: o?.loop && !calm() }), setJob, score,
  }; return give(c, extra);
}
const relative = (v) => [v.score[current.seat], v.score[1 - current.seat]];

const ui = {
  live, sleep,
  async begin(view) {
    buildFrame(); $game.classList.add(`v-${current.variant.id}`); score(...relative(view)); rivalSays('Rival'); setJob(current.variant.turn(view)); snd.match(true);
    if (!TEST.auto && mem.get(`how-${current.variant.id}`, '') !== 'seen') { stage.append(el('<i></i>')); scene(stage, dimScene); await live(howSheet(true)); mem.set(`how-${current.variant.id}`, 'seen'); }
    snd.play('start');
    current.begun = true; if (current.variant.before) await stageShow('before', { view });
  },
  /** Resolves { choice, timedOut }. */
  pick({ view, turn, seconds, auto }) {
    fresh('in'); if (!current.variant.keepStrip) strip.replaceChildren(); setJob(turn); rivalSays('Thinking'); score(...relative(view));
    if (TEST.clock) seconds = TEST.clock;
    return live(new Promise((ok, no) => {
      let lock = null, said = null, stopClock = () => {}; const { signal } = abort;
      const finish = (c, timedOut) => {
        stopClock(); signal.removeEventListener('abort', kill);
        stage.classList.add('locked'); dock.classList.add('locked'); if (lock) { lock.classList.add('wait'); lock.disabled = false; }
        try { ctx.variant.locked?.(ctx, c); } catch (e) { console.error(e); }
        if (!timedOut) { snd.play('lock'); buzz(18); } ok({ choice: c, timedOut });
      };
      const kill = () => turnChoice.stop();
      const turnChoice = chooser({ fallback: view.default, done: finish, paint({ picked, ready, label, sound }) { if (lock) { lock.disabled = !ready; lock.textContent = picked ? label ?? 'Lock' : turn.prompt ?? 'Pick one'; } if (sound) { snd.play('tap'); buzz(6); } } });
      const ctx = context({
        view, turn,
        select: turnChoice.select, commit: turnChoice.commit, get choice() { return turnChoice.choice; }, get over() { return turnChoice.over; },
      });
      if (turn.lock !== false) { lock = el(`<button class="lock" disabled>${turn.prompt ?? 'Pick one'}</button>`); lock.onclick = turnChoice.lock; }
      try { current.variant.pick(ctx); } catch (e) { console.error(e); }
      if (lock && !lock.isConnected) (dock.querySelector('[data-lock]') || dock).append(lock);
      ctx.lock = lock; guard();
      stopClock = countdown(seconds, { signal, paint: (left) => { const n = showClock(left, seconds); if (n <= 3 && n > 0 && n !== said) { said = n; snd.play('tick'); } }, done: turnChoice.timeout });
      signal.addEventListener('abort', kill, { once: true });
      if (auto) Promise.all([auto, sleep(900)]).then(([c]) => turnChoice.commit(c), no);
      if (sheetTurn) sheetTurn();
    }));
  },
  waiting() { const l = dock.querySelector('.lock'); if (l) l.innerHTML = 'Waiting for rival<span class="waitdots"><i>.</i><i>.</i><i>.</i></span>'; blankClock(); },

  async reveal(info) {
    const v = current.variant, before = relative(info.before), after = relative(info.after), lost = info.after.result?.how === 'timeouts';
    rivalSays('Rival'); blankClock(); if (lost) return;
    const ctx = context({ ...info, view: info.after, event: (t) => info.events.find((e) => e.type === t), eventsOf: (t) => info.events.filter((e) => e.type === t) });
    fresh(); ctx.stage = stage; ctx.dock = dock;
    let s; try { s = v.reveal(ctx); } catch (e) { console.error(e); s = { shout: 'Played', why: '' }; }
    if (!s) return;
    const goals = s.goals || [], hit = s.hit ?? 1000, late = info.timedOut, two = info.after.myTimeouts === info.after.config.maxTimeouts - 1 || info.after.myTimeoutsTotal === info.after.config.maxTimeoutsTotal - 1;
    const end = goals.length ? hit + (s.hold ?? 600) : (s.big ? v.reveal_ms?.big ?? 3200 : v.reveal_ms?.routine ?? 2600) + Math.max(0, hit - 1000) + (late && two ? 900 : 0);
    if (s.calls) stage.append(el(`<div class="calls">${s.calls.map((c, i) => `<div class="call ${i ? 'rival' : 'you'}">${c.label}<b ${c.size ? `style="font-size:${c.size}px"` : ''}>${c.value}</b></div>`).join('')}</div>`));
    const shout = el(`<div class="shoutout" aria-live="polite" style="--c:${s.color ?? (goals[0] ? (goals[0].mine ? 'var(--you)' : '#CDB6FF') : s.good === true ? 'var(--you)' : s.good === false ? '#CDB6FF' : '#fff')};--s:${s.size ?? 58}px"><b>${s.shout}</b></div>`); stage.append(shout);
    const why = el(`<div class="why"><div>${late ? `<b class="late">${two ? 'Time up. One more and you lose the match.' : 'Time up.'}</b> ` : ''}<b>${s.why ?? ''}</b>${s.why2 ? `<small>${s.why2}</small>` : ''}</div></div>`);
    if (s.dock) dock.append(s.dock); dock.append(why);
    const say = () => { shout.classList.add('go'); why.classList.add('go'); if (!goals.length) { if (s.good === true) { snd.play('cheer', s.big); buzz(s.big ? [20, 60, 20] : 12); } else if (s.good === false) snd.play('groan', s.big); if (after.join() !== before.join()) score(...after, true); } };
    const line = timeline(end, [[130, () => snd.play('slap')], [hit, say], ...cues(s.at)], { stops: [hit] });
    if (s.draw) scene(stage, s.draw, { loop: true, time: settle(line.time, hit) });
    await line.promise;
    for (const [i, g] of goals.entries()) await ui.goal(g, { ms: goals.length > 1 ? 1500 : 2200, index: i, before, view: info.after });
    score(...after);
  },

  /** g = { mine, score: [seat0, seat1] or mineScore: [mine, theirs], man: { name, n, look, keeper }, how, title } */
  async goal(g, { ms = 2200, index = 0, view, word = false } = {}) {
    const [a, b] = g.mineScore ?? [g.score[current.seat], g.score[1 - current.seat]], v = current.variant;
    snd.play(g.mine ? 'goal' : 'goalaway'); buzz(g.mine ? [60, 80, 90] : 30);
    if (word) { // the short form, for replays: the word over the variant's own picture
      const w = el(`<div class="wordgoal" style="--c:${g.mine ? 'var(--you)' : '#CDB6FF'}"><b>${g.mine ? 'Goal!' : 'Goal'}</b></div>`); stage.append(w); score(a, b, true); await timeline(ms, []).promise; w.remove(); return;
    }
    const late = view && v.progress ? v.progress(view) >= 0.8 : false, was = g.mine ? a - 1 - b : a - (b - 1);
    const title = g.title ?? (v.progress && a === b ? `Level! ${a}-${b}` : late && was === 0 ? `${g.mine ? 'You lead!' : 'They lead.'} ${a}-${b}` : `You ${a}, Rival ${b}`);
    const box = el(`<div class="goalshow ${g.mine ? 'beat' : 'theirs-goal'}" role="status" style="--c:${g.mine ? 'var(--you)' : '#B28BFF'};--ci:${g.mine ? 'var(--you-ink)' : 'var(--ink)'}"><h1>${g.mine ? 'GOAL!' : 'Goal'}</h1><p><b>${title}</b>${[g.man?.name, g.how].filter(Boolean).join(', ')}</p></div>`);
    stage.append(box); const line = timeline(ms, [[400, () => score(a, b, true)]], { skipAfter: 600 });
    const pose = (a + b + index) % 3; scene(box, (c, W, H, t) => goalScene(c, W, H, t, { mine: g.mine, man: g.man, pose, calm: calm() }), { loop: !calm(), time: line.time });
    await line.promise; if (index < 8) box.classList.add('done'); if (view?.phase !== 'over') box.remove();
  },

  /** The cards between turns that these events call for. */
  cards(events, view) {
    if (view.phase !== 'over') current.next = current.variant.turn(view); // the header of a card is the turn it leads to, not the last one
    const own = current.variant.cards?.(events, context({ view, events })); if (own) return own;
    const out = [], [a, b] = relative(view), s = `<b>You ${a}, Rival ${b}</b>`;
    for (const e of events) { if (e.type === 'half') out.push({ title: 'Half time', lines: [s], cue: 'half' }); if (e.type === 'extra_time') out.push({ title: 'Extra time', lines: [s, 'First to lead wins.'], cue: 'half' }); }
    return out;
  },
  async card({ title, lines = [], ms = 2500, cue }) {
    fresh(); strip.replaceChildren(); if (current.next) setJob(current.next); stage.append(el(`<div class="phase"><h1>${title}</h1>${lines.map((l) => `<p>${l}</p>`).join('')}</div>`)); scene(stage, dimScene); if (cue) snd.play(cue);
    await timeline(ms, []).promise;
  },
  /** After the last turn, before the result. */
  async finish(view) { if (current.variant.after) await stageShow('after', { view, events: ui.lastEvents ?? [] }); },
  debug(o) { current.state = o.state; if (LOCAL) window.__cup = { ...window.__cup, ...o, ui, snd, TEST, view: o.engine.getPlayerView(o.state, o.seat), rivalView: o.engine.getPlayerView(o.state, 1 - o.seat) }; },
};
const reveal0 = ui.reveal; ui.reveal = (i) => { ui.lastEvents = i.events; return reveal0(i); };

/** variant.before / variant.after: a screen with no choice, such as a look at the market or a replay. */
async function stageShow(name, extra) {
  fresh(); blankClock();
  const ctx = context({
    ...extra, live, goal: (g, o) => ui.goal(g, o),
    wait: (ms, o) => timeline(ms, [], o).promise,
    /** A visible countdown. Resolves at 0. */
    clock: (seconds) => { const total = TEST.clock ?? seconds / SPEED, { signal } = abort; return live(new Promise((ok) => { countdown(total, { signal, paint: (left) => showClock(left, total), done: () => { blankClock(); ok(); } }); })); },
  });
  try { await current.variant[name](ctx); } catch (e) { if (e instanceof Left) throw e; console.error(e); }
}

/* ---------------------------------------------------------------- sheets */
let sheetTurn = null;
function sheet(node, onclose) {
  closeSheet(); const veil = el('<div class="veil" style="top:60px"></div>'); $game.append(veil, node); node.querySelector('button')?.focus({ preventScroll: true });
  const close = () => { veil.remove(); node.remove(); if (closeSheet.now === close) closeSheet.now = null; sheetTurn = null; onclose?.(); }; closeSheet.now = close; veil.onclick = () => node.dataset.must || close();
  sheetTurn = () => { const a = node.querySelector('.alarm'); if (a) a.hidden = false; }; return close;
}
function closeSheet() { closeSheet.now?.(); }
function exitSheet() {
  if (!abort) return start();
  if ($game.querySelector('.sheet[data-must]')) { const a = abort; a.abort(); closeSheet(); return; } // nothing has started yet, so nothing to lose
  if (current.state?.phase === 'over') return abort.abort(); // decided already: go to the result
  const n = el('<div class="sheet" role="dialog" aria-label="Leave the match?"><h2>Leave the match?</h2><p>You will lose it. The clock is still running.</p><p class="alarm" hidden>Your turn has started.</p><button class="lock">Keep playing</button><button class="plain leave">Leave and lose</button></div>');
  const [keep, go] = n.querySelectorAll('button'), close = sheet(n); keep.onclick = close; go.onclick = () => { close(); abort?.abort(); };
}
/** first: before the first turn, no clock yet. Resolves when closed. */
function howSheet(first) {
  if ($game.querySelector('.sheet[data-must]')) return Promise.resolve();
  return new Promise((ok) => {
    const v = current.variant, n = el(`<div class="sheet" role="dialog" aria-label="How to play" ${first ? 'data-must="1"' : ''}><h2>${v.title}</h2><ul class="how">${v.how.map((t, i) => `<li><b>${i + 1}</b><span>${t}</span></li>`).join('')}</ul>${first ? '' : '<p>The clock is still running.</p><p class="alarm" hidden>Your turn has started.</p>'}<button class="lock">${first ? 'Kick off' : 'Back to the match'}</button><div class="duo"><button class="plain" data-snd></button><button class="plain" data-calm></button></div></div>`);
    const s = n.querySelector('[data-snd]'), c = n.querySelector('[data-calm]'), paint = () => { s.textContent = `Sound ${snd.on ? 'on' : 'off'}`; c.textContent = `Less motion: ${calm() ? 'on' : 'off'}`; }; paint();
    s.onclick = () => { snd.toggle(); paint(); }; c.onclick = () => { calmSet = calm() ? '0' : '1'; mem.set('calm', calmSet); paintCalm(); paint(); };
    const off = () => ok(); const close = sheet(n, off); n.querySelector('.lock').onclick = () => { snd.play('tap'); close(); };
  });
}

/* ---------------------------------------------------------------- start, play, result */
function start() {
  closeSheet(); abort = null; current = null; snd.match(false); snd.hush(); $game.className = 'game'; paintCalm();
  const n = el(`<div class="start"><div class="title"><h1>Cup<br>Night</h1><p>Five ways to beat one rival</p><button class="hud-btn" data-snd style="font-size:15px"></button></div><div class="tickets">${TICKETS.map((t) => `<button class="ticket" data-id="${t.id}"><canvas></canvas><div><b>${t.title}</b><span>${t.line}</span></div><em>${t.minutes}</em></button>`).join('')}</div><div class="level"><span>Bot</span><button class="seg" data-level="easy">Easy</button><button class="seg" data-level="hard">Hard</button></div></div>`);
  $game.replaceChildren(n); scene(n, (c, W, H, t) => startScene(c, W, H, t, calm(), n.querySelector('.ticket').getBoundingClientRect().top - n.getBoundingClientRect().top), { loop: !calm() });
  const paint = () => { n.querySelectorAll('[data-level]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.level === level)); const s = n.querySelector('[data-snd]'); s.innerHTML = snd.on ? 'Sound<br>on' : 'Sound<br>off'; }; paint();
  const art = () => n.querySelectorAll('.ticket canvas').forEach((cv) => still(cv, TICKET_ART[cv.parentNode.dataset.id])); art(); const ro = new ResizeObserver(() => (n.isConnected ? art() : ro.disconnect())); ro.observe(n);
  n.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.level) { level = b.dataset.level; mem.set('level', level); snd.play('tap'); paint(); } else if ('snd' in b.dataset) { snd.toggle(); paint(); } else if (b.dataset.id) { snd.play('tap'); play(b.dataset.id, TEST.seat === 1 ? 1 : 0); } };
}

let busy = false;
async function play(id, seat) {
  if (busy) return; busy = true;
  let variant; try { variant = await load(id); } catch (e) { console.error(e); busy = false; $game.replaceChildren(); start(); return; }
  busy = false; closeSheet(); $game.className = 'game'; paintCalm();
  abort = new AbortController(); current = { variant, seat }; const mineAbort = abort, seed = TEST.seed ?? (crypto.getRandomValues(new Uint32Array(1))[0] >>> 1);
  try {
    const { view } = await runMatch({ variant, engine: variant.engine, level, seed, seat, ui, test: { back: TEST.back, auto: TEST.auto, botDelay: TEST.fast ? 250 : undefined } });
    abort = null; result(view, id, seat);
  } catch (e) {
    if (!(e instanceof Left)) console.error(e); if (abort !== mineAbort && abort !== null) return;
    const { state, begun } = current ?? {}; if (!(e instanceof Left) || !begun || !state) return start();
    abort = null; const { engine } = variant, end = state.phase === 'over' ? state : engine.leave(state, seat).state; result(engine.getPlayerView(end, seat), id, seat);
  }
}

function result(view, id, seat) {
  closeSheet(); snd.match(false); const r = view.result, won = r.winner === null ? null : r.winner === seat, [a, b] = relative(view); lastTap = Math.max(lastTap, -1e9);
  let lines = [];
  if (r.how === 'timeouts') lines = won === null ? [['No winner:', `${low(timeoutReason(r))}.`]] : [[won ? 'Won by:' : 'Lost by:', `${timeoutReason(r)}.`]];
  else if (r.how === 'left') lines = [['Lost by:', 'you left the match.']];
  else try { lines = current.variant.result(context({ view, events: ui.lastEvents ?? [] })) || []; } catch (e) { console.error(e); }
  stage = el('<div class="stage" style="display:flex;flex-direction:column"></div>'); dock = el('<div class="dock"><button class="lock">Rematch</button><div class="duo"><button class="plain">Pick another game</button><button class="plain">Exit</button></div></div>');
  stage.append(el(`<div class="final ${won === false ? 'lost' : ''}" role="status"><h1>${won === null ? 'Draw' : won ? 'You win' : 'Rival wins'}</h1><div class="fs"><i aria-label="You">${a}</i><i aria-label="Rival">${b}</i></div></div>`), el('<div style="flex:1"></div>'), el(`<div style="padding:0 8px"><div class="story">${lines.map(([h, t]) => `<span><b>${h}</b> ${t}</span>`).join('')}</div></div>`));
  $game.replaceChildren(stage, dock); guard(); scene(stage, (c, W, H, t) => resultScene(c, W, H, t, { won, calm: calm() }), { loop: !calm() });
  snd.play(won === null ? 'draw' : won ? 'win' : 'lose'); buzz(won ? [50, 60, 30, 60, 80] : 15);
  const [again, other, out] = dock.querySelectorAll('button'); again.onclick = () => play(id, 1 - seat); other.onclick = start; out.onclick = start;
  if (LOCAL) { window.__cup.done = (window.__cup.done || 0) + 1; window.__cup.last = { id, seat, won, score: [a, b], how: r.how }; }
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && abort) closeSheet.now ? closeSheet() : exitSheet(); });
addEventListener('error', (e) => console.error('page error', e.message));
paintCalm(); if (LOCAL) window.__cup = {};
if (TICKETS.some((t) => t.id === TEST.variant)) play(TEST.variant, TEST.seat === 1 ? 1 : 0); else start();
