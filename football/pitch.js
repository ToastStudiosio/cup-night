/* THE PITCH: a live match picture on one canvas. Positions are metres on a 68 x 105 pitch, goal lines at y = 0 and y = 105.
   Scripts are always written as an attack UP the picture (towards y = 0). scene.flip = true turns the whole picture round, for their attacks at my goal.
   README.md has an example of every order. */
import { Draw } from './draw.js';
import { MOVES, blend, bones, paint, shadow, ball as drawBall, ROT, roll, clamp, mix, ease, easeIO, facePic, facesDrawn } from './rig.js';
const { sin, cos, PI, max, min, abs, hypot, atan2 } = Math;
export const GOAL = { half: 8.4, high: 5.6, deep: 3.2 }, BOX = { half: 21, deep: 16.5, half6: 13, deep6: 5.6 };
const turnTo = (a, b, k) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + clamp(d, -k, k); };
const curve = (pts, t) => { if (pts.length === 2) return [mix(pts[0][0], pts[1][0], t), mix(pts[0][1], pts[1][1], t)]; const n = pts.length - 1, f = min(n - 1e-6, t * n), i = Math.floor(f), q = f - i, g = (j) => pts[clamp(j, 0, n)], [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; return [0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * q + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * q ** 3)); };
const len = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };

/** A torn blade or crumb of turf: small, turning, gone before it lies about. s: how tall a man is there, in px. */
export function turf(c, f, x, y, s) { const k = s / 27, r = f.r * k; c.save(); c.globalAlpha = Math.min(1, (f.d - f.t) / f.d * 2.2); c.translate(x, y - f.h * 7 * k); c.rotate(f.a + f.t * 9); c.fillStyle = f.c; c.beginPath(); c.moveTo(-2.1 * r, 0.5 * r); c.quadraticCurveTo(-0.6 * r, -1.2 * r, 2.2 * r, -0.4 * r); c.quadraticCurveTo(0.6 * r, 1.3 * r, -2.1 * r, 0.5 * r); c.fill(); c.restore(); }

