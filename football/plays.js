/* PLAYS: scripted football for a Scene. Everything is written as an attack up the picture; scene.flip turns it round.
   lineup() puts 22 men out. attackOn() is one whole attack for The Gaffer and Deadline Day.
   celebrate() is the goal moment. Each returns { word, end }: ms until the result is decided, and until the script is over. */
import { CELEBRATIONS, SORROWS } from './rig.js';
const R = (list) => list[Math.floor(Math.random() * list.length)];

/* 4-3-3 for the side with the ball (a) and without it (d), for a ball in midfield (0), the final third (1) and the box (2). Order: GK LB CB CB RB LM CM RM LW ST RW */
const SHAPE = {
  a: [[[34, 100], [7, 74], [25, 82], [43, 82], [61, 76], [18, 66], [32, 62], [49, 67], [15.5, 50], [38, 37], [53, 51]],
    [[34, 92], [6, 56], [26, 66], [44, 66], [61, 55], [16, 43], [37, 45], [50, 42], [27, 33], [38, 15], [53.5, 22]],
    [[34, 85], [6, 40], [26, 55], [44, 55], [60, 40], [20, 29], [38, 28], [52, 28], [17, 13], [33, 16], [50, 13]]],
  // RB faces my LW, and so on: listed as GK RB CB CB LB RM CM LM RW ST LW, so that man n faces man n of the attack
  d: [[[34, 5], [16, 40], [28, 25], [42, 25], [53, 40], [22, 53], [34, 49], [46, 53], [14, 92], [35, 88], [56, 92]],
    [[34, 2.2], [20, 24], [30, 11], [43, 11.5], [53, 16], [21, 38], [35.5, 29.5], [46.500, 32], [12, 74], [35, 72], [56, 74]],
    [[34, 1.5], [15, 8.5], [28, 9], [39, 9], [50, 8], [24, 21], [31, 24], [45, 20], [12, 62], [35, 60], [56, 62]]],
};
export const ROLES = ['GK', 'LB', 'CB1', 'CB2', 'RB', 'LM', 'CM', 'RM', 'LW', 'ST', 'RW'];
/** Which defender faces which attacker, by role. */
export const FACES = { LW: 'RB', RW: 'LB', ST: 'CB1', LM: 'RM', CM: 'CM', RM: 'LM', LB: 'RW', RB: 'LW', CB1: 'ST', CB2: 'ST' };
const DROLES = ['GK', 'RB', 'CB1', 'CB2', 'LB', 'RM', 'CM', 'LM', 'RW', 'ST', 'LW'];
export const id = (side, role) => side + ':' + role;
/** squads = { you: { GK: 'Haas', LB: 'Pires', ... }, rival: {...} }, names by role. attack: the side with the ball. now: jump there at once. */
export function lineup(S, squads, { attack = 'you', zone = 1, now = false } = {}) {
  const other = attack === 'you' ? 'rival' : 'you', first = !S.men.size; S.attack = attack; S.flip = attack === 'rival';
  const put = (side, roles, shape) => roles.forEach((r, i) => { const [x, y] = shape[i], k = id(side, r), had = S.men.get(k); if (!had || now) S.add({ id: k, side, role: r, who: squads[side][r], gk: r === 'GK', num: [1, 3, 4, 5, 2, 8, 6, 7, 11, 9, 10][ROLES.indexOf(r)], x, y }); if (had && !now) S.home(k, x, y); if (!had || now) S.home(k, x, y); S.man(k).rest = null; S.man(k).at = undefined; });
  put(attack, ROLES, SHAPE.a[zone]); put(other, DROLES, SHAPE.d[zone]); return first;
}
/** Their goal end and mine swap when the ball changes sides: turn every man's place with it, so nobody jumps on the screen. */
export function turnRound(S) { S.flip = !S.flip; const t = (p) => [68 - p[0], 105 - p[1]]; for (const m of S.men.values()) { [m.x, m.y] = t([m.x, m.y]); m.home = t(m.home); m.H += Math.PI; m.vx = -m.vx; m.vy = -m.vy; m.go = null; } const b = S.b; [b.x, b.y] = t([b.x, b.y]); b.from = null; if (b.fly) { b.fly = null; } S.cam.x = 68 - S.cam.x; S.cam.y = 105 - S.cam.y; S.camTo = null; return S; }

