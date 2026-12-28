/* TWELVE YARDS. The goal I choose in is the goal the kick then happens in. Which dives save which shots is always asked of the engine. */
import * as engine from '../../engine/pens.js';
import { el, icon, pic } from '../cards.js';
import { GoalScene, PLACE, setUp, penalty } from '../goalview.js';
import { still } from '../plays.js';

export const MINE = ['Ruiz', 'Adeyo', 'Vask', 'Sefu', 'Tully'], THEIRS = ['Diallo', 'Okoro', 'Kone', 'Silvano', 'Salas'];
const NAMES = engine.SPOT_NAMES, low = (i) => NAMES[i].toLowerCase(), list = (a, w = 'or') => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${w} ${a.at(-1)}`), nth = ['1st', '2nd', '3rd', '4th', '5th'];
const dives = (n) => `${n} dive${n === 1 ? ' saves' : 's save'} it`, glove = (n) => icon('glove', 17).repeat(n);
const taker = (seat, me, i) => (seat === me ? MINE : THEIRS)[i], keeper = (seat, me) => (seat === me ? 'Haas' : 'Bakker');

/** The two rows of kicks, one place for each round, so the side that shoots second is never a round out of step. In golden goal the last five are shown. */
export function pips(v, me) {
  const n = Math.max(5, v.phase === 'over' ? 1 + v.history.at(-1)?.round || 0 : v.round + 1);
  const row = (seat) => { const k = v.history.filter((h) => h.kicker === seat).map((h) => !h.saved); return Array.from({ length: n }, (_, i) => k[i]).slice(-5).map((x) => `<i class="${x == null ? '' : x ? 'in' : 'out'}">${x == null ? '' : icon(x ? 'ball' : 'x', x ? 16 : 11)}</i>`).join(''); };
  return `<div class="pips"><div class="g" aria-label="Your kicks">${row(me)}</div><div class="b" aria-label="Their kicks">${row(1 - me)}</div></div>`;
}
const golden = (v, round = v.round) => round - v.config.kicks + 1; // the golden goal round, 1 and up
const when = (v) => (v.sudden ? 'golden goal' : `${v.round + 1} of ${v.config.kicks}`), inRound = (v, r) => (r < v.config.kicks ? `in round ${r + 1}` : `in golden goal, round ${golden(v, r)}`);

function pick(ctx) {
  const v = ctx.view, S = ctx.field(GoalScene), role = v.role; S.clear(); S.men.clear(); S.under = []; S.over = []; S.net.a = S.net.v = 0; S.b.held = null; S.ballAt(34, 11); if (S.calm) S.jump(30);
  const stage = el(`<div class="layer ${role === 'keep' ? 'def' : ''}"></div>`); if (role !== 'practice') stage.append(el(pips(v, ctx.me))); ctx.stage.append(stage);
  const spots = PLACE.map((_, i) => { const b = el(`<button class="spot" data-opt data-s="${i}"><u></u><span class="gl"></span></button>`); stage.append(b); return b; });
  // The circles hang in the goal as it is drawn, frame by frame. A new screen starts with the goal already in place.
  const hang = () => { const top = ctx.stage.offsetTop; spots.forEach((b, i) => { const [x, y] = S.place(i, true); b.style.transform = `translate(${x.toFixed(1)}px, ${(y - top).toFixed(1)}px) translate(-50%, -50%)`; }); };
  const settle = () => { ctx.layout(); S.insetNow = S.inset.slice(); hang(); S.draw(); }; S.over = [hang]; ctx.memo.settle = settle;
  /** f(i) = [number, class, words under it] */
  const paint = (f) => spots.forEach((b, i) => { const [n, cls, sub, wide] = f(i); b.className = `spot ${cls}`; b.firstElementChild.textContent = n; b.lastElementChild.innerHTML = sub; b.lastElementChild.className = wide ? 'gl wd' : 'gl'; b.lastElementChild.hidden = !sub; b.setAttribute('aria-pressed', cls.includes('on')); b.setAttribute('aria-label', `${NAMES[i]}, ${n}`); });
  ({ practice, kick, keep })[role](ctx, v, paint); stage.onclick = (e) => { const b = e.target.closest('[data-s]'); if (b) ctx.memo.tap(+b.dataset.s); }; settle(); if (S.calm) S.draw();
}
/** Before the match: one man, one place. */
function practice(ctx, v, paint) {
  let who = 0, at = null; ctx.moment('Before|kick-off'); ctx.ask('Give one man a secret spot', 'Shooting there, only the exact dive saves it. They never see your choice.');
  const swap = el('<div class="swap"></div>'), row = el(`<div class="row">${MINE.map((n, i) => `<button class="chip man" data-t="${i}"><span class="face">${pic(n, 'you')}</span><b>${n}</b><span>${nth[i]}</span></button>`).join('')}</div>`); ctx.dock.append(swap, el('<div class="lab">Whose secret?<span>in the order they shoot</span></div>'), row);
  const draw = () => {
    const map = v.takers[who], q = at == null ? null : engine.preview(v, { taker: who, spot: at });
    paint((i) => [map[i], i === at ? 'on' : '', i === at ? 'secret' : glove(engine.preview(v, { taker: who, spot: i }).normally.length), i === at]);
    swap.innerHTML = q ? `<div><b>${icon('glove', 22).repeat(q.normally.length)}</b>${dives(q.normally.length)} today</div><i>${icon('right', 22)}</i><div><b>${icon('glove', 22)}</b>${dives(q.dives.length)}, as his secret</div>` : `<p>The number is how well ${MINE[who]} shoots there.<br>${icon('glove', 17)} is one dive that would save it.</p>`;
    row.querySelectorAll('.chip').forEach((b, i) => { b.classList.toggle('on', i === who); b.setAttribute('aria-pressed', i === who); });
    if (at == null) ctx.select(null); else ctx.select({ taker: who, spot: at }, `${MINE[who]} practises ${low(at)}`);
  };
  ctx.memo.tap = (i) => { if (i !== at) { at = i; draw(); } }; ctx.memo.choose = (c) => { who = c.taker; at = c.spot; draw(); };
  row.onclick = (e) => { const b = e.target.closest('[data-t]'); if (b && +b.dataset.t !== who) { who = +b.dataset.t; draw(); ctx.snd.play('tap'); } }; draw();
}
const mini = (title, a) => `<div class="hist"><span>${title}</span><div class="mini">${PLACE.map((_, i) => `<i>${a.filter((x) => x === i).length || ''}</i>`).join('')}</div></div>`;
const whoCard = (name, kit, text, title, recent) => el(`<div class="who${recent.length ? '' : ' alone'}">${pic(name, kit)}<div><b>${name}</b><p>${text}</p></div>${recent.length ? mini(title, recent) : ''}</div>`);
/** What this kick decides in golden goal, and why the same side kicks twice running when it begins. Null in rounds 1 to 5. */
export function stakes(v) {
  if (!v.sudden) return null; const h = v.history.at(-1), mine = v.kicker === v.seat;
  if (h.round !== v.round) return h.kicker === v.kicker ? (mine ? 'You again: you shot second, so you start golden goal.' : 'They shoot again: they shot second, so they start golden goal.') : null;
  return mine ? (h.saved ? 'They missed. Score and you win.' : 'They scored. Score too, or you lose.') : (h.saved ? 'You missed. Save this, or you lose.' : 'You scored. Save this and you win.');
}
function kick(ctx, v, paint) {
  const name = MINE[v.taker], map = v.takers[v.taker], pre = PLACE.map((_, i) => engine.preview(v, i)), sec = v.mySecret?.taker === v.taker ? v.mySecret.spot : null; let on = null;
  ctx.moment(`Your kick|${when(v)}`); ctx.ask(`Where does ${name} shoot?`, stakes(v) ?? 'The number is how well he shoots there. They see the numbers too.');
  const key = el('<div class="key two"></div>'); ctx.dock.append(key, whoCard(name, 'you', sec != null ? `His secret is <b class="in">${low(sec)}</b>. They do not know.` : `Shooter ${v.taker + 1} of 5. His secret was not chosen.`.replace(' His secret was not chosen.', v.mySecret ? ` ${MINE[v.mySecret.taker]} has your secret.` : ''), 'Their last dives', v.recent));
  const draw = () => { paint((i) => [map[i], i === on ? 'on' : on != null ? (pre[on].dives.includes(i) ? 'hit' : 'clear') : '', i === sec ? 'secret' : glove(pre[i].dives.length), i === sec]);
    const n = on == null ? 0 : pre[on].dives.filter((d) => d !== on); key.innerHTML = on == null ? `<span>${icon('glove')}</span><p>Fewer gloves, safer shot: one glove is one dive that saves it. A dive right next to your spot saves only if the keeper's reach there beats your number.</p>` : `<span>${icon('glove')}</span><p>Saved if they dive ${list([on, ...n].map(low))}. ${n.length ? `Their reach there beats your ${map[on]}.` : on === sec ? 'That is what a secret does.' : 'Your number holds off the rest.'}</p>`; };
  ctx.memo.tap = (i) => { if (i === on) return; on = i; draw(); ctx.select(i, `Shoot ${low(i)}`); }; ctx.memo.choose = ctx.memo.tap; draw();
}
function keep(ctx, v, paint) {
  const name = THEIRS[v.taker], map = v.takers[v.taker], pre = PLACE.map((_, i) => engine.preview(v, i)); let on = null;
  ctx.moment(`Their kick|${when(v)}`); ctx.ask(`Where will ${name} shoot?`, stakes(v) ?? 'The number is how well he shoots there. Tap where Haas dives.');
  const key = el('<div class="key two mine"></div>'); ctx.dock.append(key, whoCard(name, 'rival', `Shooter ${v.taker + 1} of 5. One of the five has a secret spot: there, only the exact dive saves.`, 'Their last shots', v.recent));
  const draw = () => { paint((i) => [map[i], i === on ? 'on' : on != null ? (pre[on].shots.includes(i) ? 'hit' : 'clear') : '', on == null ? glove(pre[i].shots.length) : i === on ? 'dive here' : pre[on].shots.includes(i) ? 'also saved' : '', on != null]);
    const n = on == null ? 0 : pre[on].shots.filter((d) => d !== on); key.innerHTML = on == null ? `<span>${icon('glove')}</span><p>More gloves, better dive: one glove is one spot it covers. The exact one, and any right next to it where Haas's reach beats the number.</p>` : `<span>${icon('glove')}</span><p>${n.length ? `Haas reaches ${v.reach[on]} here. That beats ${list(n.map((i) => `${map[i]} ${low(i)}`), 'and')}.` : `Haas reaches ${v.reach[on]} here. That beats no spot next to it, so only ${low(on)}.`}</p>`; };
  ctx.memo.tap = (i) => { if (i === on) return; on = i; draw(); ctx.select(i, `Dive ${low(i)}`); }; ctx.memo.choose = ctx.memo.tap; draw();
}

