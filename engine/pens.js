// Twelve Yards (GDD section 2). Pure rules.
import { rng, baseState, baseView, resolveWith, leaveWith, finish, lastSix, commonCaption, clone, who } from './shared.js';
import { DECKS } from './pens_decks.js';

export const id = 'pens';
/** Left and right as the kicker sees them. */
export const SPOTS = ['LH', 'CH', 'RH', 'LL', 'CL', 'RL'];
export const SPOT_NAMES = ['High left', 'High centre', 'High right', 'Low left', 'Low centre', 'Low right'];
const ALL = [0, 1, 2, 3, 4, 5];

export const config = {
  kicks: 5, suddenDeath: 10, // the cap on golden goal rounds, a safety net
  maxTimeouts: 3, maxTimeoutsTotal: 5,
  clock: { practice: 20, kick: 12 },
  deck: null, // 0 to 99 forces a deck
  first: null, // 0 or 1 forces the toss
};

/** Who shoots first in rounds 1 to 5. Its own stream, so it says nothing about the deck. */
export const toss = (seed) => (rng((seed ^ 0x3c6ef372) >>> 0)() < 0.5 ? 0 : 1);

/** Directly beside, above or below. Never diagonal. */
export const nextTo = (a, b) => Math.abs(Math.floor(a / 3) - Math.floor(b / 3)) + Math.abs((a % 3) - (b % 3)) === 1;

/** Result of one kick. practised: this kicker's secret is this taker at this spot. */
export function kickResult(map, reach, spot, dive, practised = false) {
  if (spot === dive) return { saved: true, reason: 'exact' };
  if (!nextTo(spot, dive)) return { saved: false, reason: 'far' };
  if (reach[dive] > map[spot]) return practised ? { saved: false, reason: 'practised' } : { saved: true, reason: 'reach' };
  return { saved: false, reason: 'beats_reach' };
}

export function create({ seed = 1, config: over } = {}) {
  const s = baseState(id, seed, config, over, 'practice');
  s.deck = s.config.deck ?? Math.floor(rng(seed)() * DECKS.length);
  s.reach = DECKS[s.deck].reach.slice();
  s.takers = clone(DECKS[s.deck].takers);
  Object.assign(s, { secrets: [null, null], round: 0, second: false, first: null, kicker: null, kicksTaken: [0, 0], exactSaves: [0, 0] });
  return s;
}

const takerOf = (s) => s.round % s.takers.length;
/** The winner of the toss in every normal round, the other side in every golden goal round. */
const starts = (s) => (s.round < s.config.kicks ? s.first : 1 - s.first);
const indexOfMax = (a) => a.indexOf(Math.max(...a));

export function legal(s) {
  if (s.phase === 'over') return [];
  if (s.phase === 'practice') return s.takers.flatMap((_, taker) => ALL.map((spot) => ({ taker, spot })));
  return ALL.slice();
}

export function defaultChoice(s) {
  if (s.phase === 'over') return null;
  if (s.phase === 'practice') { const t = Math.min(2, s.takers.length - 1); return { taker: t, spot: s.takers[t].indexOf(Math.min(...s.takers[t])) }; }
  return indexOfMax(s.takers[takerOf(s)]);
}

function play(s, choices, events, timeouts) {
  if (s.phase === 'practice') {
    s.secrets = clone(choices);
    s.phase = 'kick';
    s.first = s.config.first ?? toss(s.seed);
    s.kicker = s.first;
    // Says nothing about the picks, and nothing about a timeout: the default pick is public knowledge.
    events.push({ type: 'practice_done' }, { type: 'toss', first: s.first }, { type: 'next_kick', kicker: s.kicker, taker: 0, round: 0, sudden: false });
    return;
  }
  const c = s.config, k = s.kicker, g = 1 - k, taker = takerOf(s), spot = choices[k], dive = choices[g];
  const secret = s.secrets[k];
  const o = kickResult(s.takers[taker], s.reach, spot, dive, secret.taker === taker && secret.spot === spot);
  s.kicksTaken[k]++;
  if (o.reason === 'exact') s.exactSaves[g]++;
  if (!o.saved) s.score[k]++;
  const sudden = s.round >= c.kicks;
  const rec = { kicker: k, round: s.round, taker, spot, dive, saved: o.saved, reason: o.reason, sudden };
  s.history.push(rec);
  events.push({ type: 'kick', ...rec, rating: s.takers[taker][spot], reach: s.reach[dive], timeouts, score: s.score.slice() });
  if (!o.saved) events.push({ type: 'goal', seat: k, score: s.score.slice(), taker, spot, practised: o.reason === 'practised' });

  const [x, y] = s.score, winner = x > y ? 0 : 1, end = (w, how) => finish(s, events, w, how, reveal(s));
  if (!sudden) {
    const left = s.kicksTaken.map((n) => c.kicks - n);
    if (x > y + left[1] || y > x + left[0]) return end(winner, left[0] + left[1] ? 'early' : 'goals');
  } else if (s.second && x !== y) return end(winner, 'golden_goal');
  if (!s.second) { s.second = true; s.kicker = g; } else {
    s.round++;
    if (s.round >= c.kicks + c.suddenDeath) {
      const [a, b] = s.exactSaves;
      return end(a === b ? null : a > b ? 0 : 1, a === b ? 'draw' : 'saves');
    }
    s.second = false;
    s.kicker = starts(s);
    if (s.round === c.kicks) events.push({ type: 'extra_time', sudden: true, rounds: c.suddenDeath, first: s.kicker, score: s.score.slice() });
  }
  events.push({ type: 'next_kick', kicker: s.kicker, taker: takerOf(s), round: s.round, sudden: s.round >= c.kicks });
}

