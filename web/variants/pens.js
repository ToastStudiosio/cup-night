/* TWELVE YARDS. The goal is the control. The worked example of the variant contract in web/README.md. */
import * as engine from '../../engine/pens.js';
import { YOURS, THEIRS } from '../cast.js';
import { el, still, pip, low } from '../ui.js';
import { C, fig, ball, crowd, layer, goalFrame, portrait, tape, clamp01, ease, easeIn, back, mix, span } from '../art.js';

const SPOT = engine.SPOT_NAMES, ALL = [0, 1, 2, 3, 4, 5];
const man = (mine, i) => (mine ? YOURS : THEIRS)[i];

/* ---------------------------------------------------------------- the picture */
/** Where the goal is, from the same numbers as .goalwrap in game.css. */
const goalBox = (W, H, top) => ({ x: 14, y: top, w: W - 28, h: Math.max(168, Math.min(290, H * 0.6)) });
const centre = (g, i) => [g.x + g.w * ((i % 3) + 0.5) / 3, g.y + g.h * (i < 3 ? 0.27 : 0.74)];

function ground(c, W, H, gy) {
  c.fillStyle = C.grass; c.fillRect(0, gy - 2, W, H); for (let i = 0; i < 4; i += 2) { c.fillStyle = C.grass2; c.fillRect(0, gy + i * (H - gy) / 4, W, (H - gy) / 4); }
  c.strokeStyle = C.chalk; c.lineWidth = 4; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
  c.fillStyle = C.chalk; c.beginPath(); c.ellipse(W / 2, Math.min(gy + 42, H - 6), 9, 4, 0, 0, 7); c.fill();
}
const GOAL_TOP = 30, REVEAL_TOP = 88;

/** While choosing: an empty goal, the taker on his mark. */
const choosing = (mine, who) => (c, W, H) => {
  const g = goalBox(W, H, GOAL_TOP), gy = g.y + g.h;
  crowd(W, gy - 10, { top: 4, seed: 21 }).draw(c, 0, { sway: false }); c.fillStyle = '#0C1B33a0'; c.fillRect(0, 0, W, gy); ground(c, W, H, gy); goalFrame(c, g.x, g.y, g.w, g.h, 7, { mesh: 12 });
  const room = H - gy; if (room > 12) ball(c, W / 2, gy + Math.min(room * 0.42, 40) - 4, Math.min(14, room * 0.24));
  if (room > 70) fig(c, W * 0.3, H - 6, Math.min(room * 0.96, 140), mine ? { side: 'you', n: who.n, look: who.look } : { side: 'rival', n: who.n, look: who.look, face: 1 });
};

/* The keeper's dive to each spot: lean, and where his hands end. */
function keeperPose(g, dive, reachFor, k, h) {
  const [tx, ty] = centre(g, dive), gy = g.y + g.h, col = dive % 3, dir = col - 1, high = dive < 3, L = h * 0.94;
  const lean = dir * (high ? 0.62 : 1.2), sx = Math.sin(lean) * L, sy = Math.cos(lean) * L; let bx = tx - sx, lift = Math.max(0, gy - ty - sy);
  if (reachFor != null) { const [rx, ry] = centre(g, reachFor); bx += (rx - tx) * 0.62; lift = Math.max(0, lift + (ty - ry) * (high ? 0.5 : 0.35)); }
  const crouch = !high && col === 1 ? 0.7 : 1, mid = g.x + g.w / 2;
  return { x: mix(mid, bx, ease(k)), y: gy + 5 - lift * Math.sin(clamp01(k) * Math.PI / 2), lean: lean * ease(k), crouch: mix(1, crouch, ease(k)), arms: k <= 0.02 ? [0.9, 0.9] : high || dir ? [mix(0.9, 3.12, ease(k)), mix(0.9, 3.12, ease(k))] : [0.75, 0.75] };
}

const KICK = 620, HIT = 1040; // the boot, and the moment that decides it

