/* THE GAFFER. Draft, formation, then six spells: one style and one change each.
   Every number shown is asked of engine/manager.js (preview, applyChange, events). None is worked out here. */
import * as engine from '../../engine/manager.js';
import { YOURS, THEIRS } from '../cast.js';
import { el, scene, pip, bars, option, sofar, cap } from '../ui.js';
import { dimScene } from '../show.js';
import { C, fig, ball, crowd, layer, pitchView, flatPitch, goalFrame, portrait, ease, mix, span, clamp01 } from '../art.js';

const { STYLES, STYLE_NAMES, FORMATIONS } = engine;
const SHORT = { press: 'Press', keep: 'Keep', break: 'Break' };
const POS = ['Defence', 'Midfield', 'Forward'], POS3 = ['Def', 'Mid', 'Fwd'];
/** Looks and timing only. Rules numbers are in engine/manager.js. */
export const ui = { legs: { blocks: 5, per: 3, low: 2 }, hit: 1500, hitTense: 2500, tense: 82, near: 90, hold: 1100, creep: 1150 };

const shapeName = (i) => FORMATIONS[i].split(' ').pop();
const legsLeft = (tired) => Math.max(0, ui.legs.blocks - Math.floor(tired / ui.legs.per));
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');


/* ---------------------------------------------------------------- who is who */
/** The three men on offer to one side in a round. Nobody already signed is offered again, so every name is used once. */
function offered(mine, picks, round) {
  const used = signedMen(mine, picks.slice(0, round)).map((m) => m.n), pool = (mine ? YOURS : THEIRS).filter((m) => !used.includes(m.n));
  return [0, 1, 2].map((i) => pool[(i + round * 2) % pool.length]);
}
function signedMen(mine, picks) { return picks.map((p, r) => offered(mine, picks, r)[Number(p.id.split('-')[1])]); }
/** card id -> man, for one side */
function menOf(view, seat) { const picks = view.squads ? view.squads[seat] : view.myPicks, men = signedMen(seat === view.seat, picks); return (p) => men[picks.findIndex((x) => x.id === p.id)] ?? men[0]; }

/* ---------------------------------------------------------------- pressure bars */
function pressure(strip, max, [a, b], word = 'pressure') {
  strip.replaceChildren(el(`<div class="pressure"><div class="pbar you"><span>Your ${word}</span><span><b></b><small></small></span></div><div class="pbar rival"><span><b></b><small></small></span><span>Their ${word}</span></div></div>`));
  const box = [...strip.querySelectorAll('.pbar')];
  const set = (i, value, extra = '', cls = '') => {
    const e = box[i], shown = Math.floor(value); e.style.setProperty('--p', `${Math.min(100, value / max * 100)}%`);
    const n = e.querySelector('b'), s = e.querySelector('small'); if (n.textContent !== String(shown)) n.textContent = shown; if (s.textContent !== extra) s.textContent = extra;
    for (const c of ['hot', 'full']) e.classList.toggle(c, c === cls);
  };
  set(0, a, `/${max}`); set(1, b, `/${max}`); return set;
}

