// Every screen as HTML text, and every sentence the game says. No rules, no state: a view in, text out.
import { broken, icon, loose, star, stars } from './draw.js';

const s = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
export const time = (ms) => { const n = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
export const btn = (act, text, { cls = '', ico = '', off = false } = {}) => `<button type="button" class="b ${cls}${off ? ' off' : ''}" data-do="${act}"${off ? ' disabled' : ''}>${ico ? icon(ico, 23) : ''}<span>${text}</span></button>`;
const top = (title, right = '<span></span>') => `<header class="cs-top"><button type="button" data-do="exit">${icon('back', 22)}Exit</button><h2 id="title">${title}</h2>${right}</header>`;
const row = (...b) => `<div class="cs-btns">${b.join('')}</div>`;

// ---------- start and settings ----------

export const start = ({ level }) => `<div class="cs-top"><span></span><span></span><button type="button" class="end" data-do="settings" aria-label="Settings">${icon('gear', 26)}</button></div>
  <section class="cs-start"><h1>Crackstone</h1><p>Slide your pieces. Crack every stone.</p></section><main class="bd" id="bd"></main>
  <div class="cs-choose" role="group" aria-label="Rival"><button type="button" data-do="easy" class="${level === 'easy' ? 'on' : ''}" aria-pressed="${level === 'easy'}">Easy rival</button><button type="button" data-do="hard" class="${level === 'hard' ? 'on' : ''}" aria-pressed="${level === 'hard'}">Hard rival</button></div>
  ${row(btn('play', 'Play', { cls: 'go big' }))}<div class="gap"></div>${row(btn('solo', 'Solo'), btn('learn', 'How it works'))}`;

const toggle = (act, text, on) => `<button type="button" class="toggle" data-do="${act}" role="switch" aria-checked="${on}"><span>${text}</span><i></i></button>`;
export const toggles = ({ sound, calm }) => `<div class="toggles">${toggle('sound', 'Sound', sound)}${toggle('calm', 'Less motion', calm)}</div>`;
export const sheet = (inner) => `<div class="cs-veil" data-do="stay"></div><section class="cs-sheet" role="dialog" aria-modal="true">${inner}</section>`;
export const settingsSheet = (set) => sheet(`<h2>Settings</h2>${toggles(set)}${row(btn('stay', 'Done', { cls: 'go big' }))}`);
export const leaveSheet = (set, timed) => sheet(`<h2>Leave the match? You lose it.</h2><p>${timed ? 'The clock is still running.' : 'The match goes on without you.'}</p>${toggles(set)}${row(btn('leave', 'Leave', { cls: 'big' }), btn('stay', 'Stay', { cls: 'go big' }))}`);

// ---------- lessons ----------

export const lesson = (v) => `${top(`${v.number} of ${v.of}`, `<button type="button" class="end" data-do="skip">Skip</button>`)}
  <p class="cs-say lead">${['Slide your piece.', 'Two dots need two pieces.', 'Crack every stone.', 'Think first. Then slide.'][v.number - 1] ?? 'Crack every stone.'}</p>${v.number === v.of ? `<p class="cs-sub tip">${TAP_TIP}</p>` : ''}
  <main class="bd" id="bd"></main><div class="steps" aria-hidden="true">${Array.from({ length: v.of }, (_, i) => `<i class="${i + 1 < v.number ? 'done' : i + 1 === v.number ? 'now' : ''}"></i>`).join('')}</div>
  <div id="foot" class="cs-foot">${v.number > 1 ? row(btn('undo', 'Undo', { ico: 'undo' }), btn('restart', 'Restart', { ico: 'restart' })) : ''}</div>`;
export const lessonEnd = () => `${top('')}<div class="fill"><div class="cs-mark">${broken(150)}</div><div><p class="cs-say big">Fewer moves,<br>more stars.</p><p class="center up">${stars(3, 3, 54)}</p></div>
  <div class="ladder"><p>${stars(3, 3, 24)}<span>the fewest possible moves</span></p><p>${stars(2, 3, 24)}<span>1 or 2 more</span></p><p>${stars(1, 3, 24)}<span>any other number</span></p></div></div>${row(btn('play', 'Play', { cls: 'go big' }))}`;

// ---------- ready ----------

const tile = (last) => `<svg viewBox="0 0 60 62" class="tile${last ? ' last' : ''}" aria-hidden="true"><rect width="60" height="62" rx="8" fill="var(--tray-lo)"/><rect width="60" height="59" rx="8" fill="var(--tray)"/>${Array.from({ length: 9 }, (_, i) => `<rect x="${6 + (i % 3) * 16.5}" y="${5.5 + Math.floor(i / 3) * 16.5}" width="15" height="15" rx="2.5" fill="var(--floor)"/>`).join('')}</svg>`;
export const ready = (v, { kind }) => `${top('')}<div class="fill"><p class="cs-say big">Same ${v.match.boards} boards.<br>Most stars wins.</p>
  <section class="faces"><div><b>${esc(v.you.name)}</b><span>0 stars</span></div><div><b>${esc(v.rival.name)}</b><span>${kind}</span></div></section>
  <section class="tiles">${Array.from({ length: v.match.boards }, (_, i) => `<div>${tile(i === v.match.boards - 1)}</div>`).join('')}<p>Board ${v.match.boards} counts <b>double</b>.</p></section>
  <p class="count" id="count">3</p><p class="cs-sub">Level? One last board decides.</p></div>`;
export const last = (v) => `${top('')}<div class="fill"><p class="cs-say big">Level at ${s(v.you.stars, 'star')}.</p><div class="center">${loose(3, 190, 1)}</div><p class="cs-say">One last board. No hints.<br><span class="soft">More stars wins, then fewer moves.</span></p><p class="count" id="count">3</p></div>`;

// ---------- solving ----------

export const boardTitle = (m) => (m.last ? 'Last board' : m.weight > 1 ? `Board ${m.board}. Double stars` : `Board ${m.board} of ${m.boards}`);
export const solving = (title, right) => `${top(title, right)}<div class="line" id="line"></div><section class="cs-hud" id="hud"></section><main class="bd" id="bd"></main><p class="note" id="note" role="status"></p><div class="cs-foot" id="foot"></div>`;
export const clock = '<span class="cs-clock" id="clock"></span>';

/** Stars this board can still give: a tick for each move, in three groups. */
export function hud(b) {
  let from = 0; const [first] = b.stars.groups;
  const seg = b.stars.groups.map((g, i) => {
    const ticks = g.upTo === null ? 1 : g.upTo - from; const gone = g.state !== 'open';
    const label = g.state === 'hint' ? 'Hint used' : g.upTo === null ? `${from + 1} or more` : `in ${g.upTo}`;
    const html = `<div class="cs-seg ${gone ? 'gone' : ''} ${g.state}" style="--w:${i === 0 ? Math.min(5, Math.max(first.upTo, 4.6)) : i === 1 ? 3.3 : 4.4}"><div class="t">${stars(gone ? 0 : g.stars, g.stars, g.state === 'hint' ? 14 : 20)}<span>${label}</span></div><div class="k">${Array.from({ length: ticks }, (_, k) => `<i class="${b.moves > from + k ? 'f' : ''}"></i>`).join('')}</div></div>`;
    from = g.upTo ?? from; return html;
  }).join('');
  return `<div class="cs-nums"><div>Moves<b>${b.moves}</b></div><div>Fewest possible<b>${b.best}</b></div></div><div class="cs-rail">${seg}</div>`;
}

export function rivalLine(v) {
  const n = esc(v.rival.name); const l = v.rival.line;
  const does = !v.rival.connected ? `${n} is reconnecting` : !l || l.key === 'thinking' ? `${n} is thinking` : l.key === 'hint' ? `${n} used a hint` : l.key === 'finished' ? `${n} finished: ${s(l.stars, 'star')}` : `${n} has ${s(l.stars, 'star')}, trying for ${l.tryFor}`;
  return `<span>${does}</span><span class="score">You <b>${v.you.stars}</b>&ensp;${n} <b>${v.rival.stars}</b></span>`;
}
export const hintText = (h) => (h.price ? `Hint: lose ${s(h.price, 'star')}` : 'Hint: free');

export function tools(b, { solo = false, quiet = false, hints = true, take = null } = {}) {
  const third = take ? btn('take', `Take ${s(take, 'star')}`) : hints ? btn('hint', hintText(b.hint), { ico: solo ? '' : 'hint', off: quiet || !b.hint.available }) : '';
  return row(btn('undo', 'Undo', { ico: 'undo', off: quiet || !b.canUndo }), btn('restart', 'Restart', { ico: 'restart', off: quiet || !b.canRestart }), third, solo ? btn('next', 'Next board') : '');
}
export const askText = (b) => {
  const { moves, stars: got } = b.banked;
  const better = moves < b.moves ? `You keep ${s(got, 'star')} from ${s(moves, 'move')}.` : safe(got);
  return `<b>Solved in ${b.moves}. Fewest possible is ${b.best}.</b><br>${better}`;
};
export const ask = (b) => row(btn('take', `Take ${s(b.choice.take, 'star')}`), btn('again', `Try for ${s(b.choice.tryFor, 'star')}`, { cls: 'go' }));
export const doneText = (b) => (b.done?.reason === 'best' && b.banked.moves <= b.best && b.banked.stars === 3 ? 'Perfect. 3 stars' : b.done?.reason === 'taken' ? `${s(b.banked.stars, 'star')} taken` : `Solved. ${s(b.banked.stars, 'star')}`);
export const doneNote = (b) => `<b>${b.banked.moves <= b.best && b.banked.stars === 3 ? 'Perfect. 3 stars' : `Solved in ${b.banked.moves}. ${s(b.banked.stars, 'star')}`}</b>`;
export const safe = (n) => `Your ${s(n, 'star')} ${n === 1 ? 'is' : 'are'} safe.`;
export const soFar = (n) => `${s(n, 'move')} so far`;
export const timeText = (row_) => (row_.you.stars ? `<b>Time.</b> You keep ${s(row_.you.stars, 'star')}.` : '<b>Time.</b> No stars.');
export const backText = (n) => `This can't be finished from here. Going back ${s(n, 'move')}.`;

// ---------- watching, results, end ----------

export const watch = (v, skipping) => `${top(boardTitle(v.match), clock)}<div class="line" id="line"></div><div class="fill tight"><section class="won"><p class="cs-say">${doneText(v.board)}</p><p class="center">${stars(v.board.banked.stars, 3, 38)}</p></section>
  <p class="who">Watch ${esc(v.rival.name)} <span id="count2">${soFar(v.watch.moves)}</span></p><main class="bd" id="bd"></main></div>${row(btn('skipahead', skipping ? 'Skipping ahead' : 'Skip ahead', { off: skipping, cls: 'big' }))}`;

/** The hints explain why few moves can still mean few stars. All hints count, also those of an earlier try. */
export const did = (r) => {
  if (r.moves === null) return 'not solved';
  if (!r.hints) return s(r.moves, 'move');
  if (r.hints === r.hintMoves) return `${s(r.moves, 'move')}, ${r.hints} of them ${r.hints === 1 ? 'a hint' : 'hints'}`;
  if (!r.hintMoves) return `${s(r.moves, 'move')}, after ${s(r.hints, 'hint')}`; // all taken back
  return `${s(r.moves, 'move')}, ${s(r.hints, 'hint')} over all tries`;
};
const didShort = (r) => (r.moves === null ? 'not solved' : `${s(r.moves, 'move')}${r.hints ? ` + hint${r.hints === 1 ? '' : 's'}` : ''}`);
export function replayOf(v) {
  const r = v.result; const n = esc(v.rival.name);
  if (r.you.stars === 3 && r.rivalTry) return { slides: r.rivalTry, title: r.rival.moves === null ? `${n}'s last try` : `How ${n} solved it` };
  return { slides: r.answer, title: 'Fewest possible' };
}
export const result = (v) => {
  const r = v.result; const n = esc(v.rival.name); const even = v.you.stars === v.rival.stars;
  return `${top(r.last ? 'Last board result' : `Board ${r.board} result`)}<div class="fill tight">
  <section class="cs-vs"><b>${esc(v.you.name)}</b><span>${did(r.you)}</span><div>${stars(r.you.stars, 3, 26)}${r.weight > 1 ? '<em>x2</em>' : ''}</div><i></i><b>${n}</b><span>${did(r.rival)}</span><div>${stars(r.rival.stars, 3, 26)}${r.weight > 1 ? '<em>x2</em>' : ''}</div></section>
  <p class="cs-cap" id="cap">&nbsp;</p><main class="bd" id="bd"></main>
  <div>${r.last ? '' : even ? `<p class="cs-say level">Level at ${v.you.stars}</p>` : `<p class="cs-cap hide-s">Stars so far</p><section class="cs-total"><span>${esc(v.you.name)}<b>${v.you.stars}</b></span><span>${n}<b>${v.rival.stars}</b></span></section>`}
  ${r.next.kind === 'board' && r.next.weight > 1 ? `<p class="cs-say next">Board ${r.board + 1}. Double stars.</p>` : r.next.kind === 'last' ? '<p class="cs-say next">One last board decides.</p>' : ''}</div></div>${row(btn('nextboard', 'Next<small id="left"></small>', { cls: 'go big two' }))}`;
};
export const byItself = (ms) => `goes on by itself in ${Math.max(1, Math.ceil(ms / 1000))}`;
export const TAP_TIP = 'Tap a piece to see where it stops.';
export const caption = (title, i, n) => (i ? `${title}, move <b>${i} of ${n}</b>` : title);

export function reason(v) {
  const { reason: r, outcome } = v.end; const n = esc(v.rival.name); const won = outcome === 'win'; const L = r.last;
  switch (r.key) {
    case 'board': return won ? `Board ${r.board.number} decided it: ${s(r.board.you, 'star')} to ${r.board.rival}` : `Board ${r.board.number} decided it: ${s(r.board.rival, 'star')} to ${r.board.you}`;
    case 'last_moves': return won ? `You solved the last board in fewer moves: ${L.you.moves} to ${L.rival.moves}` : `${n} solved the last board in fewer moves: ${L.rival.moves} to ${L.you.moves}`;
    case 'last_solved': return won ? `You solved the last board. ${n} did not.` : `${n} solved the last board. You did not.`;
    case 'last_time': return `Same moves on the last board. ${won ? 'You' : n} took less time.`;
    case 'last_stones': return `Nobody solved the last board. ${won ? 'You' : n} cracked more stones.`;
    case 'level': return 'Equal stars, moves and time, even on the last board.';
    case 'left': return won ? `${n} left.` : 'You left the match.';
    case 'idle': return won ? `${n} was away for two boards.` : 'You made no move on two boards in a row.';
    default: return 'Both players were away.';
  }
}
export function headline(v) {
  const { outcome, you, rival, reason: r } = v.end; const n = esc(v.rival.name); const how = r.key === 'left' || r.key === 'idle' ? '' : `, ${Math.max(you, rival)} to ${Math.min(you, rival)}`;
  if (outcome === 'draw') return you ? `Draw, ${you} to ${rival}` : 'Draw';
  if (you === rival && r.key !== 'left' && r.key !== 'idle') return `${outcome === 'win' ? 'You win' : `${n} wins`} on the last board`;
  return (outcome === 'win' ? 'You win' : `${n} wins`) + how;
}
export const end = (v) => {
  const line = (r) => `<tr class="${r.weight > 1 ? 'key' : ''}"><td>${r.last ? 'Last board' : `Board ${r.board}`}${r.weight > 1 ? '<small>double stars</small>' : ''}</td>${[r.you, r.rival].map((c) => `<td>${stars(c.stars, 3, 21)}${r.weight > 1 ? ' <b>x2</b>' : ''}<small>${didShort(c)}</small></td>`).join('')}</tr>`;
  return `${top('')}<div class="fill tight"><section><div class="cs-mark">${v.end.outcome === 'win' ? broken(128) : loose(3, 128, 1)}</div><p class="cs-say big">${headline(v)}</p><p class="cs-sub up">${reason(v)}</p></section>
  ${v.rows.length ? `<table class="cs-table rows${v.rows.length}"><tr><th></th><th>${esc(v.you.name)}</th><th>${esc(v.rival.name)}</th></tr>${v.rows.map(line).join('')}</table>` : ''}</div>${row(btn('home', 'Home', { cls: 'big' }), btn('rematch', 'Rematch', { cls: 'go big' }))}`;
};

// ---------- solo ----------

export const soloTop = `<button type="button" class="end" data-do="boards" aria-label="All boards">${icon('grid', 22)}Boards</button>`;
/** Boards are numbered 1, 2, 3 inside their level. */
const inLevel = (v, number = v.number) => { const all = v.boards.filter((b) => b.tier === v.boards[number - 1].tier); return { n: all.findIndex((b) => b.number === number) + 1, of: all.length }; };
export const soloTitle = (v) => `Level ${v.tier} of 6`;
export const soloLine = (v) => `<span>Board ${inLevel(v).n} of ${inLevel(v).of}</span><span class="score"><b>${v.solvedBoards}</b> of ${v.of} solved</span>`;
const perfect = (b) => b.moves <= b.best && b.stars.possible === 3;
export const soloSolved = (b, saved) => {
  const got = b.stars.possible; const kept = saved > got ? ` Your best stays ${s(saved, 'star')}.` : '';
  if (perfect(b)) return '<b>Perfect. 3 stars.</b><br>Fewer moves is not possible.';
  const why = b.moves > b.best ? `Fewest possible is ${b.best}.` : `You used ${s(b.hint.used, 'hint')}.`;
  return `<b>Solved in ${b.moves}. ${s(got, 'star')}.</b><br>${why}${kept}`;
};
export const soloAsk = (b) => (b.moves <= b.best ? row(btn('again', perfect(b) ? 'Play again' : 'Try without hints'), btn('next', 'Next board', { cls: 'go' })) : row(btn('again', 'Try again'), btn('answer', 'Show best answer'), btn('next', 'Next board', { cls: 'go' })));
export const soloAnswer = () => row(btn('answer', 'Watch again'), btn('again', 'Try again'), btn('next', 'Next board', { cls: 'go' }));
export const boards = (v) => {
  const tiers = [...new Set(v.boards.map((b) => b.tier))].sort((a, b) => a - b);
  return `${top('Boards')}<div class="list">${tiers.map((t) => `<h3>Level ${t}</h3><div class="grid">${v.boards.filter((b) => b.tier === t).map((b) => `<button type="button" class="cell${b.number === v.number ? ' now' : ''}" data-do="open" data-n="${b.number}" aria-label="Board ${inLevel(v, b.number).n}, ${b.stars === null ? 'not solved' : s(b.stars, 'star')}"><b>${inLevel(v, b.number).n}</b><span>${b.stars === null ? '' : Array.from({ length: 3 }, (_, i) => star(i < b.stars, 14)).join('')}</span></button>`).join('')}</div>`).join('')}</div>`;
};
