/* BUILD-UP v3. Rules docs/v3/BUILDUP_RULES.md, look docs/v3/BUILDUP_DESIGN.md. One tap plays. The engine says every word and number a card prints; this file only places them.
   The men and the ball are in attack-moves.js, the camera in ../lowview.js. */
import * as engine from '../../engine/attack.js';
import { timeoutReason } from '../../engine/shared.js';
import { el } from '../cards.js';
import { LowScene, small } from '../lowview.js';
import { still } from '../plays.js';
import * as grass from './attack-moves.js';
const { PLAYS, CALLS, LABELS, ZONES } = engine;

/* ---------- pieces ---------- */
const man = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><circle r="4.6" cy="-9.5"/><path d="M-6.8 10V1.500a6.800 6.800 0 0 1 13.600 0V10z"/></g>`, ln = 'fill="none" stroke="currentColor" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"';
/** Six icons on one 48 box. Attack: arrows that go where the ball goes. Defence: men who stand where they stand. */
const ICONS = {
  wide: `<path ${ln} d="M36 42C15 40 11 30 12.500 13"/><path d="M12.500 2 23 17H2.500z"/><circle cx="38" cy="41" r="5"/>`, middle: `<path ${ln} d="M24 36V15"/><path d="M24 3 35 18H13z"/><circle cx="24" cy="42" r="5"/>`, direct: `<path ${ln} stroke-dasharray=".1 8.600" d="M7 38C10 8 34 4 40 24"/><path d="M41.500 38 31 25.500l16.500-2.500z"/><circle cx="7" cy="41" r="5"/>`,
  wings: `<path ${ln.replace('5.500', '4')} d="M3 6v36M45 6v36"/>${man(14, 30, 1.1)}${man(34, 30, 1.1)}`, pack: `${man(11, 22, 0.95)}${man(37, 22, 0.95)}${man(24, 30, 1.25)}`, press: `<circle cx="24" cy="24" r="6"/><path d="M24 15.500 17.500 5h13zM16.500 28 13 40 4 31zM31.500 28 35 40l9-9z"/>`,
};
const icon = (k, s = 40) => `<svg class="ic" viewBox="0 0 48 48" width="${s}" height="${s}" fill="currentColor" aria-hidden="true">${ICONS[k]}</svg>`;
/** The colour of a play or a call: the same one for the pair. */
export const tone = (k) => ['bu-wing', 'bu-mid', 'bu-long'][Math.max(PLAYS.indexOf(k), CALLS.indexOf(k))];
const less = (on) => (on ? '<sub aria-label="just used, 2 lower"><svg viewBox="0 0 10 9" width="10" height="9"><path d="M0 0h10L5 9z" fill="currentColor"/></svg>2</sub>' : ''), lines = (s) => s.replace(' the ', ' the<br>');
const EQ = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 8h16M4 16h16" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>', GT = (d) => `<svg viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const role = (v) => `<div class="b-role ${v.role === 'attack' ? '' : 'def'}">${v.role === 'attack' ? 'You attack' : 'You defend'}</div>`;
/** The way to goal: half a pitch, three stones and the net. The ball is where the move is. */
export function map(v, zone = v.zone) {
  const up = v.role === 'attack', c = up ? '#FF6A1F' : '#2456E6', Y = (y) => (up ? y : 86 - y), P = [74, 52, 29, 7], on = Math.min(zone, 2);
  return `<div class="b-map" role="img" aria-label="The ball is in: ${ZONES[zone]}"><svg viewBox="0 0 82 86"><rect width="82" height="86" rx="4" fill="#5F9A3A"/><rect y="${up ? 0 : 64}" width="82" height="22" fill="#6DAA44"/><rect y="${up ? 43 : 21}" width="82" height="22" fill="#6DAA44"/><g fill="none" stroke="#FFFDF2" stroke-width="1.600"><path d="M3 ${Y(7)}H79M3 ${Y(83)}H79M3 ${Y(7)}V${Y(83)}M79 ${Y(7)}V${Y(83)}M18 ${Y(7)}V${Y(38)}H64V${Y(7)}M27 ${Y(83)}A14 14 0 0 ${up ? 1 : 0} 55 ${Y(83)}"/></g><rect x="28" y="${up ? 1 : 79}" width="26" height="6" fill="${up ? '#2456E6' : '#FF6A1F'}" stroke="#fff" stroke-width="1.600"/><path d="M41 ${Y(74)}V${Y(P[on])}" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M41 ${Y(P[on])}V${Y(12)}" stroke="#fff" stroke-width="3" stroke-dasharray=".1 6" stroke-linecap="round"/>${P.slice(0, 3).map((y, i) => `<circle cx="41" cy="${Y(y)}" r="5.500" fill="${i <= zone ? c : '#fff'}" stroke="#fff" stroke-width="1.600"/>`).join('')}<g class="bl" style="transform:translate(0,${Y(P[zone])}px)"><circle cx="41" r="9" fill="#fff" stroke="#14261C" stroke-width="2"/><path d="m41 -4.600 4.400 3.200-1.700 5.200h-5.400l-1.700-5.200z" fill="#14261C"/></g></svg><span>${ZONES[zone]}</span></div>`;
}
/** What the numbers say he will do. Our words, his sum (engine `suggest`). */
export const likely = (s) => (s.words.length && s.words.length < 3 ? `Rival likely: <b>${s.words.join('</b> or <b>')}</b>` : 'Rival could do anything');
const band = (v) => `<div class="b-rival"><div class="b-say ${v.suggest.words.length === 2 ? 'two' : ''}"><span class="likely">${likely(v.suggest)}</span><span class="used">Rival used${v.suggest.blocks.map((b, i) => `<i class="${tone(b.rival)}">${v.usedSoFar[i]}</i>`).join('')}</span></div><div class="b-might">${v.suggest.blocks.map((b) => `<div class="b-blk ${tone(b.rival)}" style="flex:${b.width} 1 0"><span>${b.word}</span><b>${b.number}</b>${less(b.justUsed)}</div>`).join('')}</div></div>`;
/** Does a Wing or Middle row go two steps? */
const jumps = (v, c, a) => c.choice !== 'direct' && a.good && v.role === 'attack' && a.result !== engine.RESULTS[Math.min(3, v.zone + 1)];
const card = (v, c) => `<button class="b-card ${tone(c.choice)} ${c.dead ? 'dead' : ''}" data-opt data-c="${c.choice}" aria-label="${c.name} ${c.number}${c.justUsed ? ', just used' : ''}. ${c.against.map((a) => `${a.word}: ${a.label}`).join('. ')}"><span class="nm">${lines(c.name)}</span><span class="top">${icon(c.choice)}<b>${c.number}</b>${less(c.justUsed)}</span>${c.against.map((a) => `<span class="b-row ${tone(a.rival)} ${tone(a.rival) === tone(c.choice) ? 'own' : ''} ${a.good ? 'good' : ''} ${jumps(v, c, a) ? 'jump' : ''}"><u>${a.word}</u><span>${a.label}</span></span>`).join('')}</button>`;
/** px of the panel: choosing in attack, in defence, and at the reveal. */
const PANEL = (H, what) => ({ attack: [318, 292], defend: [340, 314], both: [288, 196], end: [276, 276] })[what][small(H) ? 1 : 0], tall = (ctx) => ctx.H + 52;
export const choosing = (v, H, tip = null) => `<div class="b-panel b-choose ${v.role === 'defend' ? 'def' : ''} ${tip ? `b-${tip.key}` : ''} b-deal" style="height:${PANEL(H, v.role)}px">${tip ? `<div class="b-tip ${['', 'm', 'r'][tip.at]}" style="${['', 'left:50%;translate:-50% 0', 'left:auto;right:8px'][tip.at]}">${tip.text}</div>` : ''}<div class="b-time" role="timer"><i></i></div>${band(v)}<div class="b-cards">${v.cards.map((c) => card(v, c)).join('')}</div></div>`;
const big = (c, who, how) => `<div class="b-big ${tone(c.choice)} ${how}"><small>${who} chose</small><div class="mid"><div class="ln ${c.number > 9 ? 'wide' : ''}">${icon(c.choice, 68)}<b>${c.number}</b></div><div class="nm">${lines(c.name)}</div>${c.timeUp ? '<em>Time up</em>' : ''}</div></div>`;
export const both = (r, H) => { const same = r.reason === 'same', more = r.mine.number > r.rival.number; return `<div class="b-panel b-both ${same ? 'b-match' : ''}" style="height:${PANEL(H, 'both')}px"><div class="b-pair">${big(r.mine, 'You', same ? '' : more ? 'more' : 'less')}${big(r.rival, 'Rival', same ? '' : more ? 'less' : 'more')}</div><div class="b-sign ${r.good ? 'y' : ''}" aria-label="${same ? 'Same colour' : more ? 'Yours is bigger' : 'Theirs is bigger'}">${same ? EQ : GT(more ? 'M7 4l11 8-11 8' : 'M17 4 6 12l11 8')}</div></div>`; };
/** The huge word. BOX alone reads as a thing: on the plate it is INTO THE BOX. */
export const WORD = { BOX: 'INTO THE BOX' };
const shout = (r, warn) => { const w = WORD[r.word] ?? r.word; return `<div class="b-shout ${r.good ? 'y' : 'r'}" role="status"><b class="${w.length > 8 ? 'l' : ''}">${w}</b><p class="wait"><em>${r.say ?? r.line}</em>${r.tag ? `<em class="t">${r.tag}</em>` : ''}</p>${warn ? '<p class="warn wait"><em>One more and you lose the match.</em></p>' : ''}</div>`; };
const PAIRS = PLAYS.map((p, i) => [p, CALLS[i]]), half = (k, name) => `<div class="b-half ${tone(k)}">${icon(k, 46)}<span>${name}</span></div>`;
/** The second rule: another colour, and then the bigger number. */
const bigger = () => `<h3>${TIPS.other}</h3><div class="b-same2 b-num"><div class="b-half bu-wing"><b>8</b></div><div class="x y">${GT('M7 4l11 8-11 8')}</div><div class="b-half bu-mid"><b>7</b></div></div>`;
/** The first rule: three pairs. */
const pairs = (cut) => `<div class="b-hd"><span>You attack</span><span>They defend</span></div>${PAIRS.map(([p, c]) => `<div class="b-same2">${half(p, LABELS.plays[p][0])}<div class="x">${EQ}</div>${half(c, cut ? LABELS.calls[c].replace(' the ', '<br>the ') : LABELS.short[c])}</div>`).join('')}`;