/** e = the engine's kick event. mine = I took the kick. */
export function drawKick(c, W, H, t, { e, mine, taker, calm }) {
  const g = goalBox(W, H, Math.min(REVEAL_TOP, H * 0.24)), gy = g.y + g.h, goal = !e.saved, winners = goal === mine ? 'you' : 'rival', after = t - HIT;
  crowd(W, gy - 10, { top: 4, seed: 21 }).draw(c, t, { jump: after > 60 && !calm ? clamp01(after / 200) : 0, side: winners, sway: t < HIT }); c.fillStyle = after > 0 ? '#0C1B3340' : '#0C1B3366'; c.fillRect(0, 0, W, gy); ground(c, W, H, gy);
  const target = centre(g, e.spot), p0 = [W / 2, Math.min(gy + 38, H - 14)], h = Math.min(g.h * 0.74, W * 0.46);
  // the net takes the ball: a hard bulge that settles
  const ring = after < 0 ? 0 : calm ? 0.8 : 1 + 0.45 * Math.exp(-after / 170) * Math.cos(after / 42);
  goalFrame(c, g.x, g.y, g.w, g.h, 7, { mesh: 12, bulge: goal && after >= 0 ? [target[0], target[1], 78 * ring] : 0 });
  const dk = span(t, KICK - 60, HIT - 20), fk = span(t, KICK, HIT);
  // the save: his hands meet the ball at the spot, then it goes off them
  const pose = keeperPose(g, e.dive, e.reason === 'exact' || e.reason === 'far' ? null : e.spot, dk, h);
  if (e.reason === 'beats_reach' || e.reason === 'practised') pose.x += (centre(g, e.dive)[0] - target[0]) * 0.16 * ease(dk); // short by a hand
  let up = 0, joy = false; if (e.saved && after > 560) { const b = ease(span(after, 560, 860)); pose.lean *= 1 - b; pose.y = mix(pose.y, gy + 5, b); pose.crouch = mix(pose.crouch, 1, b); up = b >= 1 && !calm ? Math.abs(Math.sin((after - 860) / 150)) * h * 0.12 : 0; joy = true; }
  const keeper = () => { c.save(); c.translate(pose.x, pose.y - up); c.scale(1, pose.crouch); fig(c, 0, 0, h, { side: mine ? 'rival' : 'you', keeper: 1, face: 1, n: 1, look: mine ? 0 : 1, tilt: joy ? pose.lean : pose.lean, arms: joy ? [2.6, 2.6] : pose.arms, bend: joy ? -0.05 : mix(0.3, 0.06, ease(dk)), happy: joy, sad: goal && after > 150 }); c.restore(); };
  // the ball
  let bx, by, r, rot = t / 90;
  if (fk < 1) { const u = 1 - (1 - fk) ** 1.5; bx = mix(p0[0], target[0], u); by = mix(p0[1], target[1], u) - Math.sin(u * Math.PI) * g.h * 0.1; r = mix(15, 13, u); }
  else if (goal) { const d = calm ? 0 : span(after, 220, 620); bx = target[0]; by = mix(target[1], gy - 12, easeIn(d)); r = 13; rot = HIT / 90 + (d ? d * 2 : 0); }
  else { const out = (e.spot % 3) - 1 || (e.dive % 3) - 1 || 1, u = calm ? 1 : clamp01(after / 700); bx = target[0] + out * u * W * 0.16; by = target[1] + (-46 * u + 190 * u * u) * (g.h / 200); by = Math.min(by, H - 16); r = mix(13, 17, u); }
  if (goal) { ballTrail(c, p0, target, g, fk, t, calm); ball(c, bx, by, r, rot); keeper(); } else { keeper(); ballTrail(c, p0, target, g, fk, t, calm); ball(c, bx, by, r, rot); }
  if (after >= 0 && after < 260 && !calm) { c.strokeStyle = e.saved ? '#fff' : C.you; c.globalAlpha = 1 - after / 260; c.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3, q = 20 + after * 0.13; c.beginPath(); c.moveTo(target[0] + Math.cos(a) * q, target[1] + Math.sin(a) * q); c.lineTo(target[0] + Math.cos(a) * (q + 15), target[1] + Math.sin(a) * (q + 15)); c.stroke(); } c.globalAlpha = 1; }
  // the taker: two hops up to the ball, then the swing
  const room = H - g.y - g.h, th = Math.max(74, Math.min(room * 1.05, 150)), run = ease(span(t, 220, KICK)), kick = t < KICK - 90 ? 0 : t < KICK + 60 ? span(t, KICK - 90, KICK) : 1 - span(t, KICK + 60, KICK + 380);
  fig(c, mix(W * 0.22, W * 0.41, run), Math.min(H + 6, p0[1] + th * 0.36) - (calm || run >= 1 ? 0 : Math.abs(Math.sin(run * Math.PI * 2)) * 9), th, { side: mine ? 'you' : 'rival', n: taker.n, look: taker.look, kick, tilt: kick * -0.12, arms: goal && after > 300 ? [2.6, 2.6] : [0.5 + kick * 0.5, 0.5 + kick * 0.4], alpha: 1 });
  if (e.saved && !mine && !calm && after > 200) tape(c, W, H, after - 200, { n: 40, seed: 14 });
}
function ballTrail(c, p0, p1, g, k, t, calm) { if (calm || k <= 0 || t > HIT + 260) return; c.save(); c.globalAlpha = t > HIT ? 1 - (t - HIT) / 260 : 1; c.lineCap = 'round'; const n = 12, u0 = Math.max(0, k - 0.5); for (let i = 0; i < n; i++) { const a = mix(u0, k, i / n), b = mix(u0, k, (i + 1) / n), q = (v) => { const u = 1 - (1 - v) ** 1.5; return [mix(p0[0], p1[0], u), mix(p0[1], p1[1], u) - Math.sin(u * Math.PI) * g.h * 0.1]; }; c.strokeStyle = `rgba(255,255,255,${0.6 * i / n})`; c.lineWidth = 3 + 11 * i / n; c.beginPath(); c.moveTo(...q(a)); c.lineTo(...q(b)); c.stroke(); } c.restore(); }

