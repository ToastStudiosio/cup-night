// Choosing boards for a match (GDD 4.5) and turning or mirroring them.
import { BOARDS } from './boards.js';
import { DIRS } from './rules.js';
import { createRandom, pick } from './random.js';

export const TURNS = 8; // 0-3: quarter turns; 4-7: mirrored, then turned

/** Where a square ends up. */
export function turnSquare(at, turn, size) {
  let x = at % size;
  let y = Math.floor(at / size);
  if (turn >= 4) x = size - 1 - x;
  for (let i = 0; i < turn % 4; i++) [x, y] = [size - 1 - y, x];
  return y * size + x;
}

/** The board as played: rows, best number and the stored answer, all turned the same way. */
export function prepareBoard(source, turn = 0) {
  const size = source.rows.length;
  const cells = Array(size * size);
  [...source.rows.join('')].forEach((c, at) => { cells[turnSquare(at, turn, size)] = c; });
  const rows = Array.from({ length: size }, (_, y) => cells.slice(y * size, (y + 1) * size).join(''));
  const answer = source.answer.map((text) => {
    const [from, to] = text.split('-').map((s) => turnSquare(readSquare(s, size), turn, size));
    return { from, dir: direction(from, to, size) };
  });
  return { id: source.id, tier: source.tier, turn, rows, best: source.best, answer };
}

/** 'a1' is the bottom left square. */
function readSquare(text, size) {
  return (size - Number(text[1])) * size + (text.charCodeAt(0) - 97);
}

function direction(from, to, size) {
  if (from % size === to % size) return to < from ? DIRS[0] : DIRS[2];
  return to > from ? DIRS[1] : DIRS[3];
}

const stonesOf = (b) => b.rows.join('').replace(/\D/g, '').split('').sort().join('');
const ideasOf = (b) => [...b.ideas].sort().join();

/** May b follow a, when b is board number `number` (from 1)? */
export function mayFollow(a, b, number) {
  if (stonesOf(a) === stonesOf(b)) return false;
  return number <= 2 || ideasOf(a) !== ideasOf(b);
}

export function drawBoards(config, seed, { firstMatch = false } = {}) {
  const random = createRandom(`${seed}:boards`);
  const pools = config.boards.map(({ tier }, i) => {
    if (i === 0 && firstMatch) return BOARDS.filter((b) => b.id === config.firstMatchBoard);
    return BOARDS.filter((b) => b.tier === tier && (i === 0 || !b.dull));
  });
  for (let tries = 0; tries < 10_000; tries++) {
    const boards = pools.map((pool) => pick(pool, random));
    if (new Set(boards).size < boards.length) continue;
    if (boards.some((b, i) => i > 0 && !mayFollow(boards[i - 1], b, i + 1))) continue;
    return boards.map((b) => prepareBoard(b, Math.floor(random() * TURNS)));
  }
  throw new Error('No set of boards fits these tiers');
}

export function lastBoardTier(config, score) {
  return config.last.tierByScore.find(([least]) => score >= least)[1];
}

export function drawLastBoard(config, seed, score, usedIds) {
  const random = createRandom(`${seed}:last`);
  const tier = lastBoardTier(config, score);
  const before = BOARDS.find((b) => b.id === usedIds.at(-1));
  const fresh = BOARDS.filter((b) => b.tier === tier && !b.dull && !usedIds.includes(b.id));
  const fitting = fresh.filter((b) => mayFollow(before, b, usedIds.length + 1));
  return prepareBoard(pick(fitting.length ? fitting : fresh, random), Math.floor(random() * TURNS));
}
