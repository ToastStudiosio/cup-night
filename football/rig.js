/* RIG: a man with bones. Joint angles in, a painted man out, on a canvas.
   He is 100 units tall. f = the way he faces, r = his right, u = up. Heading 0 looks up the pitch, 90 right, 180 at us.
   One light, low sun from the LEFT: left planes lit, right planes in shade, shadows fall right. */
import { Draw } from './draw.js';
const { sin, cos, PI, max, min, abs, hypot } = Math;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => 1 - (1 - clamp(t)) ** 3, easeIO = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
/** A 0..1 bump or step through [[time, value], ...], smooth between. */
export const keys = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const q = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return mix(k[i - 1][1], k[i][1], q * q * (3 - 2 * q)); } return k[k.length - 1][1]; };

/* ---------- poses ---------- */
// legs: h hip forward, k knee bend, o out to the side. arms: s shoulder forward, a out to the side, e elbow, w elbow outwards. l left, r right.
const Z = { lean: 0, side: 0, twist: 0, lift: 0, pitch: 0, roll: 0, nod: 0, turn: 0, lh: 0.05, lk: 0.1, lo: 0.1, rh: 0.05, rk: 0.1, ro: 0.1, ls: 0.1, la: 0.2, le: 0.35, lw: 0, rs: 0.1, ra: 0.2, re: 0.35, rw: 0 };
// A hand can also be put in a place, and the elbow finds its own: W how much (0..1), then forward, outwards, up from the hips; and the way the elbow points.
for (const n of ['l', 'r']) Object.assign(Z, { [n + 'W']: 0, [n + 'F']: 0, [n + 'O']: 0, [n + 'U']: 0, [n + 'pF']: 0, [n + 'pO']: 1, [n + 'pU']: 0 });
const KEYS = Object.keys(Z), HAND = KEYS.filter((k) => /^[lr](F|O|U|p.)$/.test(k)), P = (o) => ({ ...Z, ...o });
/** hand(side, [forward, out, up], [elbow forward, out, up], grip). grip: relaxed | fist | open | hip | hair | clap | tuck */
const put = (n, [f, o, u], [a, b, c] = [-0.3, 1, 0], grip = 'relaxed') => ({ [n + 'W']: 1, [n + 'F']: f, [n + 'O']: o, [n + 'U']: u, [n + 'pF']: a, [n + 'pO']: b, [n + 'pU']: c, [n + 'g']: grip }), pair = (at, elbow, grip) => ({ ...put('l', at, elbow, grip), ...put('r', at, elbow, grip) });
export const blend = (a, b, t) => { const o = {}; for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * t; for (const k of HAND) { const w = k[0] + 'W'; if (!a[w]) o[k] = b[k]; else if (!b[w]) o[k] = a[k]; } const g = t < 0.5 ? a : b; o.lg = g.lg; o.rg = g.rg; return o; };