export class Scene {
  /** host: element to fill. calm: less motion, the picture jumps from one moment to the next. sound(name): plays a cue. */
  constructor(host, { calm = false, sound = () => {}, dpr = min(2.5, globalThis.devicePixelRatio || 1) } = {}) {
    this.host = host; this.calm = calm; this.sound = sound; this.dpr = dpr; this.cv = document.createElement('canvas'); this.cv.className = 'live'; this.cv.setAttribute('aria-hidden', 'true'); host.append(this.cv); this.c = this.cv.getContext('2d', { alpha: false }); this.sh = document.createElement('canvas'); this.sc = this.sh.getContext('2d');
    this.men = new Map(); this.now = 0; this.jobs = []; this.flip = false; this.rate = 1; this.inset = [0, 0]; this.insetNow = null; this.fx = []; this.under = []; this.over = []; this.word = null; this.marks = 1; this.marksTo = 1; this.net = { x: 0, h: 0, a: 0, v: 0, top: true }; this.shake = 0; this.frames = 0; this.slow = 0;
    this.cam = { x: 34, y: 34, m: 8, s: 27, k: 0.16 }; this.camTo = null; this.b = { x: 34, y: 52, h: 0, r: ROT, by: null, fly: null, vx: 0, vy: 0, show: true };
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(host); this.size(); this.tick = this.tick.bind(this); this.last = 0; this.raf = requestAnimationFrame(this.tick);
  }
  size() { const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h || (w === this.W && h === this.H)) return; this.W = w; this.H = h; for (const q of [this.cv, this.sh]) { q.width = Math.round(w * this.dpr); q.height = Math.round(h * this.dpr); } this.draw(); }
  stop() { cancelAnimationFrame(this.raf); this.dead = true; this.ro.disconnect(); this.jobs = []; this.cv.remove(); }
  tick(ts) { if (this.dead) return; this.raf = requestAnimationFrame(this.tick); if (this.calm || document.hidden) { if (this.calm) { this.last = 0; if (this.faces !== facesDrawn) { this.faces = facesDrawn; if (this.men.size) this.draw(); } } return; } const dt = this.advance(ts); if (dt < 0.25) { this.frames++; if (dt > 0.034) this.slow++; } this.draw(); }
  /** Moves the picture to the time it is now. The shell also calls it while the page is hidden, where there are no frames. */
  advance(ts = performance.now()) { const dt = this.last ? max(0, ts - this.last) / 1000 : 1 / 60; this.last = ts; this.run(min(dt, 12) * this.rate); return dt; }
  run(dt) { while (dt > 1e-4) { const d = min(dt, dt > 1 ? 1 / 30 : 1 / 60); this.step(d); dt -= d; } } // a page that was hidden catches up in one go
  /** Less motion: play `ms` at once, then show where it ended. */
  jump(ms) { const s = this.sound; this.sound = () => {}; this.run(ms / 1000); this.sound = s; this.insetNow = this.inset.slice(); if (this.camTo) { Object.assign(this.cam, this.camTo.to); this.camTo = null; } this.cv.classList.remove('soft'); void this.cv.offsetWidth; this.cv.classList.add('soft'); this.draw(); }

  /* ----- orders ----- */
  /** In ms from now, on the picture's own clock. */
  at(ms, fn) { this.jobs.push({ t: this.now + ms / 1000, fn }); this.jobs.sort((a, b) => a.t - b.t); return this; }
  clear() { this.jobs = []; return this; }
  /** men: [{ id, side: 'you' | 'rival', who, x, y, gk, num, label, tag }]. The same id moves the man who is there. */
  add(list) { for (const o of [].concat(list)) { const m = this.men.get(o.id) || { ph: Math.random() * 6, seed: Math.random(), H: this.up(o.side), speed: 0, pose: null, vx: 0, vy: 0, scale: 1, shown: 1 }; Object.assign(m, o); m.kit = (o.gk ? 'gk' : '') + m.side; m.home = [o.x, o.y]; m.hx = o.x; m.hy = o.y; this.men.set(o.id, m); facePic(m.who); } return this; }
  up(side) { return (side === this.attack) || !this.attack ? 0 : PI; }
  man(id) { const m = this.men.get(id); if (!m) throw new Error('No man ' + id); return m; }
  remove(...ids) { ids.flat().forEach((i) => this.men.delete(i)); return this; }
  /** Where he belongs. He jogs there and then follows the play a little (sway 0..1). */
  home(id, x, y, sway = 0.25) { const m = this.man(id); m.home = [x, y]; m.sway = sway; m.go = null; return this; }
  /** Run through points and arrive after ms. to: [x, y] or [[x, y], ...]. stay: he does not go home after. */
  go(id, to, ms, { ease: e = 'io', face = null, stay = true } = {}) { const m = this.man(id), pts = [[m.x, m.y], ...(Array.isArray(to[0]) ? to : [to])]; m.go = { pts, t0: this.now, d: ms / 1000, e, face }; if (stay) { m.home = pts[pts.length - 1].slice(); m.sway = 0.06; } return this; }
  /** A one-off move (kick, header, slide, block, trap, dive, jump, fall) or a held one (shield, hold, ready, any celebration). ms null = until free(). */
  act(id, name, ms = null, o = {}) { const m = this.man(id); m.prev = m.pose; m.mixT = this.now; m.act = { name, t0: this.now, d: ms == null ? null : ms / 1000, o }; if (o.face != null) m.want = o.face; return this; }
  free(id) { const m = this.man(id); if (m.act) { m.act = null; m.prev = m.pose; m.mixT = this.now; } return this; }
  /** Look at: 'ball', an id, [x, y], or null for where he runs. */
  look(id, at) { this.man(id).at = at; return this; }
  mood(id, mood) { this.man(id).mood = mood; facePic(this.man(id).who, mood); return this; }
  label(id, text, tag) { const m = this.man(id); m.label = text; m.tag = tag; m.labelT = this.now; return this; }
  labels(off) { for (const m of this.men.values()) if (m.id !== off) m.label = null; return this; }
  /** Open grass round a man, in yards. 0 takes it away. */
  yards(id, n) { for (const m of this.men.values()) m.yards = 0; if (id) this.man(id).yards = n; return this; }

  give(id) { const b = this.b; b.by = id; b.fly = null; b.show = true; return this; }
  ballAt(x, y) { Object.assign(this.b, { x, y, h: 0, by: null, fly: null, show: true }); return this; }
  /** The ball travels to a point. high: top of its arc in metres. curl: metres to the side at half way. then: who has it on arrival. */
  fly(to, ms, { high = 0, end = 0, curl = 0, then = null, e = 'pass', spin = 1 } = {}) { const b = this.b, p = this.ballPos(); b.fly = { a: [p[0], p[1]], h0: p[2], to: typeof to === 'string' ? null : to, id: typeof to === 'string' ? to : null, t0: this.now, d: ms / 1000, high, end, curl, e, spin }; b.fly.then = then ?? b.fly.id; b.by = null; return this; }
  /** He swings, the ball leaves on contact. Returns ms until it arrives. to: id or [x, y]. */
  pass(from, to, ms = 520, o = {}) { const w = o.wind ?? 190; this.look(from, to); this.act(from, 'kick', w / 0.42, { power: o.high > 3 ? 1 : 0.55, foot: o.foot ?? 1 }); if (typeof to === 'string') this.at(w * 0.7, () => this.look(to, 'ball')); this.at(w, () => { this.sound(o.high > 3 ? 'kick' : 'pass'); this.fly(to, ms, o); this.look(from, 'ball'); }); return w + ms; }
  /** A shot at the goal at the top. x: metres from the middle, h: height 0..5. Returns ms until it reaches the line. */
  shoot(from, { x = 0, h = 1.5, ms = 420, curl = 1.5, wind = 230, depth = 0.4, head = false } = {}) { const at = [34 + x, -depth]; if (!head) { this.look(from, at); this.act(from, 'kick', wind / 0.42, { power: 1.05 }); } this.at(wind, () => { this.sound('kick'); this.fly(at, ms, { high: max(0, h * 0.4), end: h, curl, e: 'shot', spin: 2 }); this.look(from, 'ball'); }); return wind + ms; }
  /** The keeper goes for the ball. x, h as in shoot. ms = from now to his hand on it. */
  keep(id, { x = 0, h = 1.5, ms = 380, beaten = false } = {}) {
    const m = this.man(id), tx = 34 + x, d = tx - m.x, face = m.y < 52 ? PI : 0, sg = Math.sign(d) || 1, high = clamp(h / 4.6);
    if (abs(d) > 1.7) { this.act(id, 'dive', ms * 2, { dir: sg * (face ? -1 : 1), high, face, stay: true }); const need = max(0.4, abs(d) - 6.4 - (beaten ? 1.6 : 0)); m.go = { pts: [[m.x, m.y], [m.x + sg * need, m.y + (face ? 0.3 : -0.3)]], t0: this.now + ms / 4000, d: ms / 1000, e: 'out', face: null }; m.home = m.go.pts[1].slice(); }
    else this.act(id, h > 3 ? 'jump' : 'smother', ms * 2, { high: clamp((h - 2) / 2.5), face, stay: true });
    return this; }
  /** The way a man must face to look at us. */
  get us() { return this.flip ? 0 : PI; }
  bulge(x, h = 2, power = 1) { Object.assign(this.net, { x, h, a: 0, v: 26 * power }); this.sound('net'); return this; }
  dust(x, y, n = 7) { if (!this.calm) for (let i = 0; i < n; i++) this.fx.push({ x, y, h: 0, vx: (Math.random() - 0.5) * 7, vy: (Math.random() - 0.5) * 4, vh: 3 + Math.random() * 5, t: 0, d: 0.45 + Math.random() * 0.3, a: Math.random() * 6, r: 0.6 + Math.random() * 0.6, c: i % 3 ? '#3F7423' : '#6B5A2E' }); return this; }
  /** Move the camera. x, y: metres at the middle of the free picture. m: px per metre. s: size of a man there. k: how much nearer men are bigger. */
  look_at(to, ms = 600) { this.camTo = { from: { ...this.cam }, to: { ...this.cam, ...to }, t0: this.now, d: max(0.001, ms / 1000) }; if (ms <= 0) { Object.assign(this.cam, to); this.camTo = null; } return this; }
  /** Free picture between what covers it at the top and bottom, in px. */
  room(top, bottom, now) { this.inset = [top, bottom]; if (now || !this.insetNow) this.insetNow = [top, bottom]; if (this.calm) { this.insetNow = [top, bottom]; this.draw(); } return this; }
  /** GOAL, painted on the grass. */
  write(text, color = '#FFFDF2') { this.word = text ? { text, t0: this.now, color } : null; this.marksTo = text ? 0.12 : 1; return this; }

  /* ----- time ----- */
  ballPos() { const b = this.b; return [b.x, b.y, b.h]; }
  step(dt) {
    this.now += dt; while (this.jobs.length && this.jobs[0].t <= this.now) this.jobs.shift().fn();
    if (this.camTo) { const q = this.camTo, t = (this.now - q.t0) / q.d, e = easeIO(t); for (const k in q.to) this.cam[k] = mix(q.from[k], q.to[k], e); if (t >= 1) this.camTo = null; }
    if (this.insetNow) for (const i of [0, 1]) this.insetNow[i] += (this.inset[i] - this.insetNow[i]) * min(1, dt * 9);
    this.marks += (this.marksTo - this.marks) * min(1, dt * 7); this.shake = max(0, this.shake - dt * 2.4); const n = this.net; if (n.a || n.v) { n.v += (-n.a * 260 - n.v * 9) * dt; n.a += n.v * dt; if (abs(n.a) < 0.01 && abs(n.v) < 0.05) n.a = n.v = 0; }
    for (const f of this.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.h = max(0, f.h + f.vh * dt); f.vh -= 22 * dt; } if (this.fx.length) this.fx = this.fx.filter((f) => f.t < f.d);
    for (const m of this.men.values()) this.move(m, dt);
    const b = this.b, ox = b.x, oy = b.y;
    if (b.fly) { const f = b.fly, t = clamp((this.now - f.t0) / f.d), e = f.e === 'pass' ? 1 - (1 - t) ** 1.45 : f.e === 'shot' ? 1 - (1 - t) ** 1.12 : t; let to = f.to; if (f.id) { const m = this.man(f.id); to = this.feet(m); } const dx = to[0] - f.a[0], dy = to[1] - f.a[1], L = hypot(dx, dy) || 1, c = sin(e * PI) * f.curl; b.x = f.a[0] + dx * e - dy / L * c; b.y = f.a[1] + dy * e + dx / L * c; b.h = mix(f.h0, f.end, e) + 4 * f.high * e * (1 - e); if (t >= 1) { const id = f.then; b.fly = null; b.vx = dx / f.d; b.vy = dy / f.d; if (id) { b.by = id; b.got = this.now; b.from = [b.x, b.y, b.h]; } } }
    else if (b.by) { const m = this.man(b.by), q = clamp((this.now - (b.got ?? -9)) / 0.16); let t; if (m.act && ['hold', 'smother'].includes(m.act.name)) { t = [m.x + sin(m.H) * 1.6, m.y - cos(m.H) * 1.2, m.act.name === 'hold' ? 3.6 : 0.9]; } else { const f = this.feet(m); t = [f[0], f[1], 0]; } const a = b.from || t; b.x = mix(a[0], t[0], q); b.y = mix(a[1], t[1], q); b.h = mix(a[2] || 0, t[2], q); }
    else if (b.h > 0 || b.vh) { b.vh = (b.vh || 0) - 30 * dt; b.h += b.vh * dt; if (b.h <= 0) { b.h = 0; b.vh = b.vh < -4 ? -b.vh * 0.45 : 0; } }
    const px = (b.x - ox) * this.cam.m, py = (b.y - oy) * this.cam.m, f = this.flip ? -1 : 1; b.r = roll(b.r, px * f, py * f, max(3, this.cam.s * 0.16) * (b.h > 1 ? 1.6 : 1));
  }
  /** The ball at his feet: a little in front, pushed on at every other step when he runs. */
  feet(m) { const d = 2.3 + m.speed * 0.045 * (1.4 + 1.6 * max(0, sin(m.ph * 1 + 0.4))); return [m.x + sin(m.H) * d + cos(m.H) * 0.5, m.y - cos(m.H) * d * 0.9 + sin(m.H) * 0.4]; }
  /** A man with nothing to do keeps out of the others' way: how far he steps aside, in metres. Never the man on the ball or waiting for it. */
  apart(m) {
    const o = [0, 0], b = this.b; if (m.gk || b.by === m.id || b.fly?.then === m.id || b.fly?.id === m.id) return o;
    for (const q of this.men.values()) { if (q === m || q.shown < 0.5) continue; const dx = m.home[0] - q.x || (m.seed - 0.5) * 0.1, dy = m.home[1] - q.y, k = hypot(dx / 3.6, dy / 4.2); if (k < 1) { const d = hypot(dx, dy) || 0.1, w = (1 - k) * 3.4; o[0] += dx / d * w; o[1] += dy / d * w * 0.8; } }
    o[0] = clamp(o[0], -4, 4); o[1] = clamp(o[1], -3, 3); return o;
  }
  move(m, dt) {
    const ox = m.x, oy = m.y; let face = m.at, busy = !!m.act;
    if (m.go) { const g = m.go, t = clamp((this.now - g.t0) / g.d), e = g.e === 'out' ? ease(t) : g.e === 'in' ? t ** 1.7 : g.e === 'line' ? t : t < 0.5 ? mix(t, easeIO(t), 0.55) : mix(t, easeIO(t), 0.55); [m.x, m.y] = curve(g.pts, e); m.vx = (m.x - ox) / dt; m.vy = (m.y - oy) / dt; if (g.face !== null) face = g.face; if (t >= 1) m.go = null; }
    else if (!busy || m.act.o.walk) { // go home, then drift with the play
      const k = m.sway ?? 0.2, b = this.b, wob = this.calm ? 0 : 1, o = this.apart(m), tx = o[0] + m.home[0] + (b.x - 34) * k * 0.5 + sin(this.now * 0.5 + m.seed * 40) * 0.7 * wob, ty = o[1] + m.home[1] + (b.y - m.home[1]) * k * 0.2 + cos(this.now * 0.43 + m.seed * 30) * 0.6 * wob, dx = tx - m.x, dy = ty - m.y, d = hypot(dx, dy), sp = d > 0.9 || m.jog ? min(13, d * 2.6) : 0; m.jog = d > 0.35 && (m.jog || d > 0.9);
      const ax = d ? dx / d * sp - m.vx : -m.vx, ay = d ? dy / d * sp - m.vy : -m.vy, q = min(1, dt * 5); m.vx += ax * q; m.vy += ay * q; m.x += m.vx * dt; m.y += m.vy * dt; if (face === undefined) face = d < 3.5 ? 'ball' : null; }
    else m.vx = m.vy = 0;
    if (m.shownTo != null && m.shown !== m.shownTo) m.shown = abs(m.shown - m.shownTo) < 0.03 ? m.shownTo : m.shown + (m.shownTo - m.shown) * min(1, dt * 9);
    const v = hypot(m.vx, m.vy); m.speed += (v - m.speed) * min(1, dt * 12);
    let H = m.want; if (H == null) { let p = face; if (p === 'ball') p = [this.b.x, this.b.y]; else if (typeof p === 'string') { const q = this.men.get(p); p = q && [q.x, q.y]; } if (Array.isArray(p) && !(m.go && m.go.face === null && v > 3)) H = atan2(p[0] - m.x, -(p[1] - m.y)); else if (v > 0.8) H = atan2(m.vx, -m.vy); }
    if (H != null) m.H = turnTo(m.H, H, dt * (v > 2 ? 11 : 8));
    if (m.act && m.act.d != null && this.now - m.act.t0 >= m.act.d) { if (m.act.o.stay) m.act.t0 = this.now - m.act.d; else { m.act = null; m.want = null; m.prev = m.pose; m.mixT = this.now; } } if (!m.act) m.want = null;
    const px = m.speed * this.cam.m / max(8, this.sAt(m.y)), side = v > 0.6 && abs(sin(atan2(m.vx, -m.vy) - m.H)) > 0.8 && m.speed < 6; m.ph += dt * PI * 2 * clamp(px * 0.62, 0.7, 2.5) * (m.speed > 0.4 ? 1 : 0);
    let pose; const T = this.now - (m.act?.t0 ?? 0), name = m.act?.name ?? (m.speed < 0.55 ? (m.gk ? 'ready' : m.rest || 'idle') : side ? 'side' : 'run');
    pose = MOVES[name]({ t: m.act ? T : this.now, p: m.act?.d ? clamp(T / m.act.d) : 1, ph: m.ph, v: clamp((m.speed - 0.5) / 9), x: m.seed, ...(m.act?.o || {}) });
    if (name !== m.was) { if (!m.act || !m.prev) { m.prev = m.pose; m.mixT = this.now; } m.was = name; } const w = clamp((this.now - (m.mixT ?? -9)) / 0.15); m.pose = m.prev && w < 1 ? blend(m.prev, pose, w * w * (3 - 2 * w)) : pose;
  }

  /* ----- picture ----- */
  XY(x, y) { const k = this.cam, [a, b] = this.insetNow || [0, 0], my = a + (this.H - a - b) / 2; if (this.flip) { x = 68 - x; y = 105 - y; } return [this.W / 2 + (x - (this.flip ? 68 - k.x : k.x)) * k.m, my + (y - (this.flip ? 105 - k.y : k.y)) * k.m]; }
  /** Where a point will be once the camera and the free picture have come to rest. */
  aim(x, y) { const c = this.cam, i = this.insetNow; if (this.camTo) this.cam = this.camTo.to; this.insetNow = this.inset; const p = this.XY(x, y); this.cam = c; this.insetNow = i; return p; }
  /** Pitch metres to px, for tags that stand on the grass. */
  px(x, y) { return this.XY(x, y); }
  sAt(y) { const k = this.cam, d = (y - k.y) * (this.flip ? -1 : 1); return clamp(k.s + d * k.k, k.s * 0.36, k.s * 2.2); }
  draw() {
    const { c, W, H, cam } = this; if (!W) return; const d = this.dpr; c.setTransform(d, 0, 0, d, 0, 0); const sh = this.shake > 0 && !this.calm ? [sin(this.now * 71) * this.shake * 5, cos(this.now * 57) * this.shake * 5] : [0, 0]; c.translate(...sh);
    this.grass(c); if (this.word) this.paintWord(c); for (const f of this.under) f(c, this);
    const list = [...this.men.values()].filter((m) => m.shown > 0.02).map((m) => { const [x, y] = this.XY(m.x, m.y), s = this.sAt(m.y) * m.scale, h = m.H + (this.flip ? PI : 0); return { m, x, y, s, h, J: bones(m.pose || MOVES.idle({ t: 0, x: 0 }), h) }; }).filter((q) => q.x > -q.s * 3 && q.x < W + q.s * 3 && q.y > -q.s && q.y < H + q.s * 3.4).sort((a, b) => a.y - b.y);
    for (const q of list) if (q.m.yards > 0 || q.m.yNow > 0.03) this.ring(c, q); else if (q.m.id === this.b.by && this.ringOn !== false) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(q.x, q.y, q.s * 0.72, q.s * 0.34, 0, 0, 7); c.fill(); c.stroke(); }
    const z = this.sc; z.setTransform(d, 0, 0, d, 0, 0); z.clearRect(0, 0, W, H); z.fillStyle = z.strokeStyle = '#0B2A14'; z.lineCap = z.lineJoin = 'round'; for (const q of list) if (q.m.shown > 0.5) shadow(z, q.J, q.x, q.y, q.s); c.globalAlpha = 0.2; c.drawImage(this.sh, 0, 0, W, H); c.globalAlpha = 1;
    const [bx, by] = this.XY(this.b.x, this.b.y), bs = this.sAt(this.b.y), r = clamp(bs * 0.165, 3.2, 17), hp = this.b.h * bs * 0.43, B = () => { if (!this.b.show) return; drawBall(c, bx, by - r * 0.8 - hp, r * (1 + min(0.35, this.b.h * 0.02)), this.b.r); };
    if (this.b.show) { c.fillStyle = 'rgba(11,42,20,.32)'; c.beginPath(); c.ellipse(bx + r * 0.5 + hp * 0.6, by - hp * 0.28 - r * 0.1, r * 1.2, r * 0.62, 0, 0, 7); c.fill(); }
    const top = this.XY(34, 0), bot = this.XY(34, 105), near = this.flip ? top : bot, far = this.flip ? bot : top; if (far[1] > -90) this.goal(c, far, false);
    let done = !this.b.show; const inNet = this.b.y < 0 && !this.flip; if (inNet) { B(); done = true; if (far[1] > -90) this.goal(c, far, false, true); }
    for (const q of list) { if (!done && by < q.y - q.s * 0.05 && !(q.m.act && ['hold', 'smother'].includes(q.m.act.name))) { B(); done = true; } c.globalAlpha = q.m.shown; paint(c, q.J, q.m, q.x, q.y, q.s, q.h); c.globalAlpha = 1; } if (!done) B();
    if (near[1] < H + 60) this.goal(c, near, true); for (const f of this.fx) { turf(c, f, ...this.XY(f.x, f.y), this.sAt(f.y)); }
    for (const f of this.over) f(c, this); this.plates(c, list); c.setTransform(d, 0, 0, d, 0, 0); this.sun(c);
  }
  grass(c) { const { W, H, cam } = this, m = cam.m; c.fillStyle = '#588F34'; c.fillRect(-20, -20, W + 40, H + 40); c.fillStyle = '#66A03C'; const sw = 5.25; for (let i = -8; i < 30; i += 2) { const y = this.XY(34, this.flip ? 105 - i * sw : i * sw)[1]; if (y < H + 20 && y + sw * m > -20) c.fillRect(-20, y, W + 40, sw * m); }
    c.globalAlpha = 0.92 * this.marks; c.strokeStyle = '#FFFDF2'; c.lineWidth = max(2, m * 0.28); const q = (a, b, e, f) => { const [x, y] = this.XY(a, b), [u, v] = this.XY(e, f); c.strokeRect(min(x, u), min(y, v), abs(u - x), abs(v - y)); }; q(0, 0, 68, 105); for (const y of [0, 105]) { const s = y ? -1 : 1; q(34 - BOX.half, y, 34 + BOX.half, y + s * BOX.deep); q(34 - BOX.half6, y, 34 + BOX.half6, y + s * BOX.deep6); }
    let [x, y] = this.XY(0, 52.5), [u] = this.XY(68, 52.5); c.beginPath(); c.moveTo(x, y); c.lineTo(u, y); c.stroke(); [x, y] = this.XY(34, 52.5); c.beginPath(); c.arc(x, y, 9.15 * m, 0, 7); c.stroke(); c.fillStyle = '#FFFDF2';
    for (const g of [11, 94]) { [x, y] = this.XY(34, g); c.beginPath(); c.arc(x, y, max(1.5, m * 0.26), 0, 7); c.fill(); const down = (g === 11) !== this.flip; c.beginPath(); const t = Math.acos(5.5 / 9.15); c.arc(x, y, 9.15 * m, (down ? PI / 2 : -PI / 2) - t, (down ? PI / 2 : -PI / 2) + t); c.stroke(); } c.globalAlpha = 1; }
  sun(c) { const { W, H } = this, k = `${W}x${H}`; if (this.sunK !== k) { const g = c.createLinearGradient(0, H * 0.7, W, H * 0.3); g.addColorStop(0, 'rgba(255,233,138,.24)'); g.addColorStop(0.5, 'rgba(255,233,138,.05)'); g.addColorStop(1, 'rgba(13,59,42,.24)'); this.sunG = g; this.sunK = k; } c.fillStyle = this.sunG; c.fillRect(0, 0, W, H); }
  /** Posts stand up like the men do. near: the goal at the bottom, seen from behind. */
  goal(c, [x, y], near, front) {
    const m = this.cam.m, s = this.sAt(near !== this.flip ? 105 : 0), w = GOAL.half * m, h = min(s * 2.3 * 1.2, w * 0.95), dp = GOAL.deep * m * (near ? 0.9 : 0.75), n = this.net, nb = near === this.flip ? n.a * s * 0.035 : 0, bx = x + (this.flip ? -(n.x - 34) : n.x - 34) * m;
    const back = near ? dp : -dp * 0.5, bt = near ? h * 0.86 : h * 0.9, off = (px, q) => { const d = (px - bx) / (w * 0.42); return nb * Math.exp(-d * d) * q; };
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; if (!front) { c.fillStyle = near ? 'rgba(255,255,255,.08)' : 'rgba(20,60,45,.22)'; c.fillRect(x - w, y - h, w * 2, h + (near ? dp : 0)); }
    if (!front) { c.beginPath(); const cols = 14, rows = 6; for (let i = 0; i <= cols; i++) { const px = x - w + 2 * w * i / cols, qx = x + (px - x) * 0.94; c.moveTo(px, y - h); c.lineTo(qx, y + back - bt + (near ? h * 0.25 : 0) - off(px, 0.3)); for (let j = 1; j <= rows; j++) c.lineTo(qx, y + back - bt * (1 - j / rows) - off(px, sin(j / rows * PI)) * (near ? -1 : 1)); } for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const px = x - w + 2 * w * i / cols, qx = x + (px - x) * 0.94, py = y + back - bt * (1 - j / rows) - off(px, sin(j / rows * PI)) * (near ? -1 : 1); i ? c.lineTo(qx, py) : c.moveTo(qx, py); } c.stroke(); }
    const t = max(3, s * 0.13); c.lineJoin = 'round'; c.lineCap = 'butt'; c.strokeStyle = 'rgba(11,42,20,.25)'; if (!front) { c.lineWidth = t; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w + h * 0.6, y - h * 0.3); c.lineTo(x + w + h * 0.6, y - h * 0.3); c.lineTo(x + w, y); c.stroke(); }
    c.strokeStyle = '#fff'; c.lineWidth = t; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w, y - h); c.lineTo(x + w, y - h); c.lineTo(x + w, y); c.stroke(); c.strokeStyle = '#B3C0B9'; c.lineWidth = t * 0.34; c.beginPath(); c.moveTo(x - w + t * 0.33, y); c.lineTo(x - w + t * 0.33, y - h + t * 0.4); c.lineTo(x + w - t * 0.2, y - h + t * 0.4); c.moveTo(x + w + t * 0.33, y); c.lineTo(x + w + t * 0.33, y - h); c.stroke();
  }
  ring(c, { m, x, y, s }) { const to = m.yards || 0, dt = 0.02; m.yNow = this.calm ? to : (m.yNow ?? 0) + (to - (m.yNow ?? 0)) * 0.16; const q = m.yNow, rx = s * (1.05 + q * 0.62), ry = s * (0.55 + q * 0.34); c.fillStyle = 'rgba(216,245,138,.55)'; c.beginPath(); c.ellipse(x, y - s * 0.08, rx, ry, 0, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.setLineDash([5, 5]); c.lineDashOffset = -this.now * 6; c.stroke(); c.setLineDash([]); }
  plates(c, list) { c.textBaseline = 'middle'; c.textAlign = 'center'; for (const { m, x, y, s } of list) { if (!m.label) continue; const z = 14, a = clamp((this.now - (m.labelT ?? -1)) / 0.15); c.font = `700 ${z}px 'Avenir Next Condensed','Roboto Condensed','Arial Narrow',sans-serif`; const tw = c.measureText(m.label).width + 12, gw = m.tag != null ? c.measureText(String(m.tag)).width + 11 : 0, w = tw + gw, ab = m.above, py = ab ? y - s * 2.5 - 20 : y + s * 0.3 + 3, px = clamp(x - w / 2, 4, this.W - w - 4); c.globalAlpha = this.calm ? 1 : a; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(px, py, w, 20, 3); c.fill(); if (gw) { c.fillStyle = m.side === 'you' ? '#FF6A1F' : '#2456E6'; c.beginPath(); c.roundRect(px, py, gw, 20, [3, 0, 0, 3]); c.fill(); c.fillStyle = m.side === 'you' ? '#14261C' : '#fff'; c.fillText(m.tag, px + gw / 2, py + 11); } c.fillStyle = '#14261C'; c.fillText(m.label, px + gw + tw / 2, py + 11); c.globalAlpha = 1; } }
  paintWord(c) { const w = this.word, t = this.calm ? 1 : clamp((this.now - w.t0) / 0.42), W = this.W, [a, b] = this.insetNow || [0, 0], cy = a + (this.H - a - b) * 0.36; c.save(); c.translate(W / 2, cy); c.rotate(-0.13); let z = W * 0.6; c.font = `700 ${z}px 'DIN Condensed','Roboto Condensed','Arial Narrow',sans-serif`; const tw = c.measureText(w.text).width; if (tw > W * 0.98) { z *= W * 0.98 / tw; c.font = c.font.replace(/[\d.]+px/, z + 'px'); } c.textAlign = 'center'; c.textBaseline = 'middle'; c.beginPath(); c.rect(-W * 0.62, -z, W * 1.24 * ease(t), z * 2); c.clip(); c.fillStyle = w.color; c.globalAlpha = 0.95; c.fillText(w.text, 0, z * 0.06); c.restore(); }
}

