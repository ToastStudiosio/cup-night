import { afterSlide, isSolved, legalSlides, positionKey } from './rules.js';

/**
 * Shortest way to crack every stone from a position.
 * { moves } when found; otherwise moves is null and lost says whether it is certain that there is
 * none (true) or a limit was reached first (false).
 */
export function solve(board, position, { maxMoves = Infinity, maxPositions = Infinity } = {}) {
  if (isSolved(position)) return { moves: [], lost: false };
  const seen = new Set([positionKey(board, position)]);
  const nodes = [{ position, parent: -1, move: null, depth: 0 }];
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.depth >= maxMoves) return { moves: null, lost: false };
    for (const move of legalSlides(board, node.position)) {
      const next = afterSlide(node.position, move);
      if (isSolved(next)) return { moves: [...trail(nodes, i), move], lost: false };
      const key = positionKey(board, next);
      if (seen.has(key)) continue;
      if (nodes.length >= maxPositions) return { moves: null, lost: false };
      seen.add(key);
      nodes.push({ position: next, parent: i, move, depth: node.depth + 1 });
    }
  }
  return { moves: null, lost: true };
}

function trail(nodes, i) {
  const moves = [];
  for (; nodes[i].move; i = nodes[i].parent) moves.push(nodes[i].move);
  return moves.reverse();
}