/** Everything he can do. t = seconds since it began, p = 0..1 for one-off moves, v = 0..1 how fast he runs, x = seed 0..1. */
export const MOVES = {
  idle: ({ t, x }) => { const b = sin(t * 1.9 + x * 9), w = sin(t * 0.55 + x * 20); return P({ side: w * 0.04, twist: w * 0.06, lean: 0.03 + b * 0.01, lh: 0.06 + w * 0.05, lk: 0.12 + w * 0.1, rh: 0.06 - w * 0.05, rk: 0.12 - w * 0.1, lo: 0.13, ro: 0.13, turn: sin(t * 0.4 + x * 30) * 0.25, ...pair([4 + b * 0.4, 16.8, -2.3], [-1, 0.7, 0], 'relaxed') }); },
  ready: ({ t, x }) => { const b = abs(sin(t * 3.3 + x * 7)); return P({ lean: 0.3, lift: b * 2, lh: 0.62, lk: 1.05 - b * 0.18, lo: 0.24, rh: 0.62, rk: 1.05 - b * 0.18, ro: 0.24, ls: 0.45, rs: 0.45, la: 0.75, ra: 0.75, le: 0.7, re: 0.7 }); },
  run: ({ ph, v }) => {
    const A = mix(0.34, 0.86, v), leg = (q) => ({ h: 0.14 * v + 0.08 + A * sin(q), k: 0.22 + mix(0.55, 1.75, v) * max(0, cos(q + 0.42)) ** 1.25 + 0.16 * max(0, -cos(q)) });
    const l = leg(ph), r = leg(ph + PI), a = mix(0.3, 0.95, v);
    return P({ lean: mix(0.06, 0.3, v), twist: -0.24 * v * sin(ph), side: 0.04 * cos(ph), lift: v * 3.4 * max(0, abs(sin(ph)) - 0.45) * 2, lh: l.h, lk: l.k, rh: r.h, rk: r.k, lo: 0.04, ro: 0.04, ls: -a * sin(ph), rs: a * sin(ph), la: 0.2, ra: 0.2, le: mix(0.6, 1.62, v) + 0.25 * sin(ph), re: mix(0.6, 1.62, v) - 0.25 * sin(ph), nod: -0.12 * v }); },
  side: ({ ph }) => { const q = sin(ph); return P({ lean: 0.24, lh: 0.42, lk: 0.75, rh: 0.42, rk: 0.75, lo: 0.2 + 0.24 * max(0, q), ro: 0.2 + 0.24 * max(0, -q), lift: abs(q) * 2, la: 0.7, ra: 0.7, le: 0.7, re: 0.7, ls: 0.3, rs: 0.3 }); },
  kick: ({ p, power = 1, foot = 1 }) => { // strikes at p = 0.42
    const w = keys(p, [[0, 0], [0.26, -1], [0.42, 0.45], [0.62, 1], [1, 0.1]]), k = keys(p, [[0, 0.4], [0.26, 1.75], [0.42, 0.18], [0.62, 0.12], [1, 0.4]]), g = keys(p, [[0, 0], [0.26, 1], [0.62, 1], [1, 0]]);
    const K = { h: w * mix(0.75, 1.32, power), k, o: 0.12 + 0.1 * g }, S = { h: 0.1 + 0.18 * g, k: 0.28 + 0.2 * g, o: 0.08 }, sw = (a) => (foot > 0 ? a : -a);
    const far = { s: -0.35 + w * 0.7, a: 0.35 + g * 0.85, e: 0.4 }, near = { s: -w * 0.8, a: 0.35 + g * 0.25, e: 0.7 };
    const [L, R, lA, rA] = foot > 0 ? [S, K, far, near] : [K, S, near, far];
    return P({ lean: 0.1 - 0.16 * w * power, side: sw(-0.14 * g), twist: sw(0.42 * w), lift: power > 0.9 ? 4 * keys(p, [[0.42, 0], [0.6, 1], [0.8, 0]]) : 0, lh: L.h, lk: L.k, lo: L.o, rh: R.h, rk: R.k, ro: R.o, ls: lA.s, la: lA.a, le: lA.e, rs: rA.s, ra: rA.a, re: rA.e, nod: 0.18 }); },
  trap: ({ p }) => { const g = keys(p, [[0, 0], [0.35, 1], [1, 0]]); return P({ lean: 0.05, side: -0.1 * g, rh: 0.7 * g, rk: 0.7 * g, ro: 0.25 * g, lk: 0.35, lh: 0.2, la: 0.5 + 0.5 * g, ra: 0.5 + 0.5 * g, le: 0.5, re: 0.5, nod: 0.25 * g }); },
  shield: ({ t }) => { const b = sin(t * 5); return P({ lean: 0.34, side: 0.06 * b, lh: 0.5, lk: 0.85, lo: 0.34, rh: 0.45, rk: 0.8, ro: 0.34, la: 1.25, ra: 1.2, ls: -0.2, rs: -0.2, le: 0.5, re: 0.5, twist: 0.12 * b }); },
  header: ({ p }) => { const j = max(0, sin(clamp((p - 0.12) / 0.72) * PI)), n = keys(p, [[0, 0], [0.38, -0.55], [0.55, 0.65], [1, 0.1]]), c = keys(p, [[0, 0], [0.14, 1], [0.24, 0]]); return P({ lift: j * 46, lean: n * 0.75, nod: n * 0.6, lh: 0.2 + 0.5 * c - 0.3 * j, lk: 0.3 + c + 1.0 * j, rh: 0.1 + 0.5 * c - 0.1 * j, rk: 0.3 + c + 0.75 * j, la: 1.05, ra: 1.05, ls: 0.4 - n * 0.7, rs: 0.4 - n * 0.7, le: 1, re: 1 }); },
  slide: ({ p }) => { const d = keys(p, [[0, 0], [0.24, 1], [0.76, 1], [1, 0]]); return P({ pitch: -1.12 * d, lean: 0.5 * d, lh: mix(0.4, 0.5, d), lk: mix(0.8, 0.06, d), rh: mix(0, 1.05, d), rk: mix(0.6, 2.25, d), ro: 0.62 * d, la: mix(0.3, 1.15, d), ra: mix(0.3, 0.7, d), ls: mix(0, -0.9, d), rs: mix(0, -0.5, d), le: 0.3, re: 0.5 }); },
  block: ({ p, foot = 1 }) => { const d = keys(p, [[0, 0], [0.3, 1], [0.65, 1], [1, 0]]), L = { h: 1.0 * d, k: 0.15 * d, o: 0.5 * d }, S = { h: -0.15 * d, k: 0.2 + 0.7 * d, o: 0.1 }; const [l, r] = foot > 0 ? [S, L] : [L, S]; return P({ lean: -0.05 * d, side: 0.12 * d * foot, lh: l.h, lk: l.k, lo: l.o, rh: r.h, rk: r.k, ro: r.o, la: 0.9 * d + 0.2, ra: 0.9 * d + 0.2, le: 0.35, re: 0.35 }); },
  fall: ({ p }) => { const d = keys(p, [[0, 0], [0.3, 1], [1, 1]]); return P({ pitch: 1.42 * d, lh: 0.1, lk: 0.55 * d, rh: 0.25, rk: 0.25, lo: 0.25, ro: 0.2, ls: 2.5 * d, rs: 2.2 * d, la: 0.5, ra: 0.5, le: 0.5, re: 0.6, nod: -0.6 * d }); },
  // dir: 1 = to his right. high: 1 top corner, 0 along the grass. p = 0.5 is the moment of the hand on the ball
  dive: ({ p, dir = 1, high = 0.5 }) => {
    const c = keys(p, [[0, 0.3], [0.14, 1], [0.3, 0]]), q = keys(p, [[0.08, 0], [0.5, 1], [1, 1]]), air = keys(p, [[0.12, 0], [0.45, 1], [0.86, 0]]), L = {}, up = mix(1.0, 0.72, high);
    const lead = { h: 0.25 * (1 - q) + 0.12 * q, k: 0.5 * (1 - q) + 1.05 * c + 0.16 * q, o: 0.15 + 0.1 * q }, trail = { h: 0.3 * (1 - q) - 0.05 * q, k: 0.4 * (1 - q) + 1.05 * c + 0.7 * q, o: 0.15 + 0.35 * q };
    const [l, r] = dir > 0 ? [trail, lead] : [lead, trail]; Object.assign(L, { lh: l.h, lk: l.k, lo: l.o, rh: r.h, rk: r.k, ro: r.o });
    return P({ ...L, roll: dir * 1.5 * up * q, lift: air * mix(7, 74, high), lean: 0.12, la: mix(0.6, dir > 0 ? 3.42 : 2.98, q), ra: mix(0.6, dir > 0 ? 2.98 : 3.42, q), ls: 0.15, rs: 0.15, le: 0.25 * (1 - q), re: 0.25 * (1 - q), side: dir * 0.16 * q }); },
  jump: ({ p, high = 1 }) => { const c = keys(p, [[0, 0.3], [0.16, 1], [0.32, 0]]), q = keys(p, [[0.12, 0], [0.45, 1], [0.75, 1], [1, 0.2]]), a = keys(p, [[0.14, 0], [0.5, 1], [0.9, 0]]); return P({ lift: a * 40 * high, lh: 0.3 + 0.4 * c, lk: 0.4 + 0.9 * c, rh: 0.3 + 0.4 * c - 0.2 * q, rk: 0.4 + 0.9 * c, la: mix(0.6, 2.95, q), ra: mix(0.6, 2.95, q), ls: 0.2, rs: 0.2, le: 0.3 * (1 - q), re: 0.3 * (1 - q), nod: -0.35 * q }); },
  smother: ({ p }) => { const d = keys(p, [[0, 0], [0.5, 1]]); return P({ lean: 0.5 * d, lh: mix(0.6, 1.3, d), lk: mix(1, 2.1, d), rh: mix(0.6, 0.8, d), rk: mix(1, 1.9, d), ls: mix(0.5, 0.4, d), rs: mix(0.5, 0.4, d), la: 0.1, ra: 0.1, le: mix(0.7, 1.0, d), re: mix(0.7, 1.0, d), lw: -0.5 * d, rw: -0.5 * d, nod: 0.3 }); },
  hold: ({ t }) => { const b = sin(t * 2.2) * 0.4; return P({ lean: -0.02, lo: 0.16, ro: 0.16, ...pair([12, 5, 14 + b], [-0.5, 1, -0.6], 'hold') }); },
  /* the good moments. Every one is different from across the room */
  roar: ({ t }) => { const b = abs(sin(t * 7)), q = sin(t * 7); return P({ lift: b * 7, lean: -0.08, lh: 0.1, rh: 0.1, lk: 0.18 + 0.25 * (1 - b), rk: 0.18 + 0.25 * (1 - b), lo: 0.22, ro: 0.22, nod: -0.25, ...put('l', [3, 25 + q, 56], [-0.4, 1, -0.2], 'fist'), ...put('r', [3, 25 - q, 56], [-0.4, 1, -0.2], 'fist') }); },
  plane: ({ t, ph }) => { const r = MOVES.run({ ph, v: 0.62 }), b = sin(t * 3.4); return { ...r, side: 0.3 * b, lean: 0.22, twist: 0, la: 1.55 + 0.28 * b, ra: 1.55 - 0.28 * b, ls: 0, rs: 0, le: 0.04, re: 0.04, nod: -0.2 }; },
  knees: ({ t }) => { const d = clamp(t / 0.32), b = sin(t * 8) * (t > 0.5 ? 1 : 0); return P({ lean: -0.3 * d, lh: mix(0.5, 0.5, d), lk: mix(0.8, 2.15, d), rh: mix(0.3, 0.42, d), rk: mix(0.8, 2.1, d), lo: 0.3 * d, ro: 0.3 * d, la: mix(0.5, 2.1, d) + 0.1 * b, ra: mix(0.5, 2.1, d) - 0.1 * b, ls: 0, rs: 0, le: mix(0.6, 0.5, d), re: mix(0.6, 0.5, d), lw: 0.5 * d, rw: 0.5 * d, nod: -0.5 * d }); },
  punch: ({ t }) => { const q = (t * 1.5) % 1, j = max(0, sin(clamp((q - 0.12) / 0.6) * PI)), a = keys(q, [[0, 0], [0.2, -0.15], [0.42, 1], [0.7, 1], [1, 0]]); return P({ lift: j * 22, lean: -0.05, side: -0.06, lh: 0.2 + 0.6 * j, lk: 0.3 + 1.1 * j, rh: 0.08, rk: 0.2 + 0.5 * j, lo: 0.16, ro: 0.16, nod: -0.2, ...put('r', [mix(12, 3, a), mix(15, 17, a), mix(33, 61, a)], [0.1, 1, mix(-1, 0, a)], 'fist'), ...put('l', [9, 17, 14], [-1, 0.9, 0], 'fist') }); },
  sky: ({ t }) => { const b = sin(t * 2.4); return P({ lean: -0.08, lo: 0.14, ro: 0.14, nod: -0.4, side: 0.03 * b, ...pair([2, 15.5 + b, 61], [-0.3, 1, 0], 'open') }); },
  dance: ({ t }) => { const q = sin(t * 7.2), b = abs(cos(t * 7.2)); return P({ side: 0.13 * q, twist: 0.2 * q, lift: b * 3, lh: 0.2 + 0.35 * max(0, q), lk: 0.3 + 0.7 * max(0, q), rh: 0.2 + 0.35 * max(0, -q), rk: 0.3 + 0.7 * max(0, -q), lo: 0.2, ro: 0.2, ...put('l', [11, 15, 22 + 9 * q], [-0.6, 1, -0.5], 'fist'), ...put('r', [11, 15, 22 - 9 * q], [-0.6, 1, -0.5], 'fist') }); },
  clap: ({ t }) => { const q = 0.5 + 0.5 * sin(t * 13); return P({ lean: 0.02, lk: 0.14, rk: 0.14, lo: 0.13, ro: 0.13, ...pair([14, 1.9 + 5 * q, 21], [-0.4, 1, -0.75], 'clap') }); },
  hug: ({ t }) => { const b = abs(sin(t * 8)); return P({ lift: b * 5, lean: 0.04, lk: 0.2, rk: 0.2, lo: 0.18, ro: 0.18, ...pair([9, 33, 33 + b * 2], [-0.4, 0.2, -1], 'open') }); },
  /* the bad ones */
  beaten: ({ t }) => { const b = sin(t * 1.5) * 0.02; return P({ lean: 0.34 + b, lh: 0.62, lk: 0.95, rh: 0.5, rk: 0.85, lo: 0.24, ro: 0.24, nod: 0.1, ...pair([15, 12, -7], [-0.2, 1, 0], 'relaxed') }); },
  hips: ({ t }) => { const b = sin(t * 1.3); return P({ lean: 0.03, nod: 0.22 + 0.05 * b, lo: 0.17, ro: 0.17, lk: 0.12, side: 0.025 * b, ...pair([3, 12.4, 6], [-0.35, 1, 0.05], 'hip') }); },
  head: ({ t }) => { const b = sin(t * 1.6); return P({ lean: -0.04 + 0.02 * b, nod: 0.12, lo: 0.13, ro: 0.13, lk: 0.14, rk: 0.1, ...pair([2, 6.4, 55.5], [-0.1, 1, 0.12], 'hair') }); },
  folded: ({ t }) => { const b = sin(t * 1.7); return P({ lean: -0.02, lo: 0.15, ro: 0.15, lk: 0.12, side: 0.02 * b, ...put('l', [11, -6.5, 19.5 + b * 0.3], [0.1, 1, -0.9], 'tuck'), ...put('r', [12.5, -7.5, 17 + b * 0.3], [0.1, 1, -0.9], 'relaxed') }); },
  crouch: ({ t }) => { const b = sin(t * 1.4) * 0.02; return P({ lean: 0.75 + b, lh: 1.35, lk: 2.2, rh: 1.15, rk: 2.05, lo: 0.2, ro: 0.2, ls: 0.95, rs: 0.95, la: 0.15, ra: 0.15, le: 1.0, re: 1.0, nod: 0.55 }); },
  slump: ({ t }) => { const b = sin(t * 1.5) * 0.02; return P({ lean: 0.7 + b, lh: 0.5, lk: 1.95, rh: 0.35, rk: 2.1, lo: 0.15, ro: 0.15, ls: 0.5, rs: 0.5, la: 0.15, ra: 0.15, le: 0.1, re: 0.1, nod: 0.6 }); },
};
export const STANDS = ['idle', 'hips', 'head', 'roar', 'punch', 'sky', 'clap', 'hug', 'dance', 'hold', 'ready', 'beaten', 'folded'];
export const CELEBRATIONS = ['roar', 'knees', 'plane', 'punch', 'sky', 'dance'], SORROWS = ['hips', 'head', 'crouch'];

