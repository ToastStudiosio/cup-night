/* BUILD-UP. One pitch for the whole match: the men I choose with are the men who then play it. Every result shown is asked of the engine. */
import * as engine from '../../engine/attack.js';
import { SQUADS } from '../cast.js';
import { el, dots } from '../cards.js';
import { Scene, arrow } from '../pitch.js';
import { lineup, frame, closer, holder, buildUp, celebrate, calmDown, still, id } from '../plays.js';

const { PLAYS, CALLS } = engine;
export const NAME = { wide: ['Wing', 'Wing', 'Wing'], middle: ['Middle', 'Middle', 'Middle'], direct: ['Long ball', 'Shoot', 'Finish'] };
const CALL = { wings: 'Guard the wings', pack: 'Pack the middle', press: 'Press the ball' }, CARD = { wings: 'Guard wings', pack: 'Pack middle', press: 'Press' };
const OF_CALL = { wings: 'guarded wings', pack: 'packed middle', press: 'press' }, OF_PLAY = { wide: ['wing', 'wing', 'wing'], middle: ['middle', 'middle', 'middle'], direct: ['long ball', 'shot', 'finish'] };
const IF_CALL = { wings: 'If they guard wings', pack: 'If they pack it', press: 'If they press' }, IF_PLAY = { wide: ['If they go wide', 'If they go wide', 'If they go wide'], middle: ['If down the middle', 'If down the middle', 'If down the middle'], direct: ['If they go long', 'If they shoot', 'If they finish'] };
const MIGHT_PLAY = { wide: 'Go wide', middle: 'Go middle', direct: ['Go long', 'Shoot', 'Finish'] }, DID = { wings: 'guarded the wings', pack: 'packed the middle', press: 'pressed the ball' };
const yards = (n) => `${n} yard${Math.abs(n) === 1 ? '' : 's'}`, stops = (r) => r.result === 'lost' || r.result === 'held';
const who = (seatIsMine, zone) => SQUADS[seatIsMine ? 'you' : 'rival'][['CM', 'LW', 'ST'][zone]];

/* Arrows for the three plays, from the man on the ball: metres, attack up the picture */
const LANE = [
  { wide: [[29, 60], [15, 57], [14.5, 40]], middle: [[31, 58], [29, 50], [31.5, 41]], direct: [[36, 59], [47, 50], [40, 35]] },
  { wide: [[24, -2], [13, -8], [13.5, 9]], middle: [[27.5, -5], [31, 22], [35, 16]], direct: [[31, -1], [45, 20], [38, 1.5]] },
  { wide: [[30, -1], [19, 13], [20, 6.5]], middle: [[33, -4], [28, 8], [31, 1.5]], direct: [[37, -2], [42, 9], [38.5, 1]] },
];
const lanes = (S, zone) => { const h = S.man(holder(S, zone)), y = h.home[1]; return Object.fromEntries(PLAYS.map((p) => [p, LANE[zone][p].map(([a, b], i) => [a, zone && i === 0 ? y + b - 1 : zone && b < 0 ? y + b : b])])); };

/** The pitch ready for a choice. cut: a new attack, so everybody is already there. */
function place(ctx, v, { cut = false } = {}) {
  const S = ctx.field(Scene), side = v.attacker === ctx.me ? 'you' : 'rival'; calmDown(S); S.labels(); S.yards(null); if (S.attack !== side || !S.men.size) cut = true;
  lineup(S, SQUADS, { attack: side, zone: v.zone, now: cut }); const k = holder(S, v.zone); if (cut || S.b.by !== k) S.give(k); if (cut) { S.b.got = -9; S.b.from = null; }
  frame(S, v.zone, cut ? 0 : 650, { low: 0.6 }); if (cut) S.run(0.02); if (ctx.calm) S.jump(700);
  const m = S.man(k); S.label(k, plate(m.who, v.space)); S.yards(k, v.space); if (ctx.calm) S.draw(); return S;
}
const plate = (name, n, plus = 0) => (plus > 0 ? `${name}, ${n} + ${plus} = ${yards(n + plus)}` : n ? `${name}, ${yards(n)}` : `${name}, marked`);