const ZONE_BALL = ['CM', 'LW', 'ST'];
export const holder = (S, zone) => id(S.attack, ZONE_BALL[zone]);
/** Camera for choosing: the man with the ball low in the free picture, the goal in view when it is near. */
export function frame(S, zone, ms = 700, { m = S.W / 46, low = 0.7 } = {}) {
  const [a, b] = S.inset, h = (S.H - a - b) / m, k = S.man(holder(S, zone)), s = Math.min(29, Math.max(24, h * m / 13.5)); let y = [62, 33, 16][zone];
  if (zone === 1 && h < 48) { y = Math.max(26, h - 17); k.home = [k.home[0], y]; }
  let cy = zone === 0 ? y - (low - 0.5) * h : h / 2 - (S.flip ? 5.5 : 8.6) + (zone === 2 ? 0 : 0); if (S.flip && zone) cy = h / 2 - 6; S.look_at({ x: 34, y: cy, m, s, k: 0.13 }, ms); return S; }

/** Camera for the reveal: nearer, with the goal inside the picture when it matters. */
export function closer(S, zone, ms = 420) { const [a, b] = S.inset, m = S.W / (zone ? 41 : 45), h = (S.H - a - b) / m, s = Math.min(33, h * m / 13); S.look_at(zone ? { x: 34, y: h / 2 - (S.flip ? 5 : 9.5), m, s, k: 0.16 } : { x: 34, y: 50, m, s: Math.min(29, s), k: 0.13 }, ms); return S; }

/* ---------- a whole attack, for the match in The Gaffer and Deadline Day ---------- */
/**
 * a = { by: role of the attacker, from: role of the passer, via: 'pass' | 'wing' | 'long' | 'press', end: 'goal' | 'save' | 'wide' | 'tackle' | 'block', marks: [roles of the men against him] }
 * Returns { duel, shot, word, end } in ms. Names: give labels to the men first with S.label().
 */
export function attackOn(S, { by = 'ST', from = 'CM', via = 'pass', end = 'save', marks = [FACES[by]], hold = 0 } = {}) {
  const A = (r) => id(S.attack, r), D = (r) => id(S.attack === 'you' ? 'rival' : 'you', r), me = A(by), pal = A(from), gk = D('GK'), X = { LW: 21, LM: 27, CM: 35, ST: 35, RM: 42, RW: 47 }[by] ?? 34, foe = marks.map(D), P = (k) => S.man(k), in_ = X < 34 ? 1 : -1; let t = 0;
  S.clear(); S.at(0, () => S.look(gk, 'ball')); const start = via === 'long' ? [30, 52] : via === 'press' ? [36, 40] : [X + in_ * 8, 42];
  if (via === 'press') { const v = D('CM'); S.go(v, start, 300); S.give(v); S.go(pal, [start[0] + 0.6, start[1] - 1], 620, { ease: 'in' }); S.at(480, () => { S.act(pal, 'slide', 520); }); S.at(620, () => { S.sound('tackle'); S.dust(...start); S.act(v, 'fall', 1200, { stay: true }); S.give(pal); }); t = 980; }
  else { S.go(pal, start, 260, { ease: 'out' }); S.give(pal); t = 280; }
  S.go(me, [[X + in_ * -3, 36], [X, 27]], t + 760); foe.forEach((k, i) => S.go(k, [X + (i ? -in_ : in_) * 3.6, 19.5 - i * 1.5], t + 800)); S.at(t, () => S.pass(pal, me, via === 'long' ? 820 : 520, { high: via === 'long' ? 7 : 0, wind: 170 })); t += 170 + (via === 'long' ? 820 : 520); const duel = t;
  // his midfielder leaves the middle to the two of them
  if (by === 'ST' && via !== 'press' && !marks.includes('CM')) S.go(D('CM'), [X + 4.5, 37], 620);
  // man against man
  if (end === 'tackle' || end === 'block') { const p = [X + in_ * 2.4, 20.5]; S.at(t, () => { S.go(me, [[X - in_, 24], p], 560); S.go(foe[0], [p[0] + 0.4, p[1] - 1], 520, { ease: 'in' }); }); S.at(t + 400, () => S.act(foe[0], end === 'tackle' ? 'slide' : 'block', 640)); S.at(t + 560, () => { S.sound('tackle'); S.dust(...p); S.give(foe[0]); if (end === 'tackle') S.act(me, 'fall', 900, { stay: true }); }); S.at(t + 760, () => S.go(foe[0], [p[0] + (by === 'ST' ? 5.5 : in_ * 5), p[1] + (by === 'ST' ? 6 : 9)], 900, { ease: 'in' })); return { duel, shot: null, word: t + 620, end: t + 1500 }; }
  const p = [X + in_ * 4.2, 15.5]; S.at(t, () => { S.go(me, [[X - in_ * 3.4, 23.5], [X - in_ * 1.6, 19], p], 760 + hold, { ease: 'line' }); foe.forEach((k, i) => S.go(k, [[X - in_ * 2.6, 21.5], [X - in_ * 3.4 + i * 4, 16.4]], 820 + hold)); }); S.at(t + 330, () => S.act(foe[0], 'block', 520, { foot: -1 })); t += 760 + hold;
  const side = R([-1, 1]), h = R([0.7, 2.6, 4]), x = side * (end === 'wide' ? 11 : end === 'goal' ? 6.2 : 4.4), ms = 330, shot = t; S.at(t, () => S.shoot(me, { x, h: end === 'wide' ? 2.5 : h, ms, wind: 220, curl: side * 1.2, depth: end === 'wide' ? 4 : 0.4 })); t += 220 + ms; S.at(t - 300, () => S.keep(gk, { x: end === 'wide' ? x * 0.7 : x, h, ms: 300, beaten: end !== 'save' }));
  if (end === 'goal') { S.at(t, () => { S.bulge(34 + x, h); S.fly([34 + x * 0.94, -2.1], 210, { end: 0, e: 'line' }); }); return { duel, shot, word: t + 80, end: t + 320, goal: true }; }
  if (end === 'save') { const far = Math.abs(x) > 3; S.at(t, () => { S.sound('glove'); if (far) S.fly([34 + side * 15, 5], 520, { high: 1.6 }); }); S.at(t + 380, () => S.act(me, R(['head', 'hips']))); return { duel, shot, word: t + 60, end: t + 900 }; }
  S.at(t + 260, () => S.act(me, 'head')); return { duel, shot, word: t + 40, end: t + 800 };
}