/** One line of text must fit whole, in whatever head font the phone has. wide: its width at size px, box and all. pad: the part of that which is not letters. */
export const lineSize = (size, wide, pad, W) => (wide <= W ? size : Math.max(14, Math.floor(((W - pad) * size * 2) / (wide - pad)) / 2));
/** Fit the boxes that stand in one row inside the screen, 6 px free on each side. */
const fitRow = (row, W) => { const all = [...row.children]; if (!all.length || !W) return; const css = getComputedStyle(all[0]), size = parseFloat(css.fontSize), side = parseFloat(css.paddingLeft) + parseFloat(css.paddingRight), wide = all.reduce((n, e) => n + e.scrollWidth, 0) + 6 * (all.length - 1), to = lineSize(size, wide, side * all.length + 6 * (all.length - 1), W - 12); if (to !== size) for (const e of all) e.style.fontSize = `${to}px`; };

/* ---------- tips: once each, one at a time, never in the way ---------- */
export const TIPS = { same: 'Same colour stops you', match: 'Match their colour to stop them', other: 'Other colours: bigger number wins', used: 'Just used: 2 lower', long: 'Long ball goes two steps', two: 'Win by 5: two steps' };
const store = { get(k) { try { return localStorage.getItem(`football-1v1-${k}`); } catch { return null; } }, set(k, v) { try { localStorage.setItem(`football-1v1-${k}`, v); } catch { /* storage may be blocked */ } } };
/** The tip for this turn, if one is due. seen: those shown before. The colour first, the number on the very next turn, then the rest as they come up. */
export function tipFor(v, seen) {
  const mine = v.role === 'attack', due = (k, at = 0, text = TIPS[k]) => (seen.includes(k) ? null : { key: k, text, at }), colour = due(mine ? 'same' : 'match');
  if (colour && !seen.includes('same') && !seen.includes('match')) return colour; const t = due('other') ?? colour; if (t) return t;
  if (mine && v.zone < 2 && v.cards[2].against.some((a) => a.good)) { const l = due('long', 2, v.zone ? 'Shoot goes two steps' : TIPS.long); if (l) return l; } // from the Box a shot has one step to go
  const u = v.cards.findIndex((c) => c.justUsed); if (u >= 0) { const q = due('used', u); if (q) return q; }
  const j = v.cards.findIndex((c) => c.against.some((a) => jumps(v, c, a))); return j >= 0 ? due('two', j) : null;
}