/* ---------------------------------------------------------------- the three contests on the pitch */
const legs = (tired, after) => { const now = legsLeft(tired), then = after == null ? now : legsLeft(after); return `<div class="legs ${now <= ui.legs.low ? 'tired' : ''}" aria-label="Legs ${now} of ${ui.legs.blocks}">${Array.from({ length: ui.legs.blocks }, (_, i) => `<i class="${i < then ? 'f' : i < now ? 'going' : ''}"></i>`).join('')}</div>`; };
function unit(p, right, { style = null, after = null, fresh = false } = {}) {
  const likes = style && p.fav === style;
  return `<div class="unit ${right ? 'r' : ''} ${fresh ? 'fresh' : ''}"><span class="num">${pip(right ? 'rival' : 'you', engine.strength(p))}${after == null ? '' : `<small>then ${p.rating - after}</small>`}</span><div><p>${fresh ? 'Fresh legs' : POS[p.pos]}<em class="${likes ? 'yes' : ''}">likes ${SHORT[p.fav]}</em></p>${legs(p.tired, after)}</div></div>`;
}
/** My forward against their defence, midfield, then my defence against their forward. after: my tiredness when the spell is over. */
function contests(me, them, { style = null, after = null, sub = null } = {}) {
  return [2, 1, 0].map((i) => {
    const a = me.line[i], b = them.line[2 - i], d = engine.strength(a) - engine.strength(b);
    return `<div class="line">${unit(a, false, { style, after: after && after[i], fresh: sub?.on.pos === i })}<div class="edge ${d > 0 ? 'you' : d < 0 ? 'rival' : ''}">${d ? `${d > 0 ? 'You' : 'Rival'}<br>+${Math.abs(d)}` : 'Level'}</div>${unit(b, true)}</div>`;
  }).join('');
}
/** The six men, eye to eye across the halfway line. Heavy legs show in how they stand. */
function drawLines(c, W, H, me, them, manA, manB, top = 0, foot = 0) {
  layer(c, 'gaffer-board', W, H, (x) => { flatPitch(x, W, H, { across: 1 }); x.strokeStyle = C.chalk; x.lineWidth = 2.5; x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.stroke(); });
  const s = (H - top - foot) / 3, h = Math.min(s * 0.86, 64 + (W - 360) * 0.5), off = 28 + h * 0.25;
  c.strokeStyle = '#ffffff66'; c.lineWidth = 2; for (const k of [1, 2]) { c.beginPath(); c.moveTo(0, top + s * k); c.lineTo(W, top + s * k); c.stroke(); }
  [2, 1, 0].forEach((i, row) => {
    const y = top + s * row + s / 2 + h * 0.46;
    for (const [side, p, m, dir] of [['you', me.line[i], manA, -1], ['rival', them.line[2 - i], manB, 1]]) {
      const who = m(p), tired = legsLeft(p.tired) <= ui.legs.low;
      fig(c, W / 2 + dir * off, y, h, { side, n: who.n, look: who.look, face: 1, sad: tired, tilt: tired ? -dir * 0.16 : 0, arms: tired ? [0.05, 0.05] : [0.35, 0.35], bend: tired ? 0.02 : 0.3 });
    }
  });
}

/* ---------------------------------------------------------------- the draft */
const slot = (label, p) => `<div class="slot ${p ? 'got' : ''}"><small>${label}</small>${p ? `<b>${p.rating}</b><em>${SHORT[p.fav]}</em>` : '<b>?</b>'}</div>`;
const squad = (picks, whose = 'you') => `<div class="squad ${whose}">${[0, 1, 2, 3, 4].map((i) => slot(i < 3 ? POS3[i] : picks[i] ? `Sub ${POS3[picks[i].pos].toLowerCase()}` : 'Sub', picks[i])).join('')}</div>`;

function draft(ctx) {
  const v = ctx.view, c = v.config, men = offered(true, v.myPicks, v.round), bench = v.round >= 3;
  ctx.scene(dimScene);
  const say = bench ? 'For the bench. He comes on fresh when legs go.' : v.round ? 'The rival picks in secret from the same three.' : 'Fresh men add extra in the style they like.';
  const box = el(`<div class="picker"><div class="ask">${say}</div><div class="picks">${v.board.map((p, i) => `<button class="pick" data-opt data-i="${i}" aria-label="${men[i].name}, ${engine.POSITIONS[p.pos]}, ${p.rating}, ${p.stamina} stamina, likes ${SHORT[p.fav]}"><span class="shout n">${p.rating}</span><i class="art"></i><b>${bench ? engine.POSITIONS[p.pos] : men[i].last}</b><span>${p.stamina === 'medium' ? 'Mid' : cap(p.stamina)} stamina<br>−${c.tire[p.stamina]} every spell</span><span class="fav">Likes ${SHORT[p.fav]}</span></button>`).join('')}</div></div>`);
  ctx.stage.append(box);
  box.querySelectorAll('.art').forEach((a, i) => scene(a, (x, W, H) => portrait(x, W, H, { side: 'you', full: 1, look: men[i].look, n: men[i].n })));
  box.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i; box.querySelectorAll('.pick').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); ctx.select(i, `Sign ${men[i].name}`); };
  ctx.dock.append(el(`<div class="teams"><p>Your side so far</p>${squad(v.myPicks)}<p class="them">Rival’s side: shown after the draft</p></div>`));
}

