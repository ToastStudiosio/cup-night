/* BUILD-UP. Behind the ball, looking at the goal. Three routes, and one column under each: one press picks and commits.
   Every result shown comes from engine.preview() and the engine's events. */
import * as engine from '../../engine/attack.js';
import { YOURS, THEIRS } from '../cast.js';
import { el, G, B, M, theirs, option, mine as myPip, sofar, steps, low } from '../ui.js';
import { C, fig, ball, crowd, layer, hoarding, goalFrame, arrow, tape, clamp01, ease, easeIn, mix, span } from '../art.js';

const { PLAYS, CALLS, ZONES, LABELS } = engine;
const PLAY_SHORT = { wide: 'Wing', middle: 'Middle', direct: 'Direct' }, CALL_SHORT = { wings: 'Wings', pack: 'Pack', press: 'Press' };
/* who is on the ball in each zone, the two beside him, and the three defenders from left to right */
const CARRIER = { you: [1, 4, 0], rival: [4, 3, 1] }, BACK = { you: [6, 5, 3], rival: [6, 5, 7] };
const squad = (side) => (side === 'you' ? YOURS : THEIRS);
const sgn = (n) => (n > 0 ? `+${n}` : `${n}`);
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/* ---------------------------------------------------------------- the pitch */
/* Places are (u, v): u -1..1 across, v 0 near .. 1 goal line. In the Box the camera moves in. */
const SET = [
  { zoom: 1, ball: [0, 0.14], ends: [[-0.6, 0.8], [0.04, 0.62], [0.42, 0.88]], mates: [[-0.56, 0.22], [0.54, 0.24]], def: [[-0.3, 0.5], [0.24, 0.47], [0.7, 0.55]] },
  { zoom: 1, ball: [0, 0.34], ends: [[-0.66, 0.9], [0.02, 0.82], [0.1, 1]], mates: [[-0.6, 0.47], [0.6, 0.42]], def: [[-0.32, 0.72], [0.24, 0.66], [0.76, 0.74]] },
  { zoom: 1.75, ball: [0, 0.72], ends: [[-0.12, 1], [0, 1], [0.12, 1]], mates: [[-0.42, 0.75], [0.42, 0.75]], def: [[-0.36, 0.86], [0.16, 0.87], [0.44, 0.85]] },
];
const LIT = [[0, 0.36], [0.36, 0.7], [0.7, 1]];

function camera(W, H, zone, reveal) {
  const s = SET[zone], z = s.zoom, hz = Math.round(reveal ? Math.max(H * 0.27, zone === 2 ? 146 : 124) : zone === 2 ? Math.max(H * 0.3, 96) : H * 0.25), deep = H + 14 - hz;
  const P = (u, v) => { const t = v / (1 + (1 - v) * 0.55); return [W / 2 + u * W * (0.74 - 0.34 * t) * z, hz + deep * (1 - t) * z, 1]; };
  /** size of a man whose feet are at height y */
  const size = (y) => (1 - 0.46 * (1 - (y - hz) / (deep * z))) * Math.min(H / 250, W / 165) * (z > 1 ? 1.12 : 1);
  return { W, H, zone, z, hz, P, size, f: Math.min(H / 250, W / 220, 1.8) };
}

