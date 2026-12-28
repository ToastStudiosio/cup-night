import { pick, soft, solve, normalise } from '../shared.js';
import { PLAYS, CALLS, outcome, likely } from '../attack.js';
import { AHEAD } from '../attack_tables.js';
import { memo, fadedCounts, best } from './memo.js';
import { READ, read, lean, lately, answer } from './reader.js';

export const knobs = {
  easy: { random: 0.3, streak: 0.4, t: 1.3 },
  hard: { ...READ, from: 0.3, max: 0.9, countFade: 0.92, repeat: 0.9, bigT: 2, t: 0.04 },
};
const N = [0, 1, 2], EVEN = [1 / 3, 1 / 3, 1 / 3];

/**
 * Chance of a goal for every pair of cards in this zone (M, from the attacker's side), the balanced mix p and q, and its value v.
 * The zones ahead are on nobody's screen, so they count as an average over all tables (AHEAD).
 */
export function buildPlan(att, def, zone, c, ahead = AHEAD) {
  const M = N.map((p) => N.map((q) => { const { to } = outcome(att, def, zone, p, q, c); return to === null ? 0 : to === 3 ? 1 : ahead[to][p][q]; }));
  return { ...solve(M, 150), M };
}
const planFor = memo(buildPlan);
export const plan = (v) => planFor(JSON.stringify([v.att, v.def, v.zone, v.config]), v.att, v.def, v.zone, v.config);

/** Past choices in the role I have now: his, or mine. */
export function past(v, whose) {
  const attack = v.role === 'attack', plays = attack === (whose === 'mine');
  return v.history.filter((h) => (h.attacker === v.seat) === attack).map((h) => (plays ? PLAYS.indexOf(h.play) : CALLS.indexOf(h.call)));
}
/** What each option is worth to me against a mix of his, and to him against a mix of mine. */
export function worth(v, M) {
  const rows = (w) => N.map((i) => N.reduce((x, j) => x + w[j] * M[i][j], 0)), cols = (w) => N.map((j) => -N.reduce((x, i) => x + w[i] * M[i][j], 0));
  return v.role === 'attack' ? { mine: rows, his: cols } : { mine: cols, his: rows };
}

export function easy(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).easy, attack = v.role === 'attack', names = attack ? PLAYS : CALLS;
  if (r() < k.random) return names[Math.floor(r() * 3)];
  const his = past(v, 'his'), n = his.length;
  if (n >= 2 && his[n - 1] === his[n - 2] && r() < k.streak) return names[attack ? (his[n - 1] + 1 + Math.floor(r() * 2)) % 3 : his[n - 1]];
  return names[pick(soft(attack ? v.att : N.map((i) => (v.att[i] + v.def[i]) / 2), k.t), r)];
}

export function hard(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).hard, attack = v.role === 'attack', { M, p, q } = plan(v), w = worth(v, M);
  const his = past(v, 'his'), hisAnswer = (mix) => lean(3, best(w.his(mix)));
  const ago = (n) => (his.length >= n ? lean(3, his.at(-n), k.repeat) : EVEN), hint = likely(v.att, v.def, v.zone, v.config);
  const guesses = [
    attack ? q : p,
    normalise(fadedCounts(his, 3, k.countFade).map((x) => x + 1)), // his past choices
    hisAnswer(lately(past(v, 'mine'), 3)), // he answers me
    hisAnswer(lean(3, best(w.mine(lately(his, 3))))), // he is one step ahead
    ago(1), ago(2), ago(3), // he repeats a short cycle
    soft(attack ? N.map((i) => (v.att[i] + v.def[i]) / 2) : v.att, k.bigT), // he likes big numbers
    hisAnswer(lean(3, best(attack ? hint.play : hint.call), 1)), // he answers his own "Numbers suggest" line, which is about me
  ];
  const { trust, expected } = read((memory.read ??= {})[v.role] ??= {}, guesses, his.length ? his.at(-1) : null, k);
  return (attack ? PLAYS : CALLS)[answer(attack ? p : q, w.mine(expected), trust, k.t, r)];
}
