// Shared helpers for all variants. Pure: no DOM, no Node APIs, no Math.random.

/** Seeded random (mulberry32). Returns a function giving numbers in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, r) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function normalise(a) {
  const s = a.reduce((x, y) => x + y, 0);
  return a.map((x) => x / s);
}

/** Pick an index from a list of chances that add up to 1. */
export function pick(p, r) {
  let x = r(), i = 0;
  for (; i < p.length - 1; i++) {
    x -= p[i];
    if (x < 0) break;
  }
  return i;
}

/** Soft pick chances: proportional to exp(value / t). */
export function soft(values, t) {
  const m = Math.max(...values);
  return normalise(values.map((x) => Math.exp((x - m) / t)));
}

/** Equilibrium of a zero-sum table (rows maximise) by regret matching. Returns { p, q, v }. */
export function solve(M, rounds = 200) {
  const n = M.length, m = M[0].length;
  const R = new Float64Array(n), C = new Float64Array(m);
  const x = new Float64Array(n).fill(1 / n), y = new Float64Array(m).fill(1 / m);
  const X = new Float64Array(n), Y = new Float64Array(m);
  const u = new Float64Array(n), w = new Float64Array(m);
  for (let t = 1; t <= rounds; t++) {
    let v = 0, s = 0;
    for (let i = 0; i < n; i++) {
      let z = 0;
      const row = M[i];
      for (let j = 0; j < m; j++) z += row[j] * y[j];
      u[i] = z;
      v += x[i] * z;
    }
    for (let i = 0; i < n; i++) { R[i] = Math.max(0, R[i] + u[i] - v); s += R[i]; }
    for (let i = 0; i < n; i++) x[i] = s > 0 ? R[i] / s : 1 / n;
    v = 0; s = 0;
    for (let j = 0; j < m; j++) {
      let z = 0;
      for (let i = 0; i < n; i++) z += M[i][j] * x[i];
      w[j] = z;
      v += y[j] * z;
    }
    for (let j = 0; j < m; j++) { C[j] = Math.max(0, C[j] + v - w[j]); s += C[j]; }
    for (let j = 0; j < m; j++) y[j] = s > 0 ? C[j] / s : 1 / m;
    for (let i = 0; i < n; i++) X[i] += t * x[i];
    for (let j = 0; j < m; j++) Y[j] += t * y[j];
  }
  const p = normalise([...X]), q = normalise([...Y]);
  let v = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) v += p[i] * q[j] * M[i][j];
  return { p, q, v };
}

/** Deep copy of plain JSON data. */
export function clone(x) {
  if (x === null || typeof x !== 'object') return x;
  if (Array.isArray(x)) return x.map(clone);
  const o = {};
  for (const k in x) o[k] = clone(x[k]);
  return o;
}

export function freeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); }
  return x;
}

/** Copy of base with overrides laid on top. Nested objects merge, lists and values replace. */
export function mergeConfig(base, over = {}) {
  const o = clone(base);
  for (const k in over) {
    const v = over[k];
    o[k] = v && typeof v === 'object' && !Array.isArray(v) && o[k] && typeof o[k] === 'object' ? mergeConfig(o[k], v) : clone(v);
  }
  return o;
}

/** Text key of a choice, the same whatever the order of its fields. Use it to compare choices. */
export function choiceKey(c) {
  if (c && typeof c === 'object' && !Array.isArray(c)) return JSON.stringify(Object.keys(c).sort().map((k) => [k, c[k]]));
  return JSON.stringify(c) ?? 'undefined';
}

// ---- match frame used by every variant ----

export function baseState(id, seed, config, over, phase) {
  return {
    id, seed: seed >>> 0, config: freeze(mergeConfig(config, over)), phase,
    turn: 0, score: [0, 0], timeouts: [0, 0], timeoutsTotal: [0, 0], history: [], result: null,
  };
}

/** The parts of the view that are the same in every variant. Never includes the seed. */
export function baseView(game, state, seat) {
  return {
    id: state.id, seat, rival: 1 - seat, phase: state.phase, turn: state.turn,
    clock: state.config.clock[state.phase] ?? 0,
    score: state.score.slice(), myTimeouts: state.timeouts[seat], myTimeoutsTotal: state.timeoutsTotal[seat],
    legal: game.legal(state, seat), default: game.defaultChoice(state, seat),
    history: clone(state.history), config: state.config, result: clone(state.result),
  };
}