/** Tags stand on open grass near what they speak of: each takes the free place that covers no man, ball or arrow end. px in the stage. */
function tagSpots(ctx, S, L, zone) {
  const W = ctx.W, H = ctx.H, off = ctx.stage.offsetTop, w = 156, h = H > 400 ? 84 : 68, busy = []; const box = (x, y, l, r, t, b, k) => busy.push([x - l, y - t, x + r, y + b, k]);
  for (const m of S.men.values()) { const [x, y] = S.aim(...m.home), s = 27; box(x, y - off, s * 0.7, s * 0.7, s * 2.4, 6, m.id === holder(S, zone) ? 9 : 2); } { const m = S.man(holder(S, zone)), [x, y] = S.aim(...m.home); box(x, y - off, 66, 66, 60, 36, 40); }
  for (const p of PLAYS) { const [x, y] = S.aim(...L[p].at(-1)); box(x, y - off, 14, 14, 16, 14, 3); const [a, b, d] = L[p]; for (const t of [0.15, 0.3, 0.45, 0.6, 0.75, 0.9]) { const u = 1 - t, q = S.aim(...[0, 1].map((i) => u * u * a[i] + 2 * u * t * b[i] + t * t * d[i])); box(q[0], q[1] - off, 8, 8, 10, 10, 2.5); } } if (zone) { const [x, y] = S.aim(34, S.flip ? 0 : 0); box(x, y - off, 72, 72, 40, 26, 6); }
  const over = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), want = [[0, 0.3], [1, 0.3], [0.5, 1]], out = [];
  for (let i = 0; i < 3; i++) { let best = null; for (const fx of [0, 0.25, 0.5, 0.75, 1]) for (let y = 6; y <= H - h - 6; y += 8) { const x = 4 + fx * (W - w - 8), b = [x, y, x + w, y + h]; let c = Math.abs(fx - want[i][0]) * 260 + Math.abs(y / (H - h) - want[i][1]) * 200; for (const q of busy) c += over(b, q) * q[4]; for (const q of out) c += over([b[0] - 5, b[1] - 5, b[2] + 5, b[3] + 5], q) * 40; if (!best || c < best.c) best = { c, b }; } out.push(best.b); }
  return out.map((b) => [Math.round(b[0] + w / 2), Math.round(b[1])]);
}
/** Nobody is cut in half by a tag: a man who would stand under one steps out of the picture until the move is played. */
function clearUnder(ctx, S, spots, keep) { const h = ctx.H > 400 ? 84 : 68, off = ctx.stage.offsetTop; for (const m of S.men.values()) { const [x, y] = S.aim(...m.home), hit = spots.some(([cx, top]) => x > cx - 90 && x < cx + 90 && y - off > top - 2 && y - off - 62 < top + h); m.shownTo = hit && m.id !== keep && !m.gk ? 0 : 1; if (S.calm) m.shown = m.shownTo; } }
const word = (r, mine) => { switch (r.result) {
  case 'goal': return mine ? ['goal', 'GOAL'] : ['lost', 'They score'];
  case 'lost': return mine ? ['lost', 'You lose it'] : ['won', 'You win it'];
  case 'held': return ['even', 'Held up', mine ? 'you try once more' : 'they try once more'];
  case 'corner': return mine ? ['good', 'Corner', `then ${yards(r.space)}`] : ['bad', 'Corner', `then ${yards(r.space)}`];
  default: return [mine ? 'good' : 'bad', r.label === 'Box' ? 'Into the box' : 'Moves up', r.space ? `with ${yards(r.space)}` : 'tightly marked'];
} };