/* ---------------------------------------------------------------- formation */
const DOTS = [[5, 4, 1], [4, 4, 2], [3, 4, 3]];
const EFFECT = ['Fewer goals, both ends', 'Balanced', 'More goals, both ends'];
function drawShape(c, W, H, k) {
  flatPitch(c, W, H); c.beginPath(); c.arc(W / 2, 0, W * 0.18, 0, Math.PI); c.stroke(); c.beginPath(); c.arc(W / 2, H, W * 0.18, Math.PI, 0); c.stroke();
  const r = Math.min(8, W / 14); DOTS[k].forEach((n, row) => { for (let i = 0; i < n; i++) { const x = W * (i + 0.5) / n, y = H * [0.8, 0.52, 0.22][row]; c.fillStyle = C.you; c.strokeStyle = C.ink; c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); } });
}
function formation(ctx) {
  const v = ctx.view; ctx.scene(dimScene);
  const box = el(`<div class="picker"><div class="ask">How do you start? You can change it later.</div><div class="picks">${[2, 1, 0].map((k) => { const g = ctx.engine.preview(v, k).bothGainPerSpell; return `<button class="shape" data-opt data-k="${k}"><b>${shapeName(k)}</b><i class="art"></i><span>${EFFECT[k]}</span><span class="fav">${g ? `Both bars ${signed(g)}<br>every spell` : 'No change<br>to the bars'}</span></button>`; }).join('')}</div></div>`);
  ctx.stage.append(box); box.querySelectorAll('.art').forEach((a) => scene(a, (c, W, H) => drawShape(c, W, H, +a.parentNode.dataset.k)));
  const choose = (k) => { box.querySelectorAll('.shape').forEach((b) => { b.classList.toggle('on', +b.dataset.k === k); b.setAttribute('aria-pressed', +b.dataset.k === k); }); ctx.select(k, `Start ${shapeName(k)}`); };
  box.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) choose(+b.dataset.k); };
  ctx.dock.append(el(`<div class="teams"><p>Your side</p>${squad(v.squads[v.seat])}<p>Rival’s side</p>${squad(v.squads[v.rival], 'rival')}</div>`)); choose(v.default);
}

/* ---------------------------------------------------------------- a spell */
const goals = (n, bar) => (n > 1 ? `${n} goals` : n ? 'Goal' : bar);
const tint = (r) => (r.myGoals > r.theirGoals ? 'best' : r.myGoals < r.theirGoals ? 'worst' : r.myGoals ? '' : r.myGain > r.theirGain ? 'up' : r.myGain < r.theirGain ? 'down' : '');

/** One box of the table. Two goals for a side need more room than a number, so that box sizes itself (.two). */
const cell = (r) => { const n = [r.myGoals, r.theirGoals], t = [goals(n[0], r.myBar), goals(n[1], r.theirBar)]; return Math.max(...n) > 1 ? `<span class="bars two ${Math.min(...n) > 1 ? 'both' : ''} ${tint(r)}">${t.map((x, i) => pip(i ? 'rival' : 'you', x, n[i] ? 'goal' : '')).join('')}</span>` : bars(tint(r), ...t); };

