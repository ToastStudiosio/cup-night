// Deadline Day (GDD section 4). Pure rules.
import { rng, shuffle, baseState, baseView, resolveWith, leaveWith, finish, lastSix, commonCaption, clone, scoreText } from './shared.js';

export const id = 'auction';
export const POSITIONS = ['Forward', 'Midfielder', 'Defender'];
const FWD = 0, MID = 1, DEF = 2;

export const config = {
  budget: 20, slots: 2, maxTimeouts: 3, maxTimeoutsTotal: 5,
  clock: { bid: 15 }, lookClock: 10, replayClock: 10,
  sets: [[5, 3, 1], [5, 3, 1], [4, 2]], firstStars: [2, 4],
  base: 1, weights: { attack: 2, midfield: 1 }, divisor: 5, round: 2, cap: 6,
};

export function dealMarket(r, c) {
  for (;;) {
    const sets = shuffle(c.sets, r);
    const market = shuffle(sets.flatMap((set, pos) => set.map((stars) => ({ pos, stars }))), r);
    if (market[0].stars >= c.firstStars[0] && market[0].stars <= c.firstStars[1]) return market.map((p, i) => ({ id: i, ...p }));
  }
}

export function create({ seed = 1, config: over } = {}) {
  const s = baseState(id, seed, config, over, 'bid');
  s.market = dealMarket(rng(seed), s.config);
  Object.assign(s, { lot: 0, money: [s.config.budget, s.config.budget], squads: [[], []] });
  s.score = liveScore(s.squads[0], s.squads[1], s.config);
  return s;
}

/** Stars of the best players in a position, up to the number of places. */
export function starsIn(squad, pos, slots = 2) {
  if (slots === 2) {
    let a = 0, b = 0;
    for (const p of squad) if (p.pos === pos) { if (p.stars > a) { b = a; a = p.stars; } else if (p.stars > b) b = p.stars; }
    return a + b;
  }
  return squad.filter((p) => p.pos === pos).map((p) => p.stars).sort((x, y) => y - x).slice(0, slots).reduce((x, y) => x + y, 0);
}

export const raw = (me, them, c) => c.weights.attack * (starsIn(me, FWD, c.slots) - starsIn(them, DEF, c.slots)) + c.weights.midfield * (starsIn(me, MID, c.slots) - starsIn(them, MID, c.slots));
export const goalsFrom = (r, c) => Math.max(0, Math.min(c.cap, c.base + Math.floor((r + c.round) / c.divisor)));
export const liveScore = (a, b, c) => [goalsFrom(raw(a, b, c), c), goalsFrom(raw(b, a, c), c)];

/** Who signs him: 0, 1 or null when the deal is off (D4). */
export function settleBid(b0, b1, m0, m1) {
  if (b0 !== b1) return b0 > b1 ? 0 : 1;
  return m0 === m1 ? null : m0 > m1 ? 0 : 1;
}

/** Final result with tie-breaks (D8). */
export function standing(a, b, ma, mb, c) {
  const total = (q) => [0, 1, 2].reduce((t, p) => t + starsIn(q, p, c.slots), 0);
  const [x, y] = liveScore(a, b, c);
  for (const [d, how] of [[x - y, 'goals'], [starsIn(a, MID, c.slots) - starsIn(b, MID, c.slots), 'midfield'], [total(a) - total(b), 'stars'], [ma - mb, 'money']]) {
    if (d) return { winner: d > 0 ? 0 : 1, how };
  }
  return { winner: null, how: 'draw' };
}

export const legal = (s, seat) => (s.phase === 'over' ? [] : Array.from({ length: s.money[seat] + 1 }, (_, i) => i));
export const defaultChoice = (s) => (s.phase === 'over' ? null : 0);

