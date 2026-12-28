// Deadline Day v2 (GDD_DEADLINE.md part 5). Both levels see the player view only.
import { solve, pick, normalise } from '../shared.js';
import {
  WINDOWS, OFFERS, CALLS, cost, settle, onPitch, attackList, chance, midChance, holds, bestLane, pitchNow,
  lateRest, lateList, strike, need, nextGoalList,
} from '../deadline.js';
import { READ, read } from './reader.js';

// hard: lam 0.05 and unknown 71 (the GDD's) lost 47 to 53 to buying every star early; these win 61 to 39. See sim/DEADLINE_RESULTS.md.
export const knobs = {
  easy: { asHard: 0.5, lam: [0.035, 0.04], share: [0.8, 0.6], solid: 0.92, star: 0.8, more: 0.2, plan: 0.4, wobble: 8, sub: 0.7, call: 0.3, goldWobble: 20 },
  hard: { ...READ, from: 0.3, max: 0.6, lam: 0.045, last: 0.015, unknown: 66, unknownBench: 68, rounds: 120, planRounds: 100 },
};
const L3 = [0, 1, 2], KIND = (o) => (o === 'kid' ? 'kid' : o.startsWith('star') ? 'star' : 'solid');
const nums = (team) => team.map((m) => m.rating);
const bySeat = (seat, mine, theirs) => (seat ? [theirs, mine] : [mine, theirs]);

// ---- substitutions ----

const LINES = [[[1, 2, 3, 4], [0.5, 0.5, 1, 1]], [[5, 6, 7], [0.7, 0.7, 0.7]], [[8, 9, 10], [1, 1, 1]]];
/** Each bench man for the man where he adds most. A centre back counts half: two share the striker. */
export function usualSubs(t, c) {
  let left = c.subs;
  return LINES.map(([places, weight], i) => {
    let best = null, top = 0;
    places.forEach((p, j) => { const d = (t[11 + i] - (t[p] - c.tire)) * weight[j]; if (d > top) { top = d; best = p; } });
    return best !== null && left-- > 0 ? best : null;
  });
}

// ---- windows ----

/** Goals a can expect against b over the match, plans averaged. a and b are 14 ratings. */
function goals(a, b, sa, sb, c) {
  let total = 0;
  for (const half of [0, 1]) {
    const p = onPitch(a, half, sa, c), q = onPitch(b, half, sb, c);
    let sum = 0, top = 0;
    for (const l of L3) {
      const v = chance(p, q, l, false, c) - c.mark / 3, gap = p[5 + l] - q[7 - l];
      sum += v + (gap > 0 ? midChance(gap, c) : 0);
      top = Math.max(top, v);
    }
    total += (sum + top) / holds(q[0], c);
  }
  return total;
}
const edge = (a, b, c) => { const sa = usualSubs(a, c), sb = usualSubs(b, c); return goals(a, b, sa, sb, c) - goals(b, a, sb, sa, c); };

/** What a rival usually does with his offers, as chances over the options he can pay. q is the balanced mix. */
function offerHabits(q, opts, past) {
  const has = (o) => opts.includes(o), move = (to) => normalise(opts.map((o, i) => {
    if (o === 'kid') return q[i] + 1e-3;
    const other = o.endsWith('+') ? o.slice(0, -1) : `${o}+`, mate = has(other) ? q[opts.indexOf(other)] : 0;
    return (o.endsWith('+') === to || !has(other) ? q[i] + mate : 0.1 * q[i]) + 1e-3;
  }));
  const likes = (kind) => normalise(opts.map((o, i) => (KIND(o) === kind ? 1 + 3 * q[i] : 0.25 * q[i]) + 1e-3));
  const count = normalise(opts.map((o, i) => 2 * q[i] + past.filter((x) => x === o).length + 1e-3));
  return [normalise(q.map((x) => x + 1e-3)), move(false), move(true), likes('star'), likes('solid'), count];
}

