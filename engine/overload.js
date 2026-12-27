// Overload (GDD section 5). Pure rules.
import { baseState, baseView, resolveWith, leaveWith, finish, lastSix, commonCaption, who } from './shared.js';

export const id = 'overload';
/** A shape is [front left, front centre, front right, back left, back centre, back right]. */
export const PLACES = ['front left', 'front centre', 'front right', 'back left', 'back centre', 'back right'];
export const LANES = ['Left', 'Centre', 'Right'];
/** Places one step away from each place. */
export const STEPS = [[1, 3], [0, 2, 4], [1, 5], [0, 4], [3, 5, 1], [4, 2]];
const LANE = [0, 1, 2];

export const config = {
  attacks: 3, turns: 3, extraRounds: 5, maxTimeouts: 3, maxTimeoutsTotal: 5,
  clock: { turn: 15 },
  goalAt: 2, openAt: 1,
  shapes: [[1, 0, 1, 1, 1, 1], [1, 1, 0, 1, 1, 1], [0, 1, 1, 1, 1, 1]],
};

export const moveKey = (from, to) => `${from}>${to}`;
export const parseMove = (m) => (m === 'stay' ? null : m.split('>').map(Number));

/** 'stay' first, then every single step a shape allows. */
export function movesFor(shape) {
  const out = ['stay'];
  STEPS.forEach((tos, from) => { if (shape[from] > 0) for (const to of tos) out.push(moveKey(from, to)); });
  return out;
}
export function applyMove(shape, m) {
  const n = shape.slice(), mv = parseMove(m);
  if (mv) { n[mv[0]]--; n[mv[1]]++; }
  return n;
}
/** Attacker's front minus defender's back, per lane. */
export const gapsOf = (att, def) => LANE.map((l) => att[l] - def[3 + l]);

/** Lanes that score, from the gaps before and after the turn (E4). */
export function scoringLanes(before, after, c) {
  return LANE.filter((l) => after[l] >= c.goalAt || (after[l] >= c.openAt && before[l] >= c.openAt));
}
export const openLanes = (gaps, c) => LANE.filter((l) => gaps[l] >= c.openAt);

export function create({ seed = 1, config: over } = {}) {
  const s = baseState(id, seed, config, over, 'turn');
  Object.assign(s, { kick: s.seed % s.config.shapes.length, attack: 0, extra: 0, ball: 0, turnsLeft: s.config.turns, lanesMade: [0, 0] });
  resetShapes(s);
  return s;
}
function resetShapes(s) { const k = s.config.shapes[s.kick % s.config.shapes.length]; s.shapes = [k.slice(), k.slice()]; }

export const legal = (s, seat) => (s.phase === 'over' ? [] : movesFor(s.shapes[seat]));
export const defaultChoice = (s) => (s.phase === 'over' ? null : 'stay');

function play(s, moves, events, timeouts) {
  const c = s.config, a = s.ball, d = 1 - a;
  const before = gapsOf(s.shapes[a], s.shapes[d]);
  s.shapes = s.shapes.map((x, i) => applyMove(x, moves[i]));
  const after = gapsOf(s.shapes[a], s.shapes[d]), lanes = scoringLanes(before, after, c), goal = lanes.length > 0;
  const open = goal ? [] : openLanes(after, c);
  s.lanesMade[a] += open.length;
  const reason = !goal ? (open.length ? 'opened' : 'closed') : after[lanes[0]] >= c.goalAt ? 'two_extra' : 'still_open';
  s.history.push({ ball: a, moves: moves.slice(), goal, attack: s.attack, extra: s.extra });
  events.push({
    type: 'turn', ball: a, moves: moves.slice(), timeouts, before, gaps: after, openBefore: openLanes(before, c), open, result: goal ? 'goal' : 'play_on', reason,
    lanes, shapes: s.shapes.map((x) => x.slice()), turnsLeft: goal ? 0 : s.turnsLeft - 1,
  });
  if (goal) { s.score[a]++; events.push({ type: 'goal', seat: a, score: s.score.slice(), lane: lanes[0], reason }); }
  if (!goal && --s.turnsLeft > 0) return;
  events.push({ type: 'attack_end', seat: a, result: goal ? 'goal' : 'no_goal', score: s.score.slice() });
  nextAttack(s, events, goal);
}

