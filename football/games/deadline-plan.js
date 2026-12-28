/* DEADLINE DAY, the calls between the football: who takes the attacks, whom to double-mark, who comes on, and what to do at 70 minutes. */
import * as engine from '../../engine/deadline.js';
import { el, pic, pressureBars } from '../cards.js';
import { Scene, arrow } from '../pitch.js';
import { calmDown, still } from '../plays.js';
import { CALLS, CALL_NAMES, CALL_LINES, BUST, ask, say, over, close, lower, withRate } from './deadline-parts.js';

/** My bar is full at what their keeper holds, and the other way round. */
export const barsFor = (ctx, v) => pressureBars({ full: [v.holds[ctx.them], v.holds[ctx.me]], names: ['Your bar', 'Their bar'] }).set([v.bars[ctx.me], v.bars[ctx.them]]);
/** The second half with these substitutes on, in the engine's own numbers. subs: by seat. */
const second = (v, subs) => v.teams.map((t, s) => engine.onPitch(t.map((m) => m.rating), 1, subs[s], v.config));
/** Half-time, by seat and lane: the worst that can come of it for me, in one number. Mine: two men on him AND their best defender on.
    Theirs: their best forward on, and one man on him unless I double-mark him (mark = the lane I chose, or null). */
export function atWorst(v, mySubs, mark = null) {
  const { seat: me, rival: them, config: c } = v, b = v.bench[them];
  return [0, 1].map((s) => { const mine = s === me, k = mine ? 0 : 2; // k: their defender or their forward
    return [0, 1, 2].map((lane) => { const all = [null, ...b[k].canReplace.map((r) => r.place)].map((on) => { const subs = [0, 1, 2].map((i) => (i === k ? on : null)), p = second(v, me ? [subs, mySubs] : [mySubs, subs]); return engine.chance(p[s], p[1 - s], lane, mine || mark === lane, c); }); return mine ? Math.min(...all) : Math.max(...all); }); });
}
/** What my substitutes are worth: goals more for me than for them in the second half. An open call counts as each lane equally often. */
export function worth(v, sel, subs) {
  const { seat: me, config: c } = v, p = second(v, me ? [null, subs] : [subs, null]), goals = [0, 1].map((s) => { const best = s === me && sel.through !== null ? sel.through : engine.bestLane(p[s], p[1 - s], -1, c), marks = s !== me && sel.mark !== null ? [sel.mark] : [0, 1, 2]; return marks.reduce((t, k) => t + engine.attackList(p[s], p[1 - s], best, k, c).reduce((a, x) => a + x.chance, 0), 0) / marks.length / engine.holds(p[1 - s][0], c); });
  return goals[me] - goals[1 - me];
}
/** For each of my bench men the place where he adds most, with the other changes as they are; null when he adds nothing anywhere. */
export const bestSwaps = (v, sel) => v.bench[v.seat].map((b, i) => { const w = (p) => worth(v, sel, sel.subs.map((x, k) => (k === i ? p : x))), none = w(null); let top = null, most = 1e-9; for (const { place } of b.canReplace) { const x = w(place) - none; if (x > most) { most = x; top = place; } } return top; });
/** All the changes that help, made together: each on top of the ones before it. goals = what they add, mine minus theirs. */
export function allSwaps(v, sel) { const none = [null, null, null], subs = none.slice(); subs.forEach((x, i) => { subs[i] = bestSwaps(v, { ...sel, subs })[i]; }); return { subs, count: subs.filter((p) => p !== null).length, goals: worth(v, sel, subs) - worth(v, sel, none) }; }
/** Why the best place for bench man i is not the one with the biggest plus: what the change does on the pitch, from the engine's numbers. null when the biggest plus is best. */
export function whyBest(v, sel, i, place) {
  const { seat: me, rival: them, config: c } = v, b = v.bench[me][i]; if (place === null || Math.max(...b.canReplace.map((r) => r.adds)) === b.canReplace.find((r) => r.place === place).adds) return null;
  const at = (p) => { const n = second(v, [0, 1].map((s) => (s === me ? sel.subs.map((x, k) => (k === i ? p : x)) : null))); return [0, 1].map((s) => engine.attackList(n[s], n[1 - s], 0, -1, c)); }, was = at(null), now = at(place), of = (l, why, lane) => l.find((a) => a.lane === lane && a.why === why)?.chance ?? 0;
  // the attacks that this change moves, the biggest move first
  const moves = [0, 1].flatMap((s) => (i === 1 ? ['mid'] : ['turn', 'through']).flatMap((why) => [0, 1, 2].map((lane) => ({ s, lane, from: of(was[s], why, lane), to: of(now[s], why, lane) })))).filter((m) => (m.s === me ? m.to > m.from : m.to < m.from)).sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from)), m = moves[0]; if (!m) return 'Best: worth the most goals.';
  if (i !== 1) return m.s === me ? `Best: his chance goes +${m.from} to +${m.to}.` : `Best: cuts ${v.men[them][8 + m.lane].name} from +${m.from} to +${m.to}.`;
  if (m.s === me) return m.from ? `Best: his attack goes +${m.from} to +${m.to}.` : 'Best: he wins an attack of his own.'; const foe = v.men[them][5 + m.lane].name; return m.to ? `Best: cuts ${foe} from +${m.from} to +${m.to}.` : `Best: ${foe} gets no attack.`;
}
export const firstWords = (ctx, f) => (f.seat === null ? 'Level on everything: both sides attack.' : `${f.seat === ctx.me ? 'You attack' : 'They attack'} first: ${f.seat === ctx.me ? 'your' : 'their'} ${f.reason === 'bar' ? 'bar was closer to full' : 'midfield is stronger'}.`);

