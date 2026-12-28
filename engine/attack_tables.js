// The 93 tables a match is dealt from (docs/v3/BUILDUP_RULES.md B4), the same list for all three zones.
// Attack numbers: the defence numbers that may stand against them. test/attack-tables.test.mjs builds the list again from the rule.
const LIST = {
  '10 8 6': '5 7 3, 5 3 7, 3 7 5, 3 5 7',
  '10 6 8': '5 7 3, 5 3 7, 3 7 5, 3 5 7',
  '8 10 6': '7 5 3, 7 3 5, 5 3 7, 3 5 7',
  '8 6 10': '7 5 3, 7 3 5, 5 7 3, 3 7 5',
  '6 10 8': '7 5 3, 7 3 5, 5 3 7, 3 5 7',
  '6 8 10': '7 5 3, 7 3 5, 5 7 3, 3 7 5',
  '10 8 8': '7 5 3, 7 3 5, 5 7 3, 5 3 7, 3 7 5, 3 5 7',
  '8 10 8': '7 5 3, 7 3 5, 5 7 3, 5 3 7, 3 7 5, 3 5 7',
  '8 8 10': '7 5 3, 7 3 5, 5 7 3, 5 3 7, 3 7 5, 3 5 7',
  '8 8 6': '5 3 7, 3 5 7',
  '8 6 8': '5 7 3, 3 7 5',
  '6 8 8': '7 5 3, 7 3 5',
  '10 10 6': '7 5 9, 5 7 9, 5 5 9, 7 3 9, 3 7 9, 7 5 3, 7 3 5, 5 7 3, 5 3 7, 3 7 5, 3 5 7, 5 3 9, 3 5 9',
  '10 6 10': '7 9 5, 5 9 7, 5 9 5, 7 9 3, 3 9 7, 7 5 3, 7 3 5, 5 7 3, 5 3 7, 3 7 5, 3 5 7, 5 9 3, 3 9 5',
  '6 10 10': '9 7 5, 9 5 7, 9 5 5, 9 7 3, 9 3 7, 7 5 3, 7 3 5, 5 7 3, 5 3 7, 3 7 5, 3 5 7, 9 5 3, 9 3 5',
  '8 8 8': '7 5 3, 7 3 5, 5 7 3, 5 3 7, 3 7 5, 3 5 7',
};
const nums = (t) => t.split(' ').map(Number);
/** [[attack x 3], [defence x 3]] each. */
export const TABLES = Object.entries(LIST).flatMap(([a, all]) => all.split(', ').map((d) => [nums(a), nums(d)]));

/**
 * AHEAD[zone][last play][last call]: average chance of a goal from the Final third (1) and the Box (2), both sides playing the balanced mix,
 * over all 93 tables. For Hard, which sees no more of the zones ahead than a player does. test/attack-bots.test.mjs works them out again.
 */
export const AHEAD = [null, [[0.437, 0.446, 0.484], [0.446, 0.437, 0.484], [0.459, 0.459, 0.44]], [[0.55, 0.575, 0.575], [0.575, 0.55, 0.575], [0.575, 0.575, 0.55]]];