function nextAttack(s, events, goal) {
  const c = s.config, n = c.attacks, [x, y] = s.score;
  s.attack++;
  s.turnsLeft = c.turns;
  const start = (seat, reset) => {
    s.ball = seat;
    if (reset) resetShapes(s);
    events.push({ type: 'attack_start', seat, reset, shapes: s.shapes.map((z) => z.slice()), open: openLanes(gapsOf(s.shapes[seat], s.shapes[1 - seat]), c), attack: s.attack, extra: s.extra });
  };
  if (!s.extra) {
    if (goal) s.kick++;
    if (s.attack < 2 * n) {
      const half = s.attack === n;
      if (half) { s.kick++; events.push({ type: 'half', score: s.score.slice() }); }
      return start((s.attack + (s.attack >= n && n % 2 === 0 ? 1 : 0)) % 2, goal || half);
    }
    if (x !== y) return finish(s, events, x > y ? 0 : 1, 'goals');
  } else {
    // Both attacks of a round start from the same shape, so a goal does not move it on here.
    if ((s.attack - 2 * n) % 2) return start(1 - s.ball, true);
    if (x !== y) return finish(s, events, x > y ? 0 : 1, 'extra_time');
  }
  if (s.extra < c.extraRounds) {
    s.extra++;
    s.kick++;
    const first = (s.extra - 1) % 2;
    events.push({ type: 'extra_time', round: s.extra, rounds: c.extraRounds, first, score: s.score.slice() });
    return start(first, true);
  }
  const [p, q] = s.lanesMade;
  finish(s, events, p === q ? null : p > q ? 0 : 1, p === q ? 'draw' : 'open_lanes', { lanesMade: [p, q] });
}

const game = { legal, defaultChoice };
export const resolve = (s, c0, c1, opts) => resolveWith(game, s, c0, c1, opts, play);
export const leave = (s, seat) => leaveWith(s, seat);

export function getPlayerView(s, seat) {
  const c = s.config, n = c.attacks, left = [0, 0], a = s.ball, gaps = gapsOf(s.shapes[a], s.shapes[1 - a]);
  if (!s.extra) for (let i = s.attack; i < 2 * n; i++) left[(i + (i >= n && n % 2 === 0 ? 1 : 0)) % 2]++;
  return {
    ...baseView(game, s, seat), role: a === seat ? 'attack' : 'defend', ball: a, turnsLeft: s.turnsLeft,
    shapes: s.shapes.map((x) => x.slice()), gaps, open: openLanes(gaps, c),
    wouldOpen: openLanes(gapsOf(s.shapes[1 - a], s.shapes[a]), c),
    // Everyone lines up again when the ball next changes sides: half time, after the last attack, extra time.
    nextReset: s.extra > 0 || (s.attack + 1) % n === 0,
    attack: s.attack, attacksLeft: left, extra: s.extra, lanesMade: s.lanesMade.slice(),
    recent: lastSix(s.history.filter((h) => (h.ball === seat) === (a === seat)).map((h) => h.moves[1 - seat])),
  };
}

/** Places a player standing at `from` can step to. */
export const placesFrom = (view, from) => (view.shapes[view.seat][from] > 0 ? STEPS[from].slice() : []);

/**
 * The gaps after this move if the rival stays still. Gaps are always for the side with the ball.
 * goalSure: I have the ball and every answer the rival has still ends in a goal.
 */
export function preview(view, move) {
  const c = view.config, mine = applyMove(view.shapes[view.seat], move), theirs = view.shapes[view.rival];
  const gaps = view.ball === view.seat ? gapsOf(mine, theirs) : gapsOf(theirs, mine);
  const goalLanes = scoringLanes(view.gaps, gaps, c);
  const goalSure = view.ball === view.seat && goalLanes.length > 0
    && movesFor(theirs).every((m) => scoringLanes(view.gaps, gapsOf(mine, applyMove(theirs, m)), c).length > 0);
  return { choice: move, note: 'If they stay still', shape: mine, gaps, goalLanes, goalSure, open: goalLanes.length ? [] : openLanes(gaps, c) };
}

export function caption(e, seat) {
  if (e.type === 'turn') {
    if (e.result === 'goal') return e.reason === 'two_extra' ? `Two extra attackers on the ${LANES[e.lanes[0]].toLowerCase()}` : `The ${LANES[e.lanes[0]].toLowerCase()} lane stayed open`;
    return e.open.length ? `Open: ${e.open.map((l) => LANES[l]).join(' and ')}` : 'No lane open';
  }
  if (e.type === 'attack_start') return `${e.seat === seat ? 'You have' : 'They have'} the ball${e.open.length ? `. Already open: ${e.open.map((l) => LANES[l]).join(' and ')}` : ''}`;
  if (e.type === 'attack_end') return e.result === 'goal' ? '' : `${who(e.seat, seat)} run out of turns`;
  if (e.type === 'extra_time') return `Extra time, round ${e.round} of ${e.rounds}. One attack each`;
  return commonCaption(e, seat);
}