/* ---------------------------------------------------------------- choosing */
/** The shootout so far: one mark a kick, the last five rounds. */
function marks(view) {
  const from = Math.max(0, view.round - 4), rounds = Math.max(5, view.config.kicks);
  const row = (seat) => Array.from({ length: rounds }, (_, i) => { const k = view.history.find((h) => h.kicker === seat && h.round === from + i); return `<i class="${k ? (k.saved ? 'no' : 'yes') : ''}">${k ? (k.saved ? '×' : '') : ''}</i>`; }).join('');
  return `<div class="marks"><span aria-label="Your kicks">${row(view.seat)}</span><span aria-label="Rival's kicks">${row(view.rival)}</span></div>`;
}
/** fill(i) returns { cls, tag, star } for a spot. */
function goalGrid(map, reach, keeperSide, fill = () => ({})) {
  return ALL.map((i) => { const f = fill(i); return `<button class="spot ${f.cls || ''} ${f.star ? 'star' : ''}" data-opt data-spot="${i}" aria-label="${SPOT[i]}, shot ${map[i]}, reach ${reach[i]}"><b>${map[i]}</b>${pip(keeperSide, reach[i], 'reach')}${f.star ? '<em>★</em>' : ''}${f.tag ? `<small>${f.tag}</small>` : ''}</button>`; }).join('');
}
/** Says what the two numbers in every spot are, in their own look. */
const legend = (name, shot, keeperSide, reach) => `<span><b>${shot}</b>${name}’s shot</span><span>${pip(keeperSide, reach, 'key')}${keeperSide === 'you' ? 'your reach' : 'their keeper’s reach'}</span>`;
const BESIDE = 'Next to the ball, reach must beat shot to save.';
const mini = (recent) => `<div class="mini">${ALL.map((i) => { const at = recent.indexOf(i); return `<i class="${at < 0 ? '' : 'hit'}">${at < 0 ? '' : at + 1}</i>`; }).join('')}</div>`;

function practice(ctx) {
  const v = ctx.view; let taker = 0, spot = null;
  const pic = ctx.scene((c, W, H) => choosing(true, man(true, taker))(c, W, H));
  const wrap = el('<div class="goalwrap"><div class="goalgrid"></div></div>'), grid = wrap.firstElementChild, ask = el('<div class="ask"></div>'), keys = el('<div class="keys"></div>');
  const row = el(`<div class="takers">${v.takers.map((_, i) => `<button class="taker" data-opt data-t="${i}"><canvas></canvas>${man(true, i).last}</button>`).join('')}</div>`);
  const paint = () => {
    keys.innerHTML = legend(man(true, taker).last, v.takers[taker][0], 'rival', v.reach[0]);
    grid.innerHTML = goalGrid(v.takers[taker], v.reach, 'rival', (i) => (i === spot ? { cls: 'on', tag: 'Practised', star: 1 } : {}));
    row.querySelectorAll('.taker').forEach((b, i) => { b.classList.toggle('on', i === taker); b.setAttribute('aria-pressed', i === taker); });
    if (spot === null) { ask.innerHTML = `${BESIDE} Practise a spot: only an exact dive saves it.`; return; }
    const n = ctx.engine.preview(v, { taker, spot }).normally.length;
    ask.innerHTML = n > 1 ? `${SPOT[spot]}: ${n} of 6 dives stop it. Practised, only 1 does, and the rival won’t know.` : `${SPOT[spot]}: only 1 of 6 dives stops it already. Practice adds nothing here.`;
  };
  const send = () => { paint(); if (spot !== null) ctx.select({ taker, spot }, `${man(true, taker).last} practises ${low(SPOT[spot])}`); };
  grid.onclick = (e) => { const b = e.target.closest('[data-spot]'); if (b) { spot = +b.dataset.spot; send(); } };
  row.onclick = (e) => { const b = e.target.closest('[data-t]'); if (b) { taker = +b.dataset.t; pic.paint(); send(); } };
  ctx.stage.append(wrap); ctx.dock.append(keys, ask, row); paint();
  row.querySelectorAll('canvas').forEach((cv, i) => still(cv, (c, W, H) => portrait(c, W, H, { side: 'you', look: man(true, i).look, n: man(true, i).n })));
}