function spell(ctx) {
  const v = ctx.view, me = v.sides[v.seat], them = v.sides[v.rival], manA = menOf(v, v.seat), manB = menOf(v, v.rival), can = new Set(v.legal.map((c) => c.change)); let style = null, change = 'none', shown = me;
  pressure(ctx.strip, v.config.bar, [me.bar, them.bar]);
  const pic = ctx.scene((c, W, H) => drawLines(c, W, H, shown, them, manA, manB, 0, 22));
  const spare = them.bench.filter(Boolean), lines = el('<div class="lines"></div>');
  ctx.stage.append(lines, el(`<div class="theirside"><b>Rival plays ${shapeName(them.shape)}</b><span>${spare.length ? `On their bench: ${spare.map((p) => `${POS3[p.pos]} ${p.rating}`).join(', ')}` : 'Their bench is empty'}</span></div>`));
  const table = el('<div class="matrix gaffer"></div>'), tiles = el('<div class="changes"></div>');
  const tile = (id, big, small) => `<button class="change" data-opt data-change="${id}" ${can.has(id) ? '' : 'disabled'}><b>${big}</b>${small}</button>`;
  const shapeTile = (id, to, words) => (can.has(id) ? tile(id, shapeName(to), words) : tile(id, shapeName(me.shape), 'On now'));
  const subTile = (i) => { const p = me.bench[i]; if (!p) return tile(`sub${i}`, '–', 'Sub used'); const { adds } = ctx.engine.preview(v, { style: 'keep', change: `sub${i}` }).sub; return tile(`sub${i}`, `<span class="${adds >= 0 ? 'in' : 'out'}">${signed(adds)}</span>`, `${POS3[p.pos]} ${p.rating}<br>likes ${SHORT[p.fav]}`); };
  tiles.innerHTML = tile('none', 'Same', `Stay<br>${shapeName(me.shape)}`) + shapeTile('up', me.shape + 1, 'More<br>goals') + shapeTile('down', me.shape - 1, 'Fewer<br>goals') + subTile(0) + subTile(1);

  const paint = () => {
    const P = STYLES.map((s) => ctx.engine.preview(v, { style: s, change })), sub = P[0].sub, pick = { style: style ?? v.default.style, change };
    shown = ctx.engine.applyChange(me, pick); pic.paint();
    lines.innerHTML = contests(shown, them, { style, sub, after: style && P[STYLES.indexOf(style)].tiredAfter });
    table.innerHTML = `<div class="theirs"><p class="corner">If they</p>${STYLES.map((s) => `<p>${SHORT[s]}</p>`).join('')}</div>${STYLES.map((s, i) => option(SHORT[s], `<span>beats ${SHORT[STYLES.find((o) => ctx.engine.beats(s, o))]}</span><span class="men ${P[i].menBonus ? 'yes' : ''}">incl. men +${P[i].menBonus}</span>`, P[i].against.map((r) => cell(r)), { on: s === style, attr: `data-style="${s}" aria-pressed="${s === style}" aria-label="${STYLE_NAMES[s]}. Includes ${P[i].menBonus} from your men. ${P[i].against.map((r) => `If they ${SHORT[r.rival]}: you ${goals(r.myGoals, r.myBar)}, they ${goals(r.theirGoals, r.theirBar)}`).join('. ')}"` })).join('')}`;
    tiles.querySelectorAll('.change').forEach((b) => { b.classList.toggle('on', b.dataset.change === change); b.setAttribute('aria-pressed', b.dataset.change === change); });
  };
  const what = () => { if (change === 'none') return 'no change'; if (change === 'up' || change === 'down') return `go ${shapeName(shown.shape)}`; return `${manA(me.bench[+change[3]]).last} on`; };
  const send = () => {
    paint(); if (style) return ctx.select({ style, change }, `${SHORT[style]}, ${what()}`);
    // A change without a style: kept if the clock runs out, but Lock waits for a style.
    ctx.select({ style: v.default.style, change }, 'Now pick a style', { ready: false });
  };
  table.onclick = (e) => { const b = e.target.closest('[data-style]'); if (b) { style = b.dataset.style; send(); } };
  tiles.onclick = (e) => { const b = e.target.closest('[data-change]'); if (b && !b.disabled) { change = b.dataset.change; send(); } };
  ctx.dock.append(el('<div class="note">After this spell: <i class="k you">your bar</i> <i class="k rival">their bar</i> if they change nothing</div>'), table, el(sofar(v.recent.map((s) => SHORT[s]))), tiles); paint();
}