function ground(c, cam) {
  const { W, H, zone, z, hz, P } = cam;
  crowdOf(cam); layer(c, `buildup-grass-${zone}-${hz}`, W, H, (x) => {
    hoarding(x, W, hz - 15, 15, ['CUP NIGHT', 'UP THE TOWN', 'CUP NIGHT']); x.fillStyle = '#1F7A35'; x.fillRect(0, hz, W, H);
    const quad = (u0, v0, u1, v1) => { x.beginPath(); [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].forEach((q, i) => { const p = P(...q); if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath(); };
    for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? C.grass : C.grass2; quad(-1.6, i / 9, 1.6, (i + 1) / 9); x.fill(); }
    x.fillStyle = '#FFFFFF2b'; quad(-1, LIT[zone][0], 1, LIT[zone][1]); x.fill();
    x.strokeStyle = C.chalk; x.lineWidth = 2.5 * Math.sqrt(z); quad(-1, -0.05, 1, 1); x.stroke(); quad(-0.58, 0.7, 0.58, 1); x.stroke(); quad(-0.27, 0.89, 0.27, 1); x.stroke();
    let p = P(0, 0.8); x.fillStyle = C.chalk; x.beginPath(); x.ellipse(p[0], p[1], 3 * z, 1.6 * z, 0, 0, 7); x.fill();
    p = P(0, 0.7); x.beginPath(); x.ellipse(p[0], p[1] + 1, W * 0.09 * z, 9 * z, 0, 0, Math.PI); x.stroke(); p = P(0, 0); x.beginPath(); x.ellipse(p[0], p[1], W * 0.2, 24, 0, Math.PI, 7); x.stroke();
  });
}
const crowdOf = ({ W, hz, z }) => crowd(W, hz, { top: hz * 0.18, seed: 3, z: z > 1 ? 1.35 : 1 });
function goalBox({ P, z }) { const a = P(-0.17, 1), b = P(0.17, 1), h = 34 * z; return { x: a[0], y: a[1] - h, w: b[0] - a[0], h }; }

/** The three routes as curves: point(k) for k 0..1. */
function routes(cam) {
  const { W, P, zone, f } = cam, s = SET[zone], b = P(...s.ball), S = [b[0], b[1] - 6], box = zone === 2, g = goalBox(cam);
  return s.ends.map((e, i) => {
    const E = P(...e).slice(0, 2); if (e[1] === 1) E[1] -= g.h * 0.3;
    const mid = i === 1 ? [(S[0] + E[0]) / 2, (S[1] + E[1]) / 2] : [S[0] + (i ? 0.36 : -0.38) * W, box ? mix(S[1], E[1], 0.4) : S[1] - (i ? 20 * f : 6)];
    const at = (k) => [0, 1].map((n) => (1 - k) ** 2 * S[n] + 2 * k * (1 - k) * mid[n] + k * k * E[n]);
    return { at, pts: i === 1 ? [S, E] : [S, mid, E], S, E };
  });
}

const who = (side, i, extra) => { const m = squad(side)[i]; return { side, n: m.n, look: m.look, ...extra }; };
/** Draw men and ball from far to near. */
function cast(c, cam, men) { men.sort((a, b) => a.y - b.y).forEach((m) => (m.ball ? ball(c, m.x, m.y - 5, m.r, m.rot) : fig(c, m.x, m.y - (m.up || 0), (m.h || 80) * cam.size(m.y), m.o))); }

export function drawChoosing(c, W, H, { zone, attacking, hot }) {
  const cam = camera(W, H, zone, false), s = SET[zone], a = attacking ? 'you' : 'rival', d = attacking ? 'rival' : 'you', g = goalBox(cam);
  crowdOf(cam).draw(c, 0, { sway: false }); ground(c, cam); goalFrame(c, g.x, g.y, g.w, g.h, 3 * Math.sqrt(cam.z));
  const rs = routes(cam); rs.forEach((r, i) => { if (i !== hot) arrow(c, r.pts, '#ffffffd0', 8 * cam.f + 1); }); if (hot >= 0) arrow(c, rs[hot].pts, C.you, 12 * cam.f, 1);
  const p = (q) => { const [x, y] = cam.P(...q); return { x, y }; }, b = p(s.ball), men = [];
  men.push({ ...p([0, 0.985]), h: zone === 2 ? 66 : 56, o: { side: d, keeper: 1, n: 1, look: attacking ? 0 : 1, face: 1, arms: [1.2, 1.2] } });
  s.def.forEach((q, i) => men.push({ ...p(q), h: 72, o: who(d, BACK[d][i], { face: 1 }) }));
  s.mates.forEach((q, i) => men.push({ ...p(q), h: 78, o: who(a, CARRIER[a][(zone + 1 + i) % 3]) }));
  men.push({ x: b.x - W * 0.115, y: b.y + 4, h: 84, o: who(a, CARRIER[a][zone]) }, { ball: 1, x: b.x, y: b.y + 5, r: 7 * Math.max(1, cam.f) });
  cast(c, cam, men);
}

/* ---------------------------------------------------------------- the move, played out */
const HIT = 1000;
/** How far along the route the man who made the call meets the ball. */
const MEET = { wings: [0.72, 0.7, 0.6], pack: [0.6, 0.5, 0.6], press: [0.26, 0.3, 0.2] };
const COVER = { wings: [null, [0.34, 0], [0.86, 0]], pack: [[-0.2, 0], null, [0.24, 0]], press: [null, [-0.16, null], null] };

export function drawMove(c, W, H, t, { e, attacking, calm }) {
  const { zone } = e, cam = camera(W, H, zone, true), s = SET[zone], a = attacking ? 'you' : 'rival', d = attacking ? 'rival' : 'you', g = goalBox(cam), p = PLAYS.indexOf(e.play), q = CALLS.indexOf(e.call);
  const after = t - HIT, goal = e.result === 'goal', stopped = e.result === 'lost' || e.result === 'held', r = routes(cam)[p], meet = MEET[e.call][p];
  const cheer = goal || e.result === 'works' || e.result === 'corner' ? a : e.result === 'lost' ? d : null;
  crowdOf(cam).draw(c, t, { jump: cheer && after > 60 && !calm ? clamp01(after / 200) * (goal || e.result === 'lost' ? 1 : 0.5) : 0, side: cheer || 'both', sway: t < HIT }); ground(c, cam);
  const ring = after < 0 ? 0 : calm ? 0.8 : 1 + 0.45 * Math.exp(-after / 170) * Math.cos(after / 42);
  goalFrame(c, g.x, g.y, g.w, g.h, 3 * Math.sqrt(cam.z), { bulge: goal && after >= 0 ? [r.E[0], r.E[1], g.h * 0.75 * ring] : 0 });
  const px = (n) => { const [x, y] = cam.P(...n); return [x, y]; }, start = px(s.ball), slide = ease(span(t, 280, 760)), men = [];
  const kickAt = HIT - (240 + 380 * (stopped ? meet : 1)), fly = span(t, kickAt, HIT), k = (stopped ? meet : 1) * (1 - (1 - fly) ** 1.4), pt = r.at(k), point = r.at(meet);
  // the route already travelled
  if (k > 0.02) { c.save(); c.globalAlpha = clamp01(1 - after / 900) * 0.95; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 14; i++) { const z = r.at(k * i / 14); if (i) c.lineTo(...z); else c.moveTo(...z); } for (const [w, col] of [[8 * cam.f + 5, C.ink], [8 * cam.f, attacking ? C.you : '#B28BFF']]) { c.lineWidth = w; c.strokeStyle = col; c.stroke(); } c.restore(); }
  // keeper: beaten the wrong way by a goal, up to the shot for a corner
  const dir = Math.sign(r.E[0] - W / 2) || 1, dive = ease(span(t, HIT - 220, HIT + 60)), kp = px([0, 0.985]);
  men.push({ x: kp[0] + (goal ? -dir : e.result === 'corner' ? dir : 0) * g.w * 0.24 * dive, y: kp[1], h: zone === 2 ? 66 : 56, o: { side: d, keeper: 1, n: 1, look: attacking ? 0 : 1, face: 1, arms: goal || e.result === 'corner' ? [mix(1.2, 2.8, dive), mix(1.2, 2.8, dive)] : [1.2, 1.2], tilt: goal ? -dir * 0.9 * dive : e.result === 'corner' ? dir * 0.7 * dive : 0, sad: goal && after > 150 } });
  // defenders: the man who made the call goes to the ball, unless the call was wrong
  s.def.forEach((home, i) => {
    const h = px(home), caller = i === q; let to;
    if (caller && e.cell !== 'always') to = [point[0] + (i === 1 || e.call === 'press' ? 10 * cam.f : 0), point[1] - 4];
    else if (caller) to = e.call === 'press' ? [start[0] + W * 0.14, start[1] - 26 * cam.f] : e.call === 'pack' ? px([0.06, home[1] - 0.04]) : px([-0.78, home[1]]);
    else { const m = COVER[e.call][i]; to = m ? (m[1] === null ? [start[0] - W * 0.2, start[1] - 34 * cam.f] : px([m[0], home[1] + m[1]])) : h; }
    const beaten = caller && !stopped, tip = beaten ? ease(span(t, HIT - 260, HIT + 60)) : 0, won = caller && e.result === 'lost' && after > 80, side = pt[0] < to[0] ? 1 : -1;
    men.push({ x: mix(h[0], to[0], slide), y: mix(h[1], to[1], slide), h: 74, up: won && !calm ? Math.abs(Math.sin((after - 80) / 150)) * 9 * clamp01(1 - after / 1500) : 0, o: who(d, BACK[d][i], { face: 1, tilt: tip * 0.55 * side, sad: beaten && after > 100, happy: won, arms: won ? [2.6, 2.6] : beaten ? [0.35 + tip, 0.35 + tip] : [0.6, 0.6] }) });
  });
  // the men with the ball: one of them runs to where it lands
  const works = e.result === 'works', runner = p === 0 ? 0 : 1, run = ease(span(t, kickAt - 120, HIT));
  s.mates.forEach((m, i) => { const h = px(m), to = works && i === runner ? [r.E[0] - 13 * cam.f * (i ? -1 : 1), r.E[1] + 4] : [h[0], h[1] - 16 * cam.f]; men.push({ x: mix(h[0], to[0], run), y: mix(h[1], to[1], run), h: 78, o: who(a, CARRIER[a][(zone + 1 + i) % 3], works && i === runner && after > 0 ? { arms: [0.9, 0.9] } : {}) }); });
  const kick = t < kickAt - 90 ? 0 : t < kickAt + 40 ? span(t, kickAt - 90, kickAt) : 1 - span(t, kickAt + 40, kickAt + 340), sad = e.result === 'lost' && after > 80;
  men.push({ x: start[0] - W * 0.115, y: start[1] + 4, h: 84, o: who(a, CARRIER[a][zone], { kick, tilt: sad ? -0.3 * ease(span(after, 80, 320)) : -0.1 * kick, arms: goal && after > 120 ? [2.7, 2.7] : [0.5 + kick * 0.5, 0.5 + kick * 0.4] }) });
  // the ball
  const R = 7 * Math.max(1, cam.f), arc = p === 2 || zone === 2 ? 0.16 : 0.05; let [bx, by] = pt, rot = t / 80, far = clamp01((by - cam.hz) / (H - cam.hz));
  if (t < kickAt) { bx = start[0]; by = start[1] + 5; rot = 0; } else by -= Math.sin(clamp01(fly) * Math.PI) * H * arc * (stopped ? meet : 1) - 8;
  if (after > 0) {
    const u = calm ? 1 : ease(after / 420); rot = HIT / 80 + u * 4;
    if (e.result === 'held') { bx = mix(pt[0], start[0], u); by = mix(pt[1] + 8, start[1] + 5, u) - Math.sin(u * Math.PI) * 26 * cam.f; }
    if (e.result === 'lost') { bx = pt[0] + 20 * cam.f * u; by = pt[1] + 10; }
    if (goal) { by = mix(pt[1] + 4, cam.hz + 4, easeIn(calm ? 1 : span(after, 200, 520))); }
    if (e.result === 'corner') { bx = mix(pt[0], W / 2 + dir * W * 0.36, u); by = mix(pt[1], cam.hz + 2, u) - Math.sin(u * Math.PI) * 44; }
    far = clamp01((by - cam.hz) / (H - cam.hz));
  }
  cast(c, cam, men); ball(c, bx, by - 5, R * mix(0.8, 1.15, far), rot);
  if (after >= 0 && after < 260 && !calm) { c.strokeStyle = stopped ? '#fff' : attacking ? C.you : '#CDB6FF'; c.globalAlpha = 1 - after / 260; c.lineWidth = 5; for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4 + 0.3, m = 18 + after * 0.12; c.beginPath(); c.moveTo(pt[0] + Math.cos(w) * m, pt[1] + Math.sin(w) * m); c.lineTo(pt[0] + Math.cos(w) * (m + 14), pt[1] + Math.sin(w) * (m + 14)); c.stroke(); } c.globalAlpha = 1; }
  if (e.result === 'lost' && !attacking && !calm && after > 100) tape(c, W, H, after - 100, { n: 34, seed: 14 });
}

