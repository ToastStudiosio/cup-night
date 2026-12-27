import { solve, normalise } from '../shared.js';
import { starsIn, settleBid, standing } from '../auction.js';
import { sum } from './memo.js';
import { READ, read, answer } from './reader.js';

export const knobs = {
  easy: { from: 1.1, spread: 0.8, low: 0.2, lowTimes: 0.4 },
  hard: {
    ...READ, from: 0.2, max: 0.9, t: 0.05, playouts: 40, maxPrice: 14,
    prices: [0, 1, 2, 4, 7, 8], priceWeight: 6, wide: 1.4, share: 1.4, bid: 3, even: 1, // typical bids for 0 to 5 stars, and what is assumed before he has bid
  },
};
const starsLeft = (v) => v.player.stars + sum(v.toCome.map((p) => p.stars));

export function easy(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).easy, m = v.money[v.seat];
  let b = ((m * v.player.stars) / starsLeft(v)) * (k.from + k.spread * r());
  if (r() < k.low) b *= k.lowTimes;
  return Math.max(0, Math.min(m, Math.round(b)));
}

const adds = (squad, p, c) => 2 * (starsIn([...squad, p], p.pos, c.slots) - starsIn(squad, p.pos, c.slots));
/** A simple bidder for play-outs: a share of its money by what each player still adds. */
function roughBid(squad, p, rest, money, r, c) {
  const v = adds(squad, p, c);
  if (!v) return 0;
  let total = v;
  for (const x of rest) total += adds(squad, x, c);
  return Math.max(0, Math.min(money, Math.round(((money * v) / Math.max(total, 1)) * 1.45 * (0.7 + 0.6 * r()))));
}

export function hard(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).hard, c = v.config, me = v.squads[v.seat], op = v.squads[v.rival], m = v.money[v.seat], om = v.money[v.rival], rest = v.toCome;
  const tails = rest.map((_, j) => rest.slice(j + 1));
  const chance = (mine, theirs, m0, m1) => {
    let s = 0;
    for (let i = 0; i < k.playouts; i++) {
      const A = mine.slice(), B = theirs.slice();
      let a = m0, b = m1;
      for (let j = 0; j < rest.length; j++) {
        const p = roughBid(A, rest[j], tails[j], a, r, c), q = roughBid(B, rest[j], tails[j], b, r, c), w = settleBid(p, q, a, b);
        if (w === 0) { A.push(rest[j]); a -= p; } else if (w === 1) { B.push(rest[j]); b -= q; }
      }
      const e = standing(A, B, a, b, c).winner;
      s += e === null ? 0 : e === 0 ? 1 : -1;
    }
    return s / k.playouts;
  };
  const smooth = (a) => a.map((x, i) => { const z = [a[i - 1], x, x, a[i + 1]].filter((y) => y != null); return sum(z) / z.length; });
  const mineMax = Math.min(m, om + 1, k.maxPrice), theirMax = Math.min(om, m + 1, k.maxPrice);
  const win = smooth(Array.from({ length: mineMax + 1 }, (_, p) => chance([...me, v.player], op, m - p, om)));
  const lose = smooth(Array.from({ length: theirMax + 1 }, (_, p) => chance(me, [...op, v.player], m, om - p)));
  const nobody = chance(me, op, m, om);
  const M = win.map((x, p) => lose.map((y, q) => { const w = settleBid(p, q, m, om); return w === 0 ? x : w === 1 ? y : nobody; }));
  const g = solve(M, 200);

  // Five ways he may set his price (GDD 4.5), each a bell curve over the bids that are useful to him.
  const worth = (squad, p) => starsIn([...squad, p], p.pos, c.slots) - starsIn(squad, p.pos, c.slots), stars = (list) => sum(list.map((p) => p.stars));
  const past = v.history.map((h) => {
    const squad = v.market.slice(0, h.lot).filter((_, i) => v.history[i].winner === v.rival), money = h.moneyBefore[v.rival], bid = h.bids[v.rival];
    const each = (x) => (money ? bid * x : null);
    return { bid, adds: worth(squad, h.player), stars: h.player.stars, share: each(stars(v.market.slice(h.lot)) / (money * h.player.stars)), even: each((v.market.length - h.lot) / money) };
  });
  const n = past.length, mean = (key, first) => { const a = past.map((h) => h[key]).filter((x) => x !== null); return a.length ? sum(a) / a.length : first; };
  // A price list: typical prices, moved by how high he has bid so far and by what he paid for the same size.
  const listed = (key, size) => {
    const level = (sum(past.map((h) => h.bid)) + k.priceWeight) / (sum(past.map((h) => k.prices[h[key]])) + k.priceWeight), price = k.prices[size] * level;
    const same = past.filter((h) => h[key] === size);
    return (2 * sum(same.map((h) => h.bid)) + price) / (2 * same.length + 1);
  };
  const bell = (x, width) => normalise(lose.map((_, q) => Math.exp(-(((q - Math.min(theirMax, x)) / width) ** 2) / 2) + 1e-3));
  const width = n < 2 ? k.wide : 1, guesses = [
    normalise(g.q.map((x) => x + 1e-3)), bell(listed('adds', worth(op, v.player)), width), bell(listed('stars', v.player.stars), width),
    bell((mean('share', k.share) * om * v.player.stars) / starsLeft(v), 1), bell(mean('bid', k.bid), 1), bell((mean('even', k.even) * om) / (rest.length + 1), 1),
  ];
  const notes = memory.read ??= {}, seen = n ? Math.min(past[n - 1].bid, (notes.guesses?.[0].length ?? 1) - 1) : null;
  const { trust, expected } = read(notes, guesses, seen, k);
  return answer(g.p, M.map((row) => row.reduce((a, x, j) => a + x * expected[j], 0)), trust, k.t, r);
}
