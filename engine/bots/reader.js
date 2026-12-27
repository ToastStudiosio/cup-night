// How Hard reads a rival (GDD S14a). Shared by attack, pens, manager and auction.
// Guess 0 is always the balanced (solved) mix. Every other guess is a habit the rival may have.
import { soft, pick, normalise } from '../shared.js';

/** start: first weight of a habit. fade: how fast old evidence fades. trust grows from `from` over `full`, up to `max`. */
export const READ = { start: 0.12, fade: 0.95, floor: 0.02, keepBalanced: 0.05, keepHabit: 0.01, from: 0.35, full: 0.5, max: 0.5 };

/**
 * memory: this bot's notes for one role. guesses: lists of chances for the rival's next choice.
 * seen: what the rival really did last time in this role, or null.
 * Returns { trust, expected }: how far to believe the habits, and the mix of all guesses.
 */
export function read(memory, guesses, seen, k = READ) {
  let w = memory.weights ?? guesses.map((_, i) => (i ? k.start : 1));
  if (memory.guesses && seen !== null) {
    w = normalise(w.map((x, i) => x ** k.fade * Math.max(k.floor, memory.guesses[i][seen] ?? 0)));
    w = w.map((x, i) => Math.max(x, i ? k.keepHabit : k.keepBalanced));
  }
  memory.weights = w;
  memory.guesses = guesses;
  const share = normalise(w);
  return {
    trust: k.max * Math.min(1, Math.max(0, (1 - share[0] - k.from) / k.full)),
    expected: guesses[0].map((_, i) => guesses.reduce((sum, g, j) => sum + share[j] * g[i], 0)),
  };
}

/** "Leans to i, x": x on i, the rest shared equally. */
export const lean = (n, i, x = 0.8) => Array.from({ length: n }, (_, j) => (j === i ? x : (1 - x) / (n - 1)));

/** Chances of each choice from its last 6 uses, one extra each. */
export function lately(list, n) {
  const w = Array(n).fill(1);
  list.slice(-6).forEach((x) => { w[x]++; });
  return normalise(w);
}

/** Plays the balanced mix, moved by `trust` towards the best answer to what is expected. values: my result for each option. */
export function answer(balanced, values, trust, t, r) {
  const b = soft(values, t);
  return pick(balanced.map((e, i) => e * (1 - trust) + b[i] * trust), r);
}
