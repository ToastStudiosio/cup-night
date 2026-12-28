// The only thing a screen or a bot ever receives. Built field by field: nothing is copied out of the
// state whole, so new state stays hidden until someone adds it here.
import { hintBlock, hintPrice, starCap, starsFor } from './attempt.js';
import { attemptRules, boardWeight, isLastBoard, totals, whatNext } from './match.js';
import { afterSlide, DIRS, isSolved, isStanding, occupancy, parseBoard, slide, startPosition, touching } from './rules.js';

export function getPlayerView(state, seat) {
  if (seat !== 0 && seat !== 1) throw new Error('getPlayerView needs seat 0 or 1');
  const { config } = state;
  const rival = 1 - seat;
  const points = totals(state);
  const def = state.boards[state.index];
  const solving = state.phase === 'solving';
  const mine = solving ? state.attempts[seat] : null;
  const theirs = solving ? state.attempts[rival] : null;

  return {
    version: state.version,
    phase: state.phase,
    now: state.now,
    phaseStartedAt: state.phaseStartedAt,
    phaseEndsAt: state.phaseEndsAt,
    urgentAt: solving ? Math.max(state.phaseStartedAt, state.phaseEndsAt - config.urgentMs) : null,
    slideMs: config.slideMs,
    hintMs: config.hint.playMs,
    match: {
      board: state.index + 1,
      boards: config.boards.length,
      last: isLastBoard(state),
      weight: boardWeight(state),
    },
    you: {
      name: state.names[seat],
      stars: points[seat],
      stillThere: Boolean(mine && !mine.inputs && state.idleRun[seat] >= config.idleBoardsToForfeit - 1),
    },
    rival: {
      name: state.names[rival],
      stars: points[rival],
      connected: state.connected[rival],
      line: theirs && rivalLine(theirs, config),
    },
    board: mine && ownBoard(def, mine, attemptRules(state)),
    // Only for someone who is finished: the rival's board, live.
    watch: mine?.done && !theirs.done ? watchedBoard(def, theirs, config) : null,
    rows: state.results.map((r) => resultRow(r, seat)),
    result: state.phase === 'result' ? boardResult(state, seat) : null,
    end: state.end && matchEnd(state, seat, points),
  };
}

function rivalLine(attempt, config) {
  const { banked, done, hints } = attempt;
  const key = done ? 'finished' : banked ? 'solved' : hints ? 'hint' : 'thinking';
  return { key, moves: banked?.moves ?? null, stars: banked?.stars ?? null, hints, tryFor: key === 'solved' ? starCap(config, hints) : null };
}

/** How many moves each number of stars allows; null = any number. */
const starGroups = (stars, best) => [
  { stars: stars.best, upTo: best },
  { stars: stars.near, upTo: best + stars.nearWithin },
  { stars: stars.solved, upTo: null },
];

/** Everything drawn from one position. */
function drawing(def, attempt, config) {
  const board = parseBoard(def.rows);
  const { position } = attempt;
  const count = attempt.moves.length;
  const solved = isSolved(position);
  // With stones left at least one more move is needed (DECISIONS.md, 7).
  const possible = starsFor(config, def.best, solved ? count : count + 1, attempt.hints);
  const cap = starCap(config, attempt.hints);
  return {
    size: board.size,
    blocks: [...board.blocks],
    stones: board.stones.map(({ at, dots }, i) => {
      const litBy = isStanding(position, i) ? touching(board, position, i) : [];
      return { id: i, at, dots, lit: Math.min(dots, litBy.length), litBy, cracked: !isStanding(position, i) };
    }),
    pieces: position.pieces.map((at, id) => ({ id, at })),
    best: def.best,
    moves: count,
    solved,
    stars: {
      possible, // the most this try can still earn
      max: cap, // after hints
      slots: Array.from({ length: config.stars.best }, (_, i) => (i >= cap ? 'crossed' : i >= possible ? 'dim' : 'lit')),
      groups: starGroups(config.stars, def.best).map(({ stars, upTo }) => ({
        stars,
        upTo,
        state: stars > cap ? 'hint' : stars > possible ? 'passed' : 'open',
      })),
    },
    seq: attempt.seq,
    last: attempt.last && copyLast(attempt.last),
  };
}

