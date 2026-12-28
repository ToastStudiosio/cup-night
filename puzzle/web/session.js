// Runs a match against a bot, a Solo run or the lessons. Holds the engine's state; hands out views and nothing else.
// Moves are answered at once. Hints and bot plans are worked out in the worker.
import { act, actLesson, actSolo, createLesson, createMatch, createSolo, getLessonView, getPlayerView, getSoloView, tick } from '../engine/index.js';

const ME = 0; const BOT = 1;

/** Match clock: real time, faster while skipping ahead. */
function createClock(real, offset = 0) {
  let base = real(); let shown = base + offset; let rate = 1;
  const now = () => shown + (real() - base) * rate;
  return { now, get rate() { return rate; }, setRate(r, at = now()) { shown = at; base = real(); rate = r; }, offset: () => now() - real() };
}

/**
 * think: see think.js. save(text): called after every change with what restores the match.
 * real, later, cancel: the clock and timers, replaced in tests.
 */
export function createMatchSession({ think, seed, level, names, firstMatch = false, config, auto = false, rate = 1, saved = null, save = () => {}, real = Date.now, later = setTimeout, cancel = clearTimeout, fault = (e) => globalThis.reportError?.(e) }) {
  const clock = createClock(real, saved?.offset ?? 0);
  clock.setRate(rate);
  let state = saved?.state ?? createMatch({ seed, now: clock.now(), names, firstMatch, config });
  let timer = null; let stopped = false; let hinting = false; let skipping = false; let queue = [];
  const players = [{ seat: BOT, level }, ...(auto ? [{ seat: ME, level: 'hard' }] : [])].map((p) => ({ ...p, seed: `${seed}:${p.seat}`, stage: null, asked: null, plan: [], waiting: false }));
  const listeners = new Set();
  let lastKey = '';

  const view = () => getPlayerView(state, ME);
  const store = () => save({ state, offset: clock.offset(), level, seed });
  function tell() {
    const v = view();
    const key = JSON.stringify([v.phase, v.match.board, v.board?.seq, v.board?.done, v.board?.hint, v.watch?.seq, v.rival, v.result?.youTapped, v.you]);
    if (key === lastKey) return;
    lastKey = key; store();
    // A fault in drawing must never stop the match.
    for (const fn of listeners) { try { fn(v); } catch (e) { fault(e); } }
  }

  /** Next step of a bot, from its own view only. Asks the worker when the plan has run out. */
  function wish(p) {
    const v = getPlayerView(state, p.seat);
    const stage = `${v.phase}:${v.match.board}`; const seq = v.phase === 'solving' ? v.board.seq : null;
    if (stage !== p.stage) { p.stage = stage; p.plan = []; p.asked = null; }
    if (v.board?.done || v.result?.youTapped || (v.phase !== 'solving' && v.phase !== 'result')) return null;
    const step = p.plan.find((s) => s.seq === seq);
    if (step) return step;
    const ask = `${stage}:${seq}`;
    if (p.asked !== ask) {
      p.asked = ask; p.waiting = true;
      think('plan', v, { level: p.level, seed: p.seed }).then((plan) => plan, () => []).then((plan) => {
        p.waiting = false;
        if (p.asked === ask) p.plan = plan;
        pump();
      });
    }
    return null;
  }

  /** Bring the match up to now: bot steps and phase ends, each in its order. */
  function pump() {
    if (stopped || hinting) return;
    cancel(timer);
    for (let guard = 0; guard < 2000 && state.phase !== 'end'; guard++) {
      const now = clock.now();
      const steps = players.map((p) => { const s = wish(p); return s && { ...s, seat: p.seat }; }).filter(Boolean).sort((a, b) => a.at - b.at);
      const waiting = players.some((p) => p.waiting);
      const due = steps[0] && steps[0].at < state.phaseEndsAt ? steps[0] : null;
      const at = due ? due.at : state.phaseEndsAt;
      if (at > now) { timer = later(pump, Math.min(1000, (at - now) / clock.rate + 1)); break; }
      if (waiting && !due) break; // its answer calls pump again
      state = due ? act(state, due.seat, due.action, due.at).state : tick(state, at);
      // The fast clock has run past the end of the board: go back to that moment, so the result keeps its full time.
      if (skipping && state.phase !== 'solving') { skipping = false; clock.setRate(rate, state.now); }
      tell();
    }
    tell();
  }

  function perform(action) {
    if (stopped) return { ok: false, error: 'stopped' };
    if (hinting) { queue.push(action); return { ok: true, error: null }; }
    const full = action.type === 'leave' ? action : { board: state.index + 1, ...action };
    if (action.type === 'hint') { hint(full); return { ok: true, error: null }; }
    const r = act(state, ME, full, clock.now());
    state = r.state;
    tell(); pump();
    return { ok: r.ok, error: r.error };
  }
  function hint(action) {
    hinting = true;
    const at = clock.now();
    think('act', state, ME, action, at).then((r) => { state = r.state; }, () => {}).then(() => {
      hinting = false;
      if (stopped) return;
      tell();
      const waiting = queue; queue = [];
      for (const a of waiting) perform(a);
      pump();
    });
  }

  return {
    kind: 'match', level, view, act: perform,
    start() { pump(); },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    now: clock.now,
    /** Run what is left of this board in about ms. Normal time comes back with the result. */
    skip(ms) {
      if (state.phase !== 'solving') return;
      skipping = true; clock.setRate(Math.max(8 * rate, (state.phaseEndsAt - clock.now()) / ms)); pump();
    },
    wake: pump,
    stop() { stopped = true; cancel(timer); listeners.clear(); },
  };
}

/** Solo and the lessons: no clock, no rival. */
export function createPractice({ kind, think, seed, saved = null, save = () => {}, options = {} }) {
  const solo = kind === 'solo';
  let state = saved ?? (solo ? createSolo({ seed, ...options }) : createLesson());
  let stopped = false; let busy = false; let queue = [];
  const listeners = new Set();
  const view = () => (solo ? getSoloView(state) : getLessonView(state));
  const tell = () => { save(state); const v = view(); for (const fn of listeners) fn(v); };
  function perform(action) {
    if (stopped) return { ok: false, error: 'stopped' };
    if (busy) { queue.push(action); return { ok: true, error: null }; }
    if (solo && action.type === 'hint') {
      busy = true;
      think('solo', state, action, Date.now()).then((r) => { state = r.state; }, () => {}).then(() => { busy = false; if (stopped) return; tell(); const q = queue; queue = []; q.forEach(perform); });
      return { ok: true, error: null };
    }
    const r = (solo ? actSolo : actLesson)(state, action, Date.now());
    if (r.ok) { state = r.state; tell(); }
    return { ok: r.ok, error: r.error };
  }
  return { kind, view, act: perform, start() {}, on(fn) { listeners.add(fn); return () => listeners.delete(fn); }, stop() { stopped = true; listeners.clear(); } };
}