/** An arrow on the grass, in metres. kind: run (dashed, walking) | pass | on (picked: thick, fills up). k 0..1 how much is drawn. */
export function arrow(c, S, pts, { color = '#fff', w = 6, dash = null, alpha = 1, k = 1, headSize = 11, march = 14 } = {}) {
  const P = pts.map((p) => S.XY(...p)), at = (t) => { const [a, b, d] = P.length === 3 ? P : [P[0], [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2], P[1]], u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]; };
  const e = at(k), f = at(max(0, k - 0.06)), th = atan2(e[1] - f[1], e[0] - f[0]); c.save(); c.globalAlpha = alpha; c.strokeStyle = c.fillStyle = color; c.lineWidth = w; c.lineCap = dash ? 'butt' : 'round'; if (dash) { c.setLineDash(dash); c.lineDashOffset = S.calm ? 0 : -S.now * march; } c.beginPath(); for (let i = 0; i <= 24; i++) { const p = at(i / 24 * max(0, k - headSize / (max(60, hypot(P[0][0] - P.at(-1)[0], P[0][1] - P.at(-1)[1])) * 1.1))); i ? c.lineTo(...p) : c.moveTo(...p); } c.stroke(); c.setLineDash([]);
  c.translate(e[0], e[1]); c.rotate(th); c.beginPath(); c.moveTo(headSize * 0.5, 0); c.lineTo(-headSize * 1.1, -headSize); c.lineTo(-headSize * 1.1, headSize); c.fill(); c.restore();
}
/** A dotted trail of where something went. */
export const trail = (c, S, pts) => { c.save(); c.fillStyle = 'rgba(255,255,255,.8)'; for (const p of pts) { const [x, y] = S.XY(...p); c.beginPath(); c.arc(x, y, 1.9, 0, 7); c.fill(); } c.restore(); };
