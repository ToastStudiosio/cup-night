/* OVERLOAD. The pitch is the board: three lanes, two halves, my goal always at the bottom.
   Lane 0 is on the left for both seats, so "left" means the same place to both players.
   Every outcome shown comes from the engine: preview(), gapsOf(), openLanes() and the turn event. */
import * as engine from '../../engine/overload.js';
import { YOURS, THEIRS } from '../cast.js';
import { el, cap, plural } from '../ui.js';
import { C, TAU, fig, ball, crowd, layer, goalFrame, flatPitch, arrow, ease, mix, span } from '../art.js';

const LANES = [0, 1, 2], PLACES = [0, 1, 2, 3, 4, 5], NAME = ['left', 'centre', 'right'], LAV = '#CDB6FF';
const list = (ls) => ls.map((l) => NAME[l]).join(' and ');
const on = (ls) => `${ls[0] === 1 ? 'in' : 'on'} the ${list(ls)}`;
const TEXT = '"Avenir Next Condensed","Barlow Condensed","Roboto Condensed","Arial Narrow",sans-serif', SHOUT = '"Futura-CondensedExtraBold","Futura",Impact,"Roboto Condensed",sans-serif';

/* ---------------------------------------------------------------- the men of this match */
const roster = (cast, ns) => ns.map((n) => { const m = cast.find((x) => x.n === n); return { ...m, place: -1 }; });
let M = null;
const newMatch = () => { M = { men: [roster(YOURS, [9, 10, 5, 4, 6]), roster(THEIRS, [11, 7, 8, 4, 6])], held: null, restart: false, opened: 0, closed: 0 }; };
newMatch();
const countOf = (men) => PLACES.map((p) => men.filter((m) => m.place === p).length);
/** Men keep their shirts from turn to turn. After a new kick-off they line up again. */
function sync(side, shape) {
  const men = M.men[side]; if (countOf(men).join() === shape.join()) return;
  let i = 0; shape.forEach((n, p) => { for (let k = 0; k < n; k++) men[i++].place = p; });
}
const syncAll = (v) => { sync(0, v.shapes[v.seat]); sync(1, v.shapes[v.rival]); };

/* ---------------------------------------------------------------- geometry, one source for picture, taps and checks */
/** Zones 0-2 are the top half, 3-5 the bottom half. Mine: place = zone. The rival's front line stands in my bottom half. */
const zoneOf = (side, place) => (side === 0 ? place : (place + 3) % 6);
export function board(W, y, h) {
  const zw = (W - 16) / 3, half = h / 2, u = Math.max(1, Math.min(1.3, half / 200)), top = 84 * u;
  const room = half - top - 5, man = Math.min(room * 0.61, zw * 0.72, 118);
  const zone = (z) => ({ x: 8 + (z % 3) * zw, y: y + (z < 3 ? 0 : half), w: zw, h: half });
  const count = (z) => { const r = zone(z), hh = 24 * u; return { x: r.x + zw / 2 - 35 * u, y: z < 3 ? r.y + 17 * u : r.y + half - 17 * u - hh, w: 70 * u, h: hh }; };
  const tag = (z) => { const r = zone(z), hh = 36 * u; return { x: r.x + 4, y: z < 3 ? r.y + 45 * u : r.y + half - 45 * u - hh, w: zw - 8, h: hh }; };
  /** Feet of man k of n. The rival's row is above mine in every area; from four men on, one stands for all. */
  const spot = (side, z, k, n) => {
    const r = zone(z), a = z < 3 ? r.y + top : r.y + 3, slack = room - man * 1.62;
    const fy = side ? a + man * 1.06 + slack * 0.25 : a + room - man * 0.1 - slack * 0.15, s = n === 3 ? 0.94 : 1;
    const dx = n > 3 ? -zw * 0.14 : n < 2 ? 0 : (k - (n - 1) / 2) * zw * (n === 2 ? 0.42 : 0.31);
    return { x: r.x + zw / 2 + dx, y: fy, h: man * s, hide: n > 3 && k > 0 };
  };
  const at = (x, yy) => (x < 8 || x > W - 8 || yy < y || yy > y + h ? -1 : Math.min(2, Math.floor((x - 8) / zw)) + (yy < y + half ? 0 : 3));
  return { W, y, h, zw, half, u, man, zone, count, tag, spot, at };
}