/* ---------------------------------------------------------------- choosing */
/** One printed result, in the reader's words. r = one entry of preview().against. */
export function cell(r, attacking) {
  const more = r.space ? `+${r.space} space` : '';
  switch (r.result) {
    case 'held': return M('Held up');
    case 'lost': return attacking ? B('Lost') : G('You win it');
    case 'goal': return attacking ? G('Goal') : B('They score');
    default: return (attacking ? G : B)(r.label, more); // a zone, or a corner
  }
}
function facts(v, attacking) {
  const f = [], set = v.setup && PLAY_SHORT[v.setup];
  if (v.counter && v.zone === 0 && v.space) f.push(attacking ? 'You break!' : 'They break!');
  if (attacking) { f.push(v.space ? `<span class="you">+${v.space} space</span>` : 'No space yet'); f.push(v.held ? 'One more hold-up loses it' : 'Can be held up once'); }
  else { f.push(v.space ? `They have +${v.space} space` : 'No space yet'); if (set) f.push(`${set} is set up`); if (v.held) f.push('One more hold-up wins it'); }
  return `<div class="facts">${f.map((x) => (x.startsWith('<') ? x : `<span>${x}</span>`)).join('')}</div>`;
}

function pick(ctx) {
  const v = ctx.view, attacking = v.role === 'attack', mineList = attacking ? PLAYS : CALLS; let hot = -1, held = -1, finger = null, done = false; // done: the choice is in, so no late finger event may change what is lit
  const pic = ctx.scene((c, W, H) => drawChoosing(c, W, H, { zone: v.zone, attacking, hot }));
  const rows = attacking ? CALLS.map((n, i) => [CALL_SHORT[n], v.def[v.zone][i]]) : PLAYS.map((n, i) => { const set = v.setup === n; return [set ? `<span>${PLAY_SHORT[n]}<em>+${v.config.setup}</em></span>` : PLAY_SHORT[n], v.att[v.zone][i], set ? '<u></u>' : '']; });
  const cols = mineList.map((n, i) => {
    const p = ctx.engine.preview(v, n), plus = p.extra, name = attacking ? LABELS.plays[n][v.zone] : LABELS.calls[n];
    return option(name, myPip(p.rating, plus ? sgn(plus) : ''), p.against.map((r) => cell(r, attacking)), { tag: p.setup ? `Set up +${v.config.setup}` : '', attr: `data-i="${i}" ${name.length > 17 ? 'data-long' : ''}` });
  });
  const table = el(`<div class="matrix">${theirs(rows)}${cols.join('')}</div>`); table.firstElementChild.prepend(el(`<b class="head">${attacking ? 'Rival may answer' : 'Rival may play'}</b>`)); const buttons = [...table.querySelectorAll('.option')];
  const show = (i, on) => { if (hot !== i) { hot = i; pic.paint(); } buttons.forEach((b, j) => b.classList.toggle('on', on && j === i)); };
  const at = (e) => buttons.findIndex((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
  const drop = () => { held = -1; finger = null; show(-1, false); };
  // Finger down lights the column and its route. Lifting inside it is final; sliding off sends nothing.
  table.addEventListener('pointerdown', (e) => {
    if (done || finger !== null || e.button > 0) return; const i = at(e); if (i < 0) return;
    held = i; finger = e.pointerId; try { table.setPointerCapture(finger); } catch { /* the pointer is already gone */ } show(i, true); ctx.select(mineList[i]);
  });
  table.addEventListener('pointermove', (e) => {
    if (done) return; if (finger === null) { if (e.pointerType === 'mouse') show(at(e), false); return; }
    if (e.pointerId !== finger) return; const inside = at(e) === held, was = hot === held; if (inside !== was) { show(inside ? held : -1, inside); ctx.select(inside ? mineList[held] : null); }
  });
  table.addEventListener('pointerup', (e) => { if (done || e.pointerId !== finger) return; const i = held; if (at(e) === i) { finger = null; ctx.commit(mineList[i]); } else { drop(); ctx.select(null); } });
  table.addEventListener('pointercancel', (e) => { if (done || e.pointerId !== finger) return; drop(); ctx.select(null); });
  table.addEventListener('pointerleave', () => { if (!done && finger === null) show(-1, false); });
  table.addEventListener('click', (e) => { const b = e.detail === 0 && e.target.closest('.option'); if (b && !done) ctx.commit(mineList[+b.dataset.i]); }); // keyboard and screen readers
  ctx.show = (choice) => { done = true; show(mineList.indexOf(choice), true); };
  // until there is something to remember, the row says how a choice is made
  const past = v.recent.length ? el(sofar(v.recent.map((x) => (attacking ? CALL_SHORT : PLAY_SHORT)[x]), 'Rival', 'latest first')) : el(`<div class="sofar lift">Your ${attacking ? 'play' : 'call'} counts when you lift your finger</div>`); past.classList.toggle('has', v.recent.length > 0);
  ctx.stage.append(el(facts(v, attacking))); ctx.dock.append(table, past);
}
/** The shell fills in "Waiting for rival" wherever it finds .lock. */
function locked(ctx, choice) { ctx.show(choice); ctx.dock.querySelector('.sofar')?.replaceWith(el('<div class="lock wait"></div>')); }

/* ---------------------------------------------------------------- the reveal, in the reader's words */
const THEY_DID = { wings: 'They guarded the wings', pack: 'They packed the middle', press: 'They pressed' }, YOU_DID = { wings: 'You guarded the wings', pack: 'You packed the middle', press: 'You pressed' };
const WENT = { wide: ['went wide', 'went wide', 'went wide'], middle: ['played round it', 'played round it', 'cut it back'], direct: ['went long', 'shot', 'blasted it'] };
/** e = the engine's move event. Returns [shout, reason]. */
export function words(e, mine) {
  const [att, def] = e.ratings, more = e.margin + def - att, a = `${att}${more ? ` ${sgn(more)}` : ''}`, sum = mine ? [`Your ${a}`, `their ${def}`] : [`Their ${a}`, `your ${def}`];
  const did = (mine ? THEY_DID : YOU_DID)[e.call], beat = {
    beats_call: `${did}, ${mine ? 'you' : 'they'} ${WENT[e.play][e.zone]}.`,
    ratings_win: e.margin > 0 ? `${sum[0]} beats ${sum[1]}.` : `${sum[0]} matches ${sum[1]}. A tie goes to the attacker.`,
    ratings_close: `${sum[0]} is 1 short of ${sum[1]}.`, ratings_lose: `${sum[0]} falls short of ${sum[1]}.`,
    read: mine ? `${did}. They read you.` : `${did}. You read them.`, read_but_kept: mine ? 'Right call, but your man kept it.' : 'Right call, but their man kept it.',
    held_twice: mine ? 'Held up twice. The ball is gone.' : 'Held up twice. Your ball now.',
  }[e.reason];
  switch (e.result) {
    case 'goal': return [mine ? 'Goal!' : 'Goal', beat];
    case 'corner': return ['Corner' + (mine ? '!' : ''), mine ? 'Blocked. You go again from the Box.' : 'You blocked it. They go again.'];
    case 'held': return ['Held up', beat];
    case 'lost': return mine ? ['Lost it', beat] : ['You win it!', beat];
    default: return e.space >= 2 ? [mine ? 'Acres!' : 'Wide open', beat] : [mine ? 'Through!' : 'They’re through', beat];
  }
}

/** A scoring play as a thing, for the middle of a sentence. */
const strike = (play, zone) => (play === 'direct' && zone === 2 ? 'blast' : low(LABELS.plays[play][zone]));

function reveal(ctx) {
  const e = ctx.event('move'); if (!e) return null;
  const mine = e.attacker === ctx.me, [shout, why] = words(e, mine), goal = e.result === 'goal', lost = e.result === 'lost', box = e.to === 2 && e.zone < 2, name = LABELS.plays[e.play][e.zone], call = LABELS.calls[e.call], next = ctx.after;
  const size = (s) => (s.length > 13 ? 18.5 : 23), forMe = e.result === 'held' ? null : lost ? !mine : mine, man = squad(mine ? 'you' : 'rival')[CARRIER[mine ? 'you' : 'rival'][e.zone]];
  const breaks = lost && next.phase !== 'over' && next.counter;
  return {
    calls: mine ? [{ label: 'You', value: name, size: size(name) }, { label: 'Rival', value: call, size: size(call) }] : [{ label: 'You', value: call, size: size(call) }, { label: `Rival: ${low(PLAY_SHORT[e.play])}`, value: name, size: size(name) }],
    draw: (c, W, H, t) => drawMove(c, W, H, t, { e, attacking: mine, calm: ctx.calm }), hit: HIT, hold: 620, big: goal || lost || box, good: forMe, shout, why, size: shout.length > 11 ? 46 : shout.length > 9 ? 54 : 68,
    why2: breaks ? `${mine ? 'They' : 'You'} break with +${next.space} space.` : box && e.result === 'works' ? `Into the Box${e.space ? `, +${e.space} space` : ''}.` : '',
    at: [[420, 'kick'], [HIT, goal ? 'net' : lost || e.result === 'held' ? 'tackle' : e.result === 'corner' ? 'glove' : 'pass']],
    goals: goal ? [{ mine, score: ctx.event('goal').score, man, how: strike(e.play, e.zone) }] : [],
  };
}

function cards(events, ctx) {
  const v = ctx.view, s = `<b>You ${v.score[ctx.me]}, Rival ${v.score[ctx.them]}</b>`, first = v.attacker === ctx.me ? 'You attack first now.' : 'They attack first now.', out = [];
  for (const e of events) {
    if (e.type === 'half') { const n = v.attacksLeft[0] + v.attacksLeft[1]; out.push({ title: 'Half time', lines: [s, `${first} ${COUNT[n] ?? n} attacks to go.`], cue: 'half' }); }
    if (e.type === 'extra_time') out.push({ title: 'Extra time', lines: [s, e.round === 1 ? 'One attack each from the Final third. First to lead after both wins.' : `Still level. Round ${e.round} of ${e.rounds}. One more attack each.`, first], ms: 3000, cue: 'half' });
  }
  return out;
}

function result(ctx) {
  const v = ctx.view, r = v.result, won = r.winner === ctx.me, [mine, their] = [r.score[ctx.me], r.score[ctx.them]]; let how;
  if (r.how === 'goals' || r.how === 'extra_time') { // the goal that put the winner ahead for good
    const at = v.history.filter((h) => h.attacker === r.winner), goal = at.filter((h) => h.result === 'goal')[Math.min(mine, their)], n = new Set(at.filter((h) => h.attack <= goal.attack).map((h) => h.attack)).size;
    const last = r.how === 'extra_time' ? at.filter((h) => h.result === 'goal').at(-1) : goal; how = `${won ? 'your' : 'their'} ${strike(last.play, last.zone)} in ${last.extra ? `extra time, round ${last.extra}` : `attack ${n}`}.`;
  } else { const part = (s) => `${r.reads[s]} of ${r.defended[s]}`; how = r.how === 'reads' ? `Level after extra time. ${won ? 'You' : 'They'} read more plays: ${part(r.winner)}, against ${part(1 - r.winner)}.` : 'level on goals after extra time, and on plays read.'; }
  return [[r.winner === null ? 'Draw:' : won ? 'Won by:' : 'Lost by:', how], ['Your read:', `you called ${v.reads[ctx.me]} of their ${v.defended[ctx.me]} plays exactly.`]];
}

export default {
  firstTurnClockFactor: 2,
  reveal_ms: { routine: 2600, big: 3200 },
  how: ['Move the ball from midfield to the Box and score. Five attacks each. Most goals wins.', 'Pick a play: it counts when you lift your finger. They pick how to stop it. Each play beats one defence, loses to one, and ratings settle the third.', 'Good moves win space. Each play sets up another: use it, or bluff it.'],
  turn(v) {
    const attacking = v.role === 'attack', n = v.config.attacks;
    return { role: attacking ? 'Attack' : 'Defend', def: !attacking, lock: false, where: `${steps(ZONES, v.zone)}<span class="where">${v.extra ? `Extra ${v.extra}/${v.config.extraRounds}` : `Attack ${n - v.attacksLeft[v.attacker] + 1}/${n}`}</span>` };
  },
  progress: (v) => (v.extra ? 1 : v.attack / (2 * v.config.attacks)),
  pick, locked, reveal, cards, result,
};