/* ---------- a match ---------- */
let firstMatch = false; // the first one ever: no clock on the first attack and the first defence
const heading = (ctx, v) => ctx.moment(v.extra ? 'Extra|time' : `Attack|${v.number} of ${v.of}`), scene = (ctx) => ctx.field(LowScene), deadOf = (v) => v.cards.map((c) => c.dead);
/** Let ms go by on the picture. With less motion the picture is already there, and only the time passes. */
const go = (ctx, ms, min = 1e9) => (ctx.calm ? ctx.wait(ms, { min }) : ctx.play(ms, { min }));
const add = (ctx, html) => { const n = el(html); ctx.stage.append(n); return n; };
/** Whose attack it is, across the picture, before the clock of a new attack starts. */
async function turnover(ctx, v) {
  ctx.clear(); heading(ctx, v); const S = scene(ctx); add(ctx, role(v)); add(ctx, map(v)); const q = grass.set(S, v, PANEL(tall(ctx), v.role), 'cut', deadOf(v)); S.ways = []; if (S.calm) S.draw(); ctx.memo.placed = q.lanes; ctx.snd.play('flip');
  add(ctx, `<div class="b-turnover ${v.role === 'attack' ? 'at' : ''}"><b>${v.role === 'attack' ? 'You attack' : 'You defend'}</b></div>`); await go(ctx, 700);
}
async function begin(ctx) { firstMatch = store.get('attack3-played') !== '1'; ctx.memo.run = false; const v = ctx.view; if (v.phase === 'over') return; if (v.extra && v.number === v.of) await lastRound(ctx, v); await turnover(ctx, v); }

