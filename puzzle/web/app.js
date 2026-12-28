// The flow between screens: what is on show, what a button does, when a result may replace the board.
import { BoardView } from './board.js';
import { DEFS } from './draw.js';
import * as T from './screens.js';
import { createMatchSession, createPractice } from './session.js';
import { play, setSound, setupSound } from './sound.js';
import { createThinker } from './think.js';

const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const query = new URLSearchParams(location.search);
const hook = (name) => (local ? query.get(name) : null); // test hooks work on this computer only
const FAST = hook('fast') === '1'; const AUTO = hook('auto') === '1';
const RIVALS = { easy: { name: 'Maya', kind: 'Computer, easy' }, hard: { name: 'Theo', kind: 'Computer, hard' } };
const RESULT_MS = 12000; // at least 8 s to read, after the board's last moments; the engine's own 5 s is for two people
const REPLAY_MS = 5600;
const SKIP_MS = 700; // with the last slide this keeps Skip ahead under 1.5 s
const HOLD = 400; // a new row of buttons takes no taps for this long
const KEYS = '<span class="keys">Keys: space picks a piece, arrows slide it, Z is undo.</span>';

// ---------- small helpers ----------

const store = (box) => ({
  get(k) { try { return JSON.parse(box().getItem(`crackstone.${k}`)); } catch { return null; } },
  set(k, v) { try { if (v === null) box().removeItem(`crackstone.${k}`); else box().setItem(`crackstone.${k}`, JSON.stringify(v)); } catch { /* private mode: play on without saving */ } },
});
const forever = store(() => localStorage); // settings, Solo
const tab = store(() => sessionStorage); // the match: each tab has its own
const newSeed = () => hook('seed') ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const root = document.getElementById('app');
document.body.insertAdjacentHTML('afterbegin', DEFS);
const $ = (id) => document.getElementById(id);
const shownHtml = new WeakMap();
// A second tap on a button must not reach the button that takes its place.
let changedAt = -1e9; let tapNow = { t: -1e9 }; let tapBefore = tapNow;
const changed = () => { changedAt = performance.now(); };
const held = (name, t = performance.now(), before = null) => t < changedAt + HOLD || (['hint', 'take'].includes(name) && before?.button && before.t < changedAt && t - before.t < 900);
addEventListener('pointerdown', (e) => { root.classList.remove('keyed'); tapBefore = tapNow; tapNow = { t: performance.now(), button: Boolean(e.target.closest?.('[data-do]')) }; }, true);
const names = (el) => [...el.querySelectorAll('[data-do]')].map((b) => b.dataset.do).join();
const setFoot = (html) => { const el = $('foot'); if (!el) return; const was = names(el); set('foot', html); if (names(el) !== was) changed(); };
/** While a sheet is open, nothing behind it can be reached, not even with Tab. */
const shield = () => { for (const el of root.children) el.inert = el.id !== 'sheet' && Boolean($('sheet')); };
const set = (id, html) => { const el = $(id); if (el && shownHtml.get(el) !== html) { shownHtml.set(el, html); el.innerHTML = html; } };
const settings = { sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, level: 'easy', learned: false, ...forever.get('settings') };
const keep = () => { forever.set('settings', settings); setSound(settings.sound); root.classList.toggle('calm', settings.calm); };
const keyboard = matchMedia('(hover: hover) and (pointer: fine)').matches;
const think = createThinker();

let screen = null; // { on: { action: fn }, close(), key(e) }
let board = null;
let watching = 1; // how fast the watched board moves
function open(html, next) {
  screen?.close?.(); board?.destroy(); board = null; watching = 1;
  const sheet = $('sheet'); root.innerHTML = html; if (sheet) root.append(sheet);
  screen = next; shield(); changed();
}
function addBoard(options = {}) {
  board = new BoardView({ calm: () => settings.calm, speed: () => watching * (FAST ? 4 : 1), ...options, on: { sound: play, ...options.on } });
  board.mount($('bd'));
  return board;
}
const plain = (rows) => { // a board to start a replay from
  const v = { pieces: [], stones: [], blocks: [] };
  [...rows.join('')].forEach((c, at) => { if (c === 'o') v.pieces.push({ at }); else if (c === '#') v.blocks.push(at); else if (c !== '.') v.stones.push({ at, dots: +c, cracked: false }); });
  return v;
};
const pressKey = (names, e) => { const name = names[e.key]; const b = name && root.querySelector(`[data-do=${name}]`); if (!b || b.disabled) return false; b.click(); return true; };

