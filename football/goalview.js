/* THE GOAL, seen from behind the penalty taker. The same men, clock and orders as Scene (pitch.js), another camera.
   x: metres, 34 = middle. y: metres out from the line, 0 = the line, 11 = the spot. h: height, 0 grass to 5.6 bar. */
import { Scene, GOAL, turf } from './pitch.js';
import { MOVES, blend, bones, paint, shadow, ball as drawBall, clamp, mix, keys } from './rig.js';
const { sin, cos, PI, max, min, abs, exp, hypot } = Math, TILT = 0.2, FAR = 33;
/** The six places, in the engine's order: x from the middle, height. */
export const PLACE = [[-5.5, 4.1], [0, 4.1], [5.5, 4.1], [-5.5, 1.45], [0, 1.45], [5.5, 1.45]];

export class GoalScene extends Scene {
  /** Everything follows from the free picture, so the goal glides when a panel opens. */
  geo(at = this.insetNow || [0, 0]) {
    const { W, H } = this, [a, b] = at, free = H - a - b, head = this.bare ? 8 : 42, gw = W - 28, gh = max(60, min(gw * 0.68, free - head - (this.bare ? 26 : 62))), gy = a + head, line = gy + gh, spot = min(line + gw * 0.62, H - b - (this.bare ? 14 : 24));
    const f = FAR / (FAR - 11), top = line - (spot - line) / (f - 1); return { gx: 14, gy, gw, gh, line, spot, top, m: gw / (GOAL.half * 2) };
  }
  f(y) { return FAR / (FAR - min(y, 26)); }
  XY(x, y) { const g = this.geo(), f = this.f(y); return [this.W / 2 + (x - 34) * g.m * f, g.top + (g.line - g.top) * f]; }
  sAt(y) { return this.geo().gh * 0.76 / 2.3 * this.f(y); }
  up(h, y) { return typeof h === 'number' ? h / GOAL.high * this.geo().gh * this.f(y) : PI; }
  /** Where a place is on the screen once the picture has come to rest. */
  place(i, now = false) { const g = this.geo(now ? this.insetNow : this.inset); return [this.W / 2 + PLACE[i][0] * g.m, g.line - PLACE[i][1] / GOAL.high * g.gh]; }
  /** The keeper goes for a point. His hands are really there when the ball is: the end of the dive is worked out from his bones. */
  keep(id, { x = 0, h = 1.5, ms = 400 } = {}) {
    const m = this.man(id), d = 34 + x - m.x, sg = Math.sign(d) || 1, wide = abs(d) > 2, name = wide ? 'dive' : h > 3 ? 'jump' : 'smother', o = { dir: -sg, high: wide ? clamp((h - 0.8) / 3.4) : 0.7, face: PI, stay: true }, J = bones(MOVES[name]({ p: 0.5, t: 0, x: 0, ph: 0, v: 0, ...o }), PI, TILT), u = this.sAt(m.y) * 0.023, g = this.geo();
    const hx = (J.lhand[0] + J.rhand[0]) / 2 * u, hy = -(J.lhand[1] + J.rhand[1]) / 2 * u; this.act(id, name, ms * 2, o); m.lift = (this.up(h, m.y) - hy) / u;
    const to = wide ? 34 + x - hx / g.m : 34 + x; m.go = { pts: [[m.x, m.y], [to, m.y]], t0: this.now + ms / 5000, d: ms / 1250, e: 'out', face: null }; m.home = [to, m.y]; m.sway = 0; return this;
  }
  move(m, dt) { if (m.act?.name === 'dive') { const o = m.act.o; o.top ??= o.high; o.high = o.top * keys((this.now - m.act.t0) / m.act.d, [[0.56, 1], [0.92, 0]]); } // he comes down flat, however high he flew
    super.move(m, dt); if (m.lift && m.act && ['dive', 'jump', 'smother'].includes(m.act.name)) { const p = clamp((this.now - m.act.t0) / m.act.d), k = keys(p, [[0.12, 0], [0.5, 1], [0.86, 0], [1, 0]]); if (this.b.held === m.id && m.act.name === 'jump') m.pose = blend(p < 0.5 ? m.pose : { ...m.pose, la: 0.12, ra: 0.12, ls: 2.85, rs: 2.85, le: 0.25, re: 0.25 }, { ...MOVES.hold({ t: this.now }), lift: m.pose.lift }, clamp((p - 0.52) / 0.24)); m.pose = { ...m.pose, lift: max(0, m.pose.lift + m.lift * k) }; } }
  /** Where his hands are now, in metres. */
  hands(m) { const J = bones(m.pose, m.H, TILT), u = this.sAt(m.y) * 0.023, g = this.geo(); return [m.x + (J.lhand[0] + J.rhand[0]) / 2 * u / (g.m * this.f(m.y)), m.y + 0.2, max(0.3, -(J.lhand[1] + J.rhand[1]) / 2 * u / this.up(1, m.y))]; }
  step(dt) { super.step(dt); const b = this.b; if (b.held) { const [x, y, h] = this.hands(this.man(b.held)); Object.assign(b, { x, y, h, vh: 0 }); } this.joy = max(0, (this.joy || 0) - dt * 0.35); }