function pick(ctx) {
  const v = ctx.view, mine = v.role === 'attack', z = v.zone, list = mine ? PLAYS : CALLS, cut = ctx.memo.cut !== false, S = place(ctx, v, { cut }), man = who(mine, z), n = v.config.attacks; ctx.memo.cut = false; let on = null;
  ctx.moment(`${mine ? 'Your' : 'Their'} attack|${v.extra ? 'extra time' : `${n - v.attacksLeft[v.attacker] + 1} of ${n}`}`);
  const parts = (c) => [v.setup === c ? v.config.setup : 0, -v.config.difficulty[z][PLAYS.indexOf(c)]].filter(Boolean), sum = (c) => { const p = parts(c).map((n) => (n > 0 ? `+${n}` : `${n}`)); return `${p.join(', ')} yard${p.length === 1 && Math.abs(+p[0]) === 1 ? '' : 's'}`; }; // the same words in the header and on the card
  const setup = v.setup && NAME[v.setup][z], space = v.space ? `${man} has ${yards(v.space)} of space.` : `${man} is tightly marked.`;
  const more = v.held ? (mine ? 'Held up once: next time you lose it.' : 'Held up once: next time you win it.') : setup ? (mine ? `Your last move opened ${setup}: ${sum(v.setup)}.` : `Their last move opened ${setup}: ${sum(v.setup)}.`) : v.config.difficulty[z][2] ? `${z ? 'A shot from here' : 'A long ball'} costs ${yards(v.config.difficulty[z][2])}.` : mine ? 'More space, stronger play.' : 'More space, stronger play for them.';
  ctx.ask(mine ? 'How do you attack?' : 'How do you stop them?', `${v.counter && z === 0 && !v.held && !setup ? (mine ? 'You break! ' : 'They break! ') : ''}<i>${space}</i> <i>${more}</i>`);
  const pre = Object.fromEntries(list.map((c) => [c, engine.preview(v, c)])), L = lanes(S, z);
  const text = (c) => { const a = pre[c].against, name = (r) => (mine ? OF_CALL[r.rival] : OF_PLAY[r.rival][z]), good = a.filter((r) => (mine ? !stops(r) : r.result === 'lost')).map(name), held = a.filter((r) => r.result === 'held').map(name), bad = a.filter((r) => (mine ? r.result === 'lost' : !stops(r))).map(name); return `<span><u>${mine ? 'Beats' : 'Stops'}</u> ${good.length === 3 ? 'everything' : good.length ? good.join(', ') : 'nothing'}</span>${bad.length ? `<span><u>${mine ? 'Stopped by' : 'Beaten by'}</u> ${bad.length === 3 ? 'everything' : bad.join(', ')}</span>` : ''}${held.length ? `<span><u>${mine ? 'Held up by' : 'Holds up'}</u> ${held.join(', ')}</span>` : ''}`; };
  const extra = (c) => (mine ? (v.setup === c ? v.config.setup : 0) - v.config.difficulty[z][PLAYS.indexOf(c)] : 0);
  const cards = el(`<div class="plays">${list.map((c) => `<button class="play" data-opt data-c="${c}">${mine && parts(c).length ? `<em class="${extra(c) <= 0 ? 'hard' : ''}">${sum(c)}</em>` : ''}<b>${mine ? NAME[c][z] : CARD[c]}</b>${text(c)}</button>`).join('')}</div>`); ctx.dock.append(cards);
  const layer = el('<div class="layer in-fade" aria-live="polite"></div>'); ctx.stage.append(layer);
  // A long ball in midfield is no shot: their plays are counted only where these three plays were on offer.
  const seen = mine ? v.recent : v.history.filter((h) => h.attacker === v.attacker && h.zone === z).map((h) => h.play).slice(-6).reverse();
  let spots = []; const settle = () => { ctx.layout(); frame(S, z, ctx.calm || cut ? 0 : 600, { low: 0.6 }); spots = tagSpots(ctx, S, L, z); clearUnder(ctx, S, spots, holder(S, z)); };
  const tags = () => { const at = spots, rivals = mine ? CALLS : PLAYS; layer.innerHTML = rivals.map((r, i) => { const past = seen, k = past.filter((x) => x === r).length, d = past.length > 2 ? dots(k, past.length) : ''; const res = on && pre[on].against.find((x) => x.rival === r), [cls, w, sub] = res ? word(res, mine) : ['ask0', mine ? CALL[r] : [].concat(MIGHT_PLAY[r])[Array.isArray(MIGHT_PLAY[r]) ? z : 0], past.length > 1 ? `${k} of their last ${past.length}${mine ? '' : ' here'}` : k ? 'as they did last time' : '']; return `<div class="res ${cls}" data-rival="${r}" data-result="${res ? res.result : ''}" style="left:${at[i][0]}px;top:${at[i][1]}px"><small>${res ? (mine ? IF_CALL[r] : IF_PLAY[r][z]) : 'They might'}</small><b>${w}</b>${sub ? `<small>${sub}</small>` : ''}${d}</div>`; }).join(''); };
  let t0 = -9; S.under = [(c) => { for (const p of PLAYS) { const act = mine && p === on, k = act ? Math.min(1, (S.now - t0) / 0.18) : 1; arrow(c, S, L[p], { color: act ? '#FF6A1F' : '#fff', w: act ? 11 : 6, headSize: act ? 16 : 11, dash: act ? null : [12, 8], alpha: on && mine && !act ? 0.4 : 0.95, k: S.calm ? 1 : k }); } }];
  const paint = () => { cards.querySelectorAll('.play').forEach((b) => { b.classList.toggle('on', b.dataset.c === on); b.setAttribute('aria-pressed', b.dataset.c === on); }); tags(); if (S.calm) S.draw(); };
  const choose = (c) => { on = c; t0 = S.now; const plus = extra(c), k = holder(S, z); if (mine) { S.label(k, plate(man, v.space, plus)); S.yards(k, v.space + Math.max(0, plus)); } paint(); ctx.select(c, mine ? NAME[c][z] : CALL[c]); };
  cards.onclick = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; if (b.dataset.c !== on) choose(b.dataset.c); };
  ctx.memo.choose = choose; ctx.memo.tags = () => { settle(); paint(); }; settle(); paint();
}