/* ---------- bones ---------- */
const THIGH = 24, SHIN = 23.5, UPPER = 17.5, FORE = 16, TORSO = 30, NECK = 13.5;
/** Joints on the screen in units, feet at 0,0. tilt: how much ground depth shows (0.42 pitch, 0.14 from the spot). */
export function bones(p, heading, tilt = 0.42) {
  const sp = sin(p.pitch), cp = cos(p.pitch), sr = sin(p.roll), cr = cos(p.roll), st = sin(p.twist), ct = cos(p.twist), sl = sin(p.lean), cl = cos(p.lean), ss = sin(p.side), cs = cos(p.side);
  const turn = ([f, r, u]) => { const f1 = f * cp + u * sp, u1 = -f * sp + u * cp; return [f1, r * cr + u1 * sr, -r * sr + u1 * cr]; };
  const limb = (o, n, a, b, L) => [o[0] + sin(a) * cos(b) * L, o[1] + n * sin(b) * L, o[2] - cos(a) * cos(b) * L];
  const J = { lhip: [0, -6.6, 0], rhip: [0, 6.6, 0], waist: [sl * 8, ss * 8, 8] };
  J.lknee = limb(J.lhip, -1, p.lh, p.lo, THIGH); J.lfoot = limb(J.lknee, -1, p.lh - p.lk, p.lo * 0.7, SHIN); J.rknee = limb(J.rhip, 1, p.rh, p.ro, THIGH); J.rfoot = limb(J.rknee, 1, p.rh - p.rk, p.ro * 0.7, SHIN);
  J.ltoe = limb(J.lfoot, -1, p.lh - p.lk + 1.25, 0.1, 6.5); J.rtoe = limb(J.rfoot, 1, p.rh - p.rk + 1.25, 0.1, 6.5);
  const top = [sl * TORSO * cs, ss * TORSO, cl * TORSO * cs], sh = (n) => [top[0] + n * -st * 12.6, top[1] + n * ct * 12.6 * cs, top[2] - n * ss * 9];
  J.lsh = sh(-1); J.rsh = sh(1); J.neck = [top[0] * 1.08, top[1] * 1.08, top[2] + 3.5];
  J.head = [top[0] + sin(p.lean + p.nod * 0.7) * NECK, top[1] + ss * NECK, top[2] + cos(p.lean + p.nod * 0.7) * NECK];
  const arm = (o, n, s, a, e, w) => { const q = limb(o, n, s, a, UPPER), h = limb(q, n, s + e, a + w, FORE), z = (v) => [o[0] + (v[0] - o[0]) * ct + n * 0 - (v[1] - o[1]) * st, o[1] + (v[1] - o[1]) * ct + (v[0] - o[0]) * st, v[2]]; return [z(q), z(h)]; };
  /** The hand goes where the pose puts it and the elbow bends the way it points. Lengths stay true. */
  const reach = (n, sg, [q, h]) => {
    const w = p[n + 'W']; if (!w) return [q, h]; const o = J[n + 'sh'], k = p[n + 'U'] / TORSO, g = [p[n + 'F'] + top[0] * k, sg * p[n + 'O'] + top[1] * k, p[n + 'U']], v = g.map((x, i) => mix(h[i], x, w)), d = v.map((x, i) => x - o[i]), L = hypot(...d) || 1, far = min(L, UPPER + FORE - 0.15), e = d.map((x) => x / L);
    const hand = o.map((x, i) => x + e[i] * far), a = (UPPER * UPPER - FORE * FORE + far * far) / (2 * far), up = Math.sqrt(max(0, UPPER * UPPER - a * a)), pole = [p[n + 'pF'], sg * p[n + 'pO'], p[n + 'pU']], dot = pole.reduce((t, x, i) => t + x * e[i], 0), side = pole.map((x, i) => x - dot * e[i]), sl2 = hypot(...side) || 1;
    return [o.map((x, i) => mix(q[i], x + e[i] * a + side[i] / sl2 * up, w)), hand];
  };
  [J.lel, J.lhand] = reach('l', -1, arm(J.lsh, -1, p.ls, p.la, p.le, p.lw)); [J.rel, J.rhand] = reach('r', 1, arm(J.rsh, 1, p.rs, p.ra, p.re, p.rw));
  let low = 1e9; const lying = abs(p.pitch) > 0.4 || abs(p.roll) > 0.4; for (const k in J) { J[k] = turn(J[k]); }
  for (const [k, r] of [['lfoot', 3], ['rfoot', 3], ['ltoe', 2.5], ['rtoe', 2.5], ['lknee', 4.5], ['rknee', 4.5]]) low = min(low, J[k][2] - r); if (lying) for (const [k, r] of [['lhip', 7], ['rhip', 7], ['lsh', 7], ['rsh', 7], ['lhand', 3], ['rhand', 3], ['lel', 4], ['rel', 4], ['head', 8]]) low = min(low, J[k][2] - r);
  const S = sin(heading), C = cos(heading), up = 1 - tilt * 0.17, o = {}; const cx = lying ? J.waist[0] * 0.5 : 0, cy = lying ? J.waist[1] * 0.5 : 0;
  for (const k in J) { const f = J[k][0] - cx, r = J[k][1] - cy, u = J[k][2] - low + p.lift, x = f * S + r * C, d = -f * C + r * S; o[k] = [x, d * tilt - u * up, d + u * 0.12, u, d * tilt]; } // x, y, nearness, height, ground y
  o.low = p.lift; o.lg = p.lg; o.rg = p.rg; return o;
}