/* ---------------------------------------------------------------- the reveal: a passage of play */
const kf = (path, k) => { let i = 0; while (i < path.length - 2 && k > path[i + 1][0]) i++; const a = path[i], b = path[Math.min(i + 1, path.length - 1)], u = b[0] === a[0] ? 1 : clamp01((k - a[0]) / (b[0] - a[0])), e = u * u * (3 - 2 * u); return [mix(a[1], b[1], e), mix(a[2], b[2], e)]; };
/** Paths [when 0-1, across -1..1, up the pitch 0-1]. a: the side on top (its forward last), d: the other side. The shot leaves at SHOT. */
const SHOT = 0.8, PLAYS = {
  press: { a: [[[0, -0.75, 0.22], [0.4, -0.17, 0.52], [0.78, -0.5, 0.68]], [[0, 0.75, 0.22], [0.4, 0.2, 0.53], [0.78, 0.5, 0.7]], [[0, 0, 0.14], [0.42, 0, 0.42], [SHOT, 0.02, 0.74]]], d: [[[0, 0, 0.58], [1, 0, 0.56]], [[0, -0.45, 0.76], [1, -0.3, 0.8]], [[0, 0.45, 0.76], [1, 0.35, 0.82]]], ball: [[0, 0.07, 0.56], [0.42, 0.07, 0.53], [0.52, 0.06, 0.48], [SHOT, 0.08, 0.76]], falls: 0 },
  keep: { a: [[[0, -0.6, 0.36], [1, -0.5, 0.6]], [[0, 0.6, 0.36], [1, 0.52, 0.62]], [[0, 0, 0.5], [SHOT, 0.02, 0.74]]], d: [[[0, -0.28, 0.6], [0.25, 0.2, 0.58], [0.5, -0.4, 0.62], [0.7, 0.35, 0.66], [1, 0.3, 0.68]], [[0, -0.1, 0.72], [0.4, 0.12, 0.74], [0.75, 0.35, 0.8], [1, 0.32, 0.8]], [[0, 0.35, 0.74], [0.45, 0, 0.8], [1, -0.3, 0.84]]], ball: [[0, -0.55, 0.36], [0.17, 0.55, 0.38], [0.34, 0.05, 0.57], [0.5, -0.5, 0.5], [0.66, 0.5, 0.56], [SHOT, 0.08, 0.76]] },
  break: { a: [[[0, 0.1, 0.03], [1, 0.1, 0.3]], [[0, 0.7, 0.1], [1, 0.62, 0.6]], [[0, -0.6, 0.12], [0.4, -0.5, 0.42], [SHOT, 0.02, 0.76]]], d: [[[0, -0.3, 0.4], [0.35, -0.3, 0.42], [1, -0.3, 0.68]], [[0, 0.25, 0.42], [0.35, 0.2, 0.44], [1, 0.3, 0.7]], [[0, 0.05, 0.52], [0.35, 0, 0.52], [1, -0.12, 0.72]]], ball: [[0, 0.16, 0.04], [0.38, -0.44, 0.46], [SHOT, 0.08, 0.78]], lob: 0.38 },
};
const views = new Map();
function pitch(c, W, H) {
  const key = `${W}|${H}`, make = (x) => { const P = pitchView(x, W, H, { hz: Math.max(150, H * 0.36), crowdTop: 60 }); views.set(key, P); };
  layer(c, 'gaffer-play', W, H, make); return views.get(key);
}
/** on: { side, style, men [3], foes [3], end: 'goal' | 'post' | 'held' } */
function drawPlay(c, W, H, t, on, hit, calm) {
  const P = pitch(c, W, H), k = calm && t >= hit ? 1 : span(t, 250, hit), after = t - hit, play = PLAYS[on.style], other = on.side === 'you' ? 'rival' : 'you', size = H / 330 * 96;
  const l = P(-0.17, 1), r = P(0.17, 1), gh = 46, gw = r[0] - l[0], horizon = l[1] - 15;
  if (!calm) { c.save(); c.beginPath(); c.rect(0, 0, W, horizon); c.clip(); crowd(W, horizon, { top: 60, seed: 3 }).draw(c, t, { jump: on.end === 'goal' && after > 0 ? 1 : k > 0.6 ? 0.25 : 0, side: on.side }); c.restore(); }
  const spot = [l[0] + gw * (on.end === 'goal' ? 0.8 : on.end === 'post' ? 1.02 : 0.42), l[1] - gh * 0.6], scored = on.end === 'goal' && after >= 0;
  goalFrame(c, l[0], l[1] - gh, gw, gh, 4, { bulge: scored ? [...spot, 34] : 0 });
  const things = [], put = (u, v, o, h = 1) => things.push([v, () => { const [x, y, z] = P(u, v); fig(c, x, y, size * z * h, o); }]);
  const dive = span(k, 0.86, 1);
  things.push([1.01, () => fig(c, mix(W / 2, on.end === 'held' ? spot[0] : spot[0] - gw * 0.3, ease(dive)), l[1] + 3, gh * 1.05, { side: other, keeper: 1, face: 1, n: 1, look: 2, tilt: (on.end === 'held' ? -0.2 : 0.75) * ease(dive), arms: dive > 0 ? [2.6, 2.6] : [0.9, 0.9], sad: scored })]);
  play.d.forEach((path, i) => { const [u, v] = kf(path, k), down = play.falls === i ? ease(span(k, 0.42, 0.56)) : scored ? 0.12 : 0, m = on.foes[i]; put(u, v, { side: other, n: m.n, look: m.look, face: 1, tilt: down * 1.1, arms: [0.6, 0.6], sad: k > 0.95 && on.end === 'goal' }); });
  play.a.forEach((path, i) => { const [u, v] = kf(path, k), m = on.men[i], shooter = i === 2, kick = shooter ? (k < SHOT ? span(k, SHOT - 0.07, SHOT) : 1 - span(k, SHOT + 0.04, SHOT + 0.16)) : 0; put(u, v, { side: on.side, n: m.n, look: m.look, kick, tilt: k > 0 && k < SHOT ? Math.sin(t / 90 + i * 2) * 0.05 : 0, arms: scored ? [2.6, 2.6] : [0.5, 0.5] }); });
  // the ball: along the grass, then the shot
  const [bu, bv] = kf(play.ball, Math.min(k, SHOT)), [bx, by, bz] = P(bu, bv); let x = bx + 6 * bz, y = by - 4, rad = 10 * bz;
  if (play.lob && k < play.lob) y -= Math.sin(k / play.lob * Math.PI) * H * 0.13;
  if (k > SHOT) { const u = span(k, SHOT, 1); x = mix(x, spot[0], u); y = mix(y, spot[1], u) - Math.sin(u * Math.PI) * 10; rad = mix(rad, 6.5, u); }
  if (after > 0 && on.end === 'post') { const u = calm ? 1 : span(after, 0, 600); x += u * W * 0.2; y += mix(0, l[1] + 16 - spot[1], u * u); }
  if (after > 0 && on.end === 'goal') y = mix(y, l[1] - 5, calm ? 1 : span(after, 150, 500) ** 2);
  things.push([k > SHOT ? (on.end === 'goal' ? 1.02 : 0.9) : bv - 0.01, () => ball(c, x, y, rad, t / 80)]);
  things.sort((a, b) => b[0] - a[0]).forEach(([, f]) => f());
}

