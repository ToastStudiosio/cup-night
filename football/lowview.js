/* THE LOW CAMERA of Build-Up: an eye on the grass behind the man who plays, a stand, a goal that comes nearer. After docs/v3/design/low.js.
   Ground in metres: x across (0 = middle of the picture), z away from us (0 = the near man), h up. Everything painted on the pitch hangs on gz, the way to the far goal line.
   Orders are written for the whole picture at once: shot() moves the camera, cast() says who is where, lanes() which arrows lie there. Anything not named again leaves. */
import { Scene } from './pitch.js';
import { MOVES, blend, bones, paint, shadow, ball as drawBall, ROT, roll, clamp, mix, ease, easeIO, facePic, facesDrawn } from './rig.js';
const { min, max, sin, cos, PI, hypot, abs, atan2 } = Math, NEAR = 0.7;
const turnTo = (a, b, k) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + clamp(d, -k, k); };
/** A point on a lane [[x, z, h?] x 3], t from 0 to 1. */
export const along = ([p, q, r], t) => { const u = 1 - t; return [0, 1, 2].map((i) => u * u * (p[i] || 0) + 2 * u * t * (q[i] || 0) + t * t * (r[i] || 0)); };
/** Small phones have less picture: everything that depends on it asks here. */
export const small = (H) => H < 700;
/** The five places the camera stands. sh: px the panel covers from below. */
export function camera(kind, W, H, sh = 0) {
  const s = small(H), F = W * 1.28;
  if (kind === 'attack' || kind === 'defend') { const at = kind === 'attack', hz = s ? 148 : 172, d = at ? (s ? 4.6 : 4) : 3.9, feet = H - sh - (s ? (at ? 10 : 8) : at ? 22 : 14); return { F, d, hz, h: (feet - hz) / (F / d) }; }
  if (kind === 'reveal') return { F: W * 1.25, d: 5.6, h: 3.1, hz: s ? 134 : 168 };
  if (kind === 'first') return { F: W * 1.25, d: 5.6, h: 3.1, hz: 150 };
  if (kind === 'over') { const q = min(W / 375, (H - sh) / 536); return { F: 480 * q, d: 4.2, h: 2.3, hz: 262 * (H - sh) / 536 }; }
  if (kind === 'art') return { F: W * 1.5, d: 4.4, h: (H * 0.94 - H * 0.34) / (W * 1.5 / 4.4), hz: H * 0.34 };
  const q = min(W / 375, H / 812); return kind === 'extra' ? { F: 500 * q, d: 4.6, h: 2.45, hz: H * 0.37 } : { F: 500 * q, d: 4.6, h: 2.35, hz: H * 0.406 };
}
const SHIRTS = ['#F4EBDD', '#FF8A4A', '#3D66D8', '#E9C46A', '#DDE6E0', '#B9543A', '#4F8A6A', '#22384F'], SKINS = ['#F0C49C', '#C98B5E', '#8A5A3A', '#5E3A26'], ROWS = 9;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };

export class LowScene extends Scene {
  constructor(host, o) { super(host, o); this.kind = 'reveal'; this.sh_ = 288; this.gz = 28; this.joy = 0; this.tw = null; this.ways = []; this.bulgeAt = null; this.b = { x: 0, z: -9, h: 0, k: 1.2, r: ROT, show: false }; this.ready = true; this.plain = false; }
  room() { return this; } // the panel's height comes with every shot
  size() { this.bg = null; super.size(); }