const forward = (f, mine, on, part, short, worst) => { const half = worst !== undefined, repeats = half && (mine ? [f.chance, f.doubled.chance] : [on ? f.doubled.chance : f.chance]).includes(worst), m = f.man, late = m.on ? '<small>fresh</small>' : m.fresh !== m.rating ? `<small>was ${m.fresh}</small>` : '';
  return `<button class="card plan ${half ? 'late ' : ''}${mine ? 'my' : 'th'}${on ? ' on' : ''}${f.resting ? ' rest' : ''}" data-opt data-part="${part}" data-lane="${f.lane}" aria-pressed="${on}" ${f.resting ? 'aria-disabled="true"' : ''}><span class="im">${pic(m.name, mine ? 'you' : 'rival', { crop: half ? '34 2 132 164' : BUST })}</span><span class="rate">${m.rating}${late}</span><span class="in"><b>${m.name}</b><i>v ${withRate(f.faces)}</i>${f.resting ? '<strong>Rests</strong><i>He took the last one</i>' : `<strong class="${f.word}">${f.text} <u>+${f.chance}</u></strong><i${short ? ' class="dm"' : ''}>${short ? 'Double-marked: ' : `If ${mine ? 'they' : 'you'} double-mark:<br>${lower(f.doubled.text)} `}+${f.doubled.chance}</i>${!half || repeats ? '' : `<i class="dm if">${mine ? 'At worst' : 'At most'}: <b>+${worst}</b></i>`}`}</span></button>`; };
const step = (n, t, s) => `<div class="lab step"><b class="h">${n}. ${t}</b><span>${s}</span></div>`;