/* ---------- paint ---------- */
const { KIT, SKIN, HAIR, face } = Draw;
const LOOK = {
  you: { rim: '#FFFFFF', shorts: ['#FFFFFF', '#C9D2CC'], sock: ['#FF6A1F', '#C8430A'], band: '#FFFFFF' }, rival: { rim: '#0A1B57', shorts: ['#17389E', '#0E246E'], sock: ['#FFFFFF', '#C3CEEE'], band: '#2456E6' },
  gkyou: { rim: '#FFFFFF', shorts: ['#22493A', '#0B1E17'], sock: ['#FF6A1F', '#C8430A'], band: '#17352A' }, gkrival: { rim: '#0A1B57', shorts: ['#22493A', '#0B1E17'], sock: ['#7EA2FF', '#4C79F5'], band: '#17352A' },
  free: { rim: '#FFFFFF', shorts: ['#17352A', '#0B1E17'], sock: ['#FFFFFF', '#C3CCC8'], band: '#17352A' },
};
function cap(c, a, ra, b, rb) { // a limb: thick at one end, thin at the other
  const dx = b[0] - a[0], dy = b[1] - a[1], d = hypot(dx, dy); c.beginPath(); if (d < abs(ra - rb) + 0.01) { const big = ra > rb ? a : b; c.arc(big[0], big[1], max(ra, rb), 0, 7); c.fill(); return; }
  const t = Math.atan2(dy, dx), q = Math.acos(clamp((ra - rb) / d, -1, 1)); c.arc(a[0], a[1], ra, t + q, t - q); c.arc(b[0], b[1], rb, t - q, t + q); c.closePath(); c.fill();
}
const band = (c, a, b, t, w, h) => { const p = [mix(a[0], b[0], t), mix(a[1], b[1], t)], d = Math.atan2(b[1] - a[1], b[0] - a[0]); c.save(); c.translate(p[0], p[1]); c.rotate(d); c.fillRect(-h / 2, -w, h, w * 2); c.restore(); }; // a stripe across a limb
const lerp2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/* faces: the painted portrait, once, as a picture */
const faces = new Map();
/** Goes up with every face that arrives, so that a picture standing still knows it must be drawn again. */
export let facesDrawn = 0;
/** The face, or while its mood is missing the calm face of the same man, or null. A picture that fails, or does not answer in 1.5 s, is asked for again for as long as somebody wants it. */
export function facePic(who, mood = null) {
  const k = who + '|' + (mood || ''); let q = faces.get(k); if (!q) faces.set(k, q = { ok: false, busy: false, at: 0, tries: 0 });
  if (!q.ok) { const t = performance.now(), back = q.tries ? min(5000, 250 * 2 ** (q.tries - 1)) : 0; if (t - q.at >= (q.busy ? max(1500, back) : back) || !q.tries) ask(q, who, mood, t); }
  return q.ok ? q : mood ? facePic(who) : null;
}
function ask(q, who, mood, t) {
  if (typeof Image === 'undefined') return; q.at = t; q.busy = true; const mine = ++q.tries, failed = () => { if (q.tries === mine) q.busy = false; };
  try {
    const svg = Draw.portrait(who, { bg: false, headOnly: true, mood }).replace('<svg ', '<svg width="210" height="270" '), im = new Image(); im.onerror = failed;
    im.onload = () => { if (q.ok) return; try { const cv = document.createElement('canvas'); cv.width = 210; cv.height = 270; cv.getContext('2d').drawImage(im, 0, 0, 210, 270); const sm = document.createElement('canvas'); sm.width = 70; sm.height = 90; const g = sm.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, 70, 90); q.big = cv; q.small = sm; q.ok = true; facesDrawn++; } catch { failed(); } }; // a late answer still counts
    im.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  } catch { failed(); }
}
export const loadFaces = (names, moods = [null, 'roar', 'grim', 'smile']) => names.forEach((n) => moods.forEach((m) => facePic(n, m)));