  /* ----- orders ----- */
  /** Move the camera. gz: metres to the goal line. ms 0 = cut there. */
  shot(kind, { gz = this.gz, sh = this.sh_, joy = 0, bulge = null } = {}, ms = 450) { const from = this.view(); Object.assign(this, { kind, gz, sh_: sh, joy, bulgeAt: bulge }); this.tw = ms > 0 && !this.calm ? { from, t0: this.now, d: ms / 1000 } : null; this.bg = null; return this; }
  view() { const to = { ...camera(this.kind, this.W, this.H, this.sh_), gz: this.gz }, q = this.tw; if (!q) return to; const e = easeIO((this.now - q.t0) / q.d), o = {}; for (const k in to) o[k] = mix(q.from[k], to[k], e); return o; }
  /** What is on the screen now fades into what comes: a cut that does not jump. */
  cut(ms = 240) { if (!this.W || !this.frames && !this.calm) return this; this.old ||= canvas(this.cv.width, this.cv.height); if (this.old.width !== this.cv.width || this.old.height !== this.cv.height) { this.old.width = this.cv.width; this.old.height = this.cv.height; } this.old.getContext('2d').drawImage(this.cv, 0, 0); this.oldT = this.calm ? performance.now() / 1000 : this.now; this.oldD = ms / 1000; return this; }
  /** Everyone in the picture: [{ id, who, side, num, x, z, H, move, k, v, ph, mood, gk, front, name }].
      A man already here runs to his place. A new one fades in, one not named leaves; shift: metres the camera itself goes, so that they pass by. */
  cast(list, ms = 0, { shift = 0 } = {}) {
    const ids = new Set(list.map((o) => o.id));
    for (const m of [...this.men.values()]) if (!ids.has(m.id)) { if (!ms || this.calm) this.men.delete(m.id); else { m.gone = true; this.path(m, [[m.x, m.z], [m.x, m.z - shift]], ms, 'io', false); m.fade = { from: m.a, to: 0, t0: this.now, d: ms / 1000 * (shift > 0 ? 0.55 : 0.8) }; } }
    for (const o of list) {
      const old = this.men.get(o.id), m = old || { x: o.x, z: o.z + (ms && !this.calm ? shift : 0), a: ms && !this.calm ? 0 : 1, H: o.H ?? (o.side === 'you' ? 0 : PI), k: o.k, seed: ((o.num || 1) * 0.37) % 1, ph: o.ph ?? 1, speed: 0 };
      const to = { x: o.x, z: o.z, k: o.k }; Object.assign(m, { mood: null, front: false, name: null, v: 0.7, act: null, gone: false, ph0: o.ph ?? 1 }, o, { x: m.x, z: m.z, k: m.k, H: m.H, want: o.H ?? (o.side === 'you' ? 0 : PI), kit: (o.gk ? 'gk' : '') + o.side }); m.kTo = to.k; this.men.set(o.id, m); facePic(m.who, m.mood);
      if (!ms || this.calm) Object.assign(m, { x: to.x, z: to.z, k: to.k, H: m.want, a: 1, go: null, fade: null, ph: m.ph0, speed: 0, pose: null }); else { this.path(m, [[m.x, m.z], [to.x, to.z]], ms, 'io', !!old && !shift); if (m.a < 1) m.fade = { from: m.a, to: 1, t0: this.now, d: ms / 1000 }; }
    }
    return this;
  }
  path(m, pts, ms, e = 'io', runs = true) { m.go = { pts, t0: this.now, d: max(0.001, ms / 1000), e, runs }; return this; }
  /** Run there. o: { H, move } from then on. */
  go(id, x, z, ms, o = {}) { const m = this.men.get(id); if (!m) return this; if (o.move) m.move = o.move; if ('H' in o) m.want = o.H; if (o.k) m.kTo = o.k; m.act = null; return this.path(m, [[m.x, m.z], [x, z]], ms, o.e || 'io'); }
  /** A move from now on: one that lasts ms, or one he keeps. */
  act(id, name, ms = null, o = {}) { const m = this.men.get(id); if (!m) return this; m.prev = m.pose; m.mixT = this.now; if (ms == null) { m.move = name; m.act = null; m.t0 = this.now; } else m.act = { name, t0: this.now, d: ms / 1000, stay: !!o.stay, o }; if (o.H != null) m.want = o.H; if (o.mood !== undefined) { m.mood = o.mood; facePic(m.who, o.mood); } return this; }
  /** Arrows on the grass: [{ i, pts, col, w, head, len, a }]. The same i bends into its new shape; `grow` lets new ones shoot out. */
  lanes(list, ms = 300, { grow = false } = {}) { const now = this.now, still = !ms || this.calm; this.ways = list.map((l) => { const o = this.ways.find((q) => q.i === l.i); return { ...l, base: l.a ?? 1, al: still ? l.a ?? 1 : o ? o.al : 0, from: o && !still ? { pts: this.shape(o), w: o.w, head: o.head, len: o.len } : null, t0: now, d: max(0.001, ms / 1000), grow: grow && !still && !o }; }); return this; }
  /** Only this one stays (null: all as they were). dim: what is left of the others. */
  only(i, dim = 0) { for (const l of this.ways) { l.to = i == null ? undefined : l.i === i ? 1 : dim * l.base; l.hot = i != null && dim > 0 && l.i === i; if (this.calm) l.al = l.to ?? l.base; } if (this.calm) this.draw(); return this; }
  shape(l) { const q = l.from ? clamp((this.now - l.t0) / l.d) : 1, e = easeIO(q); return q >= 1 ? l.pts : l.pts.map((p, i) => [0, 1, 2].map((j) => mix(l.from.pts[i][j] || 0, p[j] || 0, e))); }
  /** The ball lies at a place, with a man, or goes along a lane from t = a to b. */
  ballAt(x, z, { h = 0, k = this.b.k } = {}) { Object.assign(this.b, { x, z, h, k, kTo: k, by: null, fly: null, show: true, trail: null }); return this; }
  /** by: he takes it along. dx, dz: where it lies from his feet. */
  give(id, dx, dz, ms = 0) { const b = this.b; Object.assign(b, { by: id, dx, dz, fly: null, show: true, got: ms && !this.calm ? { x: b.x, z: b.z, h: b.h, t0: this.now, d: ms / 1000 } : null }); return this; }
  send(pts, ms, { a = 0, b = 1, k = null, e = 'out', trail = false } = {}) { const q = this.b; q.by = null; q.show = true; q.fly = { pts, a, b, t0: this.now, d: max(0.001, ms / 1000), e, k0: q.k, k: k ?? q.k }; q.trail = trail ? [] : null; return this; }
  net() { this.wob = this.now; return this; }