function hardWindow(v, r, k, memory, lamNow = k.lam) {
  const c = v.config, { seat, rival } = v, { places } = v, later = WINDOWS.slice(v.window).flatMap((w) => w.places);
  const done = (p) => WINDOWS.findIndex((w) => w.places.includes(p)) < v.window, fill = (t) => nums(t).map((x, p) => (done(p) ? x : p > 10 ? k.unknownBench : k.unknown));
  const me = fill(v.teams[seat]), them = fill(v.teams[rival]);
  const typical = later.reduce((t, p) => t + (v.market[p].star.price + v.market[p].solid.price) / 2, 0);
  // What a million is worth in goals: more when there is much left to buy for little money.
  const [mine, theirs] = [seat, rival].map((s) => (v.window === WINDOWS.length - 1 ? k.last : lamNow * Math.min(3, Math.max(0.4, typical / Math.max(1, v.money[s])))));
  const notes = memory && (memory.read ??= {});
  const past = v.history.filter((h) => h.phase === 'window').flatMap((h) => h.choices[rival]);
  // Last window's guesses, one place at a time, against what he really did.
  const before = notes?.rows ?? [], lastTime = v.history.at(-1)?.choices[rival] ?? [];
  const now = [];
  const acts = places.map((p) => {
    const row = v.market[p], opts = [seat, rival].map((s) => OFFERS.filter((o) => cost(row, o, c) <= v.money[s])), seen = {};
    const rate = (kind) => (kind === 'kid' ? c.kid : row[kind].rating);
    const value = (g, h) => (seen[g + h] ??= (() => { const a = me.slice(), b = them.slice(); a[p] = rate(g); b[p] = rate(h); return edge(a, b, c); })());
    const M = opts[0].map((x) => opts[1].map((y) => { const { got } = settle(row, ...bySeat(seat, x, y), c), m = got[seat], t = got[rival]; return value(m.kind, t.kind) - mine * m.paid + theirs * t.paid; }));
    const g = solve(M, k.rounds);
    now.push({ opts: opts[1], guesses: offerHabits(g.q, opts[1], past) });
    return { row, opts: opts[0], M, p: g.p };
  });
  let read1 = null;
  if (notes) {
    before.forEach((b, i) => { notes.guesses = b.guesses; const at = b.opts.indexOf(lastTime[i]); read1 = read(notes, b.guesses, at < 0 ? null : at, k); });
    notes.rows = now;
  }
  const trust = read1?.trust ?? 0, share = normalise(notes?.weights ?? [1, 0, 0, 0, 0, 0]);
  const out = acts.map(({ row, opts, M, p }, i) => {
    if (!trust) return { row, x: OFFERS.indexOf(opts[pick(p, r)]) };
    const q = now[i].guesses[0].map((_, j) => now[i].guesses.reduce((t, g, h) => t + share[h] * g[j], 0)), val = M.map((m) => m.reduce((t, x, j) => t + x * q[j], 0));
    const top = Math.max(...val), b = normalise(val.map((x) => Math.exp((x - top) / 0.03)));
    return { row, x: OFFERS.indexOf(opts[pick(p.map((e, j) => e * (1 - trust) + b[j] * trust), r)]) };
  });
  // Too dear together: one step down on the dearest until it fits.
  const price = (a) => cost(a.row, OFFERS[a.x], c), total = () => out.reduce((t, a) => t + price(a), 0);
  while (total() > v.money[seat]) out.reduce((a, b) => (price(b) > price(a) ? b : a)).x--;
  return out.map((a) => OFFERS[a.x]);
}

function easyWindow(v, r, k, K) {
  if (r() < k.asHard) return hardWindow(v, r, K, null, k.lam[0] + k.lam[1] * r());
  const c = v.config, money = v.money[v.seat], sum = (list) => list.reduce((t, p) => t + v.market[p].star.price + v.market[p].solid.price, 0);
  const now = sum(v.places), rest = sum(WINDOWS.slice(v.window + 1).flatMap((w) => w.places));
  let left = v.window === WINDOWS.length - 1 ? money : Math.min(money, ((money * now) / (now + rest)) * (k.share[0] + k.share[1] * r()));
  const out = v.places.map(() => 0);
  // He looks first at places where they already have a strong man.
  const order = v.places.map((p, i) => ({ row: v.market[p], i, s: r() + 0.25 * +(v.rows[i].faces.some((m) => m.rating > 75)) })).sort((a, b) => b.s - a.s);
  for (const { row, i } of order) if (r() < k.solid && row.solid.price <= left) { out[i] = 1; left -= row.solid.price; }
  for (const { row, i } of order) { const up = row.star.price - (out[i] ? row.solid.price : 0); if (up <= left && r() < k.star) { out[i] = 3; left -= up; } }
  for (const { i } of order) if (out[i] && left >= c.push && r() < k.more) { out[i]++; left -= c.push; }
  return out.map((x) => OFFERS[x]);
}

// ---- plans ----

const PLANS = L3.flatMap((through) => L3.map((mark) => ({ through, mark })));