/** The value a bar shows at a moment. Both start together; one that gets close creeps the last stretch, whether it makes it or not. */
export function barAt(t, from, gain, max, hit) {
  const end = Math.min(max, from + gain); if (t >= hit) return end; if (t <= 300) return from;
  if (from + gain < ui.tense) return mix(from, end, ease(span(t, 300, hit - 250)));
  const wall = Math.max(from, ui.tense), slow = hit - ui.creep;
  if (t < slow) return mix(from, wall, ease(span(t, 300, slow)));
  return Math.min(end, mix(wall, max, span(t, slow, hit))); // the same speed for a goal and a near miss: nobody knows until it stops
}

const WHY = {
  'press>keep': ['You pressed. They could not keep it.', 'They pressed. You could not keep it.'],
  'keep>break': ['They sat off. You kept the ball.', 'You sat off. They kept the ball.'],
  'break>press': ['They pushed up. You ran in behind.', 'You pushed up. They ran in behind.'],
};
const BOTH = { press: 'Both pressed', keep: 'Both wanted the ball', break: 'Both sat and waited' };

function changeBoard(ctx, e, seat) {
  const mine = seat === ctx.me, ch = e.choices[seat].change, sub = e.subs[seat], who = menOf(ctx.after, seat); if (ch === 'none') return `<div class="swap none">${mine ? 'You' : 'Rival'}: no change</div>`;
  if (!sub) return `<div class="swap"><span>${mine ? 'You go' : 'Rival goes'}</span><b>${shapeName(ctx.after.sides[seat].shape)}</b></div>`;
  return `<div class="swap"><span>${mine ? 'Your' : 'Rival'} sub</span><b class="in">▲${who(sub.on).n}</b><b class="out">▼${who(sub.off).n}</b><small>${who(sub.on).last} on, ${engine.strength(sub.on.tired == null ? { ...sub.on, tired: 0 } : sub.on)} for ${engine.strength(sub.off)}</small></div>`;
}