  /** Less motion: no frames, only the short fade from one picture to the next. */
  tick(ts) { if (this.dead) return; if (this.calm && this.oldT != null && this.ready) { this.raf = requestAnimationFrame(this.tick); this.draw(); return; } super.tick(ts); }

  /* ----- time ----- */
  step(dt) {
    if (!this.ready) return; this.now += dt; while (this.jobs.length && this.jobs[0].t <= this.now) this.jobs.shift().fn();
    if (this.tw && this.now - this.tw.t0 >= this.tw.d) { this.tw = null; this.bg = null; } this.shake = max(0, this.shake - dt * 2.4);
    for (const m of [...this.men.values()]) this.move(m, dt);
    for (const l of this.ways) { const to = l.to ?? l.base; l.al += (to - l.al) * min(1, dt * 14); if (abs(to - l.al) < 0.01) l.al = to; }
    const b = this.b, ox = b.x, oz = b.z; if (b.kTo != null) b.k += (b.kTo - b.k) * min(1, dt * 9);
    if (b.fly) { const f = b.fly, t = clamp((this.now - f.t0) / f.d), e = f.e === 'out' ? 1 - (1 - t) ** 1.5 : t; [b.x, b.z, b.h] = along(f.pts, mix(f.a, f.b, e)); b.k = b.kTo = mix(f.k0, f.k, e); if (b.trail) { b.trail.push([b.x, b.z, b.h]); if (b.trail.length > 12) b.trail.shift(); } if (t >= 1) b.fly = null; }
    else if (b.by) { const m = this.men.get(b.by); if (m) { const q = b.got ? easeIO((this.now - b.got.t0) / b.got.d) : 1; b.x = mix(b.got?.x ?? 0, m.x + b.dx, q); b.z = mix(b.got?.z ?? 0, m.z + b.dz, q); b.h = mix(b.got?.h ?? 0, 0, q); if (q >= 1) b.got = null; } if (b.trail) { b.trail.shift(); if (!b.trail.length) b.trail = null; } }
    else { if (b.h > 0 && !this.bulgeAt) b.h = max(0, b.h - dt * 7); if (b.trail) { b.trail.shift(); if (!b.trail.length) b.trail = null; } }
    b.r = roll(b.r, (b.x - ox) * 30, -(b.z - oz) * 30, 6);
    if (this.slow > 24 && this.frames < 900 || this.slow > this.frames * 0.4 && this.frames > 200) this.plain = true; // a slow phone: the crowd goes first
  }
  move(m, dt) {
    const ox = m.x, oz = m.z; if (m.fade) { const q = clamp((this.now - m.fade.t0) / m.fade.d); m.a = mix(m.fade.from, m.fade.to, q); if (q >= 1) { m.fade = null; if (m.gone) return this.men.delete(m.id); } }
    let vx = 0, vz = 0; if (m.go) { const g = m.go, t = clamp((this.now - g.t0) / g.d), e = g.e === 'out' ? ease(t) : g.e === 'in' ? t ** 1.6 : g.e === 'line' ? t : mix(t, easeIO(t), 0.6), [p, q] = g.pts; m.x = mix(p[0], q[0], e); m.z = mix(p[1], q[1], e); if (g.dash) { vx = sin(m.want) * 7; vz = cos(m.want) * 7; } else if (g.runs) { vx = (m.x - ox) / dt; vz = (m.z - oz) / dt; } if (t >= 1) m.go = null; }
    if (m.kTo != null) m.k += (m.kTo - m.k) * min(1, dt * 7); const v = hypot(vx, vz); m.speed += (v - m.speed) * min(1, dt * 14);
    const way = atan2(vx, vz), off = abs(sin(way - m.want)) > 0.72 || cos(way - m.want) < 0, side = v > 0.8 && off && v < 7, H = v > 1.2 && !side ? way : m.want; m.H = turnTo(m.H, H, dt * 9);
    let name = m.act?.name ?? (m.speed > 0.9 ? (side ? 'side' : 'run') : m.move || 'idle'), o = m.act?.o ?? {}; const stand = name === 'run' && m.speed <= 0.9; if (m.speed > 0.9) m.ph += dt * PI * 2 * clamp(m.speed * 0.34, 1.1, 2.6);
    const T = this.now - (m.act?.t0 ?? m.t0 ?? 0), p = m.act ? clamp(T / m.act.d) : name === 'fall' ? min(0.24, T * 0.5) : 0.35, ph = stand ? m.ph0 + (this.calm ? 0 : 0.3 * sin(this.now * 1.9 + m.seed * 9)) : name === 'side' && m.speed <= 0.9 ? m.ph0 + (this.calm ? 0 : 0.5 * sin(this.now * 2.6)) : m.ph;
    const pose = MOVES[name]({ t: m.act || m.t0 ? T : this.now, p, ph, v: stand ? m.v : clamp(m.speed / 9, 0.45, 1), x: m.seed, ...o }); if (name !== m.was) { if (m.was) { m.prev = m.pose; m.mixT = this.now; } m.was = name; }
    const w = clamp((this.now - (m.mixT ?? -9)) / 0.16); m.pose = m.prev && w < 1 ? blend(m.prev, pose, w * w * (3 - 2 * w)) : pose; if (m.act && !m.act.stay && T >= m.act.d) { m.act = null; m.prev = m.pose; m.mixT = this.now; }
  }
  jump(ms) { if (!this.ready) return; const s = this.sound; this.sound = () => {}; if (this.calm) this.cut(150); this.run(ms / 1000); this.sound = s; this.tw = null; this.bg = null; this.draw(); }

