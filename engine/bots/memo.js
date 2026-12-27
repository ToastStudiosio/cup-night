// Remembers the last few results of a pure calculation. Holds only public numbers, never a choice.
export function memo(fn, keep = 60) {
  const m = new Map();
  return (key, ...args) => {
    if (m.has(key)) return m.get(key);
    const v = fn(...args);
    if (m.size >= keep) m.delete(m.keys().next().value);
    m.set(key, v);
    return v;
  };
}
/** Counts of past choices, each worth `fade` of the one after it. */
export function fadedCounts(list, size, fade) {
  const w = Array(size).fill(0);
  list.forEach((x, i) => { w[x] += fade ** (list.length - 1 - i); });
  return w;
}
export const sum = (a) => a.reduce((x, y) => x + y, 0);
export const best = (a) => a.indexOf(Math.max(...a));
