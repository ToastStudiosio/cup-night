// Every number that can be tuned. Pass overrides to createMatch({ config }); they are merged over this.
// Lists (boards, tierByScore) are replaced whole, not merged.

export const CONFIG = deepFreeze({
  boards: [
    { tier: 1, clockMs: 30_000, weight: 1 },
    { tier: 2, clockMs: 45_000, weight: 1 },
    { tier: 2, clockMs: 60_000, weight: 1 },
    { tier: 3, clockMs: 60_000, weight: 1 },
    { tier: 4, clockMs: 75_000, weight: 2 }, // tier 4, not 5: DECISIONS.md, 1
  ],
  stars: { best: 3, near: 2, solved: 1, nearWithin: 2 },
  hint: { costStars: 1, floor: 1, playMs: 2_000 },
  last: {
    clockMs: 60_000,
    // [lowest level score, tier], highest first
    tierByScore: [[16, 6], [12, 5], [9, 4], [0, 3]],
  },
  readyMs: 3_000,
  lastReadyMs: 3_000, // time to read "One last board. No hints." before its clock starts
  resultMs: 5_000,
  slideMs: 160,
  urgentMs: 10_000,
  idleBoardsToForfeit: 2,
  bothGoneMs: 60_000,
  firstMatchBoard: 'p03',
  lesson: { pulseAfterMs: 6_000 },
  bots: {
    easy: { lookMs: 4_000, moveMs: 2_200, sight: 2, temperature: 0.8, avoidsLost: false },
    hard: { lookMs: 3_500, moveMs: 1_700, sight: 3, temperature: 0.5, avoidsLost: true },
    lookSpread: 0.3,
    moveSpread: 0.5,
    takeChance: 0.2, // after each try once something is banked
    hintAfter: 0.6, // share of the clock
    hintChance: 0.6, // per move after that
    undoChance: 0.1, // after a move that did nothing useful
    undoMs: 700,
    restartMs: 1_000,
    extraMoves: 5, // gives up a first try this far over the best number
    nextMs: 1_200, // taps Next on the result
    lostSearchLimit: 4_000, // most positions looked at to tell that a position is lost
  },
});

export function mergeConfig(overrides) {
  return overrides ? merge(CONFIG, overrides) : CONFIG;
}

function merge(base, over) {
  const out = { ...base };
  for (const [key, value] of Object.entries(over)) {
    if (!(key in base)) throw new Error(`Unknown config key: ${key}`);
    out[key] = isPlain(base[key]) && isPlain(value) ? merge(base[key], value) : value;
  }
  return out;
}

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function deepFreeze(o) {
  Object.values(o).forEach((v) => v && typeof v === 'object' && deepFreeze(v));
  return Object.freeze(o);
}