export function ownBoard(def, attempt, rules) {
  const { config } = rules;
  const board = parseBoard(def.rows);
  const view = drawing(def, attempt, config);
  const playable = !attempt.done && !view.solved;
  const grid = occupancy(board, attempt.position);
  for (const piece of view.pieces) {
    piece.stops = playable ? DIRS.map((dir) => slide(board, attempt.position, piece.id, dir, grid)).filter(Boolean).map(copySlide) : [];
  }
  const { banked, done } = attempt;
  const blocked = done ? 'finished' : hintBlock(attempt, rules);
  return {
    ...view,
    rows: [...def.rows], // the board at its start
    history: attempt.moves.map(({ piece, dir }) => ({ piece, dir })),
    canMove: playable,
    canUndo: !done && view.moves > 0,
    canRestart: !done && view.moves > 0,
    banked: banked && { moves: banked.moves, stars: banked.stars },
    // S5: after a solution that is not the most you can get
    choice: banked && !done && !rules.endless ? { tryFor: view.stars.max, take: banked.stars } : null,
    done: done && { reason: done.reason },
    hint: {
      available: !blocked,
      why: blocked,
      price: hintPrice(config, attempt),
      used: attempt.hints,
      playingUntil: attempt.hintUntil,
    },
  };
}

function watchedBoard(def, attempt, config) {
  return { ...drawing(def, attempt, config), banked: attempt.banked && { moves: attempt.banked.moves, stars: attempt.banked.stars } };
}

const copySlide = ({ piece, dir, from, to, path, cracks }) => ({ piece, dir, from, to, path: [...path], cracks: [...cracks] });

const copyLast = ({ seq, type, at, undone, slide: move }) => ({
  seq, type, at, undone: undone.map(copySlide), slide: move && copySlide(move),
});

/** The stored answer as slides that can be played from the start. */
export function answerSlides(def) {
  const board = parseBoard(def.rows);
  let position = startPosition(board);
  return def.answer.map(({ from, dir }) => {
    const move = slide(board, position, position.pieces.indexOf(from), dir);
    position = afterSlide(position, move);
    return move;
  });
}

function resultRow(r, seat) {
  const side = ({ stars, points, moves, hints, hintMoves, finish }) => ({ stars, points, moves, hints, hintMoves, finish });
  return { board: r.number, last: r.last, best: r.best, weight: r.weight, you: side(r.seats[seat]), rival: side(r.seats[1 - seat]) };
}

function boardResult(state, seat) {
  const def = state.boards[state.index];
  const next = whatNext(state);
  return {
    ...resultRow(state.results.at(-1), seat),
    rows: [...def.rows],
    answer: answerSlides(def),
    closed: ownBoard(def, state.attempts[seat], attemptRules(state)), // my board as it closed, for its last move
    rivalTry: countingTry(state.attempts[1 - seat]),
    next: { kind: next, weight: next === 'board' ? boardWeight(state, state.index + 1) : 1 },
    youTapped: state.nextTapped[seat],
    rivalTapped: state.nextTapped[1 - seat],
  };
}

/** The solution that counted, or else the last try; null when there was no move. */
function countingTry({ banked, moves, lastTry }) {
  const slides = banked?.slides ?? (moves.length ? moves : lastTry);
  return slides.length ? slides.map(copySlide) : null;
}

function matchEnd(state, seat, points) {
  const { winner, reason } = state.end;
  const row = reason.board && resultRow(state.results[reason.board - 1], seat);
  const lastPlayed = state.results.at(-1);
  return {
    outcome: winner === null ? 'draw' : winner === seat ? 'win' : 'lose',
    you: points[seat],
    rival: points[1 - seat],
    reason: {
      key: reason.key,
      board: row ? { number: row.board, you: row.you.points, rival: row.rival.points } : null,
      last: lastPlayed?.last ? lastFacts(lastPlayed, seat) : null,
    },
  };
}

function lastFacts(r, seat) {
  const side = ({ moves, solveMs, mostCracked }) => ({ moves, solveMs, cracked: mostCracked });
  return { you: side(r.seats[seat]), rival: side(r.seats[1 - seat]) };
}