// ---------- sheets: settings and leave ----------

let sheetOn = null;
function openSheet(html, on = {}) {
  closeSheet();
  const el = document.createElement('div'); el.id = 'sheet'; el.innerHTML = html(); root.append(el); shield(); changed();
  const redraw = () => { el.innerHTML = html(); el.classList.add('still'); };
  const flip = (k) => () => { settings[k] = !settings[k]; keep(); redraw(); };
  sheetOn = { sound: flip('sound'), calm: flip('calm'), stay: closeSheet, ...on, redraw };
}
function closeSheet() { if ($('sheet')) { $('sheet').remove(); changed(); } sheetOn = null; shield(); }

// ---------- start ----------

function start() {
  tab.set('at', null);
  const pick = (level) => () => { settings.level = level; keep(); for (const l of ['easy', 'hard']) { const b = root.querySelector(`[data-do=${l}]`); b.classList.toggle('on', l === level); b.setAttribute('aria-pressed', l === level); } };
  open(T.start(settings), {
    on: { easy: pick('easy'), hard: pick('hard'), play: () => (settings.learned ? match() : lessons()), solo: () => solo(), learn: () => lessons(), settings: () => openSheet(() => T.settingsSheet(settings)) },
  });
  addBoard({ inert: true }).reset(plain(['..#..', '.3o..', 'oo..#', '.....', '.....']));
}

// ---------- lessons ----------