const reveal = (s) => ({ secrets: clone(s.secrets), exactSaves: s.exactSaves.slice() });
const game = { legal, defaultChoice };
export const resolve = (s, c0, c1, opts) => resolveWith(game, s, c0, c1, opts, play, reveal);
export const leave = (s, seat) => leaveWith(s, seat, reveal);

export function getPlayerView(s, seat) {
  const kicking = s.kicker === seat, practice = s.phase === 'practice';
  return {
    ...baseView(game, s, seat), ...(practice && { config: { ...s.config, first: null } }), role: practice ? 'practice' : kicking ? 'kick' : 'keep', first: s.first, kicker: s.kicker, // both null until the toss
    takers: clone(s.takers), reach: s.reach.slice(), taker: takerOf(s), round: s.round, sudden: s.round >= s.config.kicks,
    kicksLeft: s.kicksTaken.map((n) => Math.max(0, s.config.kicks - n)), exactSaves: s.exactSaves.slice(),
    mySecret: clone(s.secrets[seat]), rivalHasSecret: !practice,
    recent: practice ? [] : lastSix(s.history.filter((h) => (h.kicker === seat) === kicking).map((h) => (kicking ? h.dive : h.spot))),
  };
}

/** Dives that stop a shot at this spot. */
export const stoppedBy = (map, reach, spot, practised = false) => ALL.filter((d) => kickResult(map, reach, spot, d, practised).saved);

/**
 * practice: { choice, dives, normally }: dives that stop it with the practice, and without it.
 * kick: { choice, dives }: dives that stop this shot, own secret included.
 * keep: { choice, shots }: shots this dive stops, by the public map only.
 */
export function preview(view, choice) {
  if (view.role === 'practice') {
    const map = view.takers[choice.taker];
    return { choice, dives: stoppedBy(map, view.reach, choice.spot, true), normally: stoppedBy(map, view.reach, choice.spot) };
  }
  const map = view.takers[view.taker];
  if (view.role === 'keep') return { choice, shots: ALL.filter((b) => kickResult(map, view.reach, b, choice).saved) };
  const practised = !!view.mySecret && view.mySecret.taker === view.taker && view.mySecret.spot === choice;
  return { choice, rating: map[choice], practised, dives: stoppedBy(map, view.reach, choice, practised) };
}

export function caption(e, seat) {
  if (e.type === 'kick') {
    const why = {
      exact: 'Saved! The keeper picked the exact spot', far: 'The keeper was nowhere near it', practised: 'Practised!',
      reach: `Saved! Keeper's reach ${e.reach} beats rating ${e.rating}`, beats_reach: `In! Rating ${e.rating} holds off keeper's reach ${e.reach}`,
    }[e.reason];
    return `${SPOT_NAMES[e.spot]}, dive ${SPOT_NAMES[e.dive].toLowerCase()}. ${why}`;
  }
  if (e.type === 'practice_done') return 'Both sides have a practised spot';
  if (e.type === 'toss') return `${who(e.first, seat)} won the toss. ${who(e.first, seat)} shoot first`;
  if (e.type === 'next_kick') return `${who(e.kicker, seat)} kick. Taker ${e.taker + 1}`;
  if (e.type === 'extra_time') return `Golden goal. ${who(e.first, seat)} shot second, so now ${who(e.first, seat).toLowerCase()} shoot first`;
  return commonCaption(e, seat);
}