export function pick(ctx) {
  const v = ctx.view, me = ctx.me, them = ctx.them, half = v.phase === 'halftime', next = v.phase === 'nextgoal', sel = { through: null, mark: null, ...(half ? { subs: [null, null, null] } : {}) }, full = v.holds[them]; let P, asked = false;
  calmDown(ctx.field(Scene)); ctx.moment(next ? 'After|90' : half ? 'Half|time' : 'Before|kick-off');
  const T = half ? ['What do we change?', `All ${v.config.tire} lower: tired. The bench is fresh.`] : next ? [`Next goal wins${v.round ? `, round ${v.round + 1} of ${v.config.goldenMax}` : '. Who takes it?'}`, v.round ? `${v.first.seat === null ? 'Both sides attack' : v.first.seat === me ? 'You attack first' : 'They attack first'} again. Last round's men rest.` : `${firstWords(ctx, v.first)} Chances count four times.`] : ['Make two calls, then kick off', `They do the same, in secret. Your bar: 0 of ${full}. Full bar is a goal.`];
  ask(ctx, ...T); ctx.status(half || next ? barsFor(ctx, v).node : null);
  const label = next ? () => `${v.forwards[me][sel.through].man.name} takes it` : () => (half ? 'Start second half' : 'Kick off');
  const box = el('<div class="fogbox planbox"></div>'); ctx.stage.append(box); let row = null; if (half) { row = el('<button class="chg subs" data-opt><span>Subs</span><b></b><i></i></button>'); ctx.dock.append(row); row.onclick = () => { if (!ctx.over) { ctx.snd.play('tap'); bench(); } }; }
  function paint() {
    P = engine.preview(v, sel); const f = P.forwards, past = half ? `<div class="past">${firstHalf(ctx, v)}<br><span class="theirs">They may bring on <b>${v.bench[them].map((b) => `${b.man.name} ${b.man.rating}`).join(', ')}</b></span></div>` : '', worst = half ? atWorst(v, sel.subs, sel.mark) : null;
    box.innerHTML = `${past}${step(1, next ? 'Takes your attack' : 'Play through', next ? 'he rests next round' : 'he gets one attack more')}<div class="cards">${f[me].map((x) => forward(x, true, sel.through === x.lane, 'through', half || next, worst?.[me][x.lane])).join('')}</div>${step(2, 'Double-mark', 'two of your men on him')}<div class="cards">${f[them].map((x) => forward(x, false, sel.mark === x.lane, 'mark', half || next, worst?.[them][x.lane])).join('')}</div>`;
    if (row) { const help = bestSwaps(v, sel).filter((p, i) => p !== null && sel.subs[i] === null).length, on = P.subs.map((s) => s.on.name); row.children[1].textContent = on.length ? `${on.join(', ')} on` : help ? `${help} fresh ${help > 1 ? 'men' : 'man'} would help` : 'Your bench'; row.children[2].textContent = on.length ? 'Change' : 'Open'; row.classList.toggle('hot', !on.length && help > 0); }
  }
  const tell = () => { if (sel.through === null && sel.mark === null && !sel.subs?.some((x) => x !== null)) return ctx.select(null); ctx.select(structuredClone(sel), P.ready ? label() : sel.through === null ? 'Now pick who you play through' : 'Now pick whom to double-mark', { ready: P.ready }); };
  box.onclick = (e) => { const b = e.target.closest('[data-part]'); if (!b || ctx.over) return; if (b.getAttribute('aria-disabled')) { ctx.snd.play('tick'); return say(ctx, 'He took the last attack, so he rests this round. Pick another man.'); } sel[b.dataset.part] = +b.dataset.lane; paint(); tell(); };
  // fresh men would help and none is on: the first press of Start shows them, once. The second press starts.
  if (half) { const act = ctx.stage.parentNode.querySelector(':scope > .act'), first = (e) => { if (ctx.over || !box.isConnected) return act.removeEventListener('click', first, true); if (asked || !P.ready || !e.target.closest('.btn') || sel.subs.some((x) => x !== null)) return; const all = allSwaps(v, sel); if (!all.count) return; asked = true; e.stopPropagation(); ctx.snd.play('tap'); bench(all); }; act.addEventListener('click', first, true); }
  const lost = (g) => (g < 0.05 ? 'You lose a little without them.' : `Without them you lose about ${g.toFixed(1)} goals.`);
  /** Every bench man and the men he may replace. One tap makes the change, the same tap takes it back. */
  function bench(warn) {
    const all = allSwaps(v, sel), done = sel.subs.every((x, i) => x === all.subs[i]), best = bestSwaps(v, sel), rows = v.bench[me].map((b, i) => `<section class="bn" data-b="${i}"><div class="bh"><span class="im">${pic(b.man.name, 'you', { crop: BUST })}</span><div><b class="h">${b.man.name} ${b.man.rating}</b><small>${sel.subs[i] !== null ? `On for ${b.canReplace.find((r) => r.place === sel.subs[i]).man.name}. Tap to undo.` : best[i] === null ? 'Fresh, but he would not help.' : whyBest(v, sel, i, best[i]) ?? 'Fresh. Tap who goes off.'}</small></div></div><div class="bo">${b.canReplace.map((r) => `<button class="off${sel.subs[i] === r.place ? ' on' : ''}" data-place="${r.place}" aria-pressed="${sel.subs[i] === r.place}"><b>${r.man.name}</b><span>${r.man.rating}</span><em class="${r.adds > 0 ? 'up' : ''}">${r.adds > 0 ? `+${r.adds}` : r.adds === 0 ? 'same' : r.adds}</em>${best[i] === r.place ? '<u>Best</u>' : ''}</button>`).join('')}</div></section>`).join('');
    const o = over(ctx, `${warn ? `<p class="note warn">${lost(warn.goals)}</p>` : '<div class="lab"><b class="h">Bring on fresh men</b><span>one tap brings him on</span></div>'}${rows}`, warn ? 'Leave it' : 'Done');
    if (all.count && !done) { const b = el(`<button class="btn" data-all>${['', 'Make this change', 'Make both', 'Make all three'][all.count]}</button>`); o.querySelector('.ovb').append(b); b.onclick = () => { if (ctx.over) return; sel.subs = all.subs.slice(); paint(); tell(); bench(); }; }
    o.addEventListener('click', (e) => { const b = e.target.closest('[data-place]'); if (!b || ctx.over) return; const i = +b.closest('.bn').dataset.b, p = +b.dataset.place; sel.subs[i] = sel.subs[i] === p ? null : p; paint(); tell(); if (sel.subs.every((x) => x === null) && sel.through === null && sel.mark === null) ctx.snd.play('tap'); bench(); });
  }
  ctx.memo.show = (c) => { Object.assign(sel, structuredClone(c)); paint(); }; paint();
}
function firstHalf(ctx, v) {
  const [a, b] = [ctx.me, ctx.them].map((s) => { const p = v.plans[0][s], l = v.attacks.filter((x) => x.seat === s && x.lane === p.through && x.why !== 'mid'), g = l.filter((x) => x.goal).length, on = v.plans[0][1 - s].mark === p.through; return { name: v.forwards[s][p.through].man.name, g, on }; }), did = (x) => `${x.name}, <span class="marking">${x.on ? 'two men on him' : 'one man on him'}, </span>${x.g ? `${x.g} goal${x.g > 1 ? 's' : ''}` : 'no goal'}.`;
  return `You: ${did(a)}<br class="marking"> They: ${did(b)}`;
}