function why(e, mine) {
  const z = e.zone, a = who(mine, z), them = mine ? 'They' : 'You', def = SQUADS[mine ? 'rival' : 'you'][['CM', 'RB', 'CB1'][z]];
  switch (e.reason) {
    case 'read': return `${them} ${DID[e.call]} and were waiting for it.`;
    case 'read_but_kept': return `${them} guessed it, but ${a} was too strong to lose the ball.`;
    case 'held_twice': return `Held up a second time, so ${mine ? 'you lose' : 'they lose'} the ball.`;
    case 'beats_call': return `${them} ${DID[e.call]} and left ${{ wide: 'the wing open', middle: 'room down the middle', direct: z ? `${a} room to shoot` : 'nobody at the back' }[e.play]}.`;
    case 'ratings_win': return e.margin === 0 ? `Nobody guessed right. ${a} and ${def} are level, and level goes to the attack.` : `Nobody guessed right, and ${a} is stronger than ${def} here.`;
    case 'ratings_close': return `Nobody guessed right. ${def} is only just stronger: ${mine ? 'you keep' : 'they keep'} the ball but get no further.`;
    default: return `Nobody guessed right, and ${def} is stronger than ${a} here.`;
  }
}
async function reveal(ctx) {
  const e = ctx.event('move'), mine = e.attacker === ctx.me, S = ctx.field(), side = mine ? 'you' : 'rival', other = mine ? 'rival' : 'you', goal = ctx.event('goal'), z = e.zone;
  const third = ctx.stage; for (const m of S.men.values()) m.shownTo = 1; ctx.clear(); ctx.calls(...(mine ? [NAME[e.play][z], CALL[e.call]] : [CALL[e.call], NAME[e.play][z]]), !!ctx.late); void third; S.labels(); S.yards(null);
  const r = buildUp(S, { zone: z, play: e.play, call: e.call, result: e.result, to: e.to }), path = lanes(S, z)[e.play]; let t0 = S.now; S.under = [(c) => { const q = 1 - (S.now - t0) / 1.4; if (q > 0) arrow(c, S, path, { color: mine ? '#FF6A1F' : '#7EA2FF', w: 7, headSize: 11, alpha: q }); }];
  ctx.cover(ctx.H < 560 ? 100 : 124); closer(S, z); await ctx.play(r.word);
  const hero = r.goal ? holder(S, z) : r.by ?? holder(S, e.to ?? z), man = S.man(hero), kit = man.kit, good = r.goal || e.to != null && e.result !== 'held' ? mine : !mine, name = man.who;
  const title = goal ? (mine ? `Goal! ${name}` : 'Their goal') : e.result === 'lost' ? (mine ? 'Ball lost' : 'You win it') : e.result === 'held' ? 'Held up' : e.result === 'corner' ? 'Corner' : e.to === 2 ? 'Into the box' : 'Moves up';
  if (man.side === 'you' || goal) S.label(hero, null);
  const n = ctx.third(name, kit, title, ctx.late + why(e, mine), goal ? 'roar' : good === (man.side === 'you') ? 'smile' : e.result === 'held' ? 'calm' : 'smirk'); n.dataset.result = e.result;
  if (e.result === 'held') ctx.snd.play('pass'); else if (!goal) ctx.snd.play(good ? 'cheer' : 'groan', false);
  await ctx.play(Math.max(60, r.end - r.word), { min: 850 });
  if (goal) { S.under = []; ctx.score(goal.score[ctx.me], goal.score[ctx.them], true); ctx.snd.play(mine ? 'goal' : 'goalaway'); ctx.buzz(mine ? [60, 80, 90] : 30); const c = celebrate(S, holder(S, z), { big: mine }); await ctx.play(c.end, { min: 700 }); await ctx.hold(500, 0); } else await ctx.hold(1150, 500);
  ctx.memo.cut = e.to == null; void other; void side;
  const half = ctx.event('half'), xt = ctx.event('extra_time');
  if ((half || xt) && ctx.view.phase !== 'over') { const v = ctx.view, first = v.attacker === ctx.me ? 'You attack first now.' : 'They attack first now.', s = `${v.score[ctx.me]}-${v.score[ctx.them]}`; ctx.clear(); calmDown(S); S.labels(); ctx.moment(half ? 'Half-time' : 'Extra time'); ctx.ask(half ? 'Half-time' : 'Extra time', half ? first : 'Closer to goal now, so be quick.'); lineup(S, SQUADS, { attack: v.attacker === ctx.me ? 'you' : 'rival', zone: 0, now: true }); S.give(holder(S, 0)); S.look_at({ x: 34, y: 52, m: ctx.W / 60, s: 24, k: 0.1 }, 0); S.write(s); ctx.snd.play('half'); const left = v.attacksLeft[0] + v.attacksLeft[1]; ctx.third(null, null, half ? `Level at ${s}`.replace(/^Level at (\d+)-(\d+)$/, (m, a, b) => (a === b ? m : +a > +b ? `You lead ${s}` : `You trail ${s}`)) : `Still ${s}`, half ? `${left} attacks left, ${v.attacksLeft[ctx.me]} of them yours. ${first}` : `One attack each, starting near goal. If one side leads after both, it wins. ${first}`); if (ctx.calm) S.jump(300); await ctx.hold(2800, 700); S.write(null); }
}
function result(ctx) {
  const v = ctx.view, r = v.result, me = ctx.me, won = r.winner === me, W = r.winner ?? me, rows = [], goals = v.history.filter((h) => h.result === 'goal');
  if (r.how === 'reads' || r.how === 'draw') rows.push({ title: r.how === 'reads' ? `Level on goals. ${won ? 'You' : 'They'} guessed right more often.` : 'Level on goals and on right guesses.', text: `You stopped ${r.reads[me]} of ${r.defended[me]} plays by guessing them. They stopped ${r.reads[1 - me]} of ${r.defended[1 - me]}.` });
  else { const list = goals.filter((h) => h.attacker === W), last = list.at(-1), side = W === me; rows.push({ who: who(side, last.zone), kit: side ? 'you' : 'rival', mood: 'roar', title: `${who(side, last.zone)}, the last goal`, text: `${NAME[last.play][last.zone]} in ${last.extra ? 'extra time' : 'the ' + ['midfield', 'final third', 'box'][last.zone]}, while ${side ? 'they' : 'you'} ${DID[last.call]}.` }); }
  const reads = v.reads[1 - me], of = v.defended[1 - me], mine = v.history.filter((h) => h.attacker === me), top = PLAYS.map((p) => [p, mine.filter((h) => h.play === p).length]).sort((a, b) => b[1] - a[1])[0];
  rows.push({ title: `They read ${reads} of your ${of} plays.`, text: `You read ${v.reads[me]} of theirs, from ${v.defended[me]}. Your favourite was ${{ wide: 'the wing', middle: 'the middle', direct: 'the long ball or shot' }[top[0]]}, ${top[1]} times.` }); return rows;
}
const demo = (box, orders, ms) => still(Scene, box, orders, ms);
export const art = (box) => demo(box, (S) => { S.attack = 'you'; S.add([{ id: 'a', side: 'you', who: 'Vask', num: 6, x: 25, y: 22 }, { id: 'b', side: 'rival', who: 'Kone', num: 6, x: 32.5, y: 13 }]); S.give('a'); S.ringOn = false; S.look_at({ x: 30, y: 13.5, m: S.W / 26, s: Math.min(40, S.H * 0.24), k: 0.4 }, 0); S.go('a', [27, 19], 900, { ease: 'line' }); S.go('b', [30.5, 14.5], 1100); S.under = [(c) => arrow(c, S, [[29, 17], [39, 13], [34, 2]], { color: '#FF6A1F', w: 9, headSize: 13 })]; }, 520);
const how = { title: 'Build-Up in three pictures', rows: [
  { title: 'Pick a way forward', text: 'Wing, middle or long. Midfield, then the box, then score.', art: (b) => demo(b, (S) => { S.attack = 'you'; S.ringOn = false; S.add({ id: 'a', side: 'you', who: 'Vask', num: 6, x: 34, y: 30 }); S.give('a'); S.look_at({ x: 34, y: 21, m: S.W / 36, s: Math.min(34, S.H * 0.19), k: 0.3 }, 0); S.under = [(c) => [[[31, 25], [24, 24], [22, 15]], [[34, 21], [34, 16], [34, 10]], [[37, 25], [44, 24], [46, 15]]].forEach((p, i) => arrow(c, S, p, { w: i === 1 ? 9 : 6, dash: i === 1 ? null : [10, 6], color: i === 1 ? '#FF6A1F' : '#fff' }))]; }, 60) },
  { title: 'They pick how to stop it', text: 'At the same time, in secret. Every play beats one defence and is stopped by another.', art: (b) => demo(b, (S) => { S.attack = 'you'; S.ringOn = false; S.add([{ id: 'a', side: 'you', who: 'Vask', num: 6, x: 34, y: 31 }, ...['Juric', 'Kone', 'Lund'].map((w, i) => ({ id: w, side: 'rival', who: w, num: 2 + i, x: 25 + i * 9, y: 16.5 }))]); S.give('a'); S.look_at({ x: 34, y: 19, m: S.W / 36, s: Math.min(32, S.H * 0.17), k: 0.2 }, 0); S.under = [(c) => arrow(c, S, [[34, 25], [34, 21], [34, 17]], { color: '#FF6A1F', w: 9 })]; }, 60) },
  { title: 'Orange is good for you', text: 'Blue is good for them. Five attacks each. Most goals wins.', art: (b) => demo(b, (S) => { S.attack = 'you'; S.b.show = false; S.add([{ id: 'a', side: 'you', who: 'Adeyo', num: 9, x: 29, y: 31 }, { id: 'b', side: 'rival', who: 'Lund', num: 4, x: 41, y: 29 }]); S.look_at({ x: 34, y: 21, m: S.W / 36, s: Math.min(48, S.H * 0.27), k: 0.3 }, 0); S.act('a', 'roar', null, { face: Math.PI }); S.mood('a', 'roar'); S.act('b', 'head', null, { face: Math.PI }); S.mood('b', 'grim'); }, 700) },
] };
export default {
  engine, how, pick, reveal, result, say: (v, c) => (v.role === 'attack' ? NAME[c][v.zone] : CALL[c]), fit: (ctx) => { const k = `${ctx.W}x${ctx.H}`; if (ctx.memo.size === k) return; ctx.memo.size = k; if (ctx.stage.querySelector('.res')) ctx.memo.tags(); },
  turn: (v) => ({ key: v.role, seconds: v.role === 'attack' ? 15 : 12, prompt: v.role === 'attack' ? 'Tap a play to see what happens' : 'Tap a defence to see what happens' }),
  shown: (ctx, c) => ctx.memo.choose?.(c), faces: () => ({ mine: ['Adeyo', 'Ruiz', 'Vask'], theirs: ['Okoro', 'Diallo'] }),
};
