// The match: five boards, results, last board, forfeits (GDD 3 and 6.1).
// State is plain JSON. No function here reads a clock: the time is always passed in, in milliseconds.
import { mergeConfig } from './config.js';
import { drawBoards, drawLastBoard } from './draw.js';
import { actOnBoard, hintMoves, newAttempt } from './attempt.js';

export function createMatch({ seed, now = 0, names = ['Player 1', 'Player 2'], firstMatch = false, config } = {}) {
  if (seed === undefined || seed === null) throw new Error('createMatch needs a seed');
  const settings = mergeConfig(config);
  return {
    version: 1,
    config: settings,
    seed: String(seed), // never leaves the server
    now,
    startedAt: now,
    names: [...names],
    connected: [true, true],
    bothGoneAt: null,
    boards: drawBoards(settings, seed, { firstMatch }),
    index: 0,
    phase: 'ready', // ready > solving > result > solving ... > end
    phaseStartedAt: now,
    phaseEndsAt: now + settings.readyMs,
    attempts: null,
    nextTapped: [false, false],
    idleRun: [0, 0],
    results: [],
    end: null,
  };
}

const isLast = (state) => state.index >= state.config.boards.length;
export const isLastBoard = isLast;
const slot = (state) => (isLast(state) ? state.config.last : state.config.boards[state.index]);
export const boardWeight = (state, index = state.index) => state.config.boards[index]?.weight ?? 1;
export const attemptRules = (state) => ({ config: state.config, hints: !isLast(state), endless: false });

/** Star totals after the five boards. The last board decides a level match and adds nothing. */
export function totals(state) {
  const sum = [0, 0];
  for (const r of state.results) if (!r.last) r.seats.forEach((s, seat) => { sum[seat] += s.points; });
  return sum;
}

/** The match at a later time. Runs every change that was due, each at its own moment. */
export function tick(state, now) {
  const next = structuredClone(state);
  advance(next, now);
  return next;
}

/**
 * One action by one player: { ok, error, state }.
 * A refused action changes nothing except that the time has passed, exactly as tick() would do.
 */
export function act(state, seat, action, now) {
  const next = tick(state, now);
  const error = perform(next, seat, action);
  return { ok: error === null, error, state: next };
}

function perform(state, seat, action) {
  if (seat !== 0 && seat !== 1) return 'bad_seat';
  if (!action || typeof action.type !== 'string') return 'bad_action';
  if (state.phase === 'end') return 'match_over';
  if (action.type === 'leave') {
    endMatch(state, 1 - seat, { key: 'left' }, state.now);
    return null;
  }
  // A swipe that arrives after its board has closed must not land on the next one.
  if (action.board !== undefined && action.board !== state.index + 1) return 'wrong_board';
  if (action.type === 'next') {
    if (state.phase !== 'result') return 'wrong_phase';
    state.nextTapped[seat] = true;
    if (state.nextTapped[0] && state.nextTapped[1]) afterResult(state, state.now);
    return null;
  }
  if (state.phase !== 'solving') return 'wrong_phase';
  const error = actOnBoard(state.attempts[seat], state.boards[state.index], attemptRules(state), action, state.now);
  if (error === null && state.attempts.every((a) => a.done)) closeBoard(state, state.now);
  return error;
}

/** The connection of a player dropped or came back. The clock keeps running. */
export function setConnected(state, seat, connected, now) {
  const next = tick(state, now);
  if (next.phase === 'end') return next;
  next.connected[seat] = Boolean(connected);
  const bothGone = !next.connected[0] && !next.connected[1];
  if (!bothGone) next.bothGoneAt = null;
  else next.bothGoneAt ??= next.now;
  return next;
}

function advance(state, now) {
  while (state.phase !== 'end') {
    const goneAt = state.bothGoneAt === null ? Infinity : state.bothGoneAt + state.config.bothGoneMs;
    const due = Math.min(state.phaseEndsAt, goneAt);
    if (due > now) break;
    state.now = due;
    if (state.phaseEndsAt > due) endMatch(state, null, { key: 'both_gone' }, due);
    else if (state.phase === 'ready') startBoard(state, due);
    else if (state.phase === 'solving') closeBoard(state, due);
    else afterResult(state, due);
  }
  state.now = Math.max(state.now, now);
}

function enter(state, phase, at, length) {
  state.phase = phase;
  state.phaseStartedAt = at;
  state.phaseEndsAt = at + length;
}