/* ---------- the good moment ---------- */
let last = -1;
/** After the ball is in: he runs to us, the others chase him. big: my goal, with GOAL on the grass. kind: one of CELEBRATIONS, or a new one each time. */
export function celebrate(S, scorer, { big = true, kind = null, word = 'GOAL' } = {}) {
  if (!kind) { let i; do i = Math.floor(Math.random() * CELEBRATIONS.length); while (i === last); last = i; kind = CELEBRATIONS[i]; }
  const m = S.man(scorer), side = m.side, W = S.W, [a, b] = S.inset, small = S.H - a - b < 430, pals = [...S.men.values()].filter((q) => q.side === side && q !== m && !q.gk).sort((p, q) => Math.hypot(p.x - m.x, p.y - m.y) - Math.hypot(q.x - m.x, q.y - m.y)).slice(0, 3), foes = [...S.men.values()].filter((q) => q.side !== side), near = S.flip ? -1 : 1;
  S.labels(); S.yards(null); const far = S.flip, y0 = far ? 17 : 23.5, x0 = 34 + (m.x < 34 ? 1.5 : -1.5); m.mood = 'roar'; m.at = null;
  if (big) { S.shake = 1; S.at(180, () => S.write(word)); }
  const h = S.H - a - b, mm = small ? W / 36 : W / 31, H = h / mm; S.look_at(far ? { x: 34, y: 13, m: W / 40, s: small ? 38 : 46, k: 0.8 } : { x: 34, y: y0 - (small ? 0.3 : 0.2) * H, m: mm, s: small ? 40 : 58, k: small ? 1.1 : 1.5 }, 620);
  const from = [m.x, m.y], path = kind === 'plane' ? [[from[0] - 7, from[1] + 5], [x0 + 5, y0 - 5], [x0, y0]] : [[(from[0] + x0) / 2 + (from[0] < 34 ? -4 : 4), (from[1] + y0) / 2], [x0, y0]];
  if (kind === 'plane') { S.go(scorer, path, 1300, { ease: 'line', face: null }); S.act(scorer, 'plane', 1300, { walk: true }); S.at(1300, () => S.act(scorer, 'roar', null, { face: S.us })); }
  else if (kind === 'knees') { S.go(scorer, path, 1100, { ease: 'out' }); S.at(520, () => { S.act(scorer, 'knees', null, { face: S.us }); S.dust(m.x, m.y, 10); }); S.at(760, () => S.dust(m.x, m.y, 8)); }
  else { S.go(scorer, path, 760); S.at(700, () => S.act(scorer, kind, null, { face: S.us })); }
  pals.forEach((q, i) => { q.mood = 'roar'; q.at = null; const p = [[x0 - 10, y0 - 1.5], [x0 + 10, y0 - 2], [x0 + 4.5, y0 - 7.5]][i]; S.at(120 + i * 90, () => S.go(q.id, p, 980 + i * 120)); S.at(1080 + i * 190, () => S.act(q.id, ['hug', 'clap', 'roar', 'punch'][(i + last + 4) % 4], null, { face: S.us })); });
  for (const q of S.men.values()) if (q !== m && !pals.includes(q) && !q.gk && (q.y > (far ? 21 : 10.5) || Math.abs(q.x - 34) > 17)) q.shownTo = 0; // the picture belongs to them
  foes.forEach((q, i) => { q.mood = 'grim'; if (!q.gk) S.at(150 + (i * 137) % 500, () => { q.go = null; q.home = [q.x, q.y]; S.act(q.id, SORROWS[i % 3], null, { face: S.us + (i % 2 ? 0.7 : -0.6) }); }); else S.at(620, () => { S.act(q.id, 'slump', null, { face: S.us }); }); });
  return { kind, end: big ? 2300 : 1900 };
}
/** Back to football: everybody drops what he was doing. */
export function calmDown(S) { S.clear(); S.write(null); S.shake = 0; for (const m of S.men.values()) { m.mood = null; m.shownTo = 1; if (m.act) S.free(m.id); m.go = null; m.at = undefined; } S.b.fly = null; return S; }

