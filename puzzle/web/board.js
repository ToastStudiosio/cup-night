// The board on a canvas: draws a board view, animates what changed, and turns touches into moves.
// It decides no rule. Where a piece stops and what cracks comes from the engine's view.
import { CUPR, CUPS, FR, OUT, SIDES, W, fill, rnd } from './draw.js';
import { bake, sprites } from './sprites.js';

export const DIRS = ['up', 'right', 'down', 'left'];
const BLEED = 110; // room round the tray for flying shards
const SWIPE = 14; // px before a direction is chosen
const H = W + 12;
const clamp = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
const out3 = (t) => 1 - (1 - t) ** 3;
const slideMs = (squares) => 120 + (squares - 1) * 27;
let C = null; // colours, read once from the page
const colours = () => {
  const s = getComputedStyle(document.documentElement);
  return Object.fromEntries(['lamp-0', 'lamp-1', 'lamp-2', 'lamp-3', 'stone-0', 'stone-1', 'stone-3', 'text', 'floor', 'cup'].map((n) => [n, s.getPropertyValue(`--${n}`).trim()]));
};

export class BoardView {
  /** on: { move(stop), pick(piece), nudge(), sound(name, value) }; calm(): less motion; speed(): 1 = normal */
  constructor({ on = {}, calm = () => false, speed = () => 1, label = 'Board', inert = false } = {}) {
    C ??= colours();
    this.on = on; this.calm = calm; this.speed = speed; this.inert = inert;
    this.el = document.createElement('div');
    this.el.className = 'board';
    this.el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="hit" ${inert ? '' : 'tabindex="0"'} role="img" aria-label="${label}"></div>`;
    [this.canvas, this.hit] = this.el.children;
    this.ctx = this.canvas.getContext('2d');
    this.view = null; this.pieces = []; this.stones = []; this.fx = []; this.steps = [];
    this.pick = null; this.held = null; this.trail = null; this.lean = null; this.keepPick = false;
    this.busyUntil = 0; this.enabled = !inert; this.raf = 0;
    this.watcher = new ResizeObserver(() => this.fit());
    if (!inert) this.listen();
  }

  mount(host) {
    this.host = host; host.append(this.el);
    this.watcher.observe(host); this.fit();
    return this;
  }
  destroy() { this.watcher.disconnect(); cancelAnimationFrame(this.raf); this.raf = 0; this.dead = true; this.el.remove(); }

  fit() {
    const w = Math.floor(Math.min(this.host.clientWidth, this.host.clientHeight * W / H));
    if (w < 40) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (w === this.w && dpr === this.dpr) return;
    this.w = w; this.dpr = dpr; this.px = w / W; // css px for one unit
    this.el.style.width = `${w}px`; this.el.style.height = `${Math.round(w * H / W)}px`;
    const cw = Math.round((W + BLEED * 2) * this.px * dpr); const ch = Math.round((H + BLEED * 2) * this.px * dpr);
    Object.assign(this.canvas, { width: cw, height: ch });
    Object.assign(this.canvas.style, { width: `${cw / dpr}px`, height: `${ch / dpr}px`, left: `${-BLEED * this.px}px`, top: `${-BLEED * this.px}px` });
    bake(this.px * dpr).then(() => !this.dead && this.paint());
  }

  // ---------- what is shown ----------

  /** Show a view. When it is the next step of the board on show, animate it. */
  show(view, { snap = false } = {}) {
    const old = this.view;
    this.view = view;
    if (this.pick !== null && !view.pieces[this.pick]?.stops?.length) this.drop();
    if (old && !snap && view.seq === old.seq) return;
    if (!old || snap || !view.last || view.seq !== old.seq + 1) { this.reset(view); return; }
    this.finish();
    const { type, undone, slide } = view.last;
    this.held = null;
    if (!this.keepPick) this.pick = null;
    this.trail = null;
    if (type === 'restart') { this.goBack(view, 170); return; }
    if (undone.length) this.takeBack(undone, type === 'undo' ? 120 : 220);
    if (type !== 'hint') { if (slide) this.slide(slide, view.solved); } else {
      // A hint shows the stop first, then slides.
      const wait = undone.length ? 420 : 0;
      const shown = this.calm() ? 350 : 520;
      this.later(wait, () => { this.pick = slide.piece; this.held = slide; this.hinting = true; this.on.sound?.('pick'); });
      this.later(wait + shown, () => { this.pick = null; this.held = null; this.hinting = false; this.slide(slide, view.solved); });
    }
    this.run();
  }

  /** Jump to a view: no animation, no sound. */
  reset(view) {
    this.fx = []; this.steps = []; this.busyUntil = 0; this.trail = null; this.hinting = false; this.pick = null; this.held = null;
    this.pieces = view.pieces.map((p) => ({ cell: p.at, x: p.at % 5, y: Math.floor(p.at / 5), lift: 0 }));
    this.stones = view.stones.map((s) => ({ ...xy(s.at), dots: s.dots, up: !s.cracked, alpha: s.cracked ? 0 : 1, links: [] }));
    this.blocks = view.blocks.map(xy);
    this.link(0, true);
    this.run();
  }

  /** Play slides from a start board, for answers and the rival's try. Resolves false when stopped. */
  async replay(view, slides, { each = 700, onMove = () => {} } = {}) {
    const run = this.replaying = {};
    const wait = (ms) => new Promise((r) => setTimeout(r, ms / this.speed()));
    this.view = null; this.reset(view); onMove(0);
    await wait(500);
    for (let i = 0; i < slides.length; i++) {
      if (this.replaying !== run || this.dead) return false;
      this.finish(); onMove(i + 1);
      this.slide(slides[i], i === slides.length - 1, true); this.run();
      await wait(each);
    }
    return this.replaying === run && !this.dead;
  }

  /** Lesson A: a finger flicks, lets go early, and the piece runs on. Repeats until the player touches. */
  demo(stop) { this.ghost = stop && { stop, start: this.now() + 500 }; this.run(); }
  drawGhost(ctx, S, now) {
    const { stop, start } = this.ghost; const t = (now - start) % 3200;
    if (now < start) return;
    const d = SIDES[DIRS.indexOf(stop.dir)]; const a = xy(stop.from); const b = xy(stop.to); const ax = a.x * 100 + 50; const ay = a.y * 100 + 50;
    const go = clamp((t - 820) / slideMs(stop.path.length) / 1.6); const far = Math.hypot(b.x - a.x, b.y - a.y) * 100 * go;
    if (t > 820) S.draw(ctx, 'piece', ax + d[0] * far, ay + d[1] * far, 0.72 * (1 - clamp((t - 2100) / 350)));
    const reach = 125 * out3(clamp((t - 420) / 400)); const seen = clamp(t / 220) * (1 - clamp((t - 860) / 260));
    if (seen <= 0) return;
    const lift = clamp((t - 820) / 260) * 26 + (1 - clamp(t / 300)) * 18;
    ctx.save(); ctx.translate(ax + d[0] * reach - 33 + lift * 0.5, ay + d[1] * reach - 2 + lift); ctx.scale(1.3, 1.3);
    ctx.globalAlpha = seen; ctx.fillStyle = C.text; ctx.strokeStyle = C.cup; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.fill(HAND); ctx.stroke(HAND); ctx.restore();
  }

  slide(s, last = false, trail = false) {
    const p = this.pieces[s.piece]; const now = this.now(); const to = xy(s.to);
    const ms = (this.calm() ? 80 : slideMs(s.path.length)) / this.speed();
    p.cell = -1;
    p.move = { x0: p.x, y0: p.y, x1: to.x, y1: to.y, start: now, ms, dir: DIRS.indexOf(s.dir) };
    if (trail) this.trail = { a: xy(s.from), b: to, start: now, hold: 480 / this.speed() };
    this.link(now);
    this.later(ms, () => this.land(p, s, last));
  }

  /** Contact: cups light, stones crack, all from this moment. */
  land(p, s, last) {
    const now = this.now(); const calm = this.calm(); const k = 1 / this.speed();
    Object.assign(p, xy(s.to), { cell: s.to, move: null });
    const before = this.lit();
    this.link(now);
    this.on.sound?.('stop', s.path.length);
    if (!calm) { p.hit = { start: now, dir: DIRS.indexOf(s.dir) }; this.fx.push({ kind: 'dust', x: p.x, y: p.y, dir: DIRS.indexOf(s.dir), start: now, ms: 260 }); }
    if (s.cracks.length) {
      for (const id of s.cracks) {
        const st = this.stones[id];
        st.up = false;
        this.fx.push({ kind: 'crack', stone: id, st, big: last, start: now, ms: (calm ? 150 : last ? 640 : 420) * k, calm });
      }
      this.on.sound?.(last ? 'lastcrack' : 'crack', s.cracks.length);
      if (last && !calm) this.fx.push({ kind: 'glow', start: now + 200 * k, ms: 620 * k });
      this.busyUntil = now + (calm ? 200 : last ? 860 : 420) * k;
    } else if (this.lit() > before) this.on.sound?.('cup', this.lit());
    this.run();
  }

  takeBack(undone, ms) {
    ms = (this.calm() ? 80 : ms) / this.speed();
    const now = this.now(); const moved = new Set();
    for (const u of undone) {
      const p = this.pieces[u.piece]; moved.add(p);
      p.cell = u.from; this.standUp(u.cracks, now);
    }
    this.glide(moved, ms);
    this.on.sound?.('undo');
  }
  goBack(view, ms) {
    const now = this.now();
    view.pieces.forEach((v, i) => { this.pieces[i].cell = v.at; });
    this.standUp(view.stones.filter((s) => !s.cracked).map((s) => s.id), now);
    this.glide(new Set(this.pieces), (this.calm() ? 80 : ms) / this.speed());
    this.on.sound?.('undo'); this.run();
  }
  standUp(ids, now) {
    for (const id of ids) {
      const s = this.stones[id];
      if (s.up) continue;
      s.up = true; s.rise = now;
      this.fx = this.fx.filter((f) => f.stone !== id);
    }
  }
  glide(pieces, ms) {
    const now = this.now();
    for (const p of pieces) { const t = xy(p.cell); p.hit = null; p.move = { x0: p.x, y0: p.y, x1: t.x, y1: t.y, start: now, ms, dir: -1 }; }
    this.link(now, false, pieces);
    this.later(ms, () => { for (const p of pieces) { Object.assign(p, xy(p.cell)); p.move = null; } this.link(this.now()); });
  }

  /** Light threads between pieces and stones side by side. A cup keeps its piece; a new piece takes a free cup. */
  link(now, snap = false, away = new Set()) {
    for (const s of this.stones) {
      const near = s.up ? SIDES.map((d, i) => (this.pieces.some((p) => !away.has(p) && p.cell >= 0 && p.cell % 5 === s.x + d[0] && Math.floor(p.cell / 5) === s.y + d[1]) ? i : -1)).filter((i) => i >= 0) : null;
      if (!near) continue; // a cracking stone keeps its light until it is gone
      for (const l of s.links) if (l.on && !near.includes(l.side)) { l.on = false; l.at = now; }
      const have = s.links.filter((l) => l.on);
      const fresh = near.filter((i) => !have.some((l) => l.side === i));
      if (!have.length) for (const [side, cup] of fill(s.dots, fresh)) s.links.push({ side, cup, on: true, at: snap ? -1e9 : now });
      else for (const side of fresh) {
        const cup = freeCup(s, side);
        if (cup !== undefined) s.links.push({ side, cup, on: true, at: snap ? -1e9 : now });
      }
      s.links = s.links.filter((l) => l.on || now - l.at < 200);
    }
  }
  lit() { return this.stones.reduce((n, s) => n + (s.up ? s.links.filter((l) => l.on).length : 0), 0); }

  later(ms, fn) { this.steps.push({ at: this.now() + ms, fn }); this.steps.sort((a, b) => a.at - b.at); }
  /** Bring the picture up to date at once, in order. Cracks go on by themselves. */
  finish() {
    while (this.steps.length) this.steps.shift().fn();
    this.trail = null;
  }
  now() { return performance.now(); }
  /** ms until the last crack has played */
  settling() {
    const now = this.now();
    return Math.max(0, this.busyUntil - now, ...this.steps.map((s) => s.at - now + 1));
  }

  // ---------- frame ----------

  run() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(() => { this.raf = 0; this.frame(); }); }
  frame() {
    const now = this.now();
    while (this.steps.length && this.steps[0].at <= now) this.steps.shift().fn();
    if (this.paint(now)) this.run();
  }

  /** Draws the board. Returns true while something still moves. */
  paint(now = this.now()) {
    const S = sprites(); const { ctx } = this;
    if (!S || !this.pieces.length || !this.px) return false;
    let moving = this.steps.length > 0; const k = this.px * this.dpr; const calm = this.calm();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(k, 0, 0, k, (FR + BLEED) * k, (FR + BLEED) * k);
    S.draw(ctx, 'tray', 0, 0);

    const seen = this.pieces.map((p, i) => {
      let { x, y } = p; let sx = 1; let sy = 1;
      if (p.move) {
        const t = clamp((now - p.move.start) / p.move.ms); const e = p.move.dir < 0 ? out3(t) : t ** 1.12;
        x = p.move.x0 + (p.move.x1 - p.move.x0) * e; y = p.move.y0 + (p.move.y1 - p.move.y0) * e; moving = true;
        if (p.move.dir >= 0 && !calm) { const g = Math.sin(Math.PI * Math.min(1, t * 1.2)) * 0.05; if (p.move.dir % 2) { sx += g; sy -= g * 0.6; } else { sy += g; sx -= g * 0.6; } }
      } else if (p.hit) {
        const t = (now - p.hit.start) / 110;
        if (t < 1) { const q = Math.sin(Math.PI * t); const d = SIDES[p.hit.dir]; x += d[0] * q * 0.02; y += d[1] * q * 0.02; if (p.hit.dir % 2) { sx -= q * 0.07; sy += q * 0.04; } else { sy -= q * 0.07; sx += q * 0.04; } moving = true; } else p.hit = null;
      }
      if (p.nudge) {
        const t = (now - p.nudge.start) / 160;
        if (t < 1) { const q = Math.sin(Math.PI * t) * 0.06; x += SIDES[p.nudge.dir][0] * q; y += SIDES[p.nudge.dir][1] * q; moving = true; } else p.nudge = null;
      }
      const want = i === this.pick ? 1 : 0;
      if (p.lift !== want) { const step = calm ? 1 : Math.min(1, (now - (p.liftAt ?? now) + 8) / 90); p.lift = clamp(p.lift + (want - p.lift) * step); if (Math.abs(p.lift - want) < 0.03) p.lift = want; else moving = true; }
      p.liftAt = now;
      if (want && this.lean != null) { x += SIDES[this.lean][0] * 0.05; y += SIDES[this.lean][1] * 0.05; }
      let pulse = 0;
      if (this.pulse?.piece === i) { pulse = calm ? 0.6 : (1 - Math.cos((now - this.pulse.start) / 190)) / 2; moving ||= !calm; }
      return { i, x, y, sx, sy, lift: p.lift, pulse };
    });
    const glow = this.fx.find((f) => f.kind === 'glow' && now >= f.start);
    const wide = glow ? 1 + Math.sin(Math.PI * clamp((now - glow.start) / glow.ms)) * 0.75 : 1;

    // floor
    ctx.save(); ctx.beginPath(); ctx.roundRect(-4, -4, 508, 508, 13); ctx.clip();
    for (const p of seen) S.draw(ctx, 'pool', p.x * 100 + 50, p.y * 100 + 50, 0.9 + p.pulse * 0.1, wide * (1 + p.pulse * 0.35));
    if (this.trail) moving = this.drawTrail(ctx, now) || moving;
    this.drawStops(ctx, S);
    for (const s of this.stones) if (s.up || this.fx.some((f) => f.st === s && now - f.start < f.ms * 0.25)) for (const l of s.links) S.draw(ctx, `join${l.side}`, s.x * 100 + 50 + SIDES[l.side][0] * 52, s.y * 100 + 49 + SIDES[l.side][1] * 52, linkLight(l, now) * this.stoneAlpha(s, now));
    ctx.restore();

    // things, back row first
    const things = [];
    for (const b of this.blocks) things.push([b.y, () => S.draw(ctx, 'block', b.x * 100 + 50, b.y * 100 + 50)]);
    for (const s of this.stones) {
      if (s.up) { const a = this.stoneAlpha(s, now); if (a < 1) moving = true; things.push([s.y, () => this.drawStone(ctx, S, s, now, a)]); }
      if (s.links.some((l) => now - l.at < 210)) moving = true;
    }
    for (const p of seen) things.push([p.lift > 0.01 ? 9 : p.y + 0.1, () => this.drawPiece(ctx, S, p)]);
    things.sort((a, b) => a[0] - b[0]);
    for (const t of things) t[1]();

    this.fx = this.fx.filter((f) => now - f.start < f.ms);
    for (const f of this.fx) { moving = true; if (now >= f.start) this.drawFx(ctx, S, f, clamp((now - f.start) / f.ms), now); }
    if (this.ghost) { this.drawGhost(ctx, S, now); moving = true; }
    return moving;
  }

  stoneAlpha(s, now) { if (s.rise === undefined) return 1; const a = clamp((now - s.rise) / 120); if (a >= 1) s.rise = undefined; return a; }

  drawPiece(ctx, S, p) {
    const cx = p.x * 100 + 50; const cy = p.y * 100 + 50; const up = p.lift * 11;
    S.draw(ctx, 'shadow', cx, cy + up * 0.4, 1 - p.lift * 0.2, 1 - p.lift * 0.05);
    S.draw(ctx, 'piece', cx, cy - up, 1, p.sx + p.pulse * 0.05, p.sy + p.pulse * 0.05);
    const ring = Math.max(p.lift, p.pulse);
    if (ring > 0.05) { ctx.globalAlpha = ring; ctx.strokeStyle = C.text; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(cx, cy - 1 - up, 47 + p.pulse * 4 * (1 - p.lift), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
  }

  drawStone(ctx, S, s, now, alpha) {
    const cx = s.x * 100 + 50; const cy = s.y * 100 + 50; const o = OUT[(s.x * 2 + s.y) % 3];
    S.draw(ctx, `stone${(s.x * 2 + s.y) % 3}`, cx, cy, alpha);
    const L = s.links.map((l) => ({ ...l, v: linkLight(l, now) * alpha }));
    for (const l of L) {
      if (l.v < 0.01) continue; // the faces turned to a piece take its light
      ctx.fillStyle = C['lamp-1']; ctx.globalAlpha = l.v * 0.72;
      o.forEach((p, i) => { const q = o[(i + 1) % 8]; const nx = q[1] - p[1]; const ny = p[0] - q[0]; if ((SIDES[l.side][0] * nx + SIDES[l.side][1] * ny) / Math.hypot(nx, ny) > 0.72) poly(ctx, [p, q, [q[0] * 0.8, q[1] * 0.8 - 2], [p[0] * 0.8, p[1] * 0.8 - 2]], cx, cy - 4); });
      ctx.globalAlpha = 1;
      S.draw(ctx, `beam${s.dots}${l.side}${l.cup}`, cx, cy - 6, l.v);
    }
    const hint = this.pointing(s);
    CUPS[s.dots].forEach((c, i) => {
      const x = cx + c[0]; const y = cy - 6 + c[1]; const v = Math.max(0, ...L.filter((l) => l.cup === i).map((l) => l.v));
      S.draw(ctx, `cup${s.dots}`, x, y, alpha);
      if (v > 0) S.draw(ctx, `lit${s.dots}`, x, y, v, 0.7 + v * 0.3);
      else if (hint === i) { ctx.globalAlpha = 0.5; ctx.fillStyle = C['lamp-1']; ctx.beginPath(); ctx.arc(x, y, CUPR[s.dots] - 3.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = C['lamp-1']; ctx.lineWidth = 3; ctx.stroke(); }
    });
  }

  /** The cup the pointed stop would light, or undefined. */
  pointing(s) {
    if (!this.held || !s.up) return undefined;
    const t = xy(this.held.to); const side = SIDES.findIndex((d) => t.x === s.x + d[0] && t.y === s.y + d[1]);
    if (side < 0) return undefined;
    const f = xy(this.held.from);
    const leaving = SIDES.findIndex((d) => f.x === s.x + d[0] && f.y === s.y + d[1]);
    return freeCup(s, side, leaving);
  }

  drawStops(ctx, S) {
    const stops = this.pick !== null ? (this.hinting ? [this.held] : this.view?.pieces[this.pick]?.stops ?? []) : [];
    if (!stops.length) return;
    const v = this.pieces[this.pick].lift || 0.4; const pointing = this.held || this.lean != null;
    for (const s of stops) {
      const held = this.held?.dir === s.dir; const a = v * (held || !pointing ? 1 : 0.4); const d = SIDES[DIRS.indexOf(s.dir)];
      const f = xy(s.from); const t = xy(s.to); const x = t.x * 100 + 50; const y = t.y * 100 + 48;
      const p = [f.x * 100 + 50 + d[0] * 52, f.y * 100 + 50 + d[1] * 52]; const q = [x - d[0] * 41, y + 2 - d[1] * 41];
      if (Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) > 14) { ctx.globalAlpha = a * (held ? 0.62 : 0.42); ctx.strokeStyle = C['lamp-1']; ctx.lineWidth = held ? 26 : 13; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...q); ctx.stroke(); }
      ctx.globalAlpha = a; ctx.fillStyle = C.floor; ctx.beginPath(); ctx.arc(x, y, 37, 0, 7); ctx.fill();
      ctx.globalAlpha = a * (held ? 0.85 : 0.36); ctx.fillStyle = C['lamp-2']; ctx.fill();
      ctx.globalAlpha = a; ctx.strokeStyle = C['lamp-0']; ctx.lineWidth = held ? 6 : 4; ctx.setLineDash(held ? [] : [14, 9.2]); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = a * (held ? 0.7 : 0.34); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x - 10, y - 15, 12, 6.5, -0.42, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawTrail(ctx, now) {
    const { a, b, start, hold } = this.trail; const t = (now - start - hold) / 500; const v = 0.55 * (1 - clamp(t));
    if (v <= 0) { this.trail = null; return false; }
    const g = ctx.createLinearGradient(a.x * 100 + 50, a.y * 100 + 50, b.x * 100 + 50.01, b.y * 100 + 50.01);
    g.addColorStop(0, 'rgba(255,237,188,.12)'); g.addColorStop(1, 'rgba(255,237,188,1)');
    ctx.globalAlpha = v; ctx.strokeStyle = g; ctx.lineWidth = 18; ctx.lineCap = 'round';
    const at = this.pieces.find((p) => p.move)?.move; const e = at ? clamp((now - at.start) / at.ms) : 1;
    ctx.beginPath(); ctx.moveTo(a.x * 100 + 50, a.y * 100 + 50); ctx.lineTo((a.x + (b.x - a.x) * e) * 100 + 50, (a.y + (b.y - a.y) * e) * 100 + 50); ctx.stroke();
    ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
    return true;
  }

  drawFx(ctx, S, f, t, now) {
    if (f.kind === 'glow') return;
    if (f.kind === 'dust') {
      const d = SIDES[f.dir]; const R = rnd(f.start | 0);
      ctx.fillStyle = C['stone-0'];
      for (let i = 0; i < 7; i++) { const a = (R() - 0.5) * 2.4; const r = 8 + out3(t) * (14 + R() * 22); const x = f.x * 100 + 50 + d[0] * 40 + (-d[0] * Math.cos(a) + d[1] * Math.sin(a)) * r; const y = f.y * 100 + 58 + d[1] * 40 + (-d[1] * Math.cos(a) + d[0] * Math.sin(a)) * r; ctx.globalAlpha = 0.5 * (1 - t); ctx.beginPath(); ctx.arc(x, y, 1.5 + R() * 2.5, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; return;
    }
    const { st } = f;
    if (f.calm) { this.drawStone(ctx, S, st, now, 1 - t); return; }
    const cx = st.x * 100 + 50; const cy = st.y * 100 + 44; const o = OUT[(st.x * 2 + st.y) % 3]; const R = rnd(st.x * 13 + st.y * 5 + 3); const hub = [3, -4];
    const seam = f.big ? 0.22 : 0.29;
    if (t < seam) { // the stone holds while light runs through it
      const u = clamp(t / seam * 1.25);
      this.drawStone(ctx, S, st, now, 1);
      ctx.lineJoin = 'round';
      const path = new Path2D();
      for (const i of [0, 2, 3, 5, 6]) {
        const dx = o[i][0] - hub[0]; const dy = o[i][1] - hub[1]; const L = Math.hypot(dx, dy); const n = [-dy / L, dx / L];
        const z = [[0, 0, 3.6], [0.3, 5, 3], [0.52, -4, 2.6], [0.78, 4, 2.2], [1.02, 0, 1.2]].map(([k, off, w]) => [k * u, off, w]);
        const q = ([k, off, w], s) => [cx + hub[0] + dx * k + n[0] * (off + w * s), cy + hub[1] + dy * k + n[1] * (off + w * s)];
        const pts = z.map((a) => q(a, 1)).concat(z.slice().reverse().map((a) => q(a, -1)));
        pts.forEach((p, j) => (j ? path.lineTo(...p) : path.moveTo(...p))); path.closePath();
      }
      ctx.strokeStyle = C['lamp-2']; for (const [w, a] of [[18, 0.16], [11, 0.28], [6, 0.6]]) { ctx.globalAlpha = a; ctx.lineWidth = w; ctx.stroke(path); }
      ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.fill(path);
      return;
    }
    const e = (t - seam) / (1 - seam); const far = f.big ? 92 : 50; const out = 8 + out3(e) * far; const fade = e < 0.45 ? 1 : 1 - (e - 0.45) / 0.55;
    S.draw(ctx, 'halo', cx, cy, (1 - e) ** 1.3, (f.big ? 1.15 : 0.75) + e * (f.big ? 1.0 : 0.3));
    if (f.big) { ctx.globalAlpha = (1 - e) * 0.8; ctx.strokeStyle = C['lamp-1']; ctx.lineWidth = 10 * (1 - e) + 1; ctx.beginPath(); ctx.arc(cx, cy, 40 + out3(e) * 120, 0, 7); ctx.stroke(); }
    const J = o.map((p) => { const k = 0.5 + (R() - 0.5) * 0.14; const a = (R() - 0.5) * 12; return [hub[0] + (p[0] - hub[0]) * k - p[1] * a / 60, hub[1] + (p[1] - hub[1]) * k + p[0] * a / 60]; });
    const base = ctx.getTransform();
    for (let i = 0; i < 8; i++) {
      const p = o[i]; const q = o[(i + 1) % 8]; const a = J[i]; const b = J[(i + 1) % 8]; const shape = i % 2 ? [p, q, b, a] : [p, q, b, hub, a];
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; const L = Math.hypot(...m); const rot = (R() - 0.5) * (f.big ? 2.6 : 1.3) * e; const sc = 1 - e * 0.45; const g = [m[0] * 0.7, m[1] * 0.7];
      ctx.setTransform(base); ctx.translate(cx + g[0] + m[0] / L * out, cy + g[1] + m[1] / L * out + e * e * 22); ctx.rotate(rot); ctx.scale(sc, sc);
      ctx.globalAlpha = fade; ctx.fillStyle = C['stone-3']; poly(ctx, shape, -g[0], -g[1] + 7);
      ctx.fillStyle = C[i % 3 ? 'stone-1' : 'stone-0']; poly(ctx, shape, -g[0], -g[1]);
      ctx.strokeStyle = C['lamp-2']; ctx.lineWidth = 3.4 * (1 - e) + 0.01; ctx.lineJoin = 'round'; ctx.stroke();
    }
    ctx.setTransform(base);
    for (let i = 0; i < (f.big ? 26 : 14); i++) { const a = R() * 6.28; const r = 16 + (30 + R() * 38) * out3(e) * (f.big ? 1.9 : 1); ctx.globalAlpha = (1 - e) ** 0.8; ctx.fillStyle = C[i % 2 ? 'lamp-1' : 'stone-0']; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r + e * 12, (1.6 + R() * 2.8) * (1 - e * 0.4), 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // ---------- input ----------

  choose(piece, sound = true) {
    if (piece === this.pick) return;
    this.pick = piece; this.held = null; this.lean = null; this.pulse = null; this.ghost = null;
    if (sound) this.on.sound?.('pick');
    this.on.pick?.(piece); this.paint(); this.run();
  }
  drop() { this.pick = null; this.held = null; this.lean = null; this.keepPick = false; this.run(); }

  /** Slide the chosen piece, or nudge it when it cannot go there. */
  go(dir, piece = this.pick) {
    const stop = this.view.pieces[piece]?.stops?.find((s) => s.dir === dir);
    this.lean = null; this.held = null;
    if (!stop) {
      this.finish();
      if (!this.calm()) this.pieces[piece].nudge = { dir: DIRS.indexOf(dir), start: this.now() };
      this.on.sound?.('nudge'); this.on.nudge?.(); this.paint(); this.run();
      return false;
    }
    this.on.move?.(stop); // answers with show(), which starts the slide
    this.paint();
    return true;
  }

  /** Pulse the piece that can help. */
  hint(piece) { this.pulse = piece === null ? null : { piece, start: this.now() }; this.run(); }

  spot(e) {
    const r = this.hit.getBoundingClientRect(); const px = r.width / W;
    const x = (e.clientX - r.left) / px - FR; const y = (e.clientY - r.top) / px - FR;
    return { x, y, cell: Math.min(4, Math.max(0, Math.floor(y / 100))) * 5 + Math.min(4, Math.max(0, Math.floor(x / 100))) };
  }
  pieceAt({ x, y, cell }) {
    const { pieces } = this.view;
    const exact = pieces.findIndex((p) => p.at === cell);
    if (exact >= 0) return exact;
    if (this.view.stones.some((s) => s.at === cell && !s.cracked)) return -1;
    if (this.pick !== null && pieces[this.pick].stops.some((s) => s.to === cell)) return -1;
    let near = -1; let best = 66; // a touch just beside a piece still means the piece
    pieces.forEach((p, i) => { const d = Math.hypot(x - (p.at % 5) * 100 - 50, y - Math.floor(p.at / 5) * 100 - 50); if (d < best) { best = d; near = i; } });
    return near;
  }

  listen() {
    let touch = null;
    const el = this.hit;
    const aim = (e) => {
      const dx = e.clientX - touch.x; const dy = e.clientY - touch.y;
      return Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE ? null : Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    };
    el.addEventListener('pointerdown', (e) => {
      if (!this.enabled || !this.view?.canMove || (touch && !e.isPrimary) || e.button) return; // a second finger waits; a new first finger always counts
      e.preventDefault(); el.focus({ preventScroll: true });
      try { el.setPointerCapture(e.pointerId); } catch { /* a made-up event in a test */ }
      this.finish(); this.keepPick = false;
      const spot = this.spot(e); const piece = this.pieceAt(spot);
      touch = { id: e.pointerId, x: e.clientX, y: e.clientY, spot, piece, was: this.pick, seq: this.view.seq };
      if (piece >= 0) this.choose(piece); else this.paint();
    });
    el.addEventListener('pointermove', (e) => {
      if (touch?.id !== e.pointerId || this.pick === null || !this.view?.canMove) return;
      const dir = aim(e); const stop = dir && this.view.pieces[this.pick].stops.find((s) => s.dir === dir);
      if ((this.held?.dir ?? null) === (stop?.dir ?? null) && this.lean === (dir ? DIRS.indexOf(dir) : null)) return;
      this.held = stop || null; this.lean = dir ? DIRS.indexOf(dir) : null;
      this.paint(); this.run();
    });
    const up = (e) => {
      if (touch?.id !== e.pointerId) return;
      const { piece, was, spot } = touch; const dir = aim(e); touch = null; this.lean = null;
      if (!this.enabled || !this.view?.canMove || this.pick === null) { this.held = null; this.run(); return; }
      if (dir) { this.go(dir); return; }
      this.held = null;
      if (piece < 0) {
        const stop = this.view.pieces[this.pick].stops.find((s) => s.to === spot.cell);
        if (stop) this.go(stop.dir); else this.drop();
      } else if (piece === was) this.drop(); // tapped again: put down
      this.paint(); this.run();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', (e) => { if (touch?.id === e.pointerId) { touch = null; this.held = null; this.lean = null; this.run(); } });
  }

  /** Arrow keys, Tab and 1 to 4. Returns true when used. */
  key(e) {
    if (!this.enabled || !this.view?.canMove) return false;
    const dir = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left' }[e.key];
    const n = this.view.pieces.length; const pickKey = (i) => { this.choose(i); this.keepPick = true; return true; };
    if (dir) {
      if (this.pick === null) return pickKey(0);
      this.finish(); this.keepPick = true; this.go(dir);
      return true;
    }
    if (e.key === ' ') return pickKey(((this.pick ?? -1) + 1) % n);
    if (/^[1-4]$/.test(e.key) && this.view.pieces[e.key - 1]) return pickKey(e.key - 1);
    return false;
  }
}

const HAND = new Path2D('M20 40V11a7 7 0 0 1 14 0v21l14 3.5c5 1.3 8 5 7.4 10l-2 17c-.7 6-4 10-10 10H29c-5 0-8-2-11-6L6 50c-3-4.5 2.5-9.5 7-6.5z');
const xy = (at) => ({ x: at % 5, y: Math.floor(at / 5) });
function linkLight(l, now) { const t = clamp((now - l.at) / (l.on ? 120 : 100)); return l.on ? out3(t) : 1 - t; }
function freeCup(s, side, leaving = -1) {
  const taken = s.links.filter((l) => l.on && l.side !== leaving).map((l) => l.cup); const d = SIDES[side];
  return CUPS[s.dots].map((c, i) => [i, c[0] * d[0] + c[1] * d[1]]).filter(([i]) => !taken.includes(i)).sort((a, b) => b[1] - a[1])[0]?.[0];
}
function poly(ctx, pts, dx = 0, dy = 0) { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0] + dx, p[1] + dy) : ctx.moveTo(p[0] + dx, p[1] + dy))); ctx.closePath(); ctx.fill(); }
