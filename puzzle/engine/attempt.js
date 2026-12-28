// One player on one board: moves, undo, restart, hints and stars. Shared by matches, Solo and the lesson.
// An attempt is plain data. The functions below change it in place and return an error code or null;
// on an error nothing has changed.
import {
  afterSlide, beforeSlide, isSolved, parseBoard, slide, startPosition,
} from './rules.js';
import { solve } from './solver.js';

/** How many moves of the solution that counts were made by a hint. */
export const hintMoves = (attempt) => attempt.banked?.slides.filter((m) => m.hint).length ?? 0;

export function newAttempt(def) {
  return {
    position: startPosition(parseBoard(def.rows)),
    moves: [], // slides since the last restart; the undo list
    lastTry: [], // slides of the try before this one
    banked: null, // best finished solution { moves, stars, at, slides }
    done: null, // { reason: 'best' | 'taken' | 'clock', at }
    hints: 0,
    hintUntil: 0,
    undos: 0,
    restarts: 0,
    mostCracked: 0, // most stones down at one time
    firstSolvedAt: null,
    inputs: 0,
    seq: 0, // goes up with every change to the board
    last: null, // what the screen animates
  };
}

/** Most stars these hints still allow. */
export function starCap(config, hints) {
  const { stars, hint } = config;
  return hints === 0 ? stars.best : Math.max(hint.floor, stars.best - hints * hint.costStars);
}

/** Stars for finishing in this many moves. */
export function starsFor(config, best, moves, hints) {
  const { stars } = config;
  const earned = moves <= best ? stars.best : moves <= best + stars.nearWithin ? stars.near : stars.solved;
  return Math.min(earned, starCap(config, hints));
}

/** Why a hint cannot be had now, or null. */
export function hintBlock(attempt, rules) {
  if (!rules.hints) return 'hints_off';
  if (attempt.banked) return 'hint_after_solution';
  return null;
}

/** Stars the next hint takes off the most you can get. */
export function hintPrice(config, attempt) {
  return starCap(config, attempt.hints) - starCap(config, attempt.hints + 1);
}

/**
 * rules: { config, hints: boolean, endless: boolean }. An endless attempt never counts as done.
 */
export function actOnBoard(attempt, def, rules, action, now) {
  if (attempt.done) return 'finished';
  if (!Object.hasOwn(ACTIONS, action.type)) return 'unknown_action';
  const error = ACTIONS[action.type](attempt, def, rules, action, now);
  if (error === null) attempt.inputs++;
  return error;
}

const ACTIONS = {
  move(attempt, def, rules, { piece, dir }, now) {
    if (isSolved(attempt.position)) return 'solved';
    if (!Number.isInteger(piece)) return 'illegal_move';
    const move = slide(parseBoard(def.rows), attempt.position, piece, dir);
    if (!move) return 'illegal_move';
    play(attempt, move);
    show(attempt, 'move', now, { slide: move });
    bankIfSolved(attempt, def, rules, now);
    return null;
  },

  undo(attempt, def, rules, action, now) {
    if (!attempt.moves.length) return null;
    if (attempt.moves.length === 1) attempt.lastTry = [...attempt.moves];
    const undone = takeBack(attempt, 1);
    attempt.undos++;
    show(attempt, 'undo', now, { undone });
    return null;
  },

  restart(attempt, def, rules, action, now) {
    if (!attempt.moves.length) return null;
    attempt.lastTry = attempt.moves;
    attempt.moves = [];
    attempt.position = startPosition(parseBoard(def.rows));
    attempt.restarts++;
    show(attempt, 'restart', now);
    return null;
  },

  hint(attempt, def, rules, action, now) {
    const blocked = hintBlock(attempt, rules);
    if (blocked) return blocked;
    if (now < attempt.hintUntil) return 'hint_playing';
    const { back, move } = findHint(def, attempt);
    const undone = takeBack(attempt, back);
    attempt.hints++;
    attempt.hintUntil = now + rules.config.hint.playMs;
    play(attempt, { ...move, hint: true });
    show(attempt, 'hint', now, { undone, slide: move });
    bankIfSolved(attempt, def, rules, now);
    return null;
  },

  take(attempt, def, rules, action, now) {
    if (rules.endless) return 'unknown_action';
    if (!attempt.banked) return 'not_solved';
    attempt.done = { reason: 'taken', at: now };
    return null;
  },

  // The player touched the board without moving: shows they are there.
  here: () => null,
};

function play(attempt, move) {
  attempt.position = afterSlide(attempt.position, move);
  attempt.moves.push(move);
  attempt.mostCracked = Math.max(attempt.mostCracked, attempt.moves.reduce((n, m) => n + m.cracks.length, 0));
}

function takeBack(attempt, count) {
  const undone = [];
  for (let i = 0; i < count; i++) {
    const move = attempt.moves.pop();
    attempt.position = beforeSlide(attempt.position, move);
    undone.push(move);
  }
  return undone;
}

function show(attempt, type, at, { slide: move = null, undone = [] } = {}) {
  attempt.seq++;
  attempt.last = { seq: attempt.seq, type, at, undone, slide: move };
}

function bankIfSolved(attempt, def, { config, endless }, now) {
  if (!isSolved(attempt.position)) return;
  const moves = attempt.moves.length;
  attempt.firstSolvedAt ??= now;
  if (!attempt.banked || moves < attempt.banked.moves) {
    attempt.banked = { moves, stars: starsFor(config, def.best, moves, attempt.hints), at: now, slides: [...attempt.moves] };
  }
  if (!endless && attempt.banked.stars >= starCap(config, attempt.hints)) {
    attempt.done = { reason: 'best', at: now };
  }
}

/** The next right move, and how many moves to take back first when the position is lost. */
export function findHint(def, attempt) {
  const board = parseBoard(def.rows);
  const answer = solve(board, attempt.position);
  if (answer.moves) return { back: 0, move: answer.moves[0] };

  // Once lost, always lost, so the last good position can be found by halving.
  const trail = [startPosition(board)];
  for (const move of attempt.moves) trail.push(afterSlide(trail.at(-1), move));
  let good = 0;
  let lost = trail.length - 1;
  let moves = null;
  while (lost - good > 1 || !moves) {
    const middle = lost - good > 1 ? (good + lost) >> 1 : good;
    const found = solve(board, trail[middle]).moves;
    if (found) { good = middle; moves = found; } else lost = middle;
  }
  return { back: trail.length - 1 - good, move: moves[0] };
}
