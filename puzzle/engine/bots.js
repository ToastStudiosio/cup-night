// Easy and Hard (GDD 7). A bot gets a player view and nothing else, and searches the board it sees,
// a few moves deep. It imports neither the boards nor the match.
import { CONFIG } from './config.js';
import { createRandom } from './random.js';
import { afterSlide, beforeSlide, isSolved, isStanding, legalSlides, parseBoard, positionKey, startPosition, touching } from './rules.js';
import { solve } from './solver.js';

/**
 * What the bot does from this view on, with the time of each action (same clock as view.now).
 * Each entry belongs to one state of the board: { at, seq, action }. A plan stops at a hint, because
 * only the server knows what it will play, and at a solution: ask again with the new view.
 */
export function planActions(view, { level, seed, settings = CONFIG.bots }) {
  const skill = settings[level];
  if (!skill?.lookMs) throw new Error(`Unknown bot level: ${level}`);
  if (view.phase === 'result' && !view.result.youTapped) {
    return [{ at: Math.max(view.now, view.phaseStartedAt + settings.nextMs), seq: null, action: { type: 'next', board: view.match.board } }];
  }
  if (view.phase !== 'solving' || view.board.done) return [];
  const random = createRandom(`${seed}:${level}:${view.match.board}:${view.board.seq}`);
  return planBoard(view, skill, settings, random);
}

function planBoard(view, skill, settings, random) {
  const { best } = view.board;
  const board = parseBoard(view.board.rows);
  const start = startPosition(board);
  const eyes = createEyes(board, skill, settings);
  const plan = [];
  const spread = (ms, share) => ms * (1 - share + 2 * share * random());

  let at = Math.max(view.now, view.board.hint.playingUntil);
  let { seq } = view.board;
  const banked = view.board.banked?.moves ?? null;
  let position = start;
  let history = [];
  let visited = new Set([eyes.key(start)]);
  const step = (move) => {
    position = afterSlide(position, move);
    history.push(move);
    visited.add(eyes.key(position));
  };
  for (const { piece, dir } of view.board.history) {
    step(legalSlides(board, position).find((m) => m.piece === piece && m.dir === dir));
  }

  /** Adds an action after a pause; false when the clock would run out first. */
  const add = (wait, action) => {
    at += Math.round(wait);
    if (at >= view.phaseEndsAt) return false;
    plan.push({ at, seq, action: { ...action, board: view.match.board } });
    seq++;
    return true;
  };

  if (seq === 0) at += Math.round(spread(skill.lookMs, settings.lookSpread));
  const hintTime = view.phaseStartedAt + (view.phaseEndsAt - view.phaseStartedAt) * settings.hintAfter;

  for (;;) {
    const options = isSolved(position) ? [] : legalSlides(board, position);
    const limit = banked === null ? best + settings.extraMoves : banked - 1;
    if (!options.length || history.length >= limit) {
      if (banked !== null && random() < settings.takeChance) {
        add(settings.restartMs, { type: 'take' });
        return plan;
      }
      if (!history.length || !add(settings.restartMs, { type: 'restart' })) return plan;
      position = start;
      history = [];
      visited = new Set([eyes.key(start)]);
      continue;
    }

    if (view.board.hint.available && banked === null && at > hintTime && random() < settings.hintChance) {
      add(settings.undoMs, { type: 'hint' });
      return plan;
    }

    const { move, sure } = eyes.choose(position, options, visited, random);
    const before = eyes.worth(position);
    if (!add(spread(skill.moveMs, settings.moveSpread), { type: 'move', piece: move.piece, dir: move.dir })) return plan;
    step(move);

    if (isSolved(position)) return plan; // the next view says what it earned
    if (!sure && !move.cracks.length && eyes.worth(position) <= before && random() < settings.undoChance) {
      if (!add(settings.undoMs, { type: 'undo' })) return plan;
      position = beforeSlide(position, history.pop());
    }
  }
}

/** What this player notices on a board. */
function createEyes(board, skill, settings) {
  const lost = new Map();
  const key = (position) => positionKey(board, position);

  const worth = (position) => {
    let lit = 0;
    board.stones.forEach((_, i) => { if (isStanding(position, i)) lit += touching(board, position, i).length; });
    return lit;
  };

  // Searches on from a position until it meets the finish, a position known to be fine, or a limit.
  const isLost = (position) => {
    const nodes = [{ position, key: key(position), parent: null }];
    const seen = new Set([nodes[0].key]);
    const settle = (node, value) => { for (let n = node; n; n = n.parent) lost.set(n.key, value); };
    if (lost.has(nodes[0].key)) return lost.get(nodes[0].key);
    for (const node of nodes) {
      for (const move of legalSlides(board, node.position)) {
        const next = afterSlide(node.position, move);
        const k = key(next);
        if (isSolved(next) || lost.get(k) === false) { settle(node, false); return false; }
        if (seen.has(k) || lost.get(k)) continue;
        if (nodes.length >= settings.lostSearchLimit) return false; // cannot tell
        seen.add(k);
        nodes.push({ position: next, key: k, parent: node });
      }
    }
    for (const k of seen) lost.set(k, true);
    return true;
  };

  const choose = (position, options, visited, random) => {
    const finish = solve(board, position, { maxMoves: skill.sight }).moves;
    if (finish) return { move: finish[0], sure: true };
    const now = worth(position);
    const weights = options.map((move) => {
      const next = afterSlide(position, move);
      let appeal = (move.cracks.length ? 1.2 : 0) + (worth(next) - now) * 0.5;
      if (visited.has(key(next))) appeal -= 1.5;
      if (skill.avoidsLost && isLost(next)) appeal -= 2;
      return Math.exp(appeal / skill.temperature);
    });
    let left = random() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < options.length - 1 && (left -= weights[i]) > 0) i++;
    return { move: options[i], sure: false };
  };

  return { key, worth, choose };
}

/**
 * Keeps a plan and hands out the next action: next(view) gives { at, action } or null.
 * Send the action when the clock reaches `at`, then ask again with the new view.
 */
export function createBot({ level, seed, settings = CONFIG.bots }) {
  let plan = [];
  let planFor = null;
  return {
    level,
    next(view) {
      const stage = `${view.phase}:${view.match.board}`;
      const seq = view.phase === 'solving' ? view.board.seq : null;
      const find = () => plan.find((step) => step.seq === seq);
      if (stage !== planFor || (!find() && !view.board?.done)) {
        plan = planActions(view, { level, seed, settings });
        planFor = stage;
      }
      if (view.board?.done || view.result?.youTapped) return null;
      const step = find();
      return step ? { at: step.at, action: step.action } : null;
    },
  };
}
