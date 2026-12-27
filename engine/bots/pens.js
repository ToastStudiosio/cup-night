import { pick, soft, solve, normalise } from '../shared.js';
import { kickResult } from '../pens.js';
import { memo, fadedCounts, best } from './memo.js';
import { READ, read, lean, lately, answer } from './reader.js';

export const knobs = {
  easy: { random: 0.3, streak: 0.5, t: 2, own: 3, bestSpot: 0.35, keepT: 1.2 },
  hard: { ...READ, secrets: 4, lastTaker: 0.7, countFade: 0.95, t: 0.05 },
};
const S = [0, 1, 2, 3, 4, 5];
/** 1 = goal. Rows are shots, columns are dives. secret: a practised spot, or -1. */
export const table = (map, reach, secret = -1) => S.map((b) => S.map((d) => (kickResult(map, reach, b, d, b === secret).saved ? 0 : 1)));
const solved = memo((map, reach) => { const M = table(map, reach); return { M, ...solve(M, 1500) }; }, 300);
export const game = (v, taker) => solved(JSON.stringify([v.takers[taker], v.reach]), v.takers[taker], v.reach);
const covers = (M) => S.map((d) => M.reduce((a, row) => a + 1 - row[d], 0));

const past = (v, kicking) => v.history.filter((h) => (h.kicker === v.seat) === kicking).map((h) => (kicking ? h.dive : h.spot));
const ownSecret = (v) => (v.mySecret && v.mySecret.taker === v.taker ? v.mySecret.spot : -1);

export function easy(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).easy;
  if (v.role === 'practice') return { taker: Math.floor(r() * v.takers.length), spot: Math.floor(r() * 6) };
  if (r() < k.random) return Math.floor(r() * 6);
  const kicking = v.role === 'kick', h = past(v, kicking), n = h.length, map = v.takers[v.taker];
  if (n >= 2 && h[n - 1] === h[n - 2] && r() < k.streak) return kicking ? 5 - h[n - 1] : h[n - 1];
  if (kicking) { const s = ownSecret(v); return pick(soft(map.map((x, i) => x + (i === s ? k.own : 0)), k.t), r); }
  if (r() < k.bestSpot) return best(map);
  return pick(soft(covers(game(v, v.taker).M), k.keepT), r);
}

export function hard(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).hard;
  if (v.role === 'practice') {
    const all = [];
    v.takers.forEach((_, taker) => {
      const g = game(v, taker);
      for (const spot of S) all.push({ taker, spot, gain: (1 - g.q[spot] - g.v) * (taker === v.takers.length - 1 ? k.lastTaker : 1) + r() * 0.02 });
    });
    all.sort((a, b) => b.gain - a.gain);
    const { taker, spot } = all[Math.floor(r() * k.secrets)];
    return { taker, spot };
  }
  const g = game(v, v.taker), kicking = v.role === 'kick', secret = kicking ? ownSecret(v) : -1;
  const his = past(v, kicking), mine = v.history.filter((h) => (h.kicker === v.seat) === kicking).map((h) => (kicking ? h.spot : h.dive));
  const rows = (M) => (mix) => S.map((i) => mix.reduce((x, w, j) => x + w * M[i][j], 0)), cols = (M) => (mix) => S.map((j) => -mix.reduce((x, w, i) => x + w * M[i][j], 0));
  // The rival does not know my secret, so what he thinks is worked out from the public table.
  const myValue = (kicking ? rows : cols)(g.M), hisValue = (kicking ? cols : rows)(g.M), hisAnswer = (mix) => lean(6, best(hisValue(mix)), 0.7);
  const balanced = kicking ? g.q : g.p;
  const guesses = [
    balanced,
    normalise(fadedCounts(his, 6, k.countFade).map((x) => x + 0.7)), // he repeats himself
    hisAnswer(lately(mine, 6)), // he answers what I have been doing
    hisAnswer(lean(6, best(myValue(lately(his, 6))))), // he answers my answer to him
    hisAnswer(S.map(() => 1 / 6)), // he follows the numbers on the goal
  ];
  const { trust, expected } = read((memory.read ??= {})[v.role] ??= {}, guesses, his.length ? his.at(-1) : null, k);
  if (secret >= 0) return answer(balanced, rows(table(v.takers[v.taker], v.reach, secret))(trust > 0 ? expected : balanced), 1, k.t, r);
  return answer(kicking ? g.p : g.q, myValue(expected), trust, k.t, r);
}