function pick(ctx) {
  const v = ctx.view, S = scene(ctx), M = ctx.memo, H = tall(ctx), seen = (store.get('attack3-tips') || '').split(' ').filter(Boolean), tip = tipFor(v, seen); if (tip) store.set('attack3-tips', [...seen, tip.key].join(' '));
  heading(ctx, v); add(ctx, role(v)); add(ctx, map(v)); if (M.placed) S.lanes(M.placed, 280, { grow: true }); else grass.set(S, v, PANEL(H, v.role), M.run ? 'run' : 'cut', deadOf(v)); if (S.calm) S.draw(); M.placed = null; M.run = false; M.panel = v.role;
  const P = add(ctx, choosing(v, H, tip)), cards = [...P.querySelectorAll('.b-card')], keys = v.cards.map((c) => c.choice); let finger = null, on = null;
  const show = (i) => { cards.forEach((c, j) => c.classList.toggle('down', j === i)); S.only(i, 0.3); }, inside = (e, n) => { const r = n.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }, drop = () => { finger = on = null; show(null); };
  // one tap plays: when the finger lifts inside the card. The shell stops fingers that came down too early (400 ms), so they never get here.
  cards.forEach((n, i) => {
    n.onpointerdown = (e) => { if (finger !== null || ctx.over || (e.button ?? 0) !== 0) return; finger = e.pointerId; on = i; try { n.setPointerCapture(finger); } catch { /* gone already */ } show(i); };
    n.onpointermove = (e) => { if (e.pointerId === finger && !ctx.over) show(inside(e, n) ? i : null); };
    n.onpointerup = (e) => { if (e.pointerId !== finger || on !== i) return; const yes = inside(e, n) && !ctx.over; drop(); if (yes) ctx.commit(keys[i]); }; n.onpointercancel = (e) => { if (e.pointerId === finger) drop(); };
    n.onclick = (e) => { if (e.detail === 0 && !ctx.over) ctx.commit(keys[i]); }; // the keyboard
  });
}
/** My card is up, the others step back, only my arrow stays. After a second: "Rival is choosing". */
function locked(ctx, c, timedOut) {
  const P = ctx.stage.querySelector('.b-choose'), S = scene(ctx); if (!P) return; P.classList.remove('b-deal'); P.querySelector('.b-tip')?.remove(); P.querySelector('.b-time b')?.remove(); P.querySelectorAll('.b-card').forEach((n) => { n.classList.remove('down'); n.classList.add(n.dataset.c === c ? 'on' : 'off'); }); S.only(ctx.view.cards.findIndex((x) => x.choice === c), 0);
  if (!timedOut) { ctx.snd.play('pass'); ctx.buzz(14); } setTimeout(() => { const n = P.isConnected && P.querySelector('.likely'); if (n) n.textContent = 'Rival is choosing'; }, 1000 / ctx.speed);
}
/** The bar on the panel's edge; a number for the last five seconds. */
function clock(ctx, left, total) {
  const t = ctx.stage.querySelector('.b-time'), n = Math.max(0, Math.ceil(left)); if (!t) return n; t.firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, left / total))})`; const low = n <= 5; t.classList.toggle('low', low); let b = t.querySelector('b'); if (low && !b) { b = el('<b></b>'); t.append(b); } if (b) b.textContent = n; return n;
}

async function reveal(ctx) {
  const e = ctx.event('move'), v = ctx.view, was = ctx.before, S = scene(ctx), mine = e.attacker === ctx.me, r = engine.reveal(e, ctx.me), H = tall(ctx), goal = e.to === 3, warn = ctx.timedOut && v.lastChance, sh = PANEL(H, 'both'); ctx.clear(); ctx.memo.panel = 'both';
  add(ctx, role(was)); let m = add(ctx, map(was)); const P = add(ctx, both(r, H)); ctx.snd.play('slap'); grass.play(S, was, e, mine);
  if (S.calm) { await ctx.wait(500, { min: 1e9 }); S.jump(1500); } else await go(ctx, 450);
  P.classList.add('b-shown'); if (!S.calm) await go(ctx, 750); else await ctx.wait(700, { min: 1e9 });
  if (goal) {
    const g = ctx.event('goal'); ctx.clear(); grass.scored(S, was, e, mine); ctx.score(g.score[ctx.me], g.score[ctx.them], true); add(ctx, `<div class="b-goal ${mine ? '' : 'th'}" role="status">GOAL</div>`); add(ctx, `<div class="b-under"><b>${r.line}</b></div>`); fitRow(ctx.stage.querySelector('.b-under'), S.W); if (warn) add(ctx, '<div class="b-shout" style="bottom:88px"><p class="warn"><em>One more and you lose the match.</em></p></div>');
    ctx.snd.play(mine ? 'goal' : 'goalaway'); ctx.buzz(mine ? [30, 50, 50, 50, 90] : 60); await go(ctx, 2400, 600);
  } else {
    const w = add(ctx, shout(r, warn)); w.style.bottom = `${sh + (small(H) ? (warn ? 36 : 16) : warn ? 14 : 16)}px`; if (small(H)) w.classList.add('few'); w.querySelectorAll('p').forEach((p) => fitRow(p, S.W));
    if (e.to === null) { ctx.snd.play(r.good ? 'cheer' : 'groan', false); ctx.buzz(r.good ? [15, 50, 15] : 45); } else if (mine) { ctx.snd.play('rise'); if (e.to === 2) ctx.snd.play('cheer', false); ctx.buzz(e.to === 2 ? 26 : 14); }
    const say = () => w.querySelectorAll('p').forEach((p) => { p.classList.remove('wait'); p.classList.add('in'); }); await go(ctx, 150); say(); await go(ctx, 150);
    if (e.to !== null) { const b = m.querySelector('.bl'), to = [74, 52, 29][e.to]; b.style.transform = `translate(0,${mine ? to : 86 - to}px)`; await go(ctx, 300, 250); const n = el(map(was, e.to)); m.replaceWith(n); m = n; }
    await go(ctx, e.to !== null ? 800 : 1100, 100);
  }
  ctx.memo.run = e.to !== null && !goal && v.phase !== 'over'; ctx.memo.placed = null; if (v.phase === 'over') return;
  const x = ctx.event('extra_time'); if (x && x.round === 1) await notice(ctx, 'EXTRA TIME', 'One attack each, from the Final third.', v); else if (x && x.round === x.rounds) await lastRound(ctx, v); if (goal || e.to === null) await turnover(ctx, v);
}
/** The last round of extra time: say what decides if it is still level after it. */
export const LAST = (v) => ['Still level? More colour matches wins:', `you ${v.reads[v.seat]}, rival ${v.reads[1 - v.seat]}`], lastRound = (ctx, v) => notice(ctx, 'LAST ROUND', LAST(v), v);
/** A white plate over the two captains. */
async function notice(ctx, word, line, v) { ctx.clear(); ctx.moment('Extra|time'); const S = scene(ctx); grass.captains(S); if (v.phase !== 'over') add(ctx, map({ role: 'attack', zone: 1 })); const n = add(ctx, `<div class="b-shout w" role="status"><b>${word}</b>${[line].flat().map((l) => `<p><em>${l}</em></p>`).join('')}</div>`); n.style.top = `${tall(ctx) * 0.7 - 52}px`; n.querySelectorAll('p').forEach((p) => fitRow(p, S.W)); ctx.snd.play('whistle'); await go(ctx, 2600, 900); }
async function finish(ctx) { if (['reads', 'draw'].includes(ctx.view.result.how)) await notice(ctx, 'LEVEL', 'More colour matches in defence wins.', ctx.view); }

/* ---------- before and after ---------- */
/** Before the first match ever: the three pairs, and nothing else. */
function first(ctx) {
  grass.empty(scene(ctx)); const n = add(ctx, `<div class="b-first"><h2>${TIPS.same}</h2>${pairs(true)}${bigger()}<button class="b-btn">Kick off</button></div>`); return new Promise((ok) => { n.querySelector('.b-btn').onclick = () => ok(); });
}
/** For the help sheet: the same picture, and the tips it does not hold. */
const help = () => `<div class="b-help"><h3>${TIPS.same}</h3>${pairs(false)}${bigger()}<ul>${[TIPS.match, TIPS.used, TIPS.two, 'Long ball and Shoot go two steps'].map((t) => `<li>${t}</li>`).join('')}</ul></div>`;
const BALL = '<svg viewBox="0 0 24 24" width="30" height="30"><circle cx="12" cy="12" r="11" fill="#fff" stroke="#14261C" stroke-width="1.500"/><path d="m12 7 4.700 3.400-1.800 5.600H9.100l-1.800-5.600z" fill="#14261C"/></svg>';
/** The balls of one side: five attacks, and those of extra time. */
export function row(v, seat) { const a = v.attacks.filter((x) => x.seat === seat), more = v.attacks.some((x) => x.extra), n = Math.max(5, a.length); return `<div class="b-strip ${seat === v.seat ? 'y' : 'r'} ${more ? 'many' : ''}"><b>${seat === v.seat ? 'You' : 'Rival'}</b>${Array.from({ length: n }, (_, i) => `<i class="b-pip ${a[i]?.goal ? 'g' : ''}" aria-label="${a[i] ? (a[i].goal ? 'goal' : 'stopped') : 'not played'}">${a[i]?.goal ? BALL : ''}</i>`).join('')}<strong>${v.score[seat]}</strong></div>`; }
/** The one line under the balls: the winner's best card, or why there is none. */
export function best(v) {
  const r = v.result, me = v.seat; if (r.how === 'left') return { text: 'You left the match.' }; if (r.how === 'timeouts') return { text: `${timeoutReason(r)}.` };
  if (r.how === 'reads') return { text: `Colour matches in defence: ${v.reads[me]}-${v.reads[1 - me]}` }; if (r.how === 'draw') return { text: 'Level on goals and colour matches.' };
  const n = PLAYS.map((p) => v.history.filter((h) => h.attacker === r.winner && h.result === 'goal' && h.play === p).length), top = Math.max(...n), all = PLAYS.filter((_, k) => n[k] === top), name = (q) => LABELS.plays[q][1], goals = `${top} goal${top === 1 ? '' : 's'}`, who = r.winner === me ? 'Your' : 'Their'; if (all.length === 3) return { text: `${who} goals: ${all.map((q) => `${name(q)} ${top}`).join(', ')}` }; if (all.length === 2) return { text: `${who} best: ${all.map(name).join(' and ')}, ${goals} each` }; const p = all[0]; return { play: p, text: `${who} best card: ${name(p)}, ${goals}` };
}
function over(ctx, { won, again, menu }) {
  const v = ctx.view, b = best(v); store.set('attack3-played', '1'); ctx.moment('Full|time'); grass.finale(scene(ctx), won, 276); add(ctx, `<div class="b-end ${won ? '' : 'th'}" role="status">${won === null ? 'DRAW' : won ? 'YOU WIN' : 'YOU LOSE'}</div>`);
  const P = add(ctx, `<div class="b-panel" style="height:276px">${row(v, v.seat)}${row(v, 1 - v.seat)}<div class="b-best ${b.play ? tone(b.play) : ''}">${b.play ? icon(b.play, 30) : ''}<span>${b.text}</span></div><div class="b-btns"><button class="b-btn">Play again</button><button class="b-btn q">Menu</button></div></div>`), [x, y] = P.querySelectorAll('.b-btn'); x.onclick = again; y.onclick = menu;
}
/** The phone turned or its bars moved: the panel keeps its size, the camera its place. */
function fit(ctx) { const k = ctx.memo.panel, P = ctx.stage.querySelector('.b-choose, .b-both'); if (!k || !P) return; const h = PANEL(tall(ctx), k); if (P.offsetHeight !== h) P.style.height = `${h}px`; if (k !== 'both') { const S = scene(ctx); if (S.sh_ !== h) { S.sh_ = h; S.bg = null; if (S.calm) S.draw(); } } }

export const art = (box) => still(LowScene, box, (S) => grass.poster(S), 100);
export default {
  engine, begin, pick, locked, clock, reveal, finish, first, help, over, fit, oneTap: true, howKey: 'attack3', firstTurnClockFactor: 1, missPause: 900, how: { title: 'Build-Up', rows: [] },
  /** free: no clock at all, on the first attack and the first defence of the first match. */
  turn: (v) => { const mine = v.role === 'attack'; return { key: v.role, free: firstMatch && !v.history.some((h) => (h.attacker === v.seat) === mine && h.attack !== v.attack) }; },
};