function hardPlan(v, r, k, memory) {
  const c = v.config, half = v.phase === 'halftime' ? 1 : 0, t = [v.seat, v.rival].map((s) => nums(v.teams[s])), subs = t.map((x) => (half ? usualSubs(x, c) : null));
  const [p, q] = t.map((x, i) => onPitch(x, half, subs[i], c));
  const worth = (a, b) => L3.map((f) => L3.map((m) => attackList(a, b, f, m, c).reduce((s, x) => s + x.chance, 0) / holds(b[0], c)));
  const A = worth(p, q), B = worth(q, p), M = PLANS.map((x) => PLANS.map((y) => A[x.through][y.mark] - B[y.through][x.mark]));
  const g = solve(M, k.planRounds);
  let mix = g.p;
  if (memory) {
    // Habits: the obvious plan, the same men again, and both halves of the obvious plan alone.
    const best = bestLane(q, p, -1, c), mark = bestLane(p, q, -1, c), last = v.plans[0]?.[v.rival];
    const leans = (f) => normalise(PLANS.map((x, i) => g.q[i] * 0.2 + (f(x) ? 1 : 0) + 1e-3)), notes = memory.plan ??= {};
    const guesses = [normalise(g.q.map((x) => x + 1e-3)), leans((x) => x.through === best && x.mark === mark), leans((x) => last && x.through === last.through && x.mark === last.mark), leans((x) => x.through === best), leans((x) => x.mark === mark)];
    const seen = half && last ? PLANS.findIndex((x) => x.through === last.through && x.mark === last.mark) : null, { trust, expected } = read(notes, guesses, seen, k);
    if (trust) {
      const val = M.map((m) => m.reduce((s, x, j) => s + x * expected[j], 0)), top = Math.max(...val), b = normalise(val.map((x) => Math.exp((x - top) / 0.03)));
      mix = mix.map((x, i) => x * (1 - trust) + b[i] * trust);
    }
  }
  const plan = { ...PLANS[pick(mix, r)] };
  return half ? { ...plan, subs: subs[0] } : plan;
}
function easyPlan(v, r, k, K) {
  if (r() < k.plan) return hardPlan(v, r, K, null);
  const c = v.config, half = v.phase === 'halftime', [p, q] = [v.seat, v.rival].map((s) => pitchNow(v)[s]);
  const like = (a, b) => { const s = L3.map((l) => chance(a, b, l, false, c) + r() * k.wobble); return s.indexOf(Math.max(...s)); };
  const plan = { through: like(p, q), mark: like(q, p) };
  return half ? { ...plan, subs: usualSubs(nums(v.teams[v.seat]), c).map((x) => (r() < k.sub ? x : null)) } : plan;
}

// ---- 70 minutes and next goal wins ----

const standing = (m, pitch, s, c) => { const d = m.score[s] - m.score[1 - s]; return d ? Math.sign(d) : Math.tanh((need(m.bars, pitch, 1 - s, c) - need(m.bars, pitch, s, c)) / 40); };
const board = (v) => ({ score: v.score.slice(), bars: v.bars.slice() });

function hardCall(v, r) {
  const c = v.config, s = v.seat, pitch = pitchNow(v), rest = lateRest(pitch, v.plans[1], c);
  const M = CALLS.map((a) => CALLS.map((b) => { const m = board(v); for (const x of lateList(rest, pitch, v.plans[1], bySeat(s, a, b), c).list) strike(m, x, pitch, c); return standing(m, pitch, s, c); }));
  return CALLS[pick(solve(M, 150).p, r)];
}
function easyCall(v, r, k) {
  if (r() < k.call) return CALLS[Math.floor(r() * 3)];
  const d = v.score[v.seat] - v.score[v.rival];
  return d < 0 ? 'forward' : d > 0 ? (r() < 0.7 ? 'keep' : 'break') : r() < 0.5 ? 'forward' : 'break';
}

const free = (resting) => PLANS.filter((p) => p.through !== resting);
/** Table of one round: +1 I win, -1 they win, otherwise how close I am. */
export function nextGoalTable(v, mine = free(v.resting[v.seat]), theirs = free(v.resting[v.rival])) {
  const c = v.config, s = v.seat, pitch = pitchNow(v), first = v.first.seat;
  return mine.map((a) => theirs.map((b) => {
    const m = board(v), scored = [];
    for (const x of nextGoalList(pitch, bySeat(s, a, b), first, v.round, c)) if (strike(m, x, pitch, c).goal) { scored.push(x.seat); if (first !== null) break; }
    return scored.length === 1 ? (scored[0] === s ? 1 : -1) : 0.8 * Math.tanh((need(m.bars, pitch, 1 - s, c) - need(m.bars, pitch, s, c)) / 40);
  }));
}
function hardNextGoal(v, r) { return { ...free(v.resting[v.seat])[pick(solve(nextGoalTable(v), 150).p, r)] }; }
function easyNextGoal(v, r, k) {
  const c = v.config, pitch = pitchNow(v);
  const like = (a, b, not) => { const s = L3.map((l) => (l === not ? -1 : chance(a, b, l, false, c) + r() * k.goldWobble)); return s.indexOf(Math.max(...s)); };
  return { through: like(pitch[v.seat], pitch[v.rival], v.resting[v.seat]), mark: like(pitch[v.rival], pitch[v.seat], v.resting[v.rival]) };
}

export function easy(v, r, memory = {}) {
  const K = memory.knobs ?? knobs, k = K.easy;
  return v.phase === 'window' ? easyWindow(v, r, k, K.hard) : v.phase === 'late' ? easyCall(v, r, k) : v.phase === 'nextgoal' ? easyNextGoal(v, r, k) : easyPlan(v, r, k, K.hard);
}
export function hard(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).hard;
  return v.phase === 'window' ? hardWindow(v, r, k, memory) : v.phase === 'late' ? hardCall(v, r) : v.phase === 'nextgoal' ? hardNextGoal(v, r) : hardPlan(v, r, k, memory);
}