function play(s, bids, events, timeouts) {
  const c = s.config, player = s.market[s.lot], before = s.money.slice(), scoreBefore = s.score.slice();
  const winner = settleBid(bids[0], bids[1], before[0], before[1]), paid = winner === null ? 0 : bids[winner];
  if (winner !== null) { s.money[winner] -= paid; s.squads[winner].push({ ...player, paid }); }
  s.score = liveScore(s.squads[0], s.squads[1], c);
  const reason = bids[0] !== bids[1] ? 'higher_bid' : winner === null ? 'deal_off' : 'more_money';
  const rec = { lot: s.lot, player, bids: bids.slice(), winner, paid, reason, moneyBefore: before };
  s.history.push(rec);
  events.push({ type: 'deal', ...clone(rec), money: s.money.slice(), scoreBefore, score: s.score.slice(), timeouts });
  s.lot++;
  if (s.lot < s.market.length) return;
  events.push({ type: 'final_whistle', score: s.score.slice() });
  replay(s).forEach((g) => events.push(g));
  const end = standing(s.squads[0], s.squads[1], s.money[0], s.money[1], c);
  finish(s, events, end.winner, end.how, {
    money: s.money.slice(), midfield: s.squads.map((q) => starsIn(q, MID, c.slots)),
    stars: s.squads.map((q) => [0, 1, 2].reduce((t, p) => t + starsIn(q, p, c.slots), 0)),
  });
}

/** The final score told goal by goal. Order and minutes are for show only and come from the seed. */
function replay(s) {
  const r = rng(s.seed ^ 0x5eed), n = s.score[0] + s.score[1], score = [0, 0];
  const order = shuffle([...Array(s.score[0]).fill(0), ...Array(s.score[1]).fill(1)], r);
  return order.map((seat, i) => {
    score[seat]++;
    const men = s.squads[seat].filter((p) => p.pos !== DEF).sort((a, b) => a.pos - b.pos || b.stars - a.stars).slice(0, 3);
    const by = men.length ? men[Math.floor(r() * men.length)].id : null;
    return { type: 'goal', replay: true, seat, score: score.slice(), minute: Math.floor(((i + 0.2 + 0.7 * r()) * 90) / n) + 1, by };
  });
}

const game = { legal, defaultChoice };
export const resolve = (s, c0, c1, opts) => resolveWith(game, s, c0, c1, opts, play);
export const leave = (s, seat) => leaveWith(s, seat);

export function getPlayerView(s, seat) {
  return {
    ...baseView(game, s, seat), market: clone(s.market), lot: s.lot, player: clone(s.market[s.lot] ?? null),
    toCome: clone(s.market.slice(s.lot + 1)), money: s.money.slice(), squads: clone(s.squads),
    recent: lastSix(s.history.map((h) => h.bids[1 - seat])),
  };
}

/** Beside the player (GDD 4.4). Scores are [mine, theirs]. equalBid: 'you', 'them' or 'off'. */
export function preview(view, bid) {
  const { seat, rival, player, config: c } = view, me = view.squads[seat], them = view.squads[rival];
  const w = settleBid(0, 0, view.money[seat], view.money[rival]);
  const now = liveScore(me, them, c), ifYou = liveScore([...me, player], them, c), ifThey = liveScore(me, [...them, player], c);
  const same = (x) => x[0] === now[0] && x[1] === now[1];
  return {
    choice: bid, now, ifYouSign: ifYou, ifTheySign: ifThey, noChangeIfYou: same(ifYou), noChangeIfThey: same(ifThey),
    equalBid: w === null ? 'off' : w === 0 ? 'you' : 'them', moneyLeftIfWon: view.money[seat] - bid,
  };
}

export function caption(e, seat) {
  if (e.type === 'deal') {
    const p = `${e.player.stars}-star ${POSITIONS[e.player.pos].toLowerCase()}`, b = `You bid ${e.bids[seat]}, they bid ${e.bids[1 - seat]}`;
    if (e.winner === null) return `${b}. Equal bids, equal money: deal off`;
    return `${b}. ${e.winner === seat ? 'You sign' : 'They sign'} the ${p}${e.reason === 'more_money' ? ': equal bids, more money left' : ''}`;
  }
  if (e.type === 'final_whistle') return `Deadline. It finishes ${scoreText(e.score, seat)}`;
  return commonCaption(e, seat);
}