  /* ----- picture ----- */
  s(z) { return this.V.F / max(0.35, z + this.V.d); }
  P(x, z, h = 0) { const k = this.s(z); return [this.W / 2 + x * k, this.V.hz + (this.V.h - h) * k]; }
  poly(c, pts, col, a = 1) { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.fill(); c.globalAlpha = 1; }
  draw() {
    const { c, W, H } = this; if (!W || !this.ready) return; const d = this.dpr; this.V = this.view(); const still = !this.tw;
    if (this.faces !== facesDrawn) { this.faces = facesDrawn; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (still) { if (!this.bg || this.bgWob !== this.wob) { this.bg ||= canvas(this.cv.width, this.cv.height); const z = this.bg.getContext('2d'); z.setTransform(d, 0, 0, d, 0, 0); this.ground(z, true); this.bgWob = this.wob; } c.drawImage(this.bg, 0, 0); c.setTransform(d, 0, 0, d, 0, 0); if (this.joy && !this.calm && !this.plain) { c.save(); c.beginPath(); c.rect(0, 0, W, this.yTop); c.clip(); this.stand(c, true); c.restore(); this.goal(c, this.gz); } }
    else { c.setTransform(d, 0, 0, d, 0, 0); this.ground(c, !this.plain); }
    if (this.shake > 0 && !this.calm) c.translate(sin(this.now * 71) * this.shake * 5, cos(this.now * 57) * this.shake * 5);
    for (const l of this.ways) if (!l.air) this.way(c, l);
    const list = [...this.men.values()].filter((m) => m.a > 0.02 && m.z > -this.V.d + 0.9).map((m) => { const [x, y] = this.P(m.x, m.z), s = this.s(m.z) * 1.8 / 2.3 * (m.k || 1.12), tilt = min(0.4, max(0.1, this.V.h / (m.z + this.V.d) * 0.8)); return { m, x, y, s, J: bones(m.pose || MOVES.idle({ t: 0, x: 0 }), m.H, tilt) }; }).filter((q) => q.x > -q.s * 2 && q.x < W + q.s * 2).sort((p, q) => q.m.z - p.m.z);
    const z = this.sc; z.setTransform(d, 0, 0, d, 0, 0); z.clearRect(0, 0, W, H); z.fillStyle = z.strokeStyle = '#0B2A14'; z.lineCap = z.lineJoin = 'round'; for (const q of list) { z.globalAlpha = q.m.a; shadow(z, q.J, q.x, q.y, q.s); } c.globalAlpha = 0.26; c.drawImage(this.sh, 0, 0, W, H); c.globalAlpha = 1;
    const b = this.b; let done = !b.show || b.z < -this.V.d + 0.6; if (!done && b.z > this.gz) { this.ball(c); done = true; this.goal(c, this.gz, true); }
    const men = (front) => { for (const q of list) { if (!!q.m.front !== front) continue; if (!done && b.z > q.m.z) { this.ball(c); done = true; } c.globalAlpha = q.m.a; paint(c, q.J, q.m, q.x, q.y, q.s, q.m.H); if (q.m.name && cos(q.m.H) > 0.5) this.name(c, q); c.globalAlpha = 1; } };
    men(false); for (const l of this.ways) if (l.air) this.way(c, l); men(true); if (!done) this.ball(c);
    c.setTransform(d, 0, 0, d, 0, 0); this.sun(c);
    if (this.oldT != null) { const q = ((this.calm ? performance.now() / 1000 : this.now) - this.oldT) / this.oldD; if (q >= 1 || q < 0) this.oldT = null; else { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1 - q; c.drawImage(this.old, 0, 0); c.globalAlpha = 1; } }
  }
  /** Sky, stand, boards, grass, lines and the far goal: painted once for a camera that rests, every frame while it runs. */
  ground(c, crowd) { this.stand(c, crowd); this.grass(c); this.goal(c, this.V.gz); }
  stand(c, crowd) {
    const { W } = this, zb = this.V.gz + (this.kind === 'attack' && this.V.gz < 16 ? 4 : 5), k = this.s(zb), yb = this.P(0, zb)[1], bh = 1.5 * k, top = yb - bh, R = max(2.6, 0.36 * k), gap = R * 2.35, st = top - ROWS * gap - R; this.yTop = top;
    let g = c.createLinearGradient(0, 0, 0, max(60, st + 30)); g.addColorStop(0, '#7FB6C9'); g.addColorStop(1, '#FBE3B0'); c.fillStyle = g; c.fillRect(0, 0, W, yb); this.poly(c, [[0, st - R * 1.2], [W, st - R * 2.2], [W, yb], [0, yb]], '#23503F');
    if (crowd) { const pic = this.crowd(R, !!this.joy), q = R / pic.R, w = pic.w * q, h = pic.h * q, x0 = W / 2 - w / 2, hop = this.joy && !this.calm && !this.tw; for (let r = 0; r < ROWS; r++) { const y = st + r * gap + R * 1.4 - (hop ? abs(sin(this.now * 7 + r * 2.1)) * R * 0.5 * this.joy : 0); for (let x = x0 > 0 ? x0 - Math.ceil(x0 / w) * w : x0; x < W; x += w) c.drawImage(pic.cv, 0, r * pic.h * pic.d, pic.w * pic.d, pic.h * pic.d, x, y - R * 1.6, w, h); } }
    g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(255,214,140,.30)'); g.addColorStop(0.45, 'rgba(23,53,42,.34)'); g.addColorStop(1, 'rgba(12,34,28,.62)'); c.fillStyle = g; c.fillRect(0, st - R * 3, W, top - st + R * 3);
    c.fillStyle = '#17352A'; c.fillRect(0, top, W, bh + 1); c.fillStyle = '#F6F1DF'; c.fillRect(0, top, W, max(1.5, bh * 0.1));
  }
  /** Nine rows of people in one picture, a row to a strip. Made once for each size a camera rests at. */
  crowd(R, joy) {
    const key = joy ? 'joy' : 'sit', have = (this.pics ||= {})[key], want = this.tw ? null : R; if (have && have.W === this.W && (want == null || abs(have.R - want) < 0.01)) return have;
    const to = max(2.6, R), d = this.dpr, n = Math.ceil(this.W * 1.15 / (to * 2.05)) + 2, w = n * to * 2.05, h = to * 5, cv = have?.cv || canvas(1, 1), i0 = Math.floor(-(w - this.W) / 2 / (to * 2.05)); cv.width = Math.ceil(w * d); cv.height = Math.ceil(h * ROWS * d); const c = cv.getContext('2d'); c.scale(d, d);
    for (let r = 0; r < ROWS; r++) for (let j = 0; j < n; j++) { const i = j + i0 + 40, m = (i * 37 + r * 91 + ((i * i * 7) % 13)) & 255; if (m % 11 === 0) continue; const x = j * to * 2.05 + (r % 2) * to, y = r * h + to * 1.6 - (joy ? to * (m % 5) * 0.1 : 0); c.save(); c.beginPath(); c.rect(0, r * h, w, h); c.clip(); c.fillStyle = SHIRTS[m % 8]; c.beginPath(); c.ellipse(x, y + to * 1.35, to * 0.92, to * 1.1, 0, PI, 0); c.lineTo(x + to * 0.92, y + to * 2.6); c.lineTo(x - to * 0.92, y + to * 2.6); c.fill(); if (joy && m % 3 === 0) { c.strokeStyle = SKINS[m % 4]; c.lineWidth = to * 0.42; c.beginPath(); c.moveTo(x - to * 0.8, y + to * 0.8); c.lineTo(x - to * 1.1, y - to * 1.1); c.moveTo(x + to * 0.8, y + to * 0.8); c.lineTo(x + to * 1.1, y - to * 1.1); c.stroke(); } c.fillStyle = SKINS[(m >> 3) % 4]; c.beginPath(); c.arc(x, y, to * 0.62, 0, 7); c.fill(); c.restore(); }
    return this.pics[key] = { cv, R: to, w, h, d, W: this.W };
  }
  grass(c) {
    const { W, H } = this, gz = this.V.gz, far = gz + 5, y0 = this.P(0, far)[1]; const g = c.createLinearGradient(0, y0, 0, H); g.addColorStop(0, '#79AE48'); g.addColorStop(1, '#5C9636'); c.fillStyle = g; c.fillRect(0, y0, W, H - y0);
    for (let z = gz - 200; z < far; z += 8) { const a = max(z, -this.V.d + 0.8), b = min(z + 4, far); if (b <= a) continue; const p = this.P(0, b)[1], q = this.P(0, a)[1]; c.fillStyle = 'rgba(33,86,28,.24)'; c.fillRect(0, p, W, min(q, H + 9) - p); }
    const L = (pts) => this.line(c, pts), arc = (cx, rx, cz, rz, t0, t1, n = 32) => L(Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * i / n; return [cx + sin(t) * rx, cz + cos(t) * rz]; }));
    L([[-34, gz], [34, gz]]); L([[-10, gz], [-10, gz - 9], [10, gz - 9], [10, gz]]); L([[-4.6, gz], [-4.6, gz - 3.6], [4.6, gz - 3.6], [4.6, gz]]); arc(0, 5.2, gz - 5.5, -5.2, -0.62, 0.62, 20);
    const half = gz - 30.4, near = gz - 51; if (half > -this.V.d - 6) { L([[-34, half], [34, half]]); arc(0, 6.4, half, 5.8, 0, 2 * PI); } // the same pitch goes on behind us: half way, and my own box
    if (near > -this.V.d - 4) { L([[-10, near - 9], [-10, near], [10, near], [10, near - 9]]); arc(0, 3.4, near - 1.7, 3.4, -1.05, 1.05, 20); L([[-4.6, near - 9], [-4.6, near - 5.4], [4.6, near - 5.4], [4.6, near - 9]]); }
  }
  /** A white line painted on the grass, as wide as it should be at every distance. */
  line(c, pts, w = 0.13) { const n = -this.V.d + NEAR; for (let i = 1; i < pts.length; i++) { let [p, q] = [pts[i - 1], pts[i]]; if (p[1] < n && q[1] < n) continue; const cut = (u, v) => { const t = (n - u[1]) / (v[1] - u[1]); return [u[0] + (v[0] - u[0]) * t, n]; }; if (p[1] < n) p = cut(p, q); if (q[1] < n) q = cut(q, p); const A = this.P(...p), B = this.P(...q), flat = abs(B[1] - A[1]) < abs(B[0] - A[0]) * 0.2, wa = max(1.1, w * this.s(p[1]) * (flat ? 0.55 : 1)) / 2, wb = max(1.1, w * this.s(q[1]) * (flat ? 0.55 : 1)) / 2; this.poly(c, flat ? [[A[0], A[1] - wa], [B[0], B[1] - wb], [B[0], B[1] + wb], [A[0], A[1] + wa]] : [[A[0] - wa, A[1]], [B[0] - wb, B[1]], [B[0] + wb, B[1]], [A[0] + wa, A[1]]], '#FFFDF2', 0.92); } }
  /** The goal, 7.4 m wide. front: only the frame, over a ball that is in. */
  goal(c, gz, front = false) {
    const w = 3.7, h = 2.5, bulge = this.bulgeAt, A = this.P(-w, gz), B = this.P(w, gz), k = this.s(gz), t = A[1] - h * k, bk = this.s(gz + 2), C = this.P(-w * 0.96, gz + 2), D = this.P(w * 0.96, gz + 2), t2 = C[1] - h * 0.86 * bk, lw = max(2.4, 0.13 * k), at = (u, v) => { const x = C[0] + (D[0] - C[0]) * u, y = t2 + (C[1] - t2) * v; if (!bulge) return [x, y]; const bx = this.P(bulge[0], gz + 2)[0], by = C[1] - bulge[1] * bk, q = Math.exp(-((x - bx) ** 2 + (y - by) ** 2) / (k * k * 0.9)); return [x + (x - bx) * 0.35 * q, y - k * 0.22 * q + (y - by) * 0.3 * q]; };
    if (!front) { this.poly(c, [A, [A[0], t], [B[0], t], B, D, C], 'rgba(12,40,30,.34)'); c.strokeStyle = 'rgba(255,255,255,.62)'; c.lineWidth = max(0.7, k * 0.018); c.beginPath(); const nx = 22, ny = 9; for (let i = 0; i <= nx; i++) for (let j = 0; j <= 14; j += bulge ? 1 : 14) { const p = at(i / nx, j / 14); j ? c.lineTo(...p) : c.moveTo(...p); } for (let j = 0; j <= ny; j++) for (let i = 0; i <= 24; i += bulge ? 1 : 24) { const p = at(i / 24, j / ny); i ? c.lineTo(...p) : c.moveTo(...p); } for (const [p, q] of [[A, C], [B, D]]) for (let j = 0; j <= ny; j++) { const v = j / ny; c.moveTo(p[0], t + (p[1] - t) * v); c.lineTo(q[0], t2 + (q[1] - t2) * v); } for (let i = 0; i <= nx; i++) { c.moveTo(A[0] + (B[0] - A[0]) * i / nx, t); c.lineTo(C[0] + (D[0] - C[0]) * i / nx, t2); } c.stroke(); }
    c.strokeStyle = '#fff'; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'butt'; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(A[0], t); c.lineTo(B[0], t); c.lineTo(B[0], B[1]); c.stroke(); c.strokeStyle = '#B9C4BE'; c.lineWidth = lw * 0.3; c.beginPath(); c.moveTo(A[0] + lw * 0.3, A[1]); c.lineTo(A[0] + lw * 0.3, t + lw * 0.3); c.lineTo(B[0] + lw * 0.3, t + lw * 0.3); c.lineTo(B[0] + lw * 0.3, B[1]); c.stroke();
  }
  /** One arrow as a painted ribbon. It narrows with distance by itself. Returns where its head is on the screen. */
  way(c, l) {
    const a = l.al; if (a <= 0.01) return null; const q = l.from ? easeIO((this.now - l.t0) / l.d) : 1, of = (k) => (l.from ? mix(l.from[k], l[k], q) : l[k]), pts = this.shape(l), w = of('w') * (l.hot ? 1.14 : 1), head = of('head'), len = of('len'), upTo = l.grow ? 0.3 + 0.7 * ease((this.now - l.t0) / l.d) : 1, n = 40, S = Array.from({ length: n + 1 }, (_, i) => along(pts, upTo * i / n));
    let L = 0; const D = [0]; for (let i = 1; i <= n; i++) D.push(L += hypot(S[i][0] - S[i - 1][0], S[i][1] - S[i - 1][1], S[i][2] - S[i - 1][2])); const cut = max(1, D.findIndex((v) => v >= L - len)), air = l.air, side = (i, k) => { const p = S[max(0, i - 1)], r = S[min(n, i + 1)], dx = r[0] - p[0], dz = r[1] - p[1], m = hypot(dx, dz) || 1; return air ? [S[i][0] + k, S[i][1], S[i][2]] : [S[i][0] + dz / m * k, S[i][1] - dx / m * k, 0]; };
    const shape = (e, flat) => { const u = [], r = [], z = (p) => this.P(p[0], p[1], flat ? 0 : p[2]); for (let i = 0; i <= cut; i++) { u.push(z(side(i, -w / 2 - e))); r.unshift(z(side(i, w / 2 + e))); } return [...u, z(side(cut, -w * head / 2 - e * 1.7)), z([S[n][0], S[n][1] + (air ? 0 : e * 2.4 * (l.down ? -1 : 1)), S[n][2]]), z(side(cut, w * head / 2 + e * 1.7)), ...r]; };
    if (air) this.poly(c, shape(0, true), '#0B2A14', 0.26 * a); this.poly(c, shape(l.hot ? 0.17 : 0.14), '#FFFDF2', a); this.poly(c, shape(0), l.col, a); if (l.hot) this.poly(c, shape(0), '#fff', 0.14 * a);
    return { head: [this.P(...side(cut, -w * head / 2)), this.P(...S[n]), this.P(...side(cut, w * head / 2))].map((p) => p.slice()) };
  }
  ball(c) { const b = this.b, k = this.s(b.z), [x, y] = this.P(b.x, b.z), r = max(3.4, 0.15 * k * (b.k || 1)), up = (b.h || 0) * k; if (b.trail) { b.trail.forEach((p, i) => { const [tx, ty] = this.P(p[0], p[1], (p[2] || 0) + 0.15), q = this.s(p[1]) * 0.13; c.globalAlpha = 0.1 + 0.45 * i / b.trail.length; c.fillStyle = '#fff'; c.beginPath(); c.arc(tx, ty, q, 0, 7); c.fill(); }); c.globalAlpha = 1; } c.fillStyle = 'rgba(11,42,20,.34)'; c.beginPath(); c.ellipse(x + r * 0.5 + up * 0.25, y, r * 1.2, r * 0.42, 0, 0, 7); c.fill(); drawBall(c, x, y - r * 0.85 - up, r, b.r); }
  /** The name over the number, as on a real shirt. */
  name(c, q) { const { J, s, x, y } = q, u = s * 0.023, a = J.lsh, b = J.rsh, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, hy = (J.lhip[1] + J.rhip[1]) / 2, hx = (J.lhip[0] + J.rhip[0]) / 2; c.save(); c.translate(x + (mx + (hx - mx) * 0.03) * u, y + (my + (hy - my) * 0.03) * u); c.rotate(atan2(b[1] - a[1], b[0] - a[0]) * (b[0] > a[0] ? 1 : 0)); c.font = `700 ${6.6 * u}px 'DIN Condensed','Roboto Condensed','Arial Narrow',sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; const w = c.measureText(q.m.name).width, most = 19.5 * u; if (w > most) c.scale(most / w, 1); c.fillText(q.m.name, 0, 0); c.restore(); }
  sun(c) { const { W, H } = this, k = `${W}x${H}`; if (this.sunK !== k) { const g = c.createLinearGradient(0, H * 0.7, W, H * 0.2); g.addColorStop(0, 'rgba(255,226,130,.20)'); g.addColorStop(0.5, 'rgba(255,233,138,.03)'); g.addColorStop(1, 'rgba(13,59,42,.20)'); this.sunG = g; this.sunK = k; } c.fillStyle = this.sunG; c.fillRect(0, 0, W, H); }
}
