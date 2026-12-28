// Board rules (GDD R1 to R7). Squares are numbered 0.. from the top left, row by row.
// A position is { pieces: [square of each piece], left: bit mask of the stones not yet cracked }.

export const DIRS = Object.freeze(['up', 'right', 'down', 'left']);

const parsed = new Map();

/** rows: '.' empty, '#' block, 'o' piece, '1'..'4' stone with that many dots. */
export function parseBoard(rows) {
  const id = rows.join('/');
  let board = parsed.get(id);
  if (!board) {
    board = readRows(rows);
    if (parsed.size > 500) parsed.clear();
    parsed.set(id, board);
  }
  return board;
}

function readRows(rows) {
  const size = rows.length;
  const board = { size, rows: [...rows], blocks: [], stones: [], pieces: [], neighbours: [] };
  rows.forEach((row, y) => {
    if (row.length !== size) throw new Error('Board must be square');
    [...row].forEach((c, x) => {
      const at = y * size + x;
      if (c === '#') board.blocks.push(at);
      else if (c === 'o') board.pieces.push(at);
      else if (c >= '1' && c <= '4') board.stones.push({ at, dots: Number(c) });
      else if (c !== '.') throw new Error(`Unknown square: ${c}`);
      board.neighbours.push([
        y > 0 ? at - size : -1,
        x < size - 1 ? at + 1 : -1,
        y < size - 1 ? at + size : -1,
        x > 0 ? at - 1 : -1,
      ]);
    });
  });
  return board;
}

export function startPosition(board) {
  return { pieces: [...board.pieces], left: 2 ** board.stones.length - 1 };
}

export const isSolved = (position) => position.left === 0;
export const isStanding = (position, stone) => (position.left & (1 << stone)) !== 0;

/** Pieces side by side with a stone, by piece number. */
export function touching(board, position, stone) {
  const around = board.neighbours[board.stones[stone].at];
  const out = [];
  position.pieces.forEach((at, piece) => around.includes(at) && out.push(piece));
  return out;
}

const EMPTY = 0;
const SOLID = 1;
const PIECE = 2;

/** What stands on each square; hand it to slide() when trying many moves from one position. */
export function occupancy(board, position) {
  const grid = new Uint8Array(board.size * board.size);
  for (const at of board.blocks) grid[at] = SOLID;
  board.stones.forEach((stone, i) => {
    if (isStanding(position, i)) grid[stone.at] = SOLID;
  });
  for (const at of position.pieces) grid[at] = PIECE;
  return grid;
}

/**
 * The slide a move would make, or null when the move is not legal.
 * path = squares passed, the stop last. cracks = stones that crack at the stop.
 */
export function slide(board, position, piece, dir, grid = occupancy(board, position)) {
  const d = DIRS.indexOf(dir);
  const from = position.pieces[piece];
  if (d < 0 || from === undefined) return null;
  const path = [];
  let to = from;
  for (let q = board.neighbours[to][d]; q >= 0 && grid[q] === EMPTY; q = board.neighbours[to][d]) {
    path.push(q);
    to = q;
  }
  if (to === from) return null;

  grid[from] = EMPTY;
  grid[to] = PIECE;
  const cracks = [];
  for (let i = 0; i < board.stones.length; i++) {
    if (!isStanding(position, i)) continue;
    let count = 0;
    for (const q of board.neighbours[board.stones[i].at]) if (q >= 0 && grid[q] === PIECE) count++;
    if (count >= board.stones[i].dots) cracks.push(i);
  }
  grid[to] = EMPTY;
  grid[from] = PIECE;
  return { piece, dir, from, to, path, cracks };
}

export function afterSlide(position, move) {
  const pieces = [...position.pieces];
  pieces[move.piece] = move.to;
  let { left } = position;
  for (const i of move.cracks) left &= ~(1 << i);
  return { pieces, left };
}

export function beforeSlide(position, move) {
  const pieces = [...position.pieces];
  pieces[move.piece] = move.from;
  let { left } = position;
  for (const i of move.cracks) left |= 1 << i;
  return { pieces, left };
}

export function legalSlides(board, position) {
  const grid = occupancy(board, position);
  const out = [];
  for (let piece = 0; piece < position.pieces.length; piece++) {
    for (const dir of DIRS) {
      const move = slide(board, position, piece, dir, grid);
      if (move) out.push(move);
    }
  }
  return out;
}

/** Same number for positions that differ only in which of the alike pieces stands where. */
export function positionKey(board, position) {
  const squares = board.size * board.size;
  let key = position.left;
  for (const at of [...position.pieces].sort((a, b) => a - b)) key = key * squares + at;
  return key;
}
