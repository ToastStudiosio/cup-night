// Boards without a rival or a clock: Solo (DECISIONS.md, 2) and the lesson (GDD 5).
// Same shape as a match: create, act, view. The time passed in is only stored for animations.
import { BOARDS, LESSON_BOARDS } from './boards.js';
import { mergeConfig } from './config.js';
import { actOnBoard, newAttempt } from './attempt.js';
import { prepareBoard, TURNS } from './draw.js';
import { createRandom, shuffle } from './random.js';
import { parseBoard } from './rules.js';
import { solve } from './solver.js';
import { answerSlides, ownBoard } from './view.js';

/** Goes up through the tiers one board at a time, then round again until every board was used. */
export function createSolo({ seed, tiers = null, includeDull = false, config } = {}) {
  if (seed === undefined || seed === null) throw new Error('createSolo needs a seed');
  const random = createRandom(`${seed}:solo`);
  const pools = new Map();
  for (const b of shuffle(BOARDS, random)) {
    if ((tiers && !tiers.includes(b.tier)) || (b.dull && !includeDull)) continue;
    if (!pools.has(b.tier)) pools.set(b.tier, []);
    pools.get(b.tier).push(b.id);
  }
  const order = [];
  const ladder = [...pools.keys()].sort((a, b) => a - b);
  if (!ladder.length) throw new Error('No boards in these tiers');
  for (let i = 0; ladder.some((t) => pools.get(t).length > i); i++) {
    for (const t of ladder) if (pools.get(t)[i]) order.push({ id: pools.get(t)[i], turn: Math.floor(random() * TURNS) });
  }
  const state = { version: 1, kind: 'solo', config: mergeConfig(config), order, index: 0, solved: {} };
  openSolo(state, 0);
  return state;
}

function openSolo(state, index) {
  const { id, turn } = state.order[index];
  state.index = index;
  state.def = prepareBoard(BOARDS.find((b) => b.id === id), turn);
  state.attempt = newAttempt(state.def);
  state.showAnswer = false;
}

/** Board actions as in a match, plus next, previous, open (a number) and answer (once solved). There is no take. */
export function actSolo(state, action, now = 0) {
  const next = structuredClone(state);
  const error = performSolo(next, action, now);
  return { ok: error === null, error, state: error === null ? next : state };
}

function performSolo(state, action, now) {
  switch (action?.type) {
    case 'next': openSolo(state, (state.index + 1) % state.order.length); return null;
    case 'previous': openSolo(state, (state.index + state.order.length - 1) % state.order.length); return null;
    case 'open':
      if (!Number.isInteger(action.number) || !state.order[action.number - 1]) return 'no_such_board';
      openSolo(state, action.number - 1);
      return null;
    case 'answer':
      if (!state.attempt.banked) return 'not_solved';
      state.showAnswer = true;
      return null;
    default: {
      const error = actOnBoard(state.attempt, state.def, { config: state.config, hints: true, endless: true }, action ?? {}, now);
      if (error === null && state.attempt.banked) state.solved[state.def.id] = Math.max(state.solved[state.def.id] ?? 0, state.attempt.banked.stars);
      return error;
    }
  }
}

export function getSoloView(state) {
  return {
    version: state.version,
    kind: 'solo',
    number: state.index + 1,
    of: state.order.length,
    id: state.def.id, // so a board can be named in feedback
    tier: state.def.tier,
    boards: state.order.map(({ id }, i) => ({
      number: i + 1,
      tier: BOARDS.find((b) => b.id === id).tier,
      stars: state.solved[id] ?? null, // null = not solved yet
    })),
    solvedBoards: Object.keys(state.solved).length,
    slideMs: state.config.slideMs,
    hintMs: state.config.hint.playMs,
    board: ownBoard(state.def, state.attempt, { config: state.config, hints: true, endless: true }),
    canSeeAnswer: Boolean(state.attempt.banked),
    answer: state.showAnswer ? answerSlides(state.def) : null,
  };
}

export function createLesson({ config } = {}) {
  const state = { version: 1, kind: 'lesson', config: mergeConfig(config), index: 0, over: false };
  openLesson(state, 0);
  return state;
}

function openLesson(state, index) {
  state.index = index;
  state.def = prepareBoard(LESSON_BOARDS[index]);
  state.attempt = newAttempt(state.def);
}

/** move, undo, restart, next (once solved) and skip. */
export function actLesson(state, action, now = 0) {
  const next = structuredClone(state);
  const error = performLesson(next, action, now);
  return { ok: error === null, error, state: error === null ? next : state };
}

function performLesson(state, action, now) {
  if (state.over) return 'finished';
  switch (action?.type) {
    case 'skip': state.over = true; return null;
    case 'next':
      if (!state.attempt.banked) return 'not_solved';
      if (state.index + 1 === LESSON_BOARDS.length) state.over = true;
      else openLesson(state, state.index + 1);
      return null;
    default:
      return actOnBoard(state.attempt, state.def, { config: state.config, hints: false, endless: true }, action ?? {}, now);
  }
}

export function getLessonView(state) {
  const { attempt, def } = state;
  return {
    version: state.version,
    kind: 'lesson',
    number: state.index + 1,
    of: LESSON_BOARDS.length,
    id: def.id,
    over: state.over,
    slideMs: state.config.slideMs,
    board: ownBoard(def, attempt, { config: state.config, hints: false, endless: true }),
    help: state.over ? null : lessonHelp(state),
  };
}

/** A shows one swipe with a ghost finger. The others pulse the piece that helps, or Undo when nothing can. */
function lessonHelp({ index, def, attempt, config }) {
  const { moves } = solve(parseBoard(def.rows), attempt.position);
  if (moves && !moves.length) return null;
  if (!moves) return { kind: 'pulse_undo', afterMs: config.lesson.pulseAfterMs };
  const { piece, dir } = moves[0];
  if (index === 0) return { kind: 'ghost', piece, dir, afterMs: 0 };
  return { kind: 'pulse', piece, afterMs: config.lesson.pulseAfterMs };
}