/** Until the portrait is there: hair, two eyes and a mouth. Never an empty head. */
function plainFace(c, F, sk, hr, fx, mood) {
  const oval = (col, x, y, a, b) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }, big = F.cut === 'afro' ? 3 : F.cut === 'curls' ? 1.4 : 0, x = fx * 2; oval(hr[1], 0, -1.4, 8.6 + big, 9 + big); oval(sk[2], -8.2, 1.2, 1.6, 2.4); oval(sk[2], 8.2, 1.2, 1.6, 2.4); oval(sk[1], 0, 1.4, 7.8, 8.4);
  if (F.beard && F.beard !== 'stubble' && F.beard !== 'tache') { c.save(); c.beginPath(); c.ellipse(0, 1.4, 7.8, 8.4, 0, 0, 7); c.clip(); c.fillStyle = (F.cut === 'bald' ? HAIR.black : hr)[1]; c.fillRect(-9, 4, 18, 7); c.restore(); }
  for (const e of [-3.1, 3.1]) { oval('#fff', x + e, 0.4, 1.7, 1.15); oval('#1D1512', x + e, 0.4, 0.95, 1.05); } c.strokeStyle = '#1D1512'; c.lineWidth = 0.9; c.beginPath(); for (const e of [-3.1, 3.1]) { c.moveTo(x + e - 1.7, -1.9); c.lineTo(x + e + 1.7, -1.9); } c.stroke(); c.strokeStyle = sk[2]; c.beginPath(); c.moveTo(x, 1.2); c.lineTo(x + 0.7, 3.4); c.lineTo(x - 0.5, 3.4); c.stroke();
  if (mood === 'roar') oval('#5A1420', x, 6.2, 2.3, 1.8); else { const d = mood === 'grim' ? -1 : 0.8; c.strokeStyle = sk[4]; c.lineWidth = 1.1; c.beginPath(); c.moveTo(x - 2.2, 6); c.quadraticCurveTo(x, 6 + d, x + 2.2, 6); c.stroke(); }
}
function head(c, J, m, px, H, extra) { // px = pixels per unit
  const F = face(m.who || 'x'), sk = SKIN[F.skin], hr = F.cut === 'bald' ? [sk[1], sk[2]] : HAIR[F.hair], [x, y] = J.head, yaw = H, fx = sin(yaw), fy = -cos(yaw), tip = Math.atan2(J.head[0] - J.neck[0], -(J.head[1] - J.neck[1]));
  c.save(); c.translate(x, y); c.rotate(clamp(tip, -3, 3) * (extra.lying ? 1 : 0.7));
  const pic = fy > 0.3 ? facePic(m.who || 'x', m.mood) : null;
  if (pic) { const im = px > 0.75 ? pic.big : pic.small, sx = 0.9 + 0.1 * fy; c.scale(sx, 1); c.drawImage(im, -14 + fx * 1.6, -18.6, 28, 36); c.restore(); return; }
  if (fy > 0.3) { plainFace(c, F, sk, hr, fx, m.mood); c.restore(); return; }
  // turned away or side on: hair, ear, a bit of cheek
  const R = 8.6, big = F.cut === 'afro' ? 3 : F.cut === 'curls' ? 1.4 : 0, side = abs(fx);
  if (big) { c.fillStyle = hr[1]; c.beginPath(); c.arc(-fx * 1.6, -1.6, R + big, 0, 7); c.fill(); c.fillStyle = hr[0]; c.beginPath(); c.arc(-fx * 1.6 - 1.8, -2.6, R + big - 2.4, 0, 7); c.fill(); }
  if (['locs', 'curtain', 'band'].includes(F.cut)) { c.fillStyle = hr[1]; c.beginPath(); c.moveTo(-8 - fx * 2, -4); c.lineTo(-7.4 - fx * 4, 12); c.lineTo(7.4 - fx * 4, 12); c.lineTo(8 - fx * 2, -4); c.fill(); }
  c.beginPath(); c.ellipse(0, 0, R * 0.96, R * 1.06, 0, 0, 7); c.save(); c.clip(); c.fillStyle = hr[1]; c.fillRect(-12, -12, 24, 24); c.fillStyle = hr[0]; c.beginPath(); c.ellipse(-4, -3, 7.6, 10, 0.2, 0, 7); c.fill();
  if (fy > -0.62) { const w = mix(3.4, 7, clamp(fy + 0.62)), cx = fx * (R - w * 0.72); c.fillStyle = fx > 0 ? sk[2] : sk[1]; c.beginPath(); c.ellipse(cx, 2.6, w, 7.2, 0, 0, 7); c.fill(); if (fx > 0) { c.fillStyle = sk[1]; c.beginPath(); c.ellipse(cx - 1.4, 2.4, w * 0.7, 6.4, 0, 0, 7); c.fill(); } if (F.beard && F.beard !== 'stubble' && F.beard !== 'tache') { c.fillStyle = hr[1]; c.beginPath(); c.ellipse(cx, 7, w, 3.6, 0, 0, 7); c.fill(); } c.fillStyle = '#1D1512'; c.beginPath(); c.arc(fx * (R - 2.4), 0.6, 0.95, 0, 7); c.fill(); }
  else { c.fillStyle = sk[2]; c.fillRect(-6, 6.2, 12, 6); }
  if (F.cut === 'band') { c.fillStyle = KIT[m.kit].a === '#FFFFFF' ? '#14261C' : KIT[m.kit].a; c.fillRect(-12, -4.4, 24, 3); }
  c.restore(); if (side > 0.35) { c.fillStyle = sk[fx > 0 ? 1 : 2]; c.beginPath(); c.ellipse(-fx * 1.4, 1.8, 1.7, 2.6, 0, 0, 7); c.fill(); c.fillStyle = sk[fx > 0 ? 1 : 2]; if (fy > -0.4) { c.beginPath(); c.moveTo(fx * (R - 1), -0.5); c.lineTo(fx * (R + 2.2), 3.2); c.lineTo(fx * (R - 1.4), 4.6); c.fill(); } }
  if (F.cut === 'bun') { c.fillStyle = hr[1]; c.beginPath(); c.arc(-fx * 6, -7.4, 4, 0, 7); c.fill(); }
  c.restore();
}