/* ---------------------------------------------------------------- 70 minutes */
const ART = {
  forward: (S) => { men(S, [['a', 'you', 24, 23], ['b', 'you', 34, 25], ['c', 'you', 44, 23]]); go(S, ['a', 'b', 'c'], [[24, 21], [34, 23], [44, 21]]); S.under = [(c) => [24, 34, 44].forEach((x) => arrow(c, S, [[x, 18], [x, 13], [x, 7]], { color: '#FF6A1F', w: 7, headSize: 11 }))]; },
  keep: (S) => { men(S, [['a', 'you', 24, 22], ['b', 'you', 45, 22], ['x', 'rival', 34.5, 17]]); S.under = [(c) => { arrow(c, S, [[27, 19], [34, 10], [42, 18]], { w: 6, headSize: 10, dash: [9, 6] }); arrow(c, S, [[42, 25], [34, 29], [27, 25]], { w: 6, headSize: 10, dash: [9, 6] }); }]; S.give('a'); },
  break: (S) => { men(S, [['a', 'you', 30, 24], ['x', 'rival', 22, 27], ['y', 'rival', 45, 28]]); go(S, ['a'], [[32, 20]]); go(S, ['x', 'y'], [[23, 25], [44, 26]]); S.under = [(c) => arrow(c, S, [[34, 17], [40, 11], [35, 3]], { color: '#FF6A1F', w: 9, headSize: 13 })]; },
};
const men = (S, l) => { S.attack = 'you'; S.ringOn = false; S.b.show = false; const n = S.artNames; S.add(l.map(([id, side, x, y], i) => ({ id, side, who: side === 'you' ? n.you[i] : n.rival[i % 2], num: 9 + i, x, y }))); S.look_at({ x: 34, y: 14, m: S.W / 34, s: Math.min(30, S.H * 0.26), k: 0.2 }, 0); }, go = (S, ids, to) => ids.forEach((k, i) => S.go(k, to[i], 900, { ease: 'line' }));
/** The chance of the man on the break, as the engine will play it: cut at config.max. */
export function hugeOf(v, mine, theirs) { const on = v.men.map((t) => t.map((m) => m.rating)), c = v.config; return engine.lateList(engine.lateRest(on, v.plans[1], c), on, v.plans[1], v.seat ? [theirs, mine] : [mine, theirs], c).list.find((a) => a.why === 'break')?.chance ?? null; }
export function late(ctx) {
  const v = ctx.view, me = ctx.me, them = ctx.them; let on = null; calmDown(ctx.field(Scene)); ctx.moment("70'"); ask(ctx, '20 minutes left. What now?', `Attacks still to come: you ${v.attacksLeft[me]}, them ${v.attacksLeft[them]}.`); ctx.status(barsFor(ctx, v).node);
  const box = el(`<div class="fogbox c70s">${CALLS.map((c) => { const P = engine.preview(v, c); return `<button class="c70" data-opt data-c="${c}"><span class="art"></span><span class="tx"><b>${CALL_NAMES[c]}</b><span>${CALL_LINES[c]}</span></span><span class="if">${P.against.map((a) => `<span><small>If they ${{ forward: 'go forward', keep: 'keep it', break: 'wait to break' }[a.rival]}</small><b>${a.attacksLeft[me]} <i>v</i> ${a.attacksLeft[them]}</b>${a.hugeChance === null ? '' : `<em class="${a.hugeChance === me ? 'y' : 'r'}">huge chance: ${a.hugeChance === me ? 'you' : 'them'} +${hugeOf(v, c, a.rival)}</em>`}</span>`).join('')}</span></button>`; }).join('')}</div>`); ctx.stage.append(box);
  const n = { you: [8, 9, 10].map((p) => v.men[me][p].name), rival: [1, 2].map((p) => v.men[them][p].name) }; box.querySelectorAll('.art').forEach((b, i) => still(class extends Scene { get artNames() { return n; } }, b, ART[CALLS[i]], 500));
  const paint = () => { box.classList.toggle('some', !!on); box.querySelectorAll('.c70').forEach((b) => { b.classList.toggle('on', b.dataset.c === on); b.setAttribute('aria-pressed', b.dataset.c === on); }); };
  box.onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b || ctx.over) return; if (b.dataset.c === on) return ctx.lockIn(); on = b.dataset.c; paint(); say(ctx, 'Attacks left: you v them, for each thing they may do.'); ctx.select(on, CALL_NAMES[on]); };
  ctx.memo.show = (c) => { on = c; paint(); };
}
export function locked(ctx, choice, timedOut) { close(ctx); const c = engine.complete(ctx.view, choice); ctx.memo.show(c); ask(ctx, timedOut ? 'Time up' : 'Your calls are in', timedOut ? 'What was open was filled for you.' : 'Waiting for your rival. They cannot see them.'); }