  draw() {
    const { c, W, H } = this; if (!W) return; const d = this.dpr, g = this.geo(), sh = this.shake > 0 && !this.calm ? [sin(this.now * 71) * this.shake * 5, cos(this.now * 57) * this.shake * 5] : [0, 0]; c.setTransform(d, 0, 0, d, 0, 0); c.translate(...sh);
    this.back(c, g); for (const f of this.under) f(c, this);
    const list = [...this.men.values()].filter((m) => m.shown > 0.02).map((m) => { const [x, y] = this.XY(m.x, m.y), s = this.sAt(m.y) * m.scale; return { m, x, y, s, J: bones(m.pose || MOVES.idle({ t: 0, x: 0 }), m.H, TILT) }; }).sort((a, b) => a.y - b.y);
    const z = this.sc; z.setTransform(d, 0, 0, d, 0, 0); z.clearRect(0, 0, W, H); z.fillStyle = z.strokeStyle = '#0B2A14'; z.lineCap = z.lineJoin = 'round'; z.save(); z.beginPath(); z.rect(-20, g.line, W + 40, H); z.clip(); for (const q of list) if (q.m.shown > 0.5) shadow(z, q.J, q.x, q.y, q.s); z.restore(); c.globalAlpha = 0.24; c.drawImage(this.sh, 0, 0, W, H); c.globalAlpha = 1;
    const b = this.b, [bx, by] = this.XY(b.x, b.y), r = clamp(this.sAt(b.y) * 0.165, 3, 20), hp = this.up(b.h, b.y), B = () => { if (b.show) drawBall(c, bx, by - r * 0.85 - hp, r, b.r); };
    if (b.show && b.y > -0.3) { c.fillStyle = 'rgba(11,42,20,.32)'; c.beginPath(); c.ellipse(bx + r * 0.5 + hp * 0.5, by - r * 0.1, r * 1.2, r * 0.45, 0, 0, 7); c.fill(); }
    for (const f of this.fx) turf(c, f, ...this.XY(f.x, f.y), this.sAt(f.y));
    let done = false; if (b.y < -0.2) { B(); done = true; this.netting(c, g, 0.5); } this.posts(c, g);
    for (const q of list) { if (!done && b.y < q.m.y && !b.held) { B(); done = true; } c.globalAlpha = q.m.shown; paint(c, q.J, q.m, q.x, q.y, q.s, q.m.H); c.globalAlpha = 1; } if (!done) B();
    for (const f of this.over) f(c, this); this.plates(c, list); c.setTransform(d, 0, 0, d, 0, 0); this.sun(c);
  }
  /** The stand, the net and the grass. */
  back(c, g) {
    const { W, H } = this, wall = g.line - g.gh * 0.1; c.fillStyle = '#2C6153'; c.fillRect(-20, -20, W + 40, g.line + 22); c.fillStyle = '#3F7C69'; c.beginPath(); c.moveTo(-20, -20); c.lineTo(W + 20, -20); c.lineTo(W + 20, g.gy + g.gh * 0.12); c.lineTo(-20, g.gy + g.gh * 0.38); c.fill();
    const j = this.calm ? 0 : this.joy || 0, R = W / 44; for (let row = 0; row < 7; row++) { const y0 = wall - (6.4 - row) * R * 3.1; if (y0 < -R * 2) continue; for (let i = -1; i < 18; i++) { const n = (i * 7 + row * 13) % 5, x = (i + (row % 2) * 0.5) * W / 16, y = y0 - abs(sin(this.now * (7 + n * 0.7) + i * 1.7 + row)) * j * R * 1.5 - sin(this.now * 0.9 + i * 2.1 + row) * 0.6; c.fillStyle = ['#275648', '#2A5B4D', '#245144', '#2F6656', '#275648'][(n + 5) % 5]; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); c.beginPath(); c.ellipse(x, y + R * 2.1, R * 1.7, R * 1.25, 0, PI, 0); c.fill(); } }
    c.fillStyle = '#1C4539'; c.fillRect(-20, wall, W + 40, g.line - wall + 2); this.netting(c, g, 0.36);
    c.fillStyle = '#588F34'; c.fillRect(-20, g.line, W + 40, H - g.line + 20); c.fillStyle = '#66A03C'; for (const [a, b] of [[1.4, 4.2], [7.4, 10.8], [14.4, 18.6]]) { const y = this.XY(34, a)[1], e = this.XY(34, b)[1]; c.fillRect(-20, y, W + 40, e - y); }
    c.fillStyle = '#FFFDF2'; c.fillRect(-20, g.line - 1, W + 40, 4.5); const [sx, sy] = this.XY(34, 11); c.globalAlpha = 0.92; c.beginPath(); c.ellipse(sx, sy, 11, 4.2, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  netting(c, g, alpha) {
    const n = this.net, bx = this.W / 2 + (n.x - 34) * g.m, by = g.line - n.h / GOAL.high * g.gh, amp = n.a * g.gh * 0.045, P = (u, v) => { const x = g.gx + g.gw * mix(u, 0.05 + u * 0.9, v * 0.6), y = g.gy + (g.gh - 7) * v; if (!amp) return [x, y]; const dx = x - bx, dy = y - by, q = exp(-(dx * dx + dy * dy) / (g.gh * g.gh * 0.05)); return [x - dx * q * 0.22 * n.a * 0.8, y + amp * q - dy * q * 0.18 * n.a * 0.8]; };
    c.save(); c.globalAlpha = alpha; c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); for (let i = 1; i < 24; i++) for (let j = 0; j <= 12; j++) { const p = P(i / 24, j / 12); j ? c.lineTo(...p) : c.moveTo(...p); } for (let j = 1; j < 15; j++) for (let i = 0; i <= 20; i++) { const p = P(i / 20, j / 15); i ? c.lineTo(...p) : c.moveTo(...p); } c.stroke(); c.restore();
  }
  posts(c, g) {
    const { gx, gy, gw, line } = g, w = max(5, gw * 0.024), rect = (o, k, col) => { c.strokeStyle = col; c.lineWidth = k; c.beginPath(); c.moveTo(gx + o, line + 2); c.lineTo(gx + o, gy + o); c.lineTo(gx + gw + o, gy + o); c.lineTo(gx + gw + o, line + 2); c.stroke(); }; c.save(); c.lineJoin = 'round'; c.strokeStyle = 'rgba(11,42,20,.22)'; c.lineWidth = w * 0.8; c.beginPath(); c.moveTo(gx, line + 3); c.lineTo(gx + gw * 0.27, line + gw * 0.1); c.moveTo(gx + gw, line + 3); c.lineTo(gx + gw * 1.27, line + gw * 0.1); c.stroke(); rect(0, w, '#fff'); rect(w * 0.32, w * 0.3, '#B9C4BE'); c.restore();
  }
}