function revealSpell(ctx) {
  const e = ctx.event('spell'); if (!e) return null;
  const { me, them } = ctx, max = ctx.after.config.bar, raw = [me, them].map((s) => e.barsFrom[s] + e.gains[s]), g = [e.goals[me], e.goals[them]], tense = raw.some((x) => x >= ui.tense), hit = tense ? ui.hitTense : ui.hit;
  // who is on top in the picture: the side that scores, else the side whose style won, else the one that gained more
  const top = !!g[0] !== !!g[1] ? (g[0] ? me : them) : e.styleWinner ?? (e.gains[them] > e.gains[me] ? them : me), foe = 1 - top;
  const crew = (seat) => { const m = menOf(ctx.after, seat), l = ctx.after.sides[seat].line; return l.map(m); };
  const on = { side: top === me ? 'you' : 'rival', style: e.choices[top].style, men: crew(top), foes: crew(foe), end: e.goals[top] ? 'goal' : e.bars[top] >= ui.near ? 'post' : 'held' };
  const set = pressure(ctx.strip, max, [e.barsFrom[me], e.barsFrom[them]], 'bar'), gains = [e.gains[me], e.gains[them]], from = [e.barsFrom[me], e.barsFrom[them]]; let minute = 0;
  const fill = (t) => { for (const i of [0, 1]) { const b = barAt(t, from[i], gains[i], max, hit), done = t >= hit; set(i, b, t < 300 ? '' : ` +${gains[i]}`, done && g[i] ? 'full' : t > 300 && b >= ui.tense && b < max ? 'hot' : ''); } };
  const clock = (t) => { const m = Math.min(e.minute + ctx.after.config.minutes, e.minute + 1 + Math.floor(clamp01((t - 300) / (hit - 300)) * (ctx.after.config.minutes - 1))); if (m !== minute) { minute = m; ctx.setJob({ role: 'Manage', where: e.extra ? `Extra time, ${m} min` : `${m} min` }); } };
  const won = e.styleWinner === null ? null : e.styleWinner === me, near = [0, 1].map((i) => !g[i] && e.bars[i ? them : me] >= ui.near);
  let shout = won === null ? 'Even' : won ? 'On top!' : 'Under it', good = won, size = 60;
  if (near[0] !== near[1]) { [shout, good] = near[0] ? ['So close!', null] : ['Danger!', false]; }
  if (g[0] || g[1]) { shout = g[0] && g[1] ? 'Both bars full!' : 'Bar full!'; good = g[0] && g[1] ? null : !!g[0]; size = g[0] && g[1] ? 44 : 60; }
  const win = e.styleWinner === null ? null : `${e.choices[e.styleWinner].style}>${e.choices[1 - e.styleWinner].style}`;
  const why = win ? WHY[win][won ? 0 : 1] : `${BOTH[e.choices[me].style]}. ${gains[0] === gains[1] ? 'Nothing in it.' : `${gains[0] > gains[1] ? 'You' : 'They'} had the edge.`}`;
  const sum = (i) => `${from[i]} + ${gains[i]} = ${raw[i]}`;
  const why2 = g[0] && g[1] ? `You: ${sum(0)}. They: ${sum(1)}.` : g[0] || g[1] ? `${won === !g[0] ? `${g[0] ? 'Your' : 'Their'} bar still filled. ` : ''}${sum(g[0] ? 0 : 1)}. ${e.bars[g[0] ? me : them]} carries over.` : near[0] && near[1] ? `Bars at ${e.bars[me]} and ${e.bars[them]}. ${max} is a goal.` : near[0] || near[1] ? `${near[0] ? 'Your' : 'Their'} bar stops at ${e.bars[near[0] ? me : them]}. ${max} is a goal.` : '';
  const at = [[250, 'whistle'], [hit, () => { fill(hit); clock(1e6); }]]; if (tense) for (let i = 0; i < 4; i++) at.push([hit - ui.creep + i * 290, 'drum']); at.push([hit - 380, 'rise'], [hit - (hit - 250) * (1 - SHOT), 'kick']); if (on.end === 'goal') at.push([hit, 'net']); if (on.end === 'held') at.push([hit, 'glove']); if (on.end === 'post') at.push([hit, 'tackle']);
  const changed = e.choices.some((c) => c.change !== 'none');
  return {
    calls: [{ label: 'You', value: STYLE_NAMES[e.choices[me].style], size: 20 }, { label: 'Rival', value: STYLE_NAMES[e.choices[them].style], size: 20 }],
    draw: (c, W, H, t) => { fill(t); clock(t); drawPlay(c, W, H, t, on, hit, ctx.calm); },
    hit, hold: ui.hold, shout, size, good, why, why2, big: g[0] + g[1] > 0 || near[0] || near[1], at,
    dock: changed ? el(`<div class="swaps">${changeBoard(ctx, e, me)}${changeBoard(ctx, e, them)}</div>`) : null,
    goals: ctx.eventsOf('goal').map((x) => ({ mine: x.seat === me, score: x.score, man: menOf(ctx.after, x.seat)(ctx.after.sides[x.seat].line[2]), how: `${e.bars[x.seat]} pressure carries over` })),
  };
}