function lessons() {
  const session = createPractice({ kind: 'lesson', think });
  let number = 0; let timers = []; let picked = false;
  const after = (ms, fn) => timers.push(setTimeout(fn, FAST ? ms / 4 : ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  const undoButton = () => $('foot')?.querySelector('[data-do=undo]');
  const finish = () => {
    settings.learned = true; keep();
    open(T.lessonEnd(), { on: { exit: start, play: () => match({ first: true }) } });
    play('won');
  };
  const help = (v) => {
    undoButton()?.classList.remove('pulse'); board.hint(null); board.demo(null);
    if (!v.help) return;
    if (v.help.kind === 'ghost') after(picked ? 4000 : 0, () => board.pick === null && board.demo(v.board.pieces[v.help.piece].stops.find((x) => x.dir === v.help.dir)));
    else if (v.help.kind === 'pulse') after(v.help.afterMs, () => board.pick === null && board.hint(v.help.piece));
    else after(700, () => undoButton()?.classList.add('pulse'));
  };
  const on = {
    exit: () => { session.stop(); start(); }, skip: () => session.act({ type: 'skip' }),
    undo: () => session.act({ type: 'undo' }), restart: () => session.act({ type: 'restart' }),
  };
  const key = (e) => board.key(e) || pressKey({ z: 'undo', Backspace: 'undo', r: 'restart' }, e);
  function render(v) {
    clear();
    if (v.over) { session.stop(); finish(); return; }
    if (v.number !== number) {
      number = v.number; picked = false;
      open(T.lesson(v), { on, key, close: clear });
      addBoard({ on: { move: (m) => session.act({ type: 'move', piece: m.piece, dir: m.dir }), pick: () => { picked = true; clear(); help(session.view()); } } });
    }
    board.show(v.board);
    for (const [k, can] of [['undo', v.board.canUndo], ['restart', v.board.canRestart]]) { const b = root.querySelector(`[data-do=${k}]`); if (b) { b.disabled = !can || v.board.solved; b.classList.toggle('off', b.disabled); } }
    if (v.board.solved) {
      board.hint(null); board.demo(null); const wait = board.settling();
      timers.push(setTimeout(() => play(v.number === v.of ? 'perfect' : 'solved'), wait), setTimeout(() => session.act({ type: 'next' }), wait + (FAST ? 100 : 650)));
    } else help(v);
  }
  session.on(render); render(session.view());
  if (local) window.crackstone = { view: () => session.view(), session, board: () => board };
}

// ---------- match ----------

function match({ first = false, saved = null, level = settings.level } = {}) {
  const seed = saved?.seed ?? newSeed(); level = saved?.level ?? level; const rival = RIVALS[level];
  const session = createMatchSession({
    think, seed, level, saved, names: ['You', rival.name], firstMatch: first, auto: AUTO, rate: FAST ? 4 : 1,
    config: { resultMs: RESULT_MS }, save: (s) => tab.set('match', s),
  });
  tab.set('at', 'match');
  let shown = ''; let view = session.view(); let switching = null; let lastBoard = null; let lastWatch = null;
  let say = null; let sayTimer = null; let undone = false; let touched = 0; let ticked = 0; let asking = null; let panel = ''; let skipping = false;

  const keyOf = (v) => (v.phase === 'solving' ? (v.board.done && v.watch ? `watch${v.match.board}` : `solve${v.match.board}`) : v.phase === 'end' ? 'end' : `${v.phase}${v.match.board}`);
  const halt = () => { clearInterval(beat); for (const t of [switching, sayTimer, asking]) clearTimeout(t); session.stop(); document.removeEventListener('visibilitychange', awake); tab.set('match', null); };
  const act = (action) => session.act(action);
  const speak = (text, ms = 2600) => { clearTimeout(sayTimer); say = text; sayTimer = setTimeout(() => { say = null; note(); }, ms); note(); };
  const timed = () => view.phase === 'solving';

  const on = {
    exit: () => { if (view.phase === 'end') { halt(); start(); } else openSheet(() => T.leaveSheet(settings, timed()), { leave: () => { closeSheet(); halt(); start(); } }); },
    undo: () => { if (act({ type: 'undo' }).ok && !undone) { undone = true; speak('Undo gives the move back.'); } },
    restart: () => act({ type: 'restart' }), again: () => act({ type: 'restart' }),
    hint: () => { say = null; act({ type: 'hint' }); }, take: () => act({ type: 'take' }),
    nextboard: (b) => { b.disabled = true; b.classList.add('off'); act({ type: 'next' }); },
    skipahead: (b) => { skipping = true; watching = 8; b.disabled = true; b.classList.add('off'); b.querySelector('span').textContent = 'Skipping ahead'; session.skip(SKIP_MS); },
    home: () => { halt(); start(); }, rematch: () => { halt(); match(); },
  };
  const key = (e) => shown.startsWith('solve') && (board.key(e) || pressKey({ z: 'undo', u: 'undo', Backspace: 'undo', r: 'restart', h: 'hint' }, e));

  function note() {
    if (!shown.startsWith('solve') || view.phase !== 'solving') return;
    const b = view.board; const got = b.banked?.stars;
    set('note', panel === 'ask' ? T.askText(b) : b.done ? T.doneNote(b) : say ?? (view.you.stillThere ? '<b>Still there?</b> Make a move to stay in.' : got ? T.safe(got) : keyboard && !b.moves && view.match.board === 1 ? KEYS : !b.moves && view.match.board === 1 ? T.TAP_TIP : ''));
  }
  function foot() {
    const b = view.board; if (!b) return;
    if (!b.choice) panel = ''; // nothing left to choose once the board is done
    setFoot(panel === 'ask' ? T.ask(b) : T.tools(b, { hints: !view.match.last, quiet: b.solved || Boolean(b.done), take: b.banked && !b.done && !b.solved ? b.banked.stars : null }));
    note();
  }

  function solveScreen(v) {
    open(T.solving(T.boardTitle(v.match), T.clock), { on, key });
    addBoard({ label: 'Board. Swipe a piece, or tap it and tap where it should stop.', on: {
      move: (m) => session.act({ type: 'move', piece: m.piece, dir: m.dir }),
      // Picking a piece shows that someone is there, even if they only think.
      pick: () => { if (touched !== view.match.board) { touched = view.match.board; session.act({ type: 'here' }); } },
    } });
    panel = ''; say = null; clearTimeout(asking); asking = null; lastBoard = null;
  }
  function solve(v) {
    const b = v.board; const before = lastBoard; lastBoard = b;
    board.enabled = !b.done;
    board.show(b);
    set('hud', T.hud(b)); set('line', T.rivalLine(v));
    if (before && b.last?.type === 'hint' && b.seq !== before.seq && b.last.undone.length) speak(T.backText(b.last.undone.length), 3400);
    if (!b.solved) { panel = ''; clearTimeout(asking); asking = null; } else if (b.seq !== before?.seq) {
      // The buttons go quiet at once; the question comes when the last crack has played.
      clearTimeout(asking);
      asking = setTimeout(() => { play(b.banked.stars === 3 ? 'perfect' : 'solved'); if (!b.done && view.board?.solved) { panel = 'ask'; foot(); } }, board.settling() + (settings.calm ? 0 : 120));
    }
    foot();
  }

  function watchScreen(v) {
    open(T.watch(v, skipping), { on });
    addBoard({ inert: true, label: `${rival.name}'s board`, on: { sound: () => {} } });
    watching = skipping ? 8 : 1; lastWatch = null;
  }
  function resultScreen(v) {
    open(T.result(v), { on });
    addBoard({ inert: true, label: 'Replay', on: { sound: () => {} } });
    const { slides, title } = T.replayOf(v);
    board.replay(plain(v.result.rows), slides, { each: Math.max(380, Math.min(700, REPLAY_MS / slides.length)), onMove: (i) => set('cap', T.caption(title, i, slides.length)) });
  }

  function render(v) {
    view = v;
    try { paint(v); broken = false; } catch (e) { broken = true; reportError(e); }
  }
  function paint(v) {
    const want = keyOf(v);
    if (want === shown) { update(v); return; }
    if (switching) { if (!want.startsWith('solve')) return; clearTimeout(switching); switching = null; }
    // A new board is never kept waiting: its clock runs.
    const wait = want.startsWith('solve') ? 0 : farewell(v);
    if (wait) switching = setTimeout(() => { switching = null; repaint(); }, wait); else change(v);
  }
  /** Draw the screen from nothing. Also the way back when a drawing went wrong. */
  function repaint() { try { change(view); broken = false; } catch (e) { if (!broken) reportError(e); broken = true; } }
  /** The board's last moments before another screen takes its place. Returns how long they need. */
  function farewell(v) {
    if (!board || !shown || v.phase === 'end') return 0;
    const r = v.result;
    if (shown.startsWith('watch')) {
      const final = r?.rivalTry?.at(-1);
      if (!final || r.rival.finish === 'clock' || r.rival.moves !== lastWatch?.moves + 1) return 0;
      board.finish(); board.slide(final, true); board.run();
      return board.settling() + (skipping ? 60 : 150);
    }
    if (!shown.startsWith('solve')) return 0;
    if (v.phase === 'solving') { solve(v); return v.board.done.reason === 'taken' ? 1 : board.settling() + 520; }
    if (!r) return 0;
    // The board closed: with my last move, or by the clock.
    const b = lastBoard; const wasAsking = panel === 'ask';
    board.enabled = false; clearTimeout(asking); clearTimeout(sayTimer); panel = '';
    if (r.you.finish === 'taken') return 0;
    setFoot(T.tools(b, { hints: !v.match.last, quiet: true }));
    if (r.you.finish === 'clock') { board.drop(); $('clock').textContent = '0:00'; set('note', T.timeText(r)); return (settings.calm || wasAsking ? 1200 : 1500) / (FAST ? 4 : 1); }
    // The last step, a slide or a hint, is only in the result: the board closed with it.
    if (r.closed.seq === b.seq) return 0;
    lastBoard = r.closed; board.finish(); board.drop(); board.show(r.closed);
    set('hud', T.hud(r.closed)); set('note', T.doneNote(r.closed));
    const wait = board.settling(); asking = setTimeout(() => play(r.you.stars === 3 ? 'perfect' : 'solved'), wait);
    return wait + 520;
  }
  function change(v) {
    const want = keyOf(v); shown = want;
    if (!want.startsWith('watch')) skipping = false;
    if (want === 'end') {
      closeSheet(); halt(); open(T.end(v), { on }); play(v.end.outcome === 'win' ? 'won' : 'lost');
      return;
    }
    if (want.startsWith('ready')) open(v.match.last ? T.last(v) : T.ready(v, rival), { on });
    else if (want.startsWith('solve')) solveScreen(v);
    else if (want.startsWith('watch')) watchScreen(v);
    else resultScreen(v);
    if (sheetOn?.leave) sheetOn.redraw();
    update(v);
  }
  function update(v) {
    if (shown.startsWith('solve')) solve(v);
    else if (shown.startsWith('watch') && v.watch) {
      lastWatch = v.watch; board.show(v.watch); set('line', T.rivalLine(v)); set('count2', T.soFar(v.watch.moves));
    }
    beatNow();
  }
  let broken = false;
  function beatNow() {
    const left = view.phaseEndsAt - session.now();
    if (view.phase !== 'end' && left < -500) session.wake(); // no match may sit at 0:00
    if (view.phase === 'solving') {
      const el = $('clock'); if (!el) return;
      const text = T.time(left); if (el.textContent !== text) el.textContent = text;
      const low = session.now() >= view.urgentAt; el.classList.toggle('low', low);
      if (low && ticked !== view.match.board) { ticked = view.match.board; if (shown.startsWith('solve') && left > 8000) play('ten'); }
    } else if (view.phase === 'result' && $('left')) { const text = T.byItself(left / (FAST ? 4 : 1)); if ($('left').textContent !== text) $('left').textContent = text;
    } else if (view.phase === 'ready' && $('count')) $('count').textContent = Math.max(1, Math.ceil(left / 1000));
  }
  const beat = setInterval(() => { if (broken && !switching) repaint(); beatNow(); }, 100);
  function awake() { if (!document.hidden) { session.wake(); beatNow(); } }
  document.addEventListener('visibilitychange', awake);
  session.on(render); render(view); session.start();
  if (local) window.crackstone = { view: () => view, session, board: () => board };
}

// ---------- solo ----------

function solo({ board: id = null, seed = null } = {}) {
  tab.set('at', 'solo');
  const fixed = id !== null || seed !== null; // a test hook must not touch the player's own run
  const make = (saved) => createPractice({ kind: 'solo', think, seed: seed ?? newSeed(), saved, save: (s) => { if (fixed) return; keepSolved(s, forever.get('solo')); forever.set('solo', s); }, options: id !== null ? { includeDull: true } : {} });
  // Another tab may have solved boards meanwhile: keep the best of both.
  const keepSolved = (s, other) => { for (const [k, n] of Object.entries(other?.solved ?? {})) s.solved[k] = Math.max(s.solved[k] ?? 0, n); };
  let session;
  try { session = make(fixed ? null : forever.get('solo')); session.view(); } catch { session = make(null); }
  if (id !== null) {
    if (/^\d+$/.test(id)) session.act({ type: 'open', number: +id });
    else for (let n = 1; session.view().id !== id && session.act({ type: 'open', number: n }).ok; n++);
  }
  let panel = ''; let shown = 0; let last = null; let asking = null; let run = 0; let say = null; let sayTimer = null;
  const clear = () => { clearTimeout(asking); clearTimeout(sayTimer); say = null; run++; if (board) board.replaying = null; };
  const speak = (text) => { clearTimeout(sayTimer); say = text; sayTimer = setTimeout(() => { say = null; foot(session.view()); }, 3400); };
  const reopen = () => { shown = 0; render(session.view()); };
  const on = {
    exit: () => { clear(); session.stop(); start(); },
    undo: () => session.act({ type: 'undo' }), restart: () => session.act({ type: 'restart' }), hint: () => session.act({ type: 'hint' }),
    // A new start on the same board: used hints are forgotten, so 3 stars can be won.
    again: () => { shown = 0; session.act({ type: 'open', number: session.view().number }); },
    next: () => session.act({ type: 'next' }), answer: () => { session.act({ type: 'answer' }); answer(); },
    boards: () => {
      clear(); panel = ''; const v = session.view();
      open(T.boards(v), { on: { exit: reopen, open: (b) => { const n = +b.dataset.n; if (n === session.view().number) reopen(); else { shown = 0; session.act({ type: 'open', number: n }); } } } });
      root.querySelector('.cell.now')?.scrollIntoView({ block: 'center' });
    },
  };
  const key = (e) => (panel !== 'answer' && board?.key(e)) || pressKey({ z: 'undo', u: 'undo', Backspace: 'undo', r: 'restart', h: 'hint', n: 'next' }, e);
  function answer() {
    clear(); const mine = run; const v = session.view(); panel = 'answer'; board.enabled = false; foot(v);
    board.replay(plain(v.board.rows), v.answer, { each: 750, onMove: (i) => mine === run && set('note', T.caption('Fewest possible', i, v.answer.length)) });
  }
  function foot(v) {
    const b = v.board;
    if (panel === 'ask') { set('note', T.soloSolved(b, v.boards[v.number - 1].stars)); setFoot(T.soloAsk(b)); } else if (panel === 'answer') setFoot(T.soloAnswer());
    else { set('note', say ?? (keyboard && !b.moves && !v.solvedBoards ? KEYS : '')); setFoot(T.tools(b, { solo: true, quiet: b.solved })); }
  }
  function render(v) {
    if (v.number !== shown) {
      clear(); panel = ''; last = null; shown = v.number;
      open(T.solving(T.soloTitle(v), T.soloTop), { on, key });
      addBoard({ label: 'Board. Swipe a piece, or tap it and tap where it should stop.', on: { move: (m) => session.act({ type: 'move', piece: m.piece, dir: m.dir }) } });
    }
    if (panel === 'answer') return;
    const b = v.board; const before = last; last = b;
    board.show(b); set('hud', T.hud(b)); set('line', T.soloLine(v));
    if (before && b.seq !== before.seq && b.last?.type === 'hint' && b.last.undone.length) speak(T.backText(b.last.undone.length));
    if (!b.solved) { panel = ''; clearTimeout(asking); } else if (b.seq !== before?.seq) {
      clearTimeout(asking); panel = '';
      asking = setTimeout(() => { panel = 'ask'; play(b.stars.possible === 3 ? 'perfect' : 'solved'); foot(v); }, board.settling() + (settings.calm ? 0 : 120));
    }
    foot(v);
  }
  session.on(render); render(session.view());
  if (local) window.crackstone = { view: () => session.view(), session, board: () => board };
}

// ---------- input for every screen ----------

const press = (el) => {
  const name = el.dataset.do; const fn = (sheetOn && el.closest('#sheet') ? sheetOn : screen?.on)?.[name];
  if (el.disabled || !fn) return;
  if (!['undo', 'restart', 'hint'].includes(name)) play('tap');
  fn(el);
};
// A click without a pointer comes from the keyboard.
root.addEventListener('click', (e) => { const el = e.target.closest('[data-do]'); if (el && !(e.detail ? held(el.dataset.do, tapNow.t, tapBefore) : held(el.dataset.do))) press(el); });
// A second finger gives no click; Exit and Undo must still answer it.
root.addEventListener('pointerup', (e) => { if (!e.isPrimary && e.pointerType === 'touch') { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-do]'); if (el && !held(el.dataset.do, tapNow.t, tapBefore)) press(el); } });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  root.classList.add('keyed');
  if (e.repeat && ['Enter', ' ', 'h', 'n', 'r'].includes(e.key)) { e.preventDefault(); return; } // a held key is one press
  if (e.key === 'Escape') { if (sheetOn) closeSheet(); else screen?.on.exit?.(); return; }
  if (sheetOn) return;
  const focused = document.activeElement?.closest?.('button');
  if (e.key === ' ' && focused) return;
  if (screen?.key?.(e)) { e.preventDefault(); return; }
  if (e.key === 'Enter' && !focused) root.querySelector('.b.go:not([disabled])')?.click();
});
root.addEventListener('contextmenu', (e) => e.preventDefault());

setupSound({ muted: query.get('mute') === '1' });
keep();
const at = tab.get('at'); const saved = tab.get('match');
if (hook('board')) solo({ board: hook('board') });
else if (AUTO) match();
else if (at === 'match' && saved?.state?.phase && saved.state.phase !== 'end') { try { match({ saved }); } catch { tab.set('match', null); start(); } } else if (at === 'solo') solo();
else start();
changedAt = -1e9; // the first screen answers at once
if (local) window.crackstoneHeld = () => held('');