function startBoard(state, at) {
  const def = state.boards[state.index];
  state.attempts = [newAttempt(def), newAttempt(def)];
  enter(state, 'solving', at, slot(state).clockMs);
}

function closeBoard(state, at) {
  const def = state.boards[state.index];
  const weight = boardWeight(state);
  const seats = state.attempts.map((attempt, seat) => {
    attempt.done ??= { reason: 'clock', at };
    state.idleRun[seat] = attempt.inputs ? 0 : state.idleRun[seat] + 1;
    const stars = attempt.banked?.stars ?? 0;
    return {
      stars,
      points: stars * weight,
      moves: attempt.banked?.moves ?? null,
      solveMs: attempt.banked ? attempt.banked.at - state.phaseStartedAt : null, // the solution that counts
      firstSolveMs: attempt.firstSolvedAt === null ? null : attempt.firstSolvedAt - state.phaseStartedAt,
      mostCracked: attempt.mostCracked,
      hints: attempt.hints,
      hintMoves: hintMoves(attempt), // those inside the solution that counts
      undos: attempt.undos,
      restarts: attempt.restarts,
      finish: attempt.done.reason,
    };
  });
  state.results.push({
    number: state.index + 1, last: isLast(state), id: def.id, tier: def.tier, turn: def.turn, best: def.best, weight, seats,
  });

  const idle = state.idleRun.map((n) => n >= state.config.idleBoardsToForfeit);
  if (idle[0] && idle[1]) endMatch(state, null, { key: 'both_idle' }, at);
  else if (idle[0] || idle[1]) endMatch(state, idle[0] ? 1 : 0, { key: 'idle' }, at);
  else {
    state.nextTapped = [false, false];
    enter(state, 'result', at, state.config.resultMs);
  }
}

/** What follows the result on show: 'board', 'last' or 'end'. */
export function whatNext(state) {
  if (isLast(state)) return 'end';
  if (state.index + 1 < state.config.boards.length) return 'board';
  const [a, b] = totals(state);
  return a === b ? 'last' : 'end';
}

function afterResult(state, at) {
  const next = whatNext(state);
  if (next === 'end') {
    const { winner, reason } = decide(state);
    endMatch(state, winner, reason, at);
    return;
  }
  state.index++;
  if (next === 'board') {
    startBoard(state, at);
    return;
  }
  const used = state.boards.map((b) => b.id);
  state.boards.push(drawLastBoard(state.config, state.seed, totals(state)[0], used));
  state.attempts = null;
  enter(state, 'ready', at, state.config.lastReadyMs);
}

function endMatch(state, winner, reason, at) {
  state.phase = 'end';
  state.phaseStartedAt = at;
  state.phaseEndsAt = null;
  state.bothGoneAt = null;
  state.end = { winner, reason, at };
}

function decide(state) {
  const [a, b] = totals(state);
  if (a !== b) {
    const winner = a > b ? 0 : 1;
    return { winner, reason: { key: 'board', board: widestGap(state, winner) } };
  }
  const [x, y] = state.results.at(-1).seats;
  // Each line: why it decides, and by how much seat 0 is ahead.
  const checks = [
    [x.moves !== null && y.moves !== null ? 'last_moves' : 'last_solved', x.stars - y.stars],
    ['last_moves', x.moves !== null && y.moves !== null ? y.moves - x.moves : 0],
    ['last_stones', x.moves === null && y.moves === null ? x.mostCracked - y.mostCracked : 0],
    ['last_time', x.moves !== null && y.moves !== null ? y.solveMs - x.solveMs : 0],
  ];
  const decisive = checks.find(([, lead]) => lead !== 0);
  if (!decisive) return { winner: null, reason: { key: 'level' } };
  return { winner: decisive[1] > 0 ? 0 : 1, reason: { key: decisive[0] } };
}

/** The board where the winner gained most; the later one when equal. */
function widestGap(state, winner) {
  let widest = null;
  for (const r of state.results) {
    const gap = r.seats[winner].points - r.seats[1 - winner].points;
    if (!widest || gap >= widest.gap) widest = { number: r.number, gap };
  }
  return widest.number;
}

/** For the server and analytics, once the match is over. Not for players. */
export function matchReport(state) {
  if (!state.end) return null;
  return {
    winner: state.end.winner,
    reason: state.end.reason.key,
    totals: totals(state),
    durationMs: state.end.at - state.startedAt,
    boards: structuredClone(state.results),
  };
}