function revealKickOff(ctx) {
  const v = ctx.after, a = v.sides[ctx.me], b = v.sides[ctx.them], open = a.shape + b.shape - 2;
  ctx.stage.append(el(`<div class="lines late">${contests(a, b)}</div>`));
  return { calls: [{ label: 'You', value: shapeName(a.shape) }, { label: 'Rival', value: shapeName(b.shape) }], draw: (c, W, H) => drawLines(c, W, H, a, b, menOf(v, ctx.me), menOf(v, ctx.them), 84, 84), hit: 900, shout: 'Kick-off!', good: null, big: true,
    why: open > 0 ? 'An open match. Both bars fill faster.' : open < 0 ? 'A tight match. Both bars fill slower.' : 'Shapes cancel out. Normal pace for both bars.', why2: 'Your forward meets their defence, and so on.', at: [[900, 'whistle']] };
}
function reveal(ctx) {
  if (ctx.before.phase === 'spell') return revealSpell(ctx);
  if (ctx.before.phase === 'formation') return revealKickOff(ctx);
  if (!ctx.timedOut) return null; // the draft moves on by itself; only a timeout needs words
  const v = ctx.after, p = v.myPicks.at(-1), m = signedMen(true, v.myPicks).at(-1);
  return { shout: 'Signed', why: `${m.name}, ${p.rating}, joined you.`, good: null, hit: 500, draw: dimScene };
}

function cards(events, ctx) {
  const v = ctx.view, out = [], s = `<b>You ${v.score[ctx.me]}, Rival ${v.score[ctx.them]}</b>`; if (!v.sides) return out;
  const a = v.sides[ctx.me], b = v.sides[ctx.them], n = a.bench.filter(Boolean).length, two = `Pressure: you ${a.bar}, they ${b.bar}.`;
  for (const e of events) {
    if (e.type === 'half') out.push({ title: 'Half time', lines: [s, two, n ? `${n} ${n === 1 ? 'sub' : 'subs'} still on your bench.` : 'Your bench is empty.'], cue: 'half' });
    if (e.type === 'extra_time') out.push({ title: 'Extra time', lines: [s, 'One last spell. Still level after it? The fuller bar wins.', two], ms: 3600, cue: 'half' });
  }
  return out;
}

function result(ctx) {
  const v = ctx.view, r = v.result, won = r.winner === ctx.me, all = v.history, beat = all.filter((h) => engine.beats(h.choices[ctx.me].style, h.choices[ctx.them].style)).length, lost = all.filter((h) => engine.beats(h.choices[ctx.them].style, h.choices[ctx.me].style)).length;
  const [x, y] = r.bars ? [r.bars[ctx.me], r.bars[ctx.them]] : [];
  const how = { goals: `${won ? 'more' : 'fewer'} goals after 90 minutes.`, extra_time: 'the last spell, in extra time.', bar: `Level after extra time. ${won ? 'Your' : 'Their'} bar was fuller: ${Math.max(x, y)} to ${Math.min(x, y)}.`, draw: `level after extra time, and both bars at ${x}.` }[r.how];
  return [[r.winner === null ? 'Draw:' : won ? 'Won by:' : 'Lost by:', how], ['Your read:', `your style beat theirs in ${beat} of ${all.length} spells. Theirs beat yours in ${lost}.`]];
}

export default {
  firstTurnClockFactor: 2, reveal_ms: { routine: 2600, big: 3200 },
  how: ['Draft three starters and two subs. Every 15 minutes, pick a style and make one change if you like.', 'Press beats Keep. Keep beats the Break. The Break beats Press. Fresh men playing their favourite style add extra.', 'Fill your Pressure bar for a goal. Legs tire, fastest when you press. Most goals after 90 minutes wins.'],
  turn(v) {
    if (v.phase === 'draft') return { role: 'Draft', where: `Round ${v.round + 1} of 5 · ${v.round < 3 ? engine.POSITIONS[v.round] : 'Bench'}`, prompt: 'Pick a man' };
    if (v.phase === 'formation') return { role: 'Set up', where: 'Your formation', prompt: 'Pick a shape' };
    const c = v.config; return { role: 'Manage', prompt: 'Pick a style', where: v.extra ? 'Extra time · Last spell' : `${v.minute + 1} to ${v.minute + c.minutes} min · Spell ${v.spell + 1} of ${c.spells}` };
  },
  pick: (ctx) => ({ draft, formation, spell })[ctx.view.phase](ctx),
  progress: (v) => v.spell / v.config.spells,
  reveal, cards, result,
};