function why(e, mine) { // mine: I am the taker
  const name = mine ? MINE[e.taker] : THEIRS[e.taker], gk = mine ? 'Bakker' : 'Haas';
  switch (e.reason) {
    case 'exact': return mine ? `Bakker guessed ${low(e.spot)}. The exact dive always saves.` : `You guessed ${low(e.spot)}. The exact dive always saves.`;
    case 'reach': return `${gk} was right next to it, and his reach of ${e.reach} beats ${name}'s ${e.rating}.`;
    case 'beats_reach': return `${gk} was right next to it, but ${name}'s ${e.rating} holds off a reach of ${e.reach}.`;
    case 'practised': return `${gk} was right next to it, but ${low(e.spot)} is ${name}'s secret spot.`;
    default: return (e.spot % 3 !== e.dive % 3 && Math.abs(e.spot % 3 - e.dive % 3) === 1) ? `${gk} went ${low(e.dive)}. That is diagonal to it, so no save.` : `${gk} went ${low(e.dive)}, the wrong side.`;
  }
}
/** Where the ball went and where the keeper went, left standing in the net: a still picture tells it too. */
function marks(S, e, mine) {
  const c = S.c, g = S.geo(S.insetNow), r = Math.min(22, g.gh * 0.15), ring = (i, col, word, dash) => { const [x, y] = S.place(i, true); c.save(); c.lineWidth = 3.5; c.strokeStyle = '#14261C'; c.setLineDash([]); c.beginPath(); c.arc(x, y, r, 0, 7); c.globalAlpha = 0.35; c.stroke(); c.globalAlpha = 1; c.lineWidth = 2.5; c.strokeStyle = col; if (dash) c.setLineDash([5, 4]); c.stroke(); c.font = "700 14px 'Avenir Next',system-ui,sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(word).width + 10; c.setLineDash([]); c.fillStyle = col; c.fillRect(x - w / 2, y - r - 10, w, 18); c.fillStyle = col === '#2456E6' ? '#fff' : '#14261C'; c.fillText(word, x, y - r - 0.5); c.restore(); };
  if (e.spot === e.dive) return ring(e.spot, '#FFD84D', 'Exact'); ring(e.dive, mine ? '#2456E6' : '#FF6A1F', 'Dive', true); ring(e.spot, '#fff', 'Shot');
}
/** The match is over with kicks left: say so. */
async function finish(ctx) {
  const v = ctx.view, r = v.result; if (r.how !== 'early') return; const W = r.winner, L = 1 - W, me = ctx.me, n = v.kicksLeft[L], gap = v.score[W] - v.score[L], S = ctx.field(GoalScene); ctx.clear(); S.over = []; ctx.moment('It is|decided'); ctx.ask('It is decided', 'The other kicks are not taken.'); ctx.stage.append(el(pips(v, me)));
  ctx.third(null, null, W === me ? 'They cannot catch you' : 'You cannot catch them', `${gap} goal${gap > 1 ? 's' : ''} behind with ${n ? `only ${n} kick${n > 1 ? 's' : ''}` : 'no kick'} left.`); ctx.snd.play('whistle'); await ctx.hold(2400, 700);
}
/** The toss: a coin with my colour on one side and theirs on the other lands on the winner. */
async function toss(ctx, first) {
  const mine = first === ctx.me, S = ctx.field(GoalScene); ctx.clear(); ctx.moment('The|toss'); ctx.ask('Who shoots first?', 'Orange is you. Blue is them.'); S.men.clear(); S.over = []; S.b.show = false; ctx.cover(110); if (S.calm) S.jump(30);
  ctx.stage.append(el(`<div class="toss ${mine ? 'me' : 'them'}" aria-hidden="true"><i><b>You</b><b>Them</b></i></div>`)); ctx.snd.play('tap'); if (!ctx.calm) await ctx.hold(1000, 150);
  ctx.third(null, null, mine ? 'You won the toss' : 'They won the toss', `${mine ? 'You shoot first.' : 'They shoot first.'} It stays that way for all five rounds.`); ctx.snd.play('slap'); await ctx.hold(ctx.calm ? 2000 : 1500, 500); S.b.show = true;
}
async function reveal(ctx) {
  const e = ctx.event('kick'), S = ctx.field(GoalScene);
  if (!e) { const s = ctx.view.mySecret; ctx.clear(); ctx.moment('Kick-off'); ctx.ask('Both secrets are set', 'Now the toss: who shoots first?'); S.men.clear(); S.add({ id: 't', side: 'you', who: MINE[s.taker], x: 34, y: 9.5 }); S.act('t', 'folded', null, { face: Math.PI }); S.mood('t', 'smirk'); S.b.show = false; ctx.cover(124); ctx.third(MINE[s.taker], 'you', `${MINE[s.taker]}, ${low(s.spot)}`, `${ctx.late}Your secret. He shoots ${nth[s.taker]}. They have one too.`, 'smirk'); if (ctx.calm) S.jump(400); await ctx.hold(2200, 600); return toss(ctx, ctx.view.first); }
  const mine = e.kicker === ctx.me, name = taker(e.kicker, ctx.me, e.taker), gk = keeper(1 - e.kicker, ctx.me), goal = ctx.event('goal'), side = mine ? 'you' : 'rival';
  ctx.clear(); ctx.calls(...(mine ? [`Shoot ${low(e.spot)}`, `Dive ${low(e.dive)}`] : [`Dive ${low(e.dive)}`, `Shoot ${low(e.spot)}`]), !!ctx.late); const p = el(pips(ctx.before, ctx.me)); ctx.stage.append(p); ctx.cover(ctx.H < 560 ? 104 : 128);
  setUp(S, { taker: name, keeper: gk, side, num: [11, 9, 6, 8, 7][e.taker], from: e.spot % 3 === 0 ? 1 : e.spot % 3 === 2 ? -1 : e.taker % 2 ? 1 : -1 }); const r = penalty(S, { ...e, side }); await ctx.play(r.word, { min: 300 });
  const hero = e.saved ? [gk, mine ? 'gkrival' : 'gkyou'] : [name, side], good = e.saved ? !mine : mine; p.replaceWith(el(pips(ctx.view, ctx.me))); if (goal) ctx.score(goal.score[ctx.me], goal.score[ctx.them], true);
  const n = ctx.third(...hero, e.saved ? 'Saved!' : mine ? 'Goal!' : 'They score', ctx.late + why(e, mine), 'roar'); n.dataset.result = e.saved ? 'saved' : 'goal'; ctx.snd.play(e.saved ? (good ? 'cheer' : 'groan') : mine ? 'goal' : 'goalaway'); ctx.buzz(good ? [50, 60, 80] : 30);
  S.over.push(() => marks(S, e, mine)); if (S.calm) S.draw();
  await ctx.play(r.end - r.word, { min: 850 }); await ctx.hold(900, 300);
  const xt = ctx.event('extra_time'); if (xt && ctx.view.phase !== 'over') { const v = ctx.view; ctx.clear(); ctx.moment('Golden|goal'); ctx.ask('Golden goal', 'Score when the other side misses and you win.'); S.men.clear(); S.over = []; S.b.show = false; const one = taker(v.kicker, ctx.me, v.taker), kit = v.kicker === ctx.me ? 'you' : 'rival'; S.add({ id: 't', side: kit, who: one, x: 34, y: 9.5 }); S.act('t', 'folded', null, { face: Math.PI }); ctx.cover(124); if (S.calm) S.jump(400); ctx.stage.append(el(pips(v, ctx.me))); ctx.third(one, kit, `${v.score[ctx.me]}-${v.score[ctx.them]} after five`, `${v.kicker === ctx.me ? 'You shot second, so now you shoot first.' : 'They shot second, so now they shoot first.'} One kick each, the same men again.`); ctx.snd.play('drum'); await ctx.hold(2600, 700); S.b.show = true; }
}
function result(ctx) {
  const v = ctx.view, r = v.result, me = ctx.me, won = r.winner === me, W = r.winner ?? me, rows = [], h = v.history, of = (s, f) => h.filter((k) => k.kicker === s && f(k)).length, side = (s) => (s === me ? 'you' : 'rival');
  if (r.how === 'saves' || r.how === 'draw') rows.push({ title: r.how === 'draw' ? 'Level on goals and on exact saves.' : `Level on goals. ${won ? 'You' : 'They'} had more exact saves.`, text: `Exact dives: you ${v.exactSaves[me]}, they ${v.exactSaves[1 - me]}.` });
  else { const save = h.filter((k) => k.saved && k.kicker !== W).at(-1), last = h.filter((k) => !k.saved && k.kicker === W).at(-1); if (save) rows.push({ who: keeper(W, me), kit: W === me ? 'gkyou' : 'gkrival', mood: 'roar', title: `${keeper(W, me)} stopped ${taker(save.kicker, me, save.taker)}`, text: `${NAMES[save.spot]} ${inRound(v, save.round)}${save.spot === save.dive ? ', the exact spot' : ', by reach'}.` }); else if (last) rows.push({ who: taker(W, me, last.taker), kit: side(W), mood: 'roar', title: `${taker(W, me, last.taker)} settled it`, text: `${NAMES[last.spot]} ${inRound(v, last.round)}.` });
    if (r.how === 'golden_goal') { const x = rows[0]; x.text = `${x.title}. ${NAMES[save.spot]}${save.spot === save.dive ? ', the exact spot' : ', by reach'}.`; x.title = `${won ? 'Won' : 'Lost'} in golden goal, round ${golden(v, save.round)}`; } }
  rows.push({ title: `You scored ${of(me, (k) => !k.saved)} of ${of(me, () => 1)}. They scored ${of(1 - me, (k) => !k.saved)} of ${of(1 - me, () => 1)}.`, text: `Shots guessed exactly: you ${v.exactSaves[me]}, they ${v.exactSaves[1 - me]}.` });
  const s = r.secrets?.[1 - me]; if (s) { const used = h.some((k) => k.kicker !== me && k.taker === s.taker && k.spot === s.spot); rows.push({ who: THEIRS[s.taker], kit: 'rival', title: `Their secret: ${THEIRS[s.taker]}, ${low(s.spot)}`, text: used ? 'He used it.' : 'He never used it.' }); } return rows;
}

const demo = (box, orders, ms) => still(GoalScene, box, (S) => { S.bare = true; orders(S); }, ms);
const dot = (S, i, n, fill, ink) => { const c = S.c, g = S.geo(), x = S.W / 2 + PLACE[i][0] * g.m, y = g.line - PLACE[i][1] / 5.6 * g.gh, r = Math.min(24, g.gh * 0.17); c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = ink; c.font = `700 ${r * 1.25}px 'DIN Condensed','Roboto Condensed','Arial Narrow',sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, x, y + r * 0.1); };
export const art = (box) => demo(box, (S) => { setUp(S, { taker: 'Adeyo', keeper: 'Bakker', side: 'you' }); S.men.delete('t'); S.b.show = true; S.at(0, () => S.keep('k', { x: 5.2, h: 3.4, ms: 400 })); S.ballAt(39.6, 0.7); S.b.h = 3.8; S.at(300, () => { S.ballAt(39.2, 0.7); S.b.h = 3.4; }); }, 400);
const N = [6, 3, 7, 4, 5, 8];
const how = { title: 'Twelve Yards in three pictures', sub: 'Level after five kicks each? Then it is golden goal.', rows: [
  { title: 'Shoot, then save', text: 'Five kicks each. A toss decides who shoots first. The number is how well he shoots there.', art: (b) => demo(b, (S) => { S.men.clear(); S.ballAt(34, 11); S.over = [() => N.forEach((n, i) => dot(S, i, n, i === 5 ? '#14261C' : '#fff', i === 5 ? '#fff' : '#14261C'))]; }, 30) },
  { title: 'What a dive saves', text: 'The exact spot, always. A spot right next to it only if the keeper\'s reach beats the number. Never diagonal.', art: (b) => demo(b, (S) => { S.men.clear(); S.b.show = false; S.over = [() => N.forEach((n, i) => dot(S, i, n, i === 5 ? '#14261C' : i === 4 ? '#FF6A1F' : 'rgba(255,255,255,.75)', i === 5 ? '#fff' : '#14261C'))]; }, 30) },
  { title: 'One secret spot', text: 'Before kick-off you give one man a secret spot. There, only the exact dive saves it. They have one too.', art: (b) => demo(b, (S) => { S.men.clear(); S.b.show = false; S.add({ id: 't', side: 'you', who: 'Adeyo', x: 34, y: 3 }); S.act('t', 'folded', null, { face: Math.PI }); S.mood('t', 'smirk'); }, 500) },
] };
export default { engine, how, pick, reveal, finish, result, say: (v, c) => (typeof c === 'number' ? (v.role === 'kick' ? `Shoot ${low(c)}` : `Dive ${low(c)}`) : `${MINE[c.taker]}, ${low(c.spot)},`), fit: (ctx) => ctx.stage.querySelector('.spot') && ctx.memo.settle?.(), shown: (ctx, c) => (typeof c === 'number' ? ctx.memo.tap(c) : ctx.memo.choose(c)), faces: () => ({ mine: ['Adeyo', 'Vask', 'Sefu'], theirs: ['Okoro', 'Diallo'] }),
  turn: (v) => ({ key: v.role, seconds: v.role === 'practice' ? 30 : 12, prompt: v.role === 'practice' ? 'Pick a man, then a spot' : v.role === 'kick' ? 'Tap a spot to shoot at' : 'Tap a spot to dive to' }) };