function kick(ctx) {
  const v = ctx.view, shooting = v.role === 'kick', who = man(shooting, v.taker), map = v.takers[v.taker], secret = shooting && v.mySecret?.taker === v.taker ? v.mySecret.spot : -1; let on = null;
  ctx.scene(choosing(shooting, who));
  const wrap = el('<div class="goalwrap"><div class="goalgrid"></div></div>'), grid = wrap.firstElementChild, ask = el('<div class="ask"></div>');
  const paint = () => {
    const p = on === null ? null : ctx.engine.preview(v, on);
    grid.innerHTML = goalGrid(map, v.reach, shooting ? 'rival' : 'you', (i) => {
      const star = i === secret; if (!p) return star ? { star, tag: 'Practised' } : {};
      if (shooting) return i === on ? { cls: 'on', tag: 'Your shot', star } : p.dives.includes(i) ? { cls: 'saves', tag: 'Dive saves', star } : { cls: 'clear', tag: 'Dive here: goal', star };
      return i === on ? { cls: 'on', tag: 'Your dive' } : p.shots.includes(i) ? { cls: 'saves k', tag: 'You save' } : { tag: 'Goal' };
    });
    ask.textContent = !p ? BESIDE
      : shooting ? (p.practised ? `${SPOT[on]}: practised. Only an exact dive stops it.` : `${SPOT[on]}: ${p.dives.length} of 6 dives ${p.dives.length === 1 ? 'stops' : 'stop'} it.`)
        : `${SPOT[on]}: you stop ${p.shots.length} of 6 shots.`;
  };
  grid.onclick = (e) => { const b = e.target.closest('[data-spot]'); if (!b) return; on = +b.dataset.spot; paint(); ctx.select(on, `${shooting ? 'Shoot' : 'Dive'} ${low(SPOT[on])}`); };
  const recent = v.recent, what = shooting ? 'dives' : 'shots';
  const duo = el(`<div class="duo"><div class="sticker"><canvas></canvas><div><b>${who.first}<br>${who.last}</b><span>${shooting ? (secret >= 0 ? 'He has your practised spot' : `${man(true, v.mySecret.taker).last} has your practised spot`) : 'One of their takers has a practised spot'}</span></div></div><div class="habit"><p>Rival so far: ${what}<br>${recent.length ? '1 is the latest' : 'nothing yet'}</p>${mini(recent)}</div></div>`);
  ctx.stage.append(el(marks(v)), wrap); ctx.dock.append(el(`<div class="keys">${legend(who.last, map[0], shooting ? 'rival' : 'you', v.reach[0])}</div>`), ask, duo); paint();
  still(duo.querySelector('canvas'), (c, W, H) => portrait(c, W, H, { side: shooting ? 'you' : 'rival', look: who.look, n: who.n }));
}