/* ---------- pictures for menus, how-to and results ---------- */
/** The end of a match: the winners celebrate in front, the others behind. won: true, false, or null for a draw. faces: { mine: [3 names], theirs: [2 names] } */
export function podium(S, won, { mine, theirs }) {
  S.men.clear(); S.clear(); S.attack = 'you'; S.flip = false; S.b.show = false; S.ringOn = false; const [a, b] = S.inset, h = S.H - a - b, z = Math.min(88, Math.max(48, h * 0.215)), m = S.W / 40, H = h / m, y = (q) => 52 + (q - 0.5) * H; S.look_at({ x: 34, y: 52, m, s: z * 0.72, k: z * 0.55 / (H * 0.5) }, 0);
  const put = (who, side, x, q, act, wait = 0, gk) => { const k = side + who; S.add({ id: k, side, who, gk, x, y: y(q) }); S.home(k, x, y(q), 0); S.man(k).H = Math.PI; S.man(k).mood = CELEBRATIONS.includes(act) || act === 'clap' ? 'roar' : 'grim'; S.act(k, act, null, { face: Math.PI }); S.man(k).act.t0 -= wait / 700; }; // in place at once: this picture is never empty
  const joy = [['roar', 'punch', 'sky'], ['dance', 'roar', 'clap'], ['sky', 'dance', 'punch']][Math.floor(Math.random() * 3)], low = 0.93, up = 0.8;
  if (won) { put(mine[1], 'you', 22, up, joy[1], 120); put(mine[2], 'you', 46, up, joy[2], 220); put(mine[0], 'you', 34, low, joy[0]); put(theirs[0], 'rival', 49, 0.52, 'head'); put(theirs[1], 'rival', 27, 0.57, 'hips'); }
  else if (won === null) { put(mine[0], 'you', 24, low, 'hips'); put(theirs[0], 'rival', 44, low, 'folded'); put(mine[1], 'you', 21, 0.58, 'head'); put(theirs[1], 'rival', 47, 0.58, 'head'); }
  else { put(mine[0], 'you', 24, low, 'hips'); put(mine[1], 'you', 39.5, 0.87, 'head'); put(theirs[0], 'rival', 47.5, 0.6, joy[0], 100); put(theirs[1], 'rival', 29, 0.55, 'clap', 260); }
  return S;
}
/** One picture that does not move: still(box, (S) => { ...orders... }, ms). */
export function still(SceneKind, box, orders, ms = 900) {
  const S = new SceneKind(box, { calm: true, dpr: Math.min(2, devicePixelRatio || 1) }), draw = () => { if (!S.W) return; S.insetNow = [0, 0]; S.men.clear(); S.clear(); S.over = []; S.under = []; S.now = 0; orders(S); S.run(ms / 1000); S.draw(); };
  S.dead = true; cancelAnimationFrame(S.raf);
  draw(); setTimeout(draw, 250); setTimeout(() => { draw(); if (!box.isConnected) S.stop(); }, 1200); return S;
}