/* ---------------------------------------------------------------- drawing */
function text(c, s, x, y, px, max, col, face = TEXT) {
  c.font = `${face === TEXT ? 700 : '800 condensed'} ${px}px ${face}`; const w = c.measureText(s).width; if (w > max) c.font = c.font.replace(/[\d.]+px/, `${(px * max / w).toFixed(2)}px`);
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y); return w > max ? px * max / w : px;
}
const box = (c, r, rad = 5) => { c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, rad); };
function pitch(c, B) {
  c.save(); c.translate(0, B.y); layer(c, 'overload-pitch', B.W, B.h, (x, W, H) => {
    flatPitch(x, W, H, { m: 8 }); x.lineWidth = 2; x.strokeStyle = '#ffffff80'; x.setLineDash([8, 7]);
    for (const i of [1, 2]) { x.beginPath(); x.moveTo(8 + B.zw * i, 0); x.lineTo(8 + B.zw * i, H); x.stroke(); } x.setLineDash([]);
    x.strokeStyle = C.chalk; x.lineWidth = 3; x.beginPath(); x.moveTo(8, H / 2); x.lineTo(W - 8, H / 2); x.stroke(); x.beginPath(); x.arc(W / 2, H / 2, B.zw * 0.36, 0, TAU); x.stroke();
    const gw = B.zw * 0.8; goalFrame(x, W / 2 - gw / 2, 3, gw, 11, 3); x.save(); x.translate(0, H); x.scale(1, -1); goalFrame(x, W / 2 - gw / 2, 3, gw, 11, 3); x.restore();
  }); c.restore();
}
/** Chevrons running at the goal: solid for an open lane, hollow for a man who would be free. */
function chevrons(c, B, z, col, t, hollow, a) {
  const r = B.zone(z), up = z < 3, w = B.zw * 0.24, gap = 30 * B.u, n = Math.ceil(B.half / gap), off = hollow ? 0 : (t / 26) % gap;
  c.save(); box(c, { x: r.x + 2, y: r.y + 2, w: r.w - 4, h: r.h - 4 }); c.clip(); c.lineJoin = 'round'; c.lineCap = 'round'; c.globalAlpha = a;
  for (let i = -1; i <= n; i++) {
    const y = up ? r.y + r.h - i * gap - off : r.y + i * gap + off, d = up ? -1 : 1, x = r.x + r.w / 2;
    c.beginPath(); c.moveTo(x - w, y - d * w * 0.55); c.lineTo(x, y); c.lineTo(x + w, y - d * w * 0.55);
    if (hollow) { c.setLineDash([3, 6]); c.strokeStyle = col; c.lineWidth = 3; c.stroke(); } else { c.strokeStyle = '#0F1A2C70'; c.lineWidth = 12; c.stroke(); c.strokeStyle = col; c.lineWidth = 7; c.stroke(); }
  }
  c.restore();
}
const STYLE = {
  you: [C.you, '#1B1500'], rival: [C.rival, '#fff', '#fff'], white: ['#fff', C.ink], quiet: ['#0C1B33d0', '#fff'], good: ['#CFF2D8', '#0B5A2B', '#0B7F3B'], goal: ['#0B7F3B', '#fff', '#fff'], bad: ['#FFD9D6', '#8E1D27', '#B3202C'], mid: ['#FFE7B8', '#6B4000', '#8A5200'],
  freeyou: ['#0C1B33e6', C.you, C.you, 1], freerival: ['#0C1B33e6', LAV, LAV, 1],
};
function drawTag(c, B, z, g) {
  const full = B.tag(z), r = g.sub ? full : { ...full, h: 22 * B.u, y: z < 3 ? full.y : full.y + 14 * B.u }, [bg, fg, edge, dash] = STYLE[g.style], x = r.x + r.w / 2;
  c.save(); if (g.pop > 0) { c.translate(x, r.y + r.h / 2); c.scale(1 + g.pop * 0.18, 1 + g.pop * 0.18); c.translate(-x, -r.y - r.h / 2); }
  box(c, r); c.fillStyle = bg; c.fill(); if (edge) { if (dash) c.setLineDash([5, 4]); c.strokeStyle = edge; c.lineWidth = 2; c.stroke(); c.setLineDash([]); }
  text(c, g.main, x, r.y + (g.sub ? 11 : 11.5) * B.u, (g.sub ? 16 : 15.5) * B.u, r.w - 8, fg); if (g.sub) text(c, g.sub, x, r.y + 26.5 * B.u, 14 * B.u, r.w - 6, fg); c.restore();
}
function drawCount(c, B, z, [mine, theirs], pop = 0) {
  const r = B.count(z), w = 25 * B.u, x = r.x + r.w / 2, y = r.y + r.h / 2; c.save(); c.translate(x, y); c.scale(1 + pop * 0.3, 1 + pop * 0.3); c.translate(-x, -y);
  for (const [px, n, bg, fg] of [[r.x, mine, C.you, '#1B1500'], [r.x + r.w - w, theirs, C.rival, '#fff']]) { box(c, { x: px, y: r.y, w, h: r.h }); c.fillStyle = bg; c.fill(); c.strokeStyle = '#0F1A2C'; c.lineWidth = 1.5; c.stroke(); text(c, String(n), px + w / 2, y + 1, 18 * B.u, w, fg, SHOUT); }
  c.lineWidth = 3; c.strokeStyle = '#0F1A2C'; c.font = `700 ${15 * B.u}px ${TEXT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('v', x, y); c.fillStyle = '#fff'; c.fillText('v', x, y); c.restore();
}
export function drawMen(c, B, men) {
  for (const m of men.filter((q) => !q.hide).sort((a, b) => (a.top ? 1 : 0) - (b.top ? 1 : 0) || a.y - b.y)) {
    if (m.ring) { c.save(); c.globalAlpha = m.alpha ?? 1; c.fillStyle = '#0006'; c.beginPath(); c.ellipse(m.x, m.y + 2, m.h * 0.27, m.h * 0.09, 0, 0, TAU); c.fill(); for (const [lw, col] of [[7, C.ink], [4, C.you]]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.ellipse(m.x, m.y - 3, m.h * 0.35, m.h * 0.125, 0, 0, TAU); c.stroke(); } c.restore(); }
    fig(c, m.x, m.y - (m.lift || 0), m.h, { side: m.side ? 'rival' : 'you', n: m.n, look: m.look, face: !!m.side, alpha: m.alpha, tilt: m.tilt, arms: m.arms, happy: m.happy, sad: m.sad });
    if (m.more) { const r = { x: m.x + m.h * 0.26, y: m.y - m.h * 0.66, w: 30 * B.u, h: 24 * B.u }; box(c, r); c.fillStyle = m.side ? C.rival : C.you; c.fill(); c.strokeStyle = m.side ? '#fff' : C.ink; c.lineWidth = 2; c.stroke(); text(c, `x${m.more}`, r.x + r.w / 2, r.y + r.h / 2 + 1, 18 * B.u, r.w - 4, m.side ? '#fff' : '#1B1500', SHOUT); }
  }
}
/** S = { top: 0-1 how much the top half is the one in play, counts, tags, wash, men, ball } */
function drawBoard(c, B, S, t) {
  pitch(c, B);
  for (const [k, y] of [[1 - S.top, B.y], [S.top, B.y + B.half]]) if (k > 0) { c.fillStyle = `rgba(8,22,44,${0.24 * k})`; c.fillRect(0, y, B.W, B.half); }
  S.wash.forEach((w, z) => {
    if (!w) return; const r = B.zone(z), q = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 6 }, col = w.side ? LAV : C.you; c.save(); c.globalAlpha = w.a ?? 1;
    if (w.free) { chevrons(c, B, z, col, 0, true, 0.75 * (w.a ?? 1)); c.setLineDash([9, 7]); c.strokeStyle = col; c.lineWidth = 3; box(c, q, 8); c.stroke(); }
    else { c.fillStyle = w.side ? '#7A3DE09c' : w.hot ? '#FFD21E90' : '#FFD21E5c'; box(c, q, 8); c.fill(); chevrons(c, B, z, '#fff', t, false, 0.85 * (w.a ?? 1)); c.strokeStyle = C.ink; c.lineWidth = 7; box(c, q, 8); c.stroke(); c.strokeStyle = col; c.lineWidth = 4; c.stroke(); }
    c.restore();
  });
  if (S.scan) for (const z of S.scan.zones) { const r = B.zone(z); c.strokeStyle = `rgba(255,255,255,${S.scan.a})`; c.lineWidth = 5; box(c, { x: r.x + 4, y: r.y + 4, w: r.w - 8, h: r.h - 8 }, 8); c.stroke(); }
  if (S.ball && !S.ball.above) ballAt(c, S.ball);
  const line = () => S.arrow && arrow(c, S.arrow, S.arrowOf ? LAV : C.you, 8, true); if (S.ball?.above) line(); drawMen(c, B, S.men); if (!S.ball?.above) line();
  if (S.ball?.above) ballAt(c, S.ball);
  S.counts.forEach((n, z) => drawCount(c, B, z, n, S.pops?.[z])); S.tags.forEach((g, z) => g && drawTag(c, B, z, g));
}
function ballAt(c, b) { if (b.side != null) { for (const [lw, col] of [[5, C.ink], [2.5, b.side ? LAV : C.you]]) { c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.arc(b.x, b.y, b.r + 3, 0, TAU); c.stroke(); } } ball(c, b.x, b.y, b.r, b.rot || 0); }
const restBall = (B, side) => ({ x: 8 + B.zw * 2, y: B.y + B.half, r: 9 * B.u, side });

/* ---------------------------------------------------------------- what the position means, in the reader's words */
const counts = (v) => { const a = v.shapes[v.seat], b = v.shapes[v.rival]; return PLACES.map((z) => [a[z], b[(z + 3) % 6]]); };
const lastTurn = (v) => v.turnsLeft === 1;
/** Counts, tags and washes for a position as it stands now. */
export function standing(v) {
  const att = v.ball === v.seat, S = { top: att ? 1 : 0, counts: counts(v), tags: Array(6).fill(null), wash: Array(6).fill(null) };
  if (v.phase === 'over') return S;
  for (const l of v.open) {
    const z = att ? l : l + 3, stuck = !att && v.legal.every((m) => engine.preview(v, m).goalLanes.includes(l));
    S.wash[z] = { side: att ? 0 : 1 }; S.tags[z] = { main: 'Open', sub: att ? 'goal if it stays open' : stuck ? 'you can’t close it' : 'close it or goal', style: att ? 'you' : 'rival' };
  }
  for (const l of v.wouldOpen) {
    const z = att ? l + 3 : l; if (v.nextReset) { S.tags[z] = { main: 'Extra man', sub: 'all reset first', style: 'quiet' }; continue; }
    S.wash[z] = { side: att ? 1 : 0, free: 1 };
    S.tags[z] = { main: att ? 'Their free man' : 'Your free man', sub: lastTurn(v) ? 'ball changes next' : 'if ball changes', style: att ? 'freerival' : 'freeyou' };
  }
  return S;
}
/** What a move does if the rival stays still. All of it is the engine's answer. */
function facts(v, move) {
  const p = engine.preview(v, move), theirs = v.shapes[v.rival], att = v.ball === v.seat, goal = p.goalLanes.length > 0;
  const free = goal || v.nextReset ? [] : engine.openLanes(att ? engine.gapsOf(theirs, p.shape) : engine.gapsOf(p.shape, theirs), v.config), was = goal || v.nextReset ? [] : v.wouldOpen;
  return { p, att, goal, sure: p.goalSure, shut: v.open.filter((l) => !p.open.includes(l) && !p.goalLanes.includes(l)), free, newFree: free.filter((l) => !was.includes(l)), covered: was.filter((l) => !free.includes(l)), last: lastTurn(v) };
}
/** The tag on a place he can step to. Only a goal that nothing can stop says "Goal" and wears its colour (GDD 5.4). */
export function stepTag(v, move) {
  const f = facts(v, move), g = f.p.goalLanes, o = f.p.open, to = engine.parseMove(move)?.[1] % 3, name = (ls) => (ls.length > 1 ? `${ls.length} lanes` : NAME[ls[0]]), lane = (ls) => (ls.length === 1 && ls[0] === to ? 'this lane' : name(ls));
  if (f.sure) return { main: 'Goal', sub: 'They can’t stop it', style: 'goal' };
  if (f.goal) return f.att ? { main: g[0] === to && g.length === 1 ? 'Open' : `Open ${name(g)}`, sub: 'They can still close it', style: 'you' } : { main: 'They can score', sub: g[0] === to && g.length === 1 ? 'here' : g.length > 1 ? `in ${name(g)}` : on(g), style: 'bad' };
  const side = f.newFree.length ? (f.att ? 'leaves a man free' : 'you get a free man') : f.covered.length && f.att ? 'covers their man' : '';
  if (o.length) return { main: `Opens ${lane(o)}`, sub: f.last ? 'too late: last turn' : f.att ? side : 'for them', style: f.last ? 'mid' : f.att ? 'you' : 'bad' };
  if (f.shut.length) return { main: f.att ? `Loses ${name(f.shut)}` : `Closes ${name(f.shut)}`, sub: side, style: f.att ? 'bad' : 'good' };
  return { main: 'No gap', sub: side, style: 'white' };
}
/** The board with a move made and the rival still: its counts, and the tags that no longer hold. */
export function moved(v, move) {
  const p = engine.preview(v, move), att = v.ball === v.seat, theirs = v.shapes[v.rival], open = [...p.open, ...p.goalLanes];
  const free = engine.openLanes(att ? engine.gapsOf(theirs, p.shape) : engine.gapsOf(p.shape, theirs), v.config);
  return { counts: counts({ ...v, shapes: v.shapes.map((s, i) => (i === v.seat ? p.shape : s)) }), stale: [...v.open.filter((l) => !open.includes(l)).map((l) => (att ? l : l + 3)), ...v.wouldOpen.filter((l) => !free.includes(l)).map((l) => (att ? l + 3 : l))] };
}
/** The line under the board. It starts with its condition, unless there is none. */
export function sentence(v, move, start = 'If they stay still,') {
  const f = facts(v, move), g = f.p.goalLanes, o = f.p.open; let a, b = '';
  if (f.sure) return `Goal ${on(g)}. They can’t stop it.`;
  if (f.goal && f.att) return `Open ${on(g)}. They can still close it. If they don’t, you score.`;
  if (f.goal) a = `they can score ${on(g)}.`;
  else if (o.length) a = `the ${list(o)} ${o.length > 1 ? 'open' : 'opens'}${f.last ? `, but it is ${f.att ? 'your' : 'their'} last turn.` : f.att ? '. Hold it one more turn: goal.' : f.newFree.length ? '. Close it next turn.' : '. Close it next turn or they score.'}`;
  else if (f.shut.length) a = f.att ? `you lose the gap ${on(f.shut)}.` : `you close the ${list(f.shut)}.`;
  else a = 'no lane is open.';
  if (f.newFree.length) b = f.att ? ` But their ${list(f.newFree)} ${f.newFree.length > 1 ? 'men are' : 'man is'} then free.` : ` You get a free man ${on(f.newFree)}.`;
  else if (f.att && f.covered.length) b = ` It covers their ${list(f.covered)} ${f.covered.length > 1 ? 'men' : 'man'}.`;
  return `${start} ${a}${b}`;
}
const step = (from, to) => (Math.floor(from / 3) !== Math.floor(to / 3) ? (to < 3 ? 'forward' : 'back') : `to the ${NAME[to % 3]}`);
const call = (men, move) => { const mv = engine.parseMove(move); return mv ? step(mv[0], mv[1]).replace('to the', 'to') : 'Stays'; };

/** One past move of the rival, drawn on a tiny board as I see it. */
function chip(move) {
  const mv = engine.parseMove(move); if (!mv) return '<i class="ch" aria-label="Stayed">Stay</i>';
  const xy = (p) => [8 + (p % 3) * 11, p < 3 ? 20 : 8], [a, b] = mv.map(xy), dx = Math.sign(b[0] - a[0]), dy = Math.sign(b[1] - a[1]), tip = [b[0] + dx * 1.5, b[1] + dy * 1.5];
  return `<i class="ch" role="img" aria-label="${engine.PLACES[mv[0]]} to ${engine.PLACES[mv[1]]}"><svg viewBox="0 0 38 28"><path d="M13.5 3v22M24.5 3v22M2 14h34" stroke="#fff" stroke-opacity=".38"/><circle cx="${a[0]}" cy="${a[1]}" r="3.4" fill="#fff"/><path d="M${a}L${tip}" stroke="#fff" stroke-width="2.6"/><path d="M${tip[0] + dx * 3} ${tip[1] + dy * 3}L${tip[0] - dx * 2 + dy * 4.5} ${tip[1] - dy * 2 + dx * 4.5}L${tip[0] - dx * 2 - dy * 4.5} ${tip[1] - dy * 2 - dx * 4.5}Z" fill="#fff"/></svg></i>`;
}

/* ---------------------------------------------------------------- choosing */
/** All men on their spots. extra = zone where one more of mine is about to stand. */
function place(B, extra = -1) {
  const out = []; for (const side of [0, 1]) for (const p of PLACES) { const z = zoneOf(side, p), here = M.men[side].filter((m) => m.place === p), n = here.length + (side === 0 && z === extra ? 1 : 0); here.forEach((m, k) => out.push({ m, side, z, ...B.spot(side, z, k, n), more: n > 3 && k === 0 ? here.length : 0 })); } return out;
}
function pick(ctx) {
  const v = ctx.view; syncAll(v); const men = M.men[0], S0 = standing(v); let held = null, to = null, stay = false, drag = null, swallow = false, B = null, last = 0, locked = false, pic = null, next = null;
  const again = M.restart; M.restart = false; M.held = null;
  const root = el(`<div class="pitchboard">${PLACES.map((z) => { const [a, b] = S0.counts[z], g = S0.tags[z]; return `<button class="zone ${z < 3 ? 'top' : 'bot'}" data-opt data-z="${z}" aria-label="${cap(NAME[z % 3])}, ${z < 3 ? 'their' : 'your'} half: you ${a}, rival ${b}.${g ? ` ${g.main}, ${g.sub}.` : ''}"></button>`; }).join('')}</div>`), zones = [...root.children];
  const ask = el('<div class="ask" aria-live="polite"></div>'), pair = el('<div class="pair"><button class="plain" data-opt data-stay>Stay</button><div data-lock></div></div>'), stayB = pair.firstElementChild;
  const targets = () => (held ? engine.placesFrom(v, held.place) : []), legal = (z) => targets().includes(z), move = () => engine.moveKey(held.place, to);
  const steps = new Map(); // tags for the man in hand
  const paint = () => {
    next = to === null ? null : moved(v, move()); steps.clear(); for (const z of targets()) steps.set(z, stepTag(v, engine.moveKey(held.place, z)));
    zones.forEach((b, z) => { b.classList.toggle('go', legal(z)); b.classList.toggle('picked', z === to); b.classList.toggle('on', z === to || (locked && !!held && z === held.place)); });
    stayB.classList.toggle('on', stay);
    ask.textContent = stay ? sentence(v, 'stay') : to !== null ? sentence(v, move()) : held ? `Where does ${held.n} step? The tags show what happens if they stay still.`
      : `${again ? 'Everyone lines up again.' : v.role === 'attack' ? 'Attack the top goal.' : 'Guard the bottom goal.'} Move one man. ${sentence(v, 'stay', 'If nobody moves,')}`;
    pic?.paint(); // with less motion nothing repaints by itself
  };
  const clear = () => { if (to !== null || stay) ctx.select(null); to = null; stay = false; };
  const hold = (m) => { clear(); held = m; M.held = m; if (m) { ctx.snd.play('tap'); ctx.buzz(6); } paint(); };
  const go = (z) => { to = z; stay = false; ctx.select(move(), `${held.n} ${step(held.place, z)}`); paint(); };
  const manAt = (z, x) => men.filter((m) => m.place === z).map((m) => [Math.abs(m.px - x), m]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  const tap = (z, x) => {
    if (held && z === held.place) { const other = manAt(z, x); return hold(other && other !== held && x > 0 ? other : null); }
    if (held && legal(z) && z !== to) return go(z);
    const m = manAt(z, x); if (m) hold(m); else if (held && z !== to) hold(null);
  };
  const spotOf = (e) => { const r = root.parentNode.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  root.onclick = (e) => { if (swallow) { swallow = false; return; } const b = e.target.closest('[data-z]'); if (b && !ctx.over) tap(+b.dataset.z, e.detail ? spotOf(e)[0] : -1); };
  // Drag: any man of mine, straight from where he stands. It still needs Lock.
  root.onpointerdown = (e) => { swallow = false; if (drag || ctx.over || !B || !e.isPrimary || e.button > 0) return; const [x, y] = spotOf(e), z = B.at(x, y), m = z < 0 ? null : manAt(z, x); if (m) drag = { id: e.pointerId, m, x0: x, y0: y, x, y, on: false }; };
  root.onpointermove = (e) => {
    if (!drag || e.pointerId !== drag.id) return; if (ctx.over) { drag = null; return; } [drag.x, drag.y] = spotOf(e);
    if (!drag.on && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 9) { drag.on = true; try { root.setPointerCapture(e.pointerId); } catch { /* already gone */ } hold(drag.m); }
    if (drag.on) { const z = B.at(drag.x, drag.y); zones.forEach((b, i) => b.classList.toggle('picked', i === z && legal(i))); if (ctx.calm) pic?.paint(); }
  };
  const drop = (e, ok) => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (!d.on) return; swallow = true; setTimeout(() => { swallow = false; }, 60); if (ctx.over) return; const z = B.at(d.x, d.y); if (ok && legal(z)) go(z); else paint(); };
  root.onpointerup = (e) => drop(e, true); root.onpointercancel = (e) => drop(e, false); root.onlostpointercapture = (e) => drop(e, false);
  stayB.onclick = () => { held = null; M.held = null; to = null; stay = true; ctx.select('stay', 'Nobody moves'); paint(); };
  ctx.ends = () => { drag = null; locked = true; paint(); };

  pic = ctx.scene((c, W, H, t) => {
    B = board(W, 0, H); const dt = Math.min(60, t - last), k = ctx.calm ? 1 : 1 - Math.exp(-dt / 70); last = t;
    const S = { ...S0, tags: S0.tags.slice(), ball: restBall(B, v.ball === v.seat ? 0 : 1) }; if (next) { S.counts = next.counts; S.wash = S.wash.slice(); for (const z of next.stale) S.tags[z] = S.wash[z] = null; } for (const [z, g] of steps) S.tags[z] = g;
    S.men = place(B, to ?? -1).map((q) => {
      const { m } = q; if (m.fx === undefined || M.size !== `${W}x${H}`) { if (m.fx === undefined || ctx.calm) { m.fx = q.x / W; m.fy = q.y / H; } }
      m.fx += (q.x / W - m.fx) * k; m.fy += (q.y / H - m.fy) * k; m.px = m.fx * W; const own = m === held, d = own && drag?.on;
      return { ...q, n: m.n, look: m.look, hide: q.hide && !own, x: d ? drag.x : m.fx * W, y: d ? drag.y + q.h * 0.42 : m.fy * H, ring: own, lift: own ? 9 : 0, top: d, alpha: locked && !own ? 0.6 : undefined };
    });
    M.size = `${W}x${H}`;
    if (to !== null && !drag?.on) { // where he will stand, and how he gets there
      const n = men.filter((m) => m.place === to).length + 1, g = B.spot(0, to, n - 1, n), from = S.men.find((q) => q.m === held), dx = g.x - from.x, dy = g.y - from.y, len = Math.hypot(dx, dy) || 1, y0 = from.h * 0.45, vert = Math.abs(dy) > Math.abs(dx), s0 = from.h * (vert ? 0.62 : 0.36), s1 = g.h * (vert ? 0.42 : 0.3);
      S.men.push({ side: 0, ...g, hide: false, x: n > 3 ? g.x + B.zw * 0.2 : g.x, n: held.n, look: held.look, alpha: 0.62, ring: true });
      S.arrow = [[from.x + dx / len * s0, from.y - y0 + dy / len * s0], [g.x - dx / len * s1, g.y - y0 - dy / len * s1]];
    }
    drawBoard(c, B, S, ctx.calm ? 0 : t);
  }, { loop: true });
  ctx.stage.append(root); ctx.dock.append(ask, el(`<div class="sofar"><span>Rival so far${v.recent.length ? '' : ': nothing yet'}${v.recent.length > 1 ? '<small>latest first</small>' : ''}</span>${v.recent.map(chip).join('')}</div>`), pair); paint();
}

/* ---------------------------------------------------------------- the reveal */
const HIT = 1000, CHANGE = 1900, TOP = 82;
function words(ctx, e, over, next) {
  const mine = e.ball === ctx.me, L = e.lanes[0], left = ctx.before.turnsLeft, def = 1 - e.ball, more = (l) => e.shapes[def][3 + l] > ctx.before.shapes[def][3 + l];
  if (e.result === 'goal') return { shout: mine ? 'Goal!' : 'Goal', size: 76, good: mine, why: e.reason === 'two_extra' ? `Two extra men ${on([L])}.` : `The ${NAME[L]} was open twice running.`, how: e.reason === 'two_extra' ? `two extra men ${on([L])}` : `${NAME[L]} lane, open twice running` };
  const shut = e.openBefore.filter((l) => !e.open.includes(l));
  if (over) {
    const free = next ? next.open : [];
    return { shout: next ? (mine ? 'Ball lost' : 'You have it!') : mine ? 'No goal' : 'Held them!', good: !mine, big: true, why: `${mine ? 'Your' : 'Their'} ${ctx.view.config.turns} turns are up.${next ? (mine ? ' They attack now.' : ' You attack now.') : ''}`, why2: free.length ? (mine ? `They start with the ${list(free)} open.` : `You start with the ${list(free)} open.`) : next ? 'Everyone stays where he is.' : '' };
  }
  if (e.open.length) return { shout: mine ? 'Open!' : 'Danger!', good: mine, big: e.open.length > 1, why: e.open.length > 1 ? `The ${list(e.open)} are open.` : `The ${NAME[e.open[0]]} is open. ${mine ? 'Hold it next turn: goal.' : 'Close it next turn.'}`, why2: e.open.length > 1 ? (mine ? 'Next turn, any lane still open is a goal.' : 'Next turn, any lane still open is their goal.') : '' };
  if (shut.length) return { shout: 'Closed', good: !mine, why: more(shut[0]) ? `${mine ? 'They' : 'You'} got a man back ${on([shut[0]])}.` : `The gap ${on([shut[0]])} is gone.` };
  return { shout: 'No gap', good: null, why: `Every lane is covered. ${left - 1 === 1 ? 'One turn' : `${left - 1} turns`} left.` };
}
function reveal(ctx) {
  const e = ctx.event('turn'); if (!e) return null;
  const b = ctx.before, a = ctx.after, mine = e.ball === ctx.me, base = mine ? 0 : 3, start = ctx.event('attack_start'), over = e.result !== 'goal' && !!ctx.event('attack_end'), kept = !!start && !start.reset, goal = ctx.event('goal');
  syncAll(b); const movers = [null, null];
  const from = (B) => new Map(place(B).map((q) => [q.m, q])), before = M.men.map((ms) => ms.map((m) => m.place));
  [ctx.mine, ctx.theirs].forEach((mv, s) => { const p = engine.parseMove(mv); if (!p) return; const m = s === 0 && M.held?.place === p[0] ? M.held : M.men[s].filter((x) => x.place === p[0]).at(-1); if (m) { movers[s] = m; m.place = p[1]; } });
  const after = M.men.map((ms) => ms.map((m) => m.place)); M.held = null; M.restart = !!start?.reset;
  // the two layouts, for any board size
  const layout = (B, places) => { const now = M.men.map((ms) => ms.map((m) => m.place)); M.men.forEach((ms, s) => ms.forEach((m, i) => { m.place = places[s][i]; })); const r = from(B); M.men.forEach((ms, s) => ms.forEach((m, i) => { m.place = now[s][i]; })); return r; };
  const S1 = standing(b), S2 = kept && over ? standing(a) : null, wAfter = PLACES.map((z) => [e.shapes[ctx.me][z], e.shapes[ctx.them][(z + 3) % 6]]);
  const checked = Array(6).fill(null), wash = Array(6).fill(null);
  for (const l of LANES) {
    const z = base + l, hit = e.lanes.includes(l), two = e.gaps[l] >= b.config.goalAt;
    if (hit) { checked[z] = { main: two ? 'Two extra men' : 'Still open', sub: two ? 'goal at once' : 'twice: goal', style: mine ? 'you' : 'rival' }; wash[z] = { side: mine ? 0 : 1, hot: 1 }; }
    else if (e.open.includes(l)) { checked[z] = { main: 'Open', sub: over ? 'too late' : mine ? 'hold it: goal' : 'close it or goal', style: mine ? 'you' : 'rival' }; wash[z] = { side: mine ? 0 : 1 }; }
    else checked[z] = e.openBefore.includes(l) ? { main: 'Closed', style: 'white' } : { main: 'Covered', style: 'quiet' };
  }
  const lane = goal ? goal.lane : -1, w = words(ctx, e, over, S2 ? a : null), scorer = goal ? M.men[mine ? 0 : 1].filter((m) => m.place === lane).at(-1) : null;
  if (!mine) { const o = e.openBefore; M.opened += o.length; M.closed += o.filter((l) => !e.lanes.includes(l) && !e.open.includes(l)).length; }
  // the shout goes to the half that is not being checked; when the ball changes hands, on the halfway line
  ctx.stage.classList.add(over && S2 ? 'say-mid' : mine ? 'say-low' : 'say-high');
  const memo = {};
  const draw = (c, W, H, t) => {
    c.fillStyle = C.night; c.fillRect(0, 0, W, H); crowd(W, TOP + 6, { top: 4, seed: 41 }).draw(c, t, { sway: false, jump: goal && t > HIT + 380 && !ctx.calm ? 1 : 0, side: mine ? 'you' : 'rival' }); c.fillStyle = '#0C1B3380'; c.fillRect(0, 0, W, TOP);
    const y = mix(0, TOP, ctx.calm ? 1 : ease(t / 280)), B = board(W, y, H - TOP), key = `${W}|${H}|${y}`; if (memo.key !== key) Object.assign(memo, { key, p: layout(B, before), q: layout(B, after) });
    const k = ease(span(t, 340, 820)), done = t >= 820, hit = t >= HIT, flip = S2 ? span(t, CHANGE, CHANGE + 250) : 0, pop = ctx.calm ? 0 : 1 - span(t, 820, 1000), tagPop = ctx.calm ? 0 : 1 - span(t, HIT, HIT + 200);
    const S = flip > 0 ? { ...S2, top: mix(S1.top, S2.top, flip) } : { top: S1.top, counts: done ? wAfter : S1.counts, pops: done && pop ? PLACES.map((z) => (wAfter[z].join() !== S1.counts[z].join() ? pop : 0)) : null, tags: S1.tags.slice(), wash: S1.wash.slice() };
    if (!flip && done) for (const z of PLACES) { const on = Math.floor(z / 3) === (mine ? 0 : 1); S.tags[z] = on ? (hit ? { ...checked[z], pop: tagPop } : null) : hit ? null : S1.tags[z]; if (hit) S.wash[z] = on ? wash[z] : null; }
    if (flip > 0 && flip < 1) S.tags = S.tags.map((g) => g && { ...g, pop: 1 - flip });
    if (done && !hit && !ctx.calm) S.scan = { zones: LANES.map((l) => l + base), a: Math.sin(span(t, 820, HIT) * Math.PI) };
    S.men = [...memo.p].map(([m, p]) => { const q = memo.q.get(m), moving = movers.includes(m), joy = goal && t > HIT + 420 && (q.side === 0) === mine; return { side: q.side, n: m.n, look: m.look, x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), h: mix(p.h, q.h, k), hide: q.hide && k >= 1 || (p.hide && !moving) || (q.hide && !moving), more: k >= 1 ? q.more : moving ? 0 : p.more, lift: moving && k < 1 ? Math.abs(Math.sin(k * Math.PI * 2)) * 7 : joy && !ctx.calm ? Math.abs(Math.sin(t / 110)) * 6 : 0, ring: moving && q.side === 0 && t < HIT, top: moving && k < 1, happy: joy && q.side === 1, sad: goal && mine && q.side === 1 && t > HIT + 420, arms: joy ? [2.6, 2.6] : undefined }; });
    S.ball = restBall(B, flip > 0.5 ? (a.ball === ctx.me ? 0 : 1) : mine ? 0 : 1); if (flip > 0 && flip < 1) S.ball.rot = flip * 6;
    if (goal && t >= HIT) { // the ball runs through the lane that scored and into the net
      const u = ease(span(t, HIT + 40, HIT + 480)), d = mine ? -1 : 1, x0 = 8 + B.zw * (lane + 0.5), y0 = y + B.half, x1 = W / 2 + (lane - 1) * B.zw * 0.22, y1 = mine ? y + 9 : y + B.h - 9, my = y1, q = (s) => [(1 - s) ** 2 * x0 + 2 * s * (1 - s) * x0 + s * s * x1, (1 - s) ** 2 * y0 + 2 * s * (1 - s) * my + s * s * y1], [bx, by] = q(u);
      S.arrowOf = mine ? 0 : 1; S.arrow = u > 0.12 ? [[x0, y0], [x0 + (bx - x0) * 0.1, mix(y0, by, 0.55)], [bx, by - d * 6]] : null; S.ball = { x: bx, y: by, r: 9 * B.u, rot: u * 9, above: true };
    }
    drawBoard(c, B, S, ctx.calm ? 0 : t);
  };
  const name = (s) => (movers[s] ? `${movers[s].n} ${call(null, s ? ctx.theirs : ctx.mine)}` : 'Stays');
  return {
    calls: [{ label: 'You', value: name(0) }, { label: 'Rival', value: name(1) }], draw, hit: HIT, hold: 1300, ...w,
    big: w.big || !!goal, at: [[340, 'pass'], ...(goal ? [[HIT + 60, 'kick'], [HIT + 420, 'net']] : over && S2 ? [[CHANGE, 'whistle']] : [])],
    goals: goal ? [{ mine, score: goal.score, man: scorer, how: w.how }] : [],
  };
}

/* ---------------------------------------------------------------- cards, result */
function cards(events, ctx) {
  const v = ctx.view, s = `<b>You ${v.score[ctx.me]}, Rival ${v.score[ctx.them]}</b>`, out = [], first = (x) => (x === ctx.me ? 'You have the ball first.' : 'They have the ball first.');
  for (const e of events) {
    if (e.type === 'half') out.push({ title: 'Half time', lines: [s, `Everyone lines up again. ${first(v.ball)}`], cue: 'half' });
    if (e.type === 'extra_time') out.push({ title: 'Extra time', lines: [s, `Round ${e.round} of ${e.rounds}. One attack each. Lead after both and you win.`, first(e.first)], ms: 3000, cue: 'half' });
  }
  return out;
}
function result(ctx) {
  const v = ctx.view, r = v.result, won = r.winner === ctx.me, [a, b] = [r.lanesMade?.[ctx.me], r.lanesMade?.[ctx.them]];
  const how = { goals: `${won ? 'more' : 'fewer'} goals from ${v.config.attacks} attacks each.`, extra_time: `extra time, round ${v.extra}.`, open_lanes: `level after extra time. ${won ? 'You' : 'They'} opened more lanes: ${Math.max(a, b)} to ${Math.min(a, b)}.`, draw: `level after extra time, and ${a} open lanes each.` }[r.how] ?? '';
  return [[r.winner === null ? 'Draw:' : won ? 'Won by:' : 'Lost by:', how], ['Your read:', M.opened ? `you closed ${M.closed} of the ${plural(M.opened, 'gap')} they opened.` : 'they never opened a lane against you.']];
}

export default {
  firstTurnClockFactor: 2,
  reveal_ms: { routine: 2600, big: 3400 },
  how: ['Get more attackers than defenders in a lane. Each turn you both move one man one step, in secret.', 'One extra man opens the lane. Still open next turn: goal. Two extra men: goal at once.', 'After three turns they get the ball, and men you left forward are not defending. Three attacks each.'],
  before() { newMatch(); },
  turn(v) {
    const att = v.role === 'attack', n = v.config.turns, no = v.config.attacks - v.attacksLeft[v.ball] + 1;
    return { role: att ? 'Attack' : 'Defend', def: !att, prompt: 'Pick a man', where: `<span class="left" aria-label="${v.turnsLeft} turns left">Turns left<span class="dots">${LANES.slice(0, n).map((i) => `<i class="${i < v.turnsLeft ? '' : 'o'}"></i>`).join('')}</span></span><span class="where">${v.extra ? `Extra time, round ${v.extra}` : `${att ? 'Your' : 'Their'} attack ${no} of ${v.config.attacks}`}</span>` };
  },
  pick, locked: (ctx) => ctx.ends?.(), reveal, cards, result,
  progress: (v) => (v.extra ? 1 : v.attack / (2 * v.config.attacks)),
};