/* ---------------------------------------------------------------- the reveal, in the reader's words */
export function words(e, mine) {
  const spot = low(SPOT[e.spot]), dive = low(SPOT[e.dive]), short = e.reach === e.rating ? `Reach ${e.reach} only equals ${mine ? 'your' : 'his'} ${e.rating}. Goal.` : null;
  switch (e.reason) {
    case 'exact': return mine ? ['Saved!', 'Same spot. He read you.'] : ['What a save!', 'Same spot. You read him.'];
    case 'reach': return mine ? ['Saved!', `Reach ${e.reach} beats your ${e.rating}.`] : ['Got there!', `Your reach ${e.reach} beats his ${e.rating}.`];
    case 'practised': return mine ? ['Practised!', 'Goal. You worked on that spot. He was short.'] : ['Practised!', 'Goal. He had worked on that spot.'];
    case 'beats_reach': return mine ? ['Goal!', short ?? `Fingertips. Reach ${e.reach}, your ${e.rating}.`] : ['Goal', short ?? `Fingertips. Your reach ${e.reach}, his ${e.rating}.`];
    default: return mine ? ['Goal!', `He went ${dive}. Nowhere near it.`] : ['Goal', `He went ${spot}. You were nowhere near it.`];
  }
}
function reveal(ctx) {
  const e = ctx.event('kick'); if (!e) return null;
  const mine = e.kicker === ctx.me, taker = man(mine, e.taker), [shout, why] = words(e, mine), goal = !e.saved;
  return {
    calls: mine ? [{ label: 'You shot', value: SPOT[e.spot] }, { label: 'They dived', value: SPOT[e.dive] }] : [{ label: 'You dived', value: SPOT[e.dive] }, { label: 'They shot', value: SPOT[e.spot] }],
    draw: (c, W, H, t) => drawKick(c, W, H, t, { e, mine, taker, calm: ctx.calm }), hit: HIT, hold: 620, big: true, good: goal === mine, shout, why, size: shout.length > 9 ? 56 : 76,
    at: [[220, 'rise'], [KICK, 'kick'], [HIT, goal ? 'net' : 'glove']],
    goals: goal ? [{ mine, score: ctx.event('goal').score, man: taker, how: e.reason === 'practised' ? `${low(SPOT[e.spot])}. Practised!` : low(SPOT[e.spot]) }] : [],
  };
}

function cards(events, ctx) {
  const out = [], v = ctx.view, s = `<b>You ${v.score[ctx.me]}, Rival ${v.score[ctx.them]}</b>`, first = (seat) => (seat === ctx.me ? 'You shoot first.' : 'They shoot first.');
  for (const e of events) {
    if (e.type === 'practice_done') out.push({ title: 'Penalties', lines: [`<b>${first(v.kicker)}</b>`, 'Five kicks each. The first kicker swaps every round.'], ms: 2200, cue: 'whistle' });
    if (e.type === 'extra_time') out.push({ title: 'Sudden death', lines: [s, 'One kick each. Score when they miss and you win.', first(e.first)], ms: 3000, cue: 'half' });
  }
  return out;
}

function result(ctx) {
  const v = ctx.view, r = v.result, won = r.winner === ctx.me, [mineS, theirS] = [r.secrets[ctx.me], r.secrets[ctx.them]], a = r.exactSaves[ctx.me], b = r.exactSaves[ctx.them];
  const kept = v.history.filter((h) => h.kicker !== ctx.me), reach = kept.filter((h) => h.saved).length;
  const how = { goals: won ? 'more penalties scored after five each.' : 'fewer penalties scored after five each.', early: won ? 'they could not catch you.' : 'you could not catch them.', sudden_death: `sudden death, round ${v.history.at(-1).round - v.config.kicks + 1}.`, saves: `Level after sudden death. ${won ? 'You' : 'They'} made more exact saves: ${Math.max(a, b)} to ${Math.min(a, b)}.`, draw: `Level after sudden death, and ${a} exact saves each.` }[r.how];
  return [[r.winner === null ? 'Draw:' : won ? 'Won by:' : 'Lost by:', how], ['Your read:', kept.length ? `you saved ${reach} of ${kept.length}, ${a} exact.` : 'they never took a kick.'], ['Practised spots:', `yours ${man(true, mineS.taker).last}, ${low(SPOT[mineS.spot])}. Theirs ${man(false, theirS.taker).last}, ${low(SPOT[theirS.spot])}.`]];
}

export default {
  firstTurnClockFactor: 2,
  reveal_ms: { routine: 2600, big: 3200 },
  how: ['Five penalties each. Shooting, pick a spot. In goal, pick where to dive.', 'The exact spot is always saved. A dive next to the ball saves it only if the keeper’s reach beats the taker’s rating there.', 'First, secretly give one taker a practised spot. Only an exact dive stops that one.'],
  turn(v) {
    if (v.phase === 'practice') return { role: 'Practice', where: `Taker 5, ${man(true, 4).last}, may not get a kick`, prompt: 'Pick a man and a spot' };
    const shoot = v.role === 'kick';
    return { role: shoot ? 'Shoot' : 'In goal', def: !shoot, prompt: 'Pick a spot', where: v.sudden ? `Sudden death, round ${v.round - v.config.kicks + 1}` : `Kick ${v.round + 1} of ${v.config.kicks}` };
  },
  pick: (ctx) => (ctx.view.phase === 'practice' ? practice(ctx) : kick(ctx)),
  reveal, cards, result,
};
