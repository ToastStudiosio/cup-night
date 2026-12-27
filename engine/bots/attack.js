import { pick, soft, solve, normalise } from '../shared.js';
import { PLAYS, CALLS, ALWAYS, outcome } from '../attack.js';
import { memo, fadedCounts, best } from './memo.js';
import { READ, read, lean, lately, answer } from './reader.js';

export const knobs = {
  easy: { random: 0.3, streak: 0.4, t: 2 },
  hard: { ...READ, countFade: 0.92, t: 0.04 },
};
const N = [0, 1, 2];
const at = (z, sp, su, h) => z * 24 + sp * 8 + su * 2 + h; // su 3 = nothing set up

/** Chance of scoring from every state, working backwards. Table values are from the attacker's side. */
export function buildPlan(att, def, c) {
  let T, counter = 0;
  for (let round = 0; round < 4; round++) {
    T = [];
    const value = (z, sp, su, h) => {
      const k = at(z, sp, su, h);
      if (T[k]) return T[k].v;
      const M = N.map((p) => N.map((d) => {
        const o = outcome(att, def, { zone: z, space: sp, setup: su === 3 ? null : su, held: !!h }, p, d, c);
        if (o.result === 'goal') return 1;
        if (o.result === 'lost') return z === 0 ? -counter : 0;
        return value(o.pos.zone, o.pos.space, o.pos.setup, o.pos.held ? 1 : 0);
      }));
      T[k] = { ...solve(M, 120), M };
      return T[k].v;
    };
    const plain = value(0, 0, 3, 0), ahead = value(0, c.counterSpace, 3, 0);
    counter = (ahead - plain) * 0.9;
    for (const z of N) for (const sp of N) for (const su of [0, 1, 2, 3]) for (const h of [0, 1]) value(z, sp, su, h);
  }
  return T;
}
const planFor = memo(buildPlan);
export const plan = (view) => planFor(JSON.stringify([view.att, view.def, view.config]), view.att, view.def, view.config);
export const stateOf = (T, v) => T[at(v.zone, v.space, v.setup === null ? 3 : PLAYS.indexOf(v.setup), v.held ? 1 : 0)];

const rivalPast = (v, mine) => v.history.filter((h) => (h.attacker === v.seat) === mine).map((h) => (mine ? CALLS.indexOf(h.call) : PLAYS.indexOf(h.play)));

export function easy(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).easy, attack = v.role === 'attack', names = attack ? PLAYS : CALLS;
  if (r() < k.random) return names[Math.floor(r() * 3)];
  const past = rivalPast(v, attack), n = past.length;
  if (n >= 2 && past[n - 1] === past[n - 2] && r() < k.streak) return names[attack ? ALWAYS.indexOf(past[n - 1]) : past[n - 1]];
  const a = v.att[v.zone], d = v.def[v.zone];
  const u = attack ? N.map((p) => a[p] + (v.setup === PLAYS[p] ? v.config.setup : 0)) : N.map((q) => a[q] * 0.5 + d[q] * 0.5);
  return names[pick(soft(u, k.t), r)];
}

export function hard(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).hard, attack = v.role === 'attack', { M, p, q } = stateOf(plan(v), v);
  const his = rivalPast(v, attack), mine = v.history.filter((h) => (h.attacker === v.seat) === attack).map((h) => (attack ? PLAYS.indexOf(h.play) : CALLS.indexOf(h.call)));
  // My result for each option against a mix of his, and his result for each option against a mix of mine.
  const rows = (mix) => N.map((i) => mix.reduce((x, w, j) => x + w * M[i][j], 0)), cols = (mix) => N.map((j) => -mix.reduce((x, w, i) => x + w * M[i][j], 0));
  const [myValue, hisValue] = attack ? [rows, cols] : [cols, rows], hisAnswer = (mix) => lean(3, best(hisValue(mix)));
  const guesses = [
    attack ? q : p,
    normalise(fadedCounts(his, 3, k.countFade).map((x) => x + 1)), // he repeats himself
    hisAnswer(lately(mine, 3)), // he answers what I have been doing
    hisAnswer(lean(3, best(myValue(lately(his, 3))))), // he answers my answer to him
  ];
  const { trust, expected } = read((memory.read ??= {})[v.role] ??= {}, guesses, his.length ? his.at(-1) : null, k);
  return (attack ? PLAYS : CALLS)[answer(attack ? p : q, myValue(expected), trust, k.t, r)];
}