/** Shadow of one man: long to the right, one flat shape. */
export function shadow(c, J, x, y, s) {
  const u = s * 0.023, q = (k) => { const [a, , , h, g] = J[k]; return [x + (a + h * 0.62) * u, y + (g - h * 0.3) * u]; }, line = (...k) => k.forEach((n, i) => { const [a, b] = q(n); i ? c.lineTo(a, b) : c.moveTo(a, b); });
  c.beginPath(); line('lhand', 'lel', 'lsh', 'rsh', 'rel', 'rhand'); line('lsh', 'rhip', 'rknee', 'rfoot', 'rtoe'); line('rsh', 'lhip', 'lknee', 'lfoot', 'ltoe'); line('lsh', 'lhip'); line('rsh', 'rhip'); c.lineWidth = 8.5 * u; c.stroke();
  const [hx, hy] = q('head'); c.beginPath(); c.arc(hx, hy, 8 * u, 0, 7); c.fill();
}
/** A keeper's glove: cuff, palm, four fingers and a thumb, along the arm. An arm that points at us shows the glove upright. */
function glove(c, b, h, col, near, side, ordered, turnTo = null) {
  const dx = h[0] - b[0], dy = h[1] - b[1], d = hypot(dx, dy); c.fillStyle = col; if (!near) { cap(c, lerp2(b, h, 0.86), 3.8, lerp2(b, h, 1.08), 5); return; }
  c.save(); c.translate(h[0], h[1]); c.rotate(turnTo ?? (d < 5 ? 0 : Math.atan2(dx, -dy))); const s = (ordered ? 1 : -1) * side; // the thumbs point at each other
  for (const [x, y, q] of [[-3.7, -5.6, 1.35], [-1.25, -7, 1.45], [1.25, -7, 1.45], [3.7, -5.6, 1.35]]) cap(c, [x * 0.86, 0], 1.7, [x, y], q); cap(c, [s * 2.6, 2.4], 2, [s * 6.4, -1.4], 1.6); cap(c, [-1.6, 0.8], 3.6, [1.6, 0.8], 3.6);
  c.fillStyle = 'rgba(11,30,23,.55)'; c.fillRect(-3.9, 3.7, 7.8, 1.5); c.strokeStyle = 'rgba(11,30,23,.32)'; c.lineWidth = 0.6; c.beginPath(); for (const x of [-2.4, 0, 2.4]) { c.moveTo(x, -5.6); c.lineTo(x * 0.85, -1); } c.stroke(); c.restore();
}
/** A bare hand at the end of an arm. Drawn upright, fingers up, then turned along the arm. sg: +1 = thumb on the right. */
function hand(c, b, h, sk, grip, sg, turnTo = null) {
  const a = turnTo ?? Math.atan2(h[0] - b[0], -(h[1] - b[1])), [, lit, dim] = sk; c.save(); c.translate(h[0], h[1]); c.rotate(a); c.scale(sg, 1); c.fillStyle = lit; const line = (...l) => { c.strokeStyle = dim; c.lineWidth = 0.55; c.beginPath(); for (const [x1, y1, x2, y2] of l) { c.moveTo(x1, y1); c.lineTo(x2, y2); } c.stroke(); };
  if (grip === 'fist') { cap(c, [-1.3, -1.7], 2.7, [1.3, -1.7], 2.7); cap(c, [-1.2, -3], 2, [1.4, -3], 2); line([-1.3, -4.7, -1.3, -2.6], [0.4, -4.9, 0.4, -2.6], [1.9, -4.6, 1.9, -2.7]); c.fillStyle = dim; cap(c, [2.6, -0.4], 1.25, [0.2, -1.1], 1.15); c.fillStyle = lit; cap(c, [2.5, -0.7], 1.1, [0.3, -1.4], 1); }
  else if (grip === 'open') { for (const [x, y] of [[-3.4, -6.2], [-1.3, -7.6], [0.9, -7.6], [2.8, -6.4]]) cap(c, [x * 0.6, -1.8], 1.15, [x, y], 0.95); cap(c, [1.6, -0.4], 1.3, [4.9, -3.4], 1); cap(c, [-0.9, -1.4], 2.5, [0.8, -1.4], 2.5); }
  else if (grip === 'hip') { for (const [x, y] of [[-2.5, -4.7], [-0.9, -5.6], [0.7, -5.7], [2.2, -5]]) cap(c, [x * 0.8, -1], 1.2, [x, y], 1); cap(c, [-0.8, -0.6], 2.3, [0.8, -0.6], 2.3); line([-1.7, -4.6, -1.3, -1.8], [-0.1, -5.2, -0.1, -2], [1.5, -4.9, 1.2, -1.8]); }
  else if (grip === 'hair') { for (const [x, y] of [[-2.6, -5.2], [-0.9, -6.3], [0.8, -6.3], [2.4, -5.3]]) cap(c, [x * 0.8, -1], 1.2, [x, y], 0.95); cap(c, [-0.8, -0.6], 2.3, [0.8, -0.6], 2.3); line([-1.7, -5, -1.2, -2], [0, -5.6, 0, -2.2], [1.6, -5.2, 1.2, -2]); }
  else if (grip === 'clap') { cap(c, [-0.4, -0.4], 2, [0, -6.4], 1.35); cap(c, [0.9, -0.6], 1.6, [1, -6], 1.15); cap(c, [0, -0.4], 1.3, [-2.6, -3.6], 0.95); line([0.4, -6, 0.3, -1.6]); }
  else if (grip === 'tuck') { cap(c, [0, 0], 2.2, [0, -1.6], 2); }
  else { cap(c, [-0.2, -0.6], 2.35, [-0.1, -2.4], 2.3); cap(c, [-1.2, -2.6], 1.15, [-0.9, -5.6], 1); cap(c, [0.4, -2.8], 1.15, [0.4, -6], 1); cap(c, [1.4, -2.4], 1.05, [1.4, -4.9], 0.9); cap(c, [1.8, -0.4], 1.1, [2.9, -3.2], 0.9); line([-0.3, -5.6, -0.3, -3], [0.95, -5.2, 0.9, -3]); }
  c.restore();
}
/** Smooth closed line through points. */
const blob = (c, P) => { const n = P.length, m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; c.beginPath(); c.moveTo(...m(P[n - 1], P[0])); for (let i = 0; i < n; i++) c.quadraticCurveTo(...P[i], ...m(P[i], P[(i + 1) % n])); c.closePath(); };
/** The same man drawn large: a chest with shoulders and a waist, arms with elbows, real hands. For every upright man big enough to be looked at. */
const UPH = 2.4; // the chin clears the collar
function paintBig(c, J, m, x, y, s, H) {
  const k = KIT[m.kit], L = LOOK[m.kit], F = face(m.who || 'x'), sk = SKIN[F.skin], u = s * 0.023, gk = m.kit.startsWith('gk'), fy = -cos(H), front = fy > 0.15, w = max(0.62, hypot(J.rsh[0] - J.lsh[0], (J.rsh[1] - J.lsh[1]) * 0.5) / 25.2);
  c.save(); c.translate(x, y); c.scale(u, u); c.lineJoin = c.lineCap = 'round'; const leftOf = J.lsh[0] < J.rsh[0], shade = { l: leftOf ? 0 : 1, r: leftOf ? 1 : 0 }, S0 = lerp2(J.lsh, J.rsh, 0.5), H0 = lerp2(J.lhip, J.rhip, 0.5), dx = H0[0] - S0[0], dy = H0[1] - S0[1], slope = clamp((J.rsh[1] - J.lsh[1]) / ((J.rsh[0] - J.lsh[0]) || 1), -0.5, 0.5);
  const at = (h, v) => [S0[0] + dx * v + h * w, S0[1] + dy * v + h * w * slope * (1 - clamp(v))]; // h across the body, v 0 at the shoulders, 1 at the hips
  const shirt = [[-4.6, -0.25], [-9.5, -0.17], [-15.6, -0.12], [-15.4, 0.16], [-12.4, 0.34], [-11, 0.62], [-11.8, 0.92], [-12, 1.2], [0, 1.26], [12, 1.2], [11.8, 0.92], [11, 0.62], [12.4, 0.34], [15.4, 0.16], [15.6, -0.12], [9.5, -0.17], [4.6, -0.25], [0, -0.2]].map((q) => at(...q));
  const D = (n) => ({ a: J[n + 'sh'], b: J[n + 'el'], h: J[n + 'hand'] }), limb = (n, o) => { const { a, b, h } = D(n), z = lerp2(b, h, 0.3); cap(c, a, 5.2 + o, b, 3.7 + o); cap(c, b, 3.5 + o, z, 3.6 + o); cap(c, z, 3.6 + o, h, 2.4 + o); };
  const legs = { l: null, r: null }; for (const n of ['l', 'r']) { const a = J[n + 'hip'], b = J[n + 'knee'], f = J[n + 'foot'], t = J[n + 'toe'], calf = lerp2(b, f, 0.34), d = [t[0] - f[0], t[1] - f[1]], out = (n === 'l') === leftOf ? -1 : 1, toe = [f[0] + d[0] + (front ? out * 1.3 : 0), f[1] + max(d[1], front ? 2.6 : -1)]; legs[n] = { a, b, f, calf, toe }; }
  const trouser = (n) => { const { a, b } = legs[n], e = lerp2(a, b, 0.64), q = Math.atan2(b[1] - a[1], b[0] - a[0]), nx = -sin(q), ny = cos(q); c.beginPath(); c.moveTo(a[0] + nx * 6.2, a[1] + ny * 6.2 - 2); c.lineTo(e[0] + nx * 7.1, e[1] + ny * 7.1); c.quadraticCurveTo(e[0] + cos(q) * 1.8, e[1] + sin(q) * 1.8, e[0] - nx * 7.1, e[1] - ny * 7.1); c.lineTo(a[0] - nx * 6.2, a[1] - ny * 6.2 - 2); c.closePath(); };
  const thumb = (n) => ((n === 'l') === leftOf ? 1 : -1), palm = { hip: (n) => (thumb(n) > 0 ? 2.35 : -2.35), hair: (n) => (thumb(n) > 0 ? 0.95 : -0.95), clap: (n) => (thumb(n) > 0 ? 0.28 : -0.28), hold: () => null };
  const drawHand = (n) => { const { b, h } = D(n), g = J[n + 'g'] || 'relaxed'; if (gk) return glove(c, b, h, k.trim, true, n === 'l' ? 1 : -1, leftOf, palm[g]?.(n)); hand(c, b, h, shade[n] ? [0, mixHex(sk[1], sk[2], 0.85), sk[3]] : sk, g === 'hold' ? 'relaxed' : g, g === 'clap' || g === 'hip' || g === 'hair' ? thumb(n) : thumb(n), palm[g]?.(n) ?? null); };
  // one outline round the whole man
  c.fillStyle = c.strokeStyle = L.rim; const o = 1.9; blob(c, shirt); c.lineWidth = o * 2; c.stroke(); c.fill();
  for (const n of ['l', 'r']) { const { a, b, f, calf, toe } = legs[n]; trouser(n); c.lineWidth = o * 2 + 1; c.stroke(); c.fill(); cap(c, lerp2(a, b, 0.5), 5 + o, b, 4 + o); cap(c, b, 4 + o, calf, 4.3 + o); cap(c, calf, 4.3 + o, f, 2.9 + o); cap(c, f, 3.2 + o, toe, 3.1 + o); limb(n, o); }
  c.beginPath(); c.ellipse(J.head[0] + (front ? sin(H) * 1.5 : 0), J.head[1] - 0.4 - UPH, 7.5 + o * 0.9, 8.8 + o * 0.9, 0, 0, 7); c.fill();
  c.save(); c.lineWidth = o * 2; for (const n of ['l', 'r']) { const { b, h } = D(n), d = hypot(h[0] - b[0], h[1] - b[1]) || 1, g = J[n + 'g'], up = g === 'open' ? 5 : g === 'hip' || g === 'hair' || g === 'hold' ? 0 : g === 'clap' ? 3 : 2.6; if (g === 'clap') cap(c, h, 2.6 + o, [h[0], h[1] - 5.4], 1.4 + o); else cap(c, h, (gk ? 4.6 : g === 'open' ? 3.4 : 2.8) + o, [h[0] + (h[0] - b[0]) / d * (gk ? 5 : up), h[1] + (h[1] - b[1]) / d * (gk ? 5 : up)], (gk ? 4.4 : g === 'open' ? 3.6 : 2.2) + o); } c.restore();
  const leg = (n) => () => {
    const i = shade[n], { a, b, f, calf, toe } = legs[n]; c.fillStyle = sk[i ? 2 : 1]; cap(c, lerp2(a, b, 0.4), 5.2, b, 4); cap(c, b, 4, calf, 4.1); c.fillStyle = sk[2]; c.globalAlpha = 0.5; c.beginPath(); c.ellipse(b[0] + 0.8, b[1] + 1.6, 2, 0.8, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    c.fillStyle = L.sock[i]; const top = lerp2(b, f, 0.2); cap(c, top, 4.15, calf, 4.3); cap(c, calf, 4.3, f, 2.8); c.fillStyle = L.band; band(c, b, f, 0.24, 4.25, 2.3);
    c.fillStyle = '#17120F'; cap(c, [f[0], f[1] + 0.4], 3.2, toe, 3); if (front) { c.fillStyle = '#4A4039'; cap(c, [f[0], f[1] + 0.9], 1, lerp2(f, toe, 0.7), 0.8); }
    trouser(n); c.fillStyle = L.shorts[i]; c.lineWidth = 1; c.strokeStyle = L.shorts[i]; c.stroke(); c.fill();
  };
  const torso = () => {
    { const [a, b] = leftOf ? [J.lhip, J.rhip] : [J.rhip, J.lhip]; c.fillStyle = L.shorts[0]; cap(c, a, 6, H0, 6); c.fillStyle = L.shorts[1]; cap(c, lerp2(a, b, 0.7), 6, b, 6); } c.fillStyle = sk[2]; const nk = [mix(S0[0], J.head[0], 0.35), S0[1] - 5]; cap(c, [S0[0], S0[1] - 1.5], 5.2, nk, 4.6); cap(c, nk, 4.6, lerp2(nk, [J.head[0], J.head[1] - UPH], 0.6), 4.5);
    c.save(); blob(c, shirt); c.fillStyle = k.a; c.fill(); c.clip(); c.fillStyle = k.b; const e = [[2.6, -0.35], [1.4, 0.3], [2.8, 0.7], [1.2, 1.4], [22, 1.4], [22, -0.35]].map((q) => at(...q)); c.beginPath(); e.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.fill();
    c.strokeStyle = 'rgba(10,20,30,.14)'; c.lineWidth = 1; for (const [a, b, d] of [[[-11, 0.36], [-7, 0.5], [-3.5, 0.5]], [[10.6, 0.58], [7.5, 0.72], [4.4, 0.7]], [[-10.6, 0.98], [-6, 0.9], [-2.6, 0.98]]]) { c.beginPath(); c.moveTo(...at(...a)); c.quadraticCurveTo(...at(...b), ...at(...d)); c.stroke(); } c.restore();
    if (front) { const a = at(-5.6, -0.2), b = at(5.6, -0.2), v = at(fxOf(H) * 3, 0.1); c.fillStyle = sk[2]; c.beginPath(); c.moveTo(a[0] + 0.8, a[1] - 1.4); c.lineTo(...v); c.lineTo(b[0] - 0.8, b[1] - 1.4); c.closePath(); c.fill(); c.strokeStyle = k.trim; c.lineWidth = 2.2; c.beginPath(); c.moveTo(...a); c.lineTo(...v); c.lineTo(...b); c.stroke(); }
    else if (m.num != null && fy < -0.5) { const z = at(0, 0.45); c.save(); c.translate(...z); c.scale(abs(fy), 1); c.fillStyle = k.trim; c.font = "700 21px 'DIN Condensed','Roboto Condensed','Arial Narrow',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.num, 0, 1.5); c.restore(); }
  };
  const over = {}, armOf = (n) => () => {
    const i = shade[n], { a, b, h } = D(n), z = lerp2(b, h, 0.3), g = J[n + 'g'];
    if (over[n]) { c.save(); blob(c, shirt); c.clip(); c.fillStyle = gk ? 'rgba(0,0,0,.35)' : 'rgba(60,20,10,.3)'; if (m.kit === 'rival') c.fillStyle = 'rgba(4,10,50,.45)'; cap(c, lerp2(a, b, 0.35), 5.2 + 0.7, b, 3.7 + 0.9); cap(c, b, 3.6 + 0.9, h, 2.5 + 0.9); c.restore(); }
    if (gk) { c.fillStyle = i ? k.b : k.a; cap(c, a, 5.2, b, 4); cap(c, b, 4, h, 3.1); }
    else { c.fillStyle = i ? sk[2] : sk[1]; cap(c, lerp2(a, b, 0.4), 4, b, 3.5); cap(c, b, 3.45, z, 3.5); cap(c, z, 3.5, h, 2.3); c.fillStyle = i ? k.b : k.a; const e = lerp2(a, b, 0.66); cap(c, a, 5.3, e, 4.9); c.fillStyle = k.trim; band(c, a, b, 0.72, 4.95, 1.9); }
    if (g !== 'hair') drawHand(n);
  };
  const near = (n) => J[n + 'hand'][2] + J[n + 'el'][2], body = (J.lsh[2] + J.rsh[2] + J.lhip[2] + J.rhip[2]) / 4, hz = (n) => (J[n + 'el'][2] + J[n + 'hand'][2]) / 2 + (J[n + 'sh'][2] - J[n === 'l' ? 'rsh' : 'lsh'][2]) * 0.3, z = (a, b) => (J[a][2] + J[b][2]) / 2; void near;
  for (const n of ['l', 'r']) over[n] = hz(n) > body && abs(J[n + 'hand'][0] - S0[0]) < 13 && J[n + 'hand'][3] < J.head[3] - 8;
  const parts = [[min(z('lknee', 'lhip') - 6, body - 0.2), leg('l')], [min(z('rknee', 'rhip') - 6, body - 0.2), leg('r')], [body, torso], [J.lg === 'hair' ? body + 1 : hz('l') + (J.lg === 'hip' ? 8 : 0), armOf('l')], [J.rg === 'hair' ? body + 1 : hz('r') + (J.rg === 'hip' ? 8 : 0), armOf('r')], [body + 5, () => { c.save(); c.translate(J.head[0], J.head[1] - UPH); c.scale(0.92, 0.92); c.translate(-J.head[0], -J.head[1]); head(c, J, m, u, H + (m.turn || 0), {}); c.restore(); }]];
  parts.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]()); for (const n of ['l', 'r']) if (J[n + 'g'] === 'hair') drawHand(n); c.restore();
}
const fxOf = (H) => sin(H), mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
/** One man. m = { who, kit, num, mood }, H = heading in radians, s = size in px (he stands 2.3 x s tall). */
export function paint(c, J, m, x, y, s, H) {
  const k = KIT[m.kit], L = LOOK[m.kit], F = face(m.who || 'x'), sk = SKIN[F.skin], u = s * 0.023, gk = m.kit.startsWith('gk'), back = cos(H) > 0.15, near = u > 0.75, lying = Math.abs(J.head[3] - J.waist[3]) < 26; if (u > 1 && !lying) return paintBig(c, J, m, x, y, s, H);
  c.save(); c.translate(x, y); c.scale(u, u); c.lineJoin = c.lineCap = 'round';
  const Lf = 'l', Rt = 'r', dark = (a, b) => (J[a][0] - J[b][0]) * 0.5 - (J[a][2] - J[b][2]) > 0;
  const shade = { l: dark('lsh', 'rsh') ? 1 : 0, r: dark('rsh', 'lsh') ? 1 : 0 };
  const quad = () => { c.beginPath(); c.moveTo(J.lsh[0], J.lsh[1]); c.lineTo(J.rsh[0], J.rsh[1]); c.lineTo(J.rhip[0], J.rhip[1]); c.lineTo(J.lhip[0], J.lhip[1]); c.closePath(); };
  // one outline round the whole man
  c.fillStyle = c.strokeStyle = L.rim; const o = near ? 2 : 2.6; quad(); c.lineWidth = 11 + o * 2; c.stroke(); c.fill();
  for (const n of [Lf, Rt]) { cap(c, J[n + 'hip'], 6.6 + o, J[n + 'knee'], 4.4 + o); cap(c, J[n + 'knee'], 4.6 + o, J[n + 'foot'], 3 + o); cap(c, J[n + 'foot'], 3 + o, J[n + 'toe'], 2.6 + o); cap(c, J[n + 'sh'], 5 + o, J[n + 'el'], 3.4 + o); cap(c, J[n + 'el'], 3.2 + o, J[n + 'hand'], (gk ? 5.6 : 3) + o); }
  c.beginPath(); c.ellipse(J.head[0], J.head[1] - 0.6, 8 + o * 0.9, 9.4 + o * 0.9, 0, 0, 7); c.fill();
  const leg = (n) => () => { const i = shade[n], a = J[n + 'hip'], b = J[n + 'knee'], f = J[n + 'foot'], t = J[n + 'toe']; c.fillStyle = sk[i ? 2 : 1]; cap(c, a, 6, b, 4.3); cap(c, b, 4.4, f, 3); c.fillStyle = L.sock[i]; cap(c, lerp2(b, f, 0.26), 4.3, f, 2.9); if (near) { c.fillStyle = L.band; band(c, b, f, 0.3, 4.1, 2.6); } c.fillStyle = '#17120F'; cap(c, f, 3.2, t, 2.5); c.fillStyle = L.shorts[i]; cap(c, a, 6.9, lerp2(a, b, 0.6), 6.3); };
  const arm = (n) => () => { const i = shade[n], a = J[n + 'sh'], b = J[n + 'el'], h = J[n + 'hand']; if (gk) { c.fillStyle = i ? k.b : k.a; cap(c, a, 5, b, 3.8); cap(c, b, 3.7, h, 3); glove(c, b, h, k.trim, near, n === 'l' ? 1 : -1, J.lhand[0] < J.rhand[0]); } else { c.fillStyle = sk[i ? 2 : 1]; cap(c, a, 4, b, 3.2); cap(c, b, 3.2, h, 2.3); c.beginPath(); c.arc(h[0], h[1], 3, 0, 7); c.fill(); c.fillStyle = i ? k.b : k.a; cap(c, a, 5.1, lerp2(a, b, 0.72), 4.7); if (near) { c.fillStyle = k.trim; band(c, a, b, 0.86, 4.7, 2.2); } } };
  const torso = () => {
    c.fillStyle = L.shorts[1]; cap(c, J.lhip, 6.6, J.rhip, 6.6); c.fillStyle = c.strokeStyle = k.a; quad(); c.lineWidth = 11; c.stroke(); c.fill();
    const [p, q, d, e] = J.lsh[0] < J.rsh[0] ? [J.lsh, J.rsh, J.rhip, J.lhip] : [J.rsh, J.lsh, J.lhip, J.rhip], w = abs(q[0] - p[0]), t = w > 8 ? 0.56 : 0.5, a = lerp2(p, q, t), b = lerp2(e, d, t); // the plane that turns from the sun
    c.fillStyle = c.strokeStyle = k.b; c.beginPath(); c.moveTo(a[0] + 5, a[1]); c.lineTo(q[0], q[1]); c.lineTo(d[0], d[1]); c.lineTo(b[0] + 4, b[1]); c.closePath(); c.lineWidth = 10; c.stroke(); c.fill();
    c.fillStyle = sk[2]; cap(c, J.neck, 4, lerp2(J.neck, J.head, 0.55), 4);
    const mid = lerp2(J.lsh, J.rsh, 0.5), hm = lerp2(J.lhip, J.rhip, 0.5);
    if (back && m.num != null && abs(cos(H)) > 0.5 && !lying) { const z = lerp2(mid, hm, 0.42); c.save(); c.translate(z[0], z[1]); c.scale(max(0.4, abs(cos(H))), 1); c.fillStyle = k.trim; c.font = "700 21px 'DIN Condensed','Roboto Condensed','Arial Narrow',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.num, 0, 1.5); c.restore(); }
    if (!back && near) { c.strokeStyle = k.trim; c.lineWidth = 2.6; c.beginPath(); c.moveTo(mix(J.lsh[0], J.rsh[0], 0.28), mix(J.lsh[1], J.rsh[1], 0.28) - 4.6); c.lineTo(mid[0] + sin(H) * 3, mid[1] + 3.4); c.lineTo(mix(J.lsh[0], J.rsh[0], 0.72), mix(J.lsh[1], J.rsh[1], 0.72) - 4.6); c.stroke(); }
  };
  const z = (a, b) => (J[a][2] + J[b][2]) / 2, body = (J.lsh[2] + J.rsh[2] + J.lhip[2] + J.rhip[2]) / 4;
  const parts = [[z('lknee', 'lhip') - 4, leg('l')], [z('rknee', 'rhip') - 4, leg('r')], [body, torso], [z('lel', 'lhand') + (J.lsh[2] - J.rsh[2]) * 0.3, arm('l')], [z('rel', 'rhand') + (J.rsh[2] - J.lsh[2]) * 0.3, arm('r')], [lying ? J.head[2] + 6 : body + 7, () => head(c, J, m, u, H + (m.turn || 0), { lying })]];
  parts.sort((a, b) => a[0] - b[0]).forEach((q) => q[1]()); c.restore();
}

/* ---------- the ball ---------- */
const G = 1.618, ICO = [[0, 1, G], [0, -1, G], [0, 1, -G], [0, -1, -G], [1, G, 0], [-1, G, 0], [1, -G, 0], [-1, -G, 0], [G, 0, 1], [G, 0, -1], [-G, 0, 1], [-G, 0, -1]].map((v) => v.map((q) => q / hypot(1, G)));
/** rot = 3x3 turn of the ball, kept by roll(). */
export function ball(c, x, y, r, rot) {
  c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, r + max(0.8, r * 0.1), 0, 7); c.fillStyle = '#14261C'; c.fill(); c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = '#fff'; c.fill(); c.clip();
  c.fillStyle = '#16261D'; for (const v of ICO) { const a = rot[0] * v[0] + rot[1] * v[1] + rot[2] * v[2], b = rot[3] * v[0] + rot[4] * v[1] + rot[5] * v[2], d = rot[6] * v[0] + rot[7] * v[1] + rot[8] * v[2]; if (d < -0.1) continue; c.save(); c.translate(a * r, b * r); c.rotate(Math.atan2(b, a)); c.scale(max(0.15, d), 1); c.beginPath(); for (let i = 0; i < 5; i++) c.lineTo(cos(i * 1.2566) * r * 0.37, sin(i * 1.2566) * r * 0.37); c.fill(); c.restore(); }
  c.fillStyle = 'rgba(20,45,40,.3)'; c.beginPath(); c.arc(0, 0, r * 1.05, -1.2, 1.7); c.arc(-r * 0.5, -r * 0.2, r * 1.15, 1.25, -0.85, true); c.fill(); c.restore();
}
export const ROT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Rolls the ball by (dx, dy) screen px. */
export function roll(R, dx, dy, r) { const d = hypot(dx, dy); if (d < 0.01) return R; const t = d / r, ax = -dy / d, ay = dx / d, C = cos(t), S = sin(t), k = 1 - C, M = [C + ax * ax * k, ax * ay * k, ay * S, ax * ay * k, C + ay * ay * k, -ax * S, -ay * S, ax * S, C], o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(M[i * 3] * R[j] + M[i * 3 + 1] * R[3 + j] + M[i * 3 + 2] * R[6 + j]); return o; }