/* ---------- one penalty ---------- */
/** Keeper on his line, taker behind the ball. */
export function setUp(S, { taker, keeper, side, from = -1, num = 9 }) {
  S.clear(); S.men.clear(); S.over = []; S.net.a = S.net.v = 0; S.b.held = null; S.attack = null; S.ringOn = false; const other = side === 'you' ? 'rival' : 'you';
  S.add([{ id: 'k', side: other, who: keeper, gk: true, x: 34, y: 0.5 }, { id: 't', side, who: taker, num, scale: S.H < 720 ? 0.8 : 1, x: 34 + from * 4.4, y: 17.5 }]); S.men.get('t').H = 0; S.men.get('k').H = PI; for (const m of S.men.values()) { m.sway = 0; m.shown = 0; m.shownTo = 1; } S.act('k', 'ready', null, { face: PI, walk: true }); S.look('t', [34, 0]); S.ballAt(34, 11); return S;
}
/**
 * The run-up, the shot, the dive and what comes of it. spot, dive: 0 to 5. saved, reason as the engine says.
 * Returns ms: hit (he strikes it), word (it is decided), end.
 */
export function penalty(S, { spot, dive, saved, reason, side = 'you' }) {
  const [px, ph] = PLACE[spot], [dx, dh] = PLACE[dive], out = Math.sign(px), tight = !saved && reason !== 'far', x = px + (tight ? out * 1.5 : 0), h = clamp(ph + (tight ? (ph > 3 ? 0.75 : -0.85) : 0), 0.35, 4.95), run = 980, hit = run + 190, fly = 430, word = hit + fly, t = S.man('t'), from = Math.sign(t.x - 34) || -1;
  S.sound('whistle'); S.go('t', [[34 + from * 3, 15.2], [34 + from * 1.5, 12.4]], run, { ease: 'in', face: null });
  S.at(run, () => { S.act('t', 'kick', 190 / 0.42, { power: 1.05, foot: from < 0 ? 1 : -1, face: 0 }); }); S.at(run + 60, () => S.free('k'));
  S.at(hit, () => { S.sound('kick'); const b = S.b; b.fly = { a: [b.x, b.y], h0: 0, to: [34 + x, saved ? 0.7 : -0.6], id: null, then: null, t0: S.now, d: fly / 1000, high: ph > 3 ? 0.9 : 0.25, end: h, curl: out * -0.9 || 0.5, e: 'shot', spin: 2 }; b.by = null; S.dust(34, 11, 6); S.go('t', [[34 + from * 1.6, 10.4], [34 + from * 3.5, 11.6]], 760, { ease: 'line', face: [34, 0] }); });
  S.at(hit + 30, () => S.keep('k', saved ? { x: px, h: ph, ms: fly - 30 } : { x: dx, h: dh, ms: fly - 30 }));
  if (saved) S.at(word, () => { S.sound('glove'); S.shake = 0.5; if (reason === 'exact') S.b.held = 'k'; else { const o = out || (Math.random() < 0.5 ? -1 : 1); S.b.fly = { a: [S.b.x, S.b.y], h0: S.b.h, to: [34 + o * 13.5, 4], id: null, then: null, t0: S.now, d: 0.55, high: 2.2, end: ph > 3 ? 5.5 : 0, curl: 0, e: 'line', spin: 1 }; } });
  else S.at(word, () => { S.bulge(34 + x, h, 1.1); S.shake = 0.35; S.b.y = -1.6; S.b.h = h; S.b.vh = -2; });
  const cheer = side === 'you' ? !saved : saved, after = word + (saved ? 620 : 380); S.at(word + 60, () => { S.joy = cheer ? 1 : 0.35; });
  if (saved) { S.at(word + 160, () => { S.act('t', 'head', null, { face: null }); S.mood('t', 'grim'); }); S.at(after, () => { const k = S.man('k'); k.lift = 0; if (S.b.held && !out) S.act('k', 'hold', null, { face: PI }); else S.act('k', 'smother', 900, { face: PI }); S.at(230, () => { S.mood('k', 'roar'); S.act('k', S.b.held ? 'hold' : 'roar', null, { face: PI }); }); if (S.b.held) S.at(900, () => { S.b.held = null; S.b.show = true; S.b.y = 1.4; S.b.h = 3; S.b.vh = -4; S.act('k', 'punch', null, { face: PI }); }); }); }
  else { const moves = ['knees', 'roar', 'punch', 'dance', 'sky', 'plane'], mv = moves[Math.floor(S.now * 7 + spot * 5 + dive) % moves.length]; S.at(after, () => { S.mood('t', 'roar'); S.go('t', [34 + from * (S.H < 720 ? 3.7 : 2.7), S.H < 720 ? 11.4 : 13.2], 420, { ease: 'out', face: [34, 60] }); }); S.at(after + 380, () => S.act('t', mv === 'plane' ? 'roar' : mv, null, { face: PI })); S.at(word + 760, () => { S.man('k').lift = 0; S.mood('k', 'grim'); S.act('k', dive % 3 === 1 ? 'hips' : 'beaten', null, { face: PI }); }); }
  return { hit, word, end: after + 1250 };
}