/** End the match. winner is 0, 1 or null for a draw. extra is shown to both sides. */
export function finish(state, events, winner, how, extra = {}) {
  state.phase = 'over';
  state.result = { winner, how, score: state.score.slice(), ...extra };
  events.push({ type: 'match_end', ...clone(state.result) });
}

/**
 * Checks both choices, applies the timeout rule, then lets the variant play the turn on a copy.
 * play(state, [choice0, choice1], events, [timedOut0, timedOut1])
 */
export function resolveWith(game, state, choice0, choice1, opts, play, endExtra = () => ({})) {
  const no = (error) => ({ state, events: [], error });
  if (state.phase === 'over') return no('match_over');
  const out = [0, 1].map((s) => !!opts?.timeouts?.[s]);
  const choices = [choice0, choice1];
  for (const s of [0, 1]) {
    if (choices[s] == null && out[s]) { choices[s] = game.defaultChoice(state, s); continue; }
    const k = choiceKey(choices[s]);
    const found = game.legal(state, s).find((c) => choiceKey(c) === k);
    if (found === undefined) return no(`illegal_choice_seat_${s}`);
    choices[s] = found;
  }
  const { config, ...rest } = state;
  const next = { ...clone(rest), config };
  const events = [];
  next.turn++;
  for (const s of [0, 1]) { next.timeouts[s] = out[s] ? next.timeouts[s] + 1 : 0; next.timeoutsTotal[s] += +out[s]; }
  // The limit each seat has reached (S9), or null.
  const limits = [0, 1].map((s) => (next.timeouts[s] >= config.maxTimeouts ? { kind: 'row', count: config.maxTimeouts }
    : next.timeoutsTotal[s] >= config.maxTimeoutsTotal ? { kind: 'total', count: config.maxTimeoutsTotal } : null));
  if (limits[0] || limits[1]) finish(next, events, limits[0] && limits[1] ? null : limits[0] ? 1 : 0, 'timeouts', { limits, ...endExtra(next) });
  else play(next, choices, events, out);
  return { state: next, events };
}

/** A player leaves: the other side wins at once. */
export function leaveWith(state, seat, endExtra = () => ({})) {
  if (state.phase === 'over') return { state, events: [], error: 'match_over' };
  const { config, ...rest } = state;
  const next = { ...clone(rest), config }, events = [];
  finish(next, events, 1 - seat, 'left', endExtra(next));
  return { state: next, events };
}

/** The last 6 values, newest first (GDD S13). */
export const lastSix = (list) => list.slice(-6).reverse();

// ---- captions ----

export const HOW = {
  goals: 'More goals', early: 'Too far ahead to be caught', extra_time: 'Settled in extra time', sudden_death: 'Settled in sudden death',
  reads: 'Level on goals. More right reads in defence', saves: 'Level after sudden death. More exact saves',
  bar: 'Level after extra time. Fuller Pressure bar', midfield: 'Level on goals. More midfield stars',
  stars: 'Level on goals and midfield. More stars playing', money: 'Level on everything else. More money left',
  open_lanes: 'Level after extra time. More open lanes made', timeouts: 'Too many timeouts', left: 'A player left the match',
  next_goal: 'Next goal wins', closer: 'No goal after 90. Closer to one', draw: 'Level on every tie-break',
};

/** Why a match ended on timeouts, naming the limit that was reached. */
export function timeoutReason({ limits: [a, b] }) {
  if (a && b) return 'Both sides ran out of time too often';
  const { kind, count } = a ?? b;
  return kind === 'row' ? `${count} timeouts in a row` : `${count} timeouts in one match`;
}

export const who = (seat, me) => (seat === me ? 'You' : 'They');
export const scoreText = (score, me) => `${score[me]}-${score[1 - me]}`;

/** One line for events that every variant shares. seat is the person reading. */
export function commonCaption(e, seat) {
  switch (e.type) {
    case 'goal': return `${e.seat === seat ? 'GOAL! You score' : 'Goal. They score'}. ${scoreText(e.score, seat)}`;
    case 'half': return 'Half time';
    case 'match_end': return e.winner === null
      ? `Draw, ${scoreText(e.score, seat)}. ${e.how === 'timeouts' ? timeoutReason(e) : HOW.draw}`
      : `${e.winner === seat ? 'You win' : 'You lose'}, ${scoreText(e.score, seat)}. ${e.how === 'timeouts' ? timeoutReason(e) : HOW[e.how]}`;
    default: return '';
  }
}
