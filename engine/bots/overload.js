import { pick, soft, solve } from '../shared.js';
import { applyMove, movesFor, gapsOf, scoringLanes } from '../overload.js';

export const knobs = {
  easy: { random: 0.08, thinks: 0.35, t: 0.1, readT: 0.13 },
  hard: { easyBlend: 0.6, t: 0.04, readT: 0.13, later: 0.95, trustMax: 0.75 }, // easyBlend is hardBlend in the GDD
};

/** Quick score for the side with the ball: lanes open, lanes level with a front player, gaps left at the back. */
export function quickScore(turns, x, y, c) {
  let open = 0, level = 0, back = 0;
  for (let l = 0; l < 3; l++) {
    const e = x[l] - y[3 + l], b = y[l] - x[3 + l];
    if (e >= c.openAt) open++; else if (e === 0 && x[l] > 0) level++;
    if (b >= 1) back += b;
  }
  return (turns > 0 ? [0.12, 0.45, 0.8, 0.95][open] : 0) + 0.03 * level - 0.16 * Math.min(back, 3);
}

/** Value for the side with the ball after both have moved. */
function after(v, X, Y, nx, ny, later) {
  const c = v.config;
  if (scoringLanes(gapsOf(X, Y), gapsOf(nx, ny), c).length) return 1;
  return later * (v.turnsLeft > 1 ? quickScore(v.turnsLeft - 1, nx, ny, c) : -quickScore(c.turns, ny, nx, c));
}

function setup(v) {
  const me = v.shapes[v.seat], op = v.shapes[v.rival], ball = v.ball === v.seat, mine = movesFor(me), theirs = movesFor(op);
  return { me, op, ball, mine, theirs, my: mine.map((m) => applyMove(me, m)), their: theirs.map((m) => applyMove(op, m)) };
}
const cell = (v, s, nm, no) => (s.ball ? after(v, s.me, s.op, nm, no, 1) : -after(v, s.op, s.me, no, nm, 1));

export function easy(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).easy, s = setup(v);
  if (r() < k.random) return s.mine[Math.floor(r() * s.mine.length)];
  let u;
  if (r() < k.thinks) {
    const th = soft(s.their.map((n) => -cell(v, s, s.me, n)), k.readT);
    u = s.my.map((m) => s.their.reduce((a, n, j) => a + th[j] * cell(v, s, m, n), 0));
  } else u = s.my.map((m) => cell(v, s, m, s.op));
  return s.mine[pick(soft(u, k.t), r)];
}

/** memory.fit records how often this rival moved as the simple guess said. It holds public moves only. */
export function hard(v, r, memory = {}) {
  const all = memory.knobs ?? knobs, k = all.hard, fit = (memory.fit ??= { n: 0, score: 0, guess: null });
  if (fit.guess && v.history.length > fit.guess.at) {
    const m = v.history[fit.guess.at].moves[v.rival], a = fit.guess.simple[m] ?? 0, b = fit.guess.even[m] ?? 0;
    fit.n++;
    fit.score += a / (a + b + 0.02) > 0.5 ? 0.7 : 0;
  }
  fit.guess = null;
  if (r() < k.easyBlend) return easy(v, r, memory);
  const s = setup(v), X = s.ball ? s.my : s.their, Y = s.ball ? s.their : s.my, [x, y] = s.ball ? [s.me, s.op] : [s.op, s.me];
  const M = X.map((nx) => Y.map((ny) => after(v, x, y, nx, ny, k.later))), g = solve(M, 200);
  const eq = s.ball ? g.p : g.q, th = s.ball ? g.q : g.p;
  const simple = soft(s.their.map((n) => -cell(v, s, s.me, n)), k.readT), trust = fit.n ? Math.min(k.trustMax, 0.15 + fit.score / fit.n) : 0.3;
  const pred = th.map((e, i) => e * (1 - trust) + simple[i] * trust);
  const br = soft(eq.map((_, i) => pred.reduce((a, q, j) => a + q * (s.ball ? M[i][j] : -M[j][i]), 0)), k.t);
  const byMove = (p) => Object.fromEntries(s.theirs.map((m, i) => [m, p[i]]));
  fit.guess = { at: v.history.length, simple: byMove(simple), even: byMove(th) };
  return s.mine[pick(eq.map((e, i) => e * (1 - trust) + br[i] * trust), r)];
}
