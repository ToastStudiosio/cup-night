// Deadline Day, version 2 (docs/v2/GDD_DEADLINE.md part 4). Pure rules. R numbers are the rules there.
// Lists with two entries are by seat. A lane is 0 left, 1 centre, 2 right, seen by the side that attacks.
import { rng, shuffle, baseState, baseView, resolveWith, leaveWith, finish, lastSix, commonCaption, clone, scoreText } from './shared.js';

export const id = 'deadline';

export const PLACES = [
  ['GK', 'Goalkeeper'], ['LCB', 'Centre back'], ['RCB', 'Centre back'], ['LB', 'Left back'], ['RB', 'Right back'],
  ['LM', 'Left midfield'], ['CM', 'Centre midfield'], ['RM', 'Right midfield'], ['LW', 'Left wing'], ['ST', 'Striker'], ['RW', 'Right wing'],
  ['BD', 'Bench defender'], ['BM', 'Bench midfielder'], ['BF', 'Bench forward'],
].map(([short, name], place) => ({ place, short, name }));
export const WINDOWS = [
  { places: [0, 1, 2], name: 'goalkeeper and centre backs', line: 'A better keeper makes their bar longer. Centre backs stop the striker.' },
  { places: [3, 4], name: 'full backs', line: 'They stop the wingers.' },
  { places: [5, 6, 7], name: 'midfield', line: 'The better man gets an attack of his own in each half.' },
  { places: [8, 9, 10], name: 'front three', line: 'They make most of the chances.' },
  { places: [11, 12, 13], name: 'the bench', line: 'They come on fresh at half-time. Everyone else is tired by then.' },
];
/** The five answers for one place. '+' offers 2M more. */
export const OFFERS = ['kid', 'solid', 'solid+', 'star', 'star+'];
export const CALLS = ['forward', 'keep', 'break'];
export const CALL_NAMES = { forward: 'All forward', keep: 'Keep the ball', break: 'Hit on the break' };
export const CALL_LINES = {
  forward: 'Two more attacks for us. Open to the break.', keep: 'Both sides lose their last attack.',
  break: 'We give up our last attack. If they go all forward, we get a huge chance.',
};
export const LANES = ['left wing', 'striker', 'right wing'];
export const WORDS = { little: 'Little chance', half: 'Half chance', good: 'Good chance', big: 'Big chance' };

export const config = {
  budget: 100, push: 2, kid: 60, tire: 6, star: [82, 90], solid: [70, 78], noise: { star: 2, solid: 1 }, div: 49, starOver: 2,
  rate: { GK: 0.5, CB: 0.7, FB: 1.05, MID: 1.15, FWD: 1.2, BD: 0.35, BM: 0.3, BF: 0.55 },
  base: 14, slope: 2.5, midSlope: 1, min: 2, max: 80, mark: 30, focus: 1, hold: 1.5, subs: 3,
  lateFrom: 70, fwdExtra: 2, breakGives: 1, breakBonus: 45, goldenMul: 4, goldenMax: 5,
  maxTimeouts: 3, maxTimeoutsTotal: 5,
  clock: { window: [60, 35, 45, 45, 30], kickoff: 30, halftime: 35, late: 20, nextgoal: 15 }, starsClock: 20, closedClock: 8,
  show: { deal: 1.6, little: 1.5, half: 3, good: 4, big: 4, goal: 6 }, // seconds
  duelSizes: [6, 15], words: [9, 25, 40], // where size 2 and 3 begin; where half, good and big chances begin
};

const GK = 0, STARTERS = 11, WING = [8, 9, 10], MIDS = [5, 6, 7];
/** R3: the places facing my left wing, striker, right wing, and my left, centre, right midfielder. */
export const FACES = [[4], [1, 2], [3]];
const OPPMID = [7, 6, 5], LINE_PLACES = [[1, 2, 3, 4], [5, 6, 7], [8, 9, 10]];
export const lineOf = (p) => (p === 0 ? 'GK' : p < 3 ? 'CB' : p < 5 ? 'FB' : p < 8 ? 'MID' : p < 11 ? 'FWD' : ['BD', 'BM', 'BF'][p - 11]);
const L3 = [0, 1, 2], both = [0, 1];

// ---- the men and the deal ----

const NAMES = `Brandt Oake,Tomas Rill,Kofi Danso-Reed,Piet Harrow,Luca Ferrand,Gus Mallory,Eskil Thorne,Ravi Sandhu,Diego Marrow,Owen Petch,Yann Corvell,Milo Strand,Andre Vasko,Callum Dray,Kenji Moro,Felix Udall,Zaid Karrow,Ben Loxley,Mateo Brisk,Harry Quillon,Sekou Lanier,Joel Winmore,Nils Aker,Tariq Bowen,Ruben Costle,Alfie Trent,Idris Calloway,Max Fenner,Emil Brandvik,Tobi Adeyo,Marek Juric,Sven Halden,Bilal Kerrim,Rory Tamsin,Enzo Valletri,Dario Pinhal,Samba Diarro,Leo Whitlow,Ansel Groot,Nico Farrant,Pavel Dorsk,Omar Beldi,Jonah Creed,Hugo Lasalle,Viktor Stroud,Ciro Manzetti,Femi Olawe,Bram Kessel,Theo Rusk,Aldo Ferreiro,Isak Norling,Cole Bramwell,Yusuf Demirag,Kwame Bosu,Arlo Finnis,Rafa Quintal`
  .split(',').map((s) => { const i = s.indexOf(' '); return { first: s.slice(0, i), name: s.slice(i + 1) }; });
const KIDS = 'Ash Bly Cobb Dell Eads Finn Gage Holt Ives Jupp Kerr Lowe Munn Nye Ord Pike Quin Rook Shaw Tate Urie Vine Wren Yates Zane Abel Boon Crisp'.split(' ');

const between = (r, a, b) => a + Math.floor(r() * (b - a + 1));

/** R4 to R6. market[place] = { place, window, star, solid }. `prefers` is a seat. */
export function dealMarket(seed, c) {
  const r = rng(Math.imul((seed >>> 0) + 17, 2654435761)), names = shuffle(NAMES, rng((seed >>> 0) ^ 0x4a3e5)), likes = [];
  const odd = shuffle([0, 0, 1, 1], r); // each club is the favourite of 7 stars and 7 solid men
  let k = 0;
  for (const { places } of WINDOWS) shuffle(places.length === 2 ? [0, 1] : [0, 1, odd[k++]], r).forEach((x, i) => { likes[places[i]] = x; });
  return PLACES.map(({ place }) => {
    const man = (kind, n, prefers) => {
      const rating = between(r, ...c[kind]), noise = c.noise[kind];
      const price = Math.max(1, Math.round((c.rate[lineOf(place)] * (rating - 60) ** 2) / c.div) + between(r, -noise, noise));
      return { id: `${place}-${kind}`, ...names[place * 2 + n], place, kind, rating, price, prefers };
    };
    const star = man('star', 0, likes[place]), solid = man('solid', 1, 1 - likes[place]);
    star.price = Math.max(star.price, solid.price + c.starOver);
    return { place, window: WINDOWS.findIndex((w) => w.places.includes(place)), star, solid };
  });
}

export function create({ seed = 1, config: over } = {}) {
  const s = baseState(id, seed, config, over, 'window'), c = s.config, kids = shuffle(KIDS, rng(s.seed ^ 0x71d5));
  s.market = dealMarket(s.seed, c);
  Object.assign(s, {
    window: 0, money: [c.budget, c.budget],
    teams: both.map((seat) => PLACES.map(({ place }) => ({ id: `${seat}-${place}-kid`, first: '', name: kids[seat * 14 + place], place, kind: 'kid', rating: c.kid, paid: 0 }))),
    plans: [null, null], calls: null, bars: [0, 0], attacks: [], firstHalf: null, normalTime: null, round: 0, resting: [null, null], first: null, barsAt90: null, coaching: null,
  });
  return s;
}

// ---- offers (R8, R9) ----

const kindOf = (offer) => (offer === 'kid' ? 'kid' : offer.startsWith('star') ? 'star' : 'solid');
const more = (offer) => offer.endsWith('+');
/** What an offer costs. row = market[place]. */
export const cost = (row, offer, c) => (offer === 'kid' ? 0 : row[kindOf(offer)].price + (more(offer) ? c.push : 0));

/** R9. { winner: seat or null when they did not want the same man, reason: 'more' | 'prefers' | null, got: [{ kind, paid }, ...] } */
export function settle(row, a, b, c) {
  const kinds = [kindOf(a), kindOf(b)], got = [{ kind: kinds[0], paid: cost(row, a, c) }, { kind: kinds[1], paid: cost(row, b, c) }];
  if (kinds[0] !== kinds[1] || kinds[0] === 'kid') return { winner: null, reason: null, got };
  const uneven = more(a) !== more(b), winner = uneven ? (more(a) ? 0 : 1) : row[kinds[0]].prefers;
  got[1 - winner] = kinds[0] === 'star' ? { kind: 'solid', paid: row.solid.price } : { kind: 'kid', paid: 0 };
  return { winner, reason: uneven ? 'more' : 'prefers', got };
}

/** R11. Gives every million left to the lowest of the 11, one at a time. Changes the ratings; returns [{ place, from, to }] */
function coach(nums, money) {
  const from = nums.slice();
  for (; money > 0; money--) {
    let k = 0;
    for (let i = 1; i < STARTERS; i++) if (nums[i] < nums[k]) k = i;
    nums[k]++;
  }
  return from.map((x, place) => ({ place, from: x, to: nums[place] })).filter((x) => x.to > x.from);
}

// ---- the match in numbers. Teams here are plain lists of 14 ratings ----

const ratings = (team) => team.map((m) => m.rating);
/** Substitutions as [bench place, place on the pitch]. subs = [defender's place, midfielder's, forward's], null = stays on the bench. */
const swaps = (subs) => (subs ?? []).map((p, i) => [11 + i, p]).filter(([, p]) => p !== null);

/** R17: the 11 ratings on the pitch in a half. */
export function onPitch(team, half, subs, c) {
  const t = team.slice(0, STARTERS);
  if (half) {
    for (let i = 1; i < STARTERS; i++) t[i] -= c.tire;
    for (const [b, p] of swaps(subs)) t[p] = team[b];
  }
  return t;
}
/** R12: my forward in a lane against the men facing him. */
export function chance(me, them, lane, marked, c) {
  const f = FACES[lane], facing = f.length === 2 ? them[f[0]] + them[f[1]] : 2 * them[f[0]]; // doubled, so it stays whole
  return Math.max(c.min, Math.min(c.max, c.base + Math.floor((c.slope * (2 * me[WING[lane]] - facing)) / 2) - (marked ? c.mark : 0)));
}
export const midChance = (gap, c) => Math.min(c.max, c.base + Math.floor(c.midSlope * gap));
/** R13 */
export const holds = (keeper, c) => c.kid + Math.floor(c.hold * (keeper - c.kid));
/** R25: what a chance is worth in next goal wins. */
export const golden = (v, c) => Math.floor(c.goldenMul * v);

/** R15 and R16: one side's attacks in a half, in order. marked = the lane of mine they double-mark. */
export function attackList(me, them, through, marked, c) {
  const wing = (lane, why) => ({ lane, why, marked: marked === lane, chance: chance(me, them, lane, marked === lane, c) });
  const out = [wing(through, 'turn')];
  for (const l of L3) if (l !== through) out.push(wing(l, 'turn'));
  for (const l of L3) { const gap = me[MIDS[l]] - them[OPPMID[l]]; if (gap > 0) out.push({ lane: l, why: 'mid', marked: false, chance: midChance(gap, c) }); }
  for (let i = 0; i < c.focus; i++) out.push(wing(through, 'through'));
  return out;
}

/** Both sides' attacks of a half in the order they happen. pitch = [11 ratings, 11 ratings] */
export function halfList(half, pitch, plans, c) {
  const ev = [];
  for (const s of both) {
    const l = attackList(pitch[s], pitch[1 - s], plans[s].through, plans[1 - s].mark, c);
    l.forEach((a, i) => { const t = (i + 0.5) / l.length; ev.push({ seat: s, ...a, t, minute: half * 45 + Math.max(1, Math.round((45 * (i + 0.5)) / l.length)) }); });
  }
  // Seat 0 kicks off the first half, seat 1 the second.
  return ev.sort((x, y) => x.t - y.t || (half ? y.seat - x.seat : x.seat - y.seat)).map(({ t, ...a }) => a);
}

export const bestLane = (me, them, marked, c, not = null) => {
  let k = -1, top = -1;
  for (const l of L3) if (l !== not) { const v = chance(me, them, l, marked === l, c); if (v > top) { top = v; k = l; } }
  return k;
};

/** What is still to be played after 70 minutes, before the calls. */
export const lateRest = (pitch, plans, c) => halfList(1, pitch, plans, c).filter((a) => a.minute > c.lateFrom);

/** R21 to R24: the attacks still to come after both calls. Also says what was dropped and added. */
export function lateList(rest, pitch, plans, calls, c) {
  const ev = rest.slice(), dropped = [0, 0];
  const drop = (s) => { for (let i = ev.length - 1; i >= 0; i--) if (ev[i].seat === s) { ev.splice(i, 1); dropped[s]++; return; } };
  if (calls.includes('keep')) both.forEach(drop);
  for (const s of both) if (calls[s] === 'break') for (let i = 0; i < c.breakGives; i++) drop(s);
  const add = [];
  for (const s of both) {
    const me = pitch[s], them = pitch[1 - s], mark = plans[1 - s].mark;
    if (calls[s] === 'forward') {
      L3.map((lane) => ({ seat: s, lane, why: 'forward', marked: mark === lane, chance: chance(me, them, lane, mark === lane, c) }))
        .sort((x, y) => y.chance - x.chance || x.lane - y.lane).slice(0, c.fwdExtra).forEach((a, i) => add.push({ ...a, minute: 88 + i }));
    }
    if (calls[s] === 'break' && calls[1 - s] === 'forward') {
      const lane = bestLane(me, them, -1, c);
      add.push({ seat: s, lane, why: 'break', marked: false, chance: Math.min(c.max, chance(me, them, lane, false, c) + c.breakBonus), minute: 90 });
    }
  }
  return { list: [...ev, ...add.sort((x, y) => x.minute - y.minute || y.seat - x.seat)], dropped, added: both.map((s) => add.filter((a) => a.seat === s).length) };
}

/** R14: adds one attack to a bar. m = { bars, score }, changed in place. */
export function strike(m, a, pitch, c) {
  const s = a.seat, hold = holds(pitch[1 - s][GK], c), from = m.bars[s], full = from + a.chance, goal = full >= hold;
  if (goal) m.score[s]++;
  m.bars[s] = goal ? Math.min(full - hold, hold - 1) : full;
  return { from, to: m.bars[s], hold, goal };
}
/** Pressure seat s still needs for a goal. */
export const need = (bars, pitch, s, c) => holds(pitch[1 - s][GK], c) - bars[s];
/** R26, from the bars at 90 minutes, for all rounds. { seat, reason: 'bar' | 'midfield' | 'level' }. seat null: nobody goes first, both attacks count. */
export function firstToGo(bars, pitch, c) {
  const [a, b] = both.map((s) => need(bars, pitch, s, c)), mid = both.map((s) => MIDS.reduce((t, i) => t + pitch[s][i], 0));
  if (a !== b) return { seat: a < b ? 0 : 1, reason: 'bar' };
  return mid[0] === mid[1] ? { seat: null, reason: 'level' } : { seat: mid[0] > mid[1] ? 0 : 1, reason: 'midfield' };
}
/** R25: the two attacks of a round, in order. Unless nobody goes first, the second is only played if the first is no goal. */
export function nextGoalList(pitch, picks, first, round, c) {
  return [first ?? 0, 1 - (first ?? 0)].map((seat) => {
    const lane = picks[seat].through, marked = picks[1 - seat].mark === lane;
    return { seat, lane, why: 'nextgoal', marked, chance: golden(chance(pitch[seat], pitch[1 - seat], lane, marked, c), c), minute: 91 + 3 * round };
  });
}

/** 4.8: each bench man for the lowest-rated man of his line, if he is better than that man tired. */
const usualChanges = (t, c) => LINE_PLACES.map((ps, i) => { const p = ps.reduce((k, q) => (t[q] < t[k] ? q : k)); return i < c.subs && t[11 + i] > t[p] - c.tire ? p : null; });

/** 4.8: goals each side's chances are worth, one decimal. teams = two lists of 14 ratings. */
export function onPaper(teams, c) {
  const x = [0, 0];
  const subs = teams.map((t) => usualChanges(t, c));
  for (const half of both) {
    const p = teams.map((t, s) => onPitch(t, half, subs[s], c)), best = both.map((s) => bestLane(p[s], p[1 - s], -1, c));
    for (const s of both) x[s] += attackList(p[s], p[1 - s], best[s], best[s], c).reduce((t, a) => t + a.chance, 0) / holds(p[1 - s][GK], c);
  }
  return x.map((v) => Math.round(v * 10) / 10);
}

export const wordOf = (v, c) => ['little', 'half', 'good', 'big'][c.words.filter((x) => v >= x).length];

// ---- men on the pitch, for display ----

const halfOf = (s) => (s.phase === 'halftime' || s.plans[1] ? 1 : 0);
/** Both elevens' ratings now. plans: whose substitutes are on. s is a state or a view. */
export const pitchNow = (s, plans = s.plans[1]) => both.map((seat) => onPitch(ratings(s.teams[seat]), halfOf(s), plans?.[seat]?.subs, s.config));
/** The 11 men of a seat. rating is now (tired or fresh), fresh is his full rating, on: came off the bench. */
function eleven(team, half, subs, c) {
  const nums = onPitch(ratings(team), half, subs, c), men = team.slice(0, STARTERS);
  if (half) for (const [b, p] of swaps(subs)) men[p] = team[b];
  return men.map((m, place) => ({ id: m.id, name: m.name, first: m.first, kind: m.kind, place, rating: nums[place], fresh: m.rating, on: m.place !== place }));
}
const elevens = (s) => both.map((seat) => eleven(s.teams[seat], halfOf(s), s.plans[1]?.[seat].subs, s.config));
const brief = ({ id: i, name, first, kind, place, rating }) => ({ id: i, name, first, kind, place, rating });

const lastWindow = (places) => Math.max(...places.map((p) => WINDOWS.findIndex((w) => w.places.includes(p))));
const DUELS = [
  ...both.flatMap((s) => L3.map((lane) => ({ id: `${s}-${['left', 'centre', 'right'][lane]}`, kind: 'forward', attacker: s, places: s ? [FACES[lane], [WING[lane]]] : [[WING[lane]], FACES[lane]] }))),
  ...L3.map((i) => ({ id: `mid-${i}`, kind: 'midfield', attacker: null, places: [[MIDS[i]], [OPPMID[i]]] })),
  { id: 'keepers', kind: 'keeper', attacker: null, places: [[GK], [GK]] },
].map((d) => ({ ...d, last: lastWindow(d.places.flat()) }));
/** R3: every pair. ratings are averages, lead a seat or null, size 0 (level) to 3. settled: nobody can still be signed for it. */
export function duels(nums, c, windowNow = WINDOWS.length) {
  return DUELS.map(({ last, ...d }) => {
    const r = both.map((s) => d.places[s].reduce((t, p) => t + nums[s][p], 0) / d.places[s].length), gap = Math.abs(r[0] - r[1]);
    return { ...d, places: clone(d.places), ratings: r, gap, lead: gap ? (r[0] > r[1] ? 0 : 1) : null, size: gap ? 1 + c.duelSizes.filter((x) => gap >= x).length : 0, settled: last < windowNow };
  });
}

/** What D5, D8 and D9 show for each forward of both sides. extra: next goal wins, where chances count more. */
function forwards(men, c, resting, extra) {
  const nums = men.map(ratings);
  const say = (x) => { const v = extra ? golden(x, c) : x, word = wordOf(v, c); return { chance: v, word, text: WORDS[word] }; };
  return both.map((s) => L3.map((lane) => ({
    lane, name: LANES[lane], man: men[s][WING[lane]], faces: FACES[lane].map((p) => men[1 - s][p]), resting: resting[s] === lane,
    ...say(chance(nums[s], nums[1 - s], lane, false, c)), doubled: say(chance(nums[s], nums[1 - s], lane, true, c)),
  })));
}

// ---- choices ----

const isPlan = (s) => ['kickoff', 'halftime', 'nextgoal'].includes(s.phase);
function subChoices(c) {
  const out = [];
  for (const d of [null, 1, 2, 3, 4]) for (const m of [null, 5, 6, 7]) for (const f of [null, 8, 9, 10]) { const x = [d, m, f]; if (swaps(x).length <= c.subs) out.push(x); }
  return out;
}

/** Everything a seat may choose. */
export function legal(s, seat) {
  const c = s.config;
  if (s.phase === 'window') {
    let out = [{ list: [], left: s.money[seat] }];
    for (const p of WINDOWS[s.window].places) out = out.flatMap(({ list, left }) => OFFERS.flatMap((o) => { const k = cost(s.market[p], o, c); return k <= left ? [{ list: [...list, o], left: left - k }] : []; }));
    return out.map((o) => o.list);
  }
  if (s.phase === 'late') return CALLS.slice();
  if (!isPlan(s)) return [];
  const plans = L3.filter((l) => s.phase !== 'nextgoal' || l !== s.resting[seat]).flatMap((through) => L3.map((mark) => ({ through, mark })));
  return s.phase === 'halftime' ? subChoices(c).flatMap((subs) => plans.map((p) => ({ ...p, subs: subs.slice() }))) : plans;
}

const plain = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
/**
 * Fills in what a player has not picked (4.10). partial is null, or the choice with null in the open parts:
 * ['star', null, null] or { through: 1, mark: null, subs: [null, null, 9] }. x is a state, or that seat's view.
 * Something that is no partial choice comes back unchanged and is then refused.
 */
export function complete(x, partial, seat = x.seat) {
  const c = x.config;
  if (x.phase === 'over') return null;
  if (x.phase === 'window') {
    const places = WINDOWS[x.window].places, got = partial ?? places.map(() => null);
    if (!Array.isArray(got) || got.length !== places.length || got.some((o) => o !== null && !OFFERS.includes(o))) return partial;
    let left = x.money[seat] - got.reduce((t, o, i) => t + (o ? cost(x.market[places[i]], o, c) : 0), 0);
    if (left < 0) return partial;
    return got.map((o, i) => { if (o) return o; const p = x.market[places[i]].solid.price; if (p > left) return 'kid'; left -= p; return 'solid'; });
  }
  if (x.phase === 'late') return partial ?? (x.score[seat] > x.score[1 - seat] ? 'keep' : 'forward');
  const got = partial ?? {}, half = x.phase === 'halftime';
  if (!plain(got)) return partial;
  const subs = got.subs ?? [null, null, null], bad = (l) => l != null && !L3.includes(l);
  if (Object.keys(got).some((k) => !['through', 'mark', ...(half ? ['subs'] : [])].includes(k)) || bad(got.through) || bad(got.mark)) return partial;
  if (half && !(Array.isArray(subs) && subs.length === 3 && subs.every((p, i) => p === null || LINE_PLACES[i].includes(p)))) return partial;
  const men = pitchNow(x, half ? both.map((s) => ({ subs: s === seat ? subs : null })) : x.plans[1]), rest = (s) => (x.phase === 'nextgoal' ? x.resting[s] : null);
  const out = {
    through: got.through ?? bestLane(men[seat], men[1 - seat], -1, c, rest(seat)),
    mark: got.mark ?? bestLane(men[1 - seat], men[seat], -1, c, rest(1 - seat)),
  };
  return half ? { ...out, subs: subs.slice() } : out;
}
export const defaultChoice = (s, seat) => complete(s, null, seat);

// ---- playing a turn ----

/** One attack with everything the screen shows. Returns whether it was a goal. */
function playAttack(s, a, men, events) {
  const c = s.config, res = strike(s, a, men.map(ratings), c);
  const mid = a.why === 'mid', man = men[a.seat][(mid ? MIDS : WING)[a.lane]], facing = (mid ? [OPPMID[a.lane]] : FACES[a.lane]).map((p) => men[1 - a.seat][p]);
  const word = wordOf(a.chance, c), gap = man.rating - facing.reduce((t, m) => t + m.rating, 0) / facing.length, small = a.chance < c.words[1];
  const reason = res.goal && (small || (gap <= 0 && a.why !== 'break')) ? 'knocking' : mid ? 'midfield' : a.why === 'break' ? 'open_defence' : a.marked ? 'two_men' : gap > 0 && !small ? 'too_good' : gap > 0 ? 'close' : 'stopped';
  const e = {
    seat: a.seat, minute: a.minute, why: a.why, lane: a.lane, man: brief(man), facing: facing.map(brief), gap, marked: a.marked, chance: a.chance, word,
    from: res.from, to: res.to, hold: res.hold, toGo: res.hold - res.to, goal: res.goal, result: res.goal ? 'GOAL' : word === 'little' ? 'Stopped' : `${WORDS[word]}, saved`,
    reason, score: s.score.slice(), seconds: res.goal ? c.show.goal : c.show[word],
  };
  s.attacks.push(e);
  events.push({ type: 'attack', ...clone(e) });
  if (res.goal) events.push({ type: 'goal', seat: a.seat, score: s.score.slice(), minute: a.minute, by: brief(man), why: a.why, reason });
  return res.goal;
}

function planEvent(s, half, plans, timeouts) {
  const men = elevens(s), c = s.config;
  const subs = both.map((q) => (half ? swaps(plans[q].subs) : []).map(([b, p]) => ({ place: p, on: brief(s.teams[q][b]), off: { ...brief(s.teams[q][p]), rating: s.teams[q][p].rating - c.tire } })));
  return {
    type: 'plans', half, plans: clone(plans), through: both.map((q) => brief(men[q][WING[plans[q].through]])), marks: both.map((q) => brief(men[1 - q][WING[plans[q].mark]])),
    subs, timeouts,
  };
}

function playWindow(s, offers, events, timeouts) {
  const c = s.config, w = s.window, rec = { phase: 'window', window: w, choices: clone(offers), deals: [] };
  WINDOWS[w].places.forEach((p, i) => {
    const market = s.market[p], o = both.map((q) => offers[q][i]), d = settle(market, o[0], o[1], c), moneyBefore = s.money.slice();
    const got = both.map((q) => {
      const { kind, paid } = d.got[q];
      if (kind !== 'kid') { const { price, prefers, ...m } = market[kind]; s.teams[q][p] = { ...m, paid }; }
      s.money[q] -= paid;
      return { ...brief(s.teams[q][p]), paid };
    });
    const deal = {
      place: p, window: w, offers: o, wanted: o.map((x) => (x === 'kid' ? null : market[kindOf(x)].name)), offered: o.map((x) => cost(market, x, c)),
      winner: d.winner, reason: d.reason, got, moneyBefore, money: s.money.slice(),
    };
    rec.deals.push(deal);
    const nums = s.teams.map(ratings);
    events.push({ type: 'deal', ...clone(deal), duels: duels(nums, c, w).filter((x) => x.places.some((l) => l.includes(p))), onPaper: onPaper(nums, c), seconds: c.show.deal, timeouts });
  });
  s.history.push(rec);
  s.window++;
  events.push({ type: 'window_closed', window: w, money: s.money.slice(), onPaper: onPaper(s.teams.map(ratings), c) });
  if (s.window < WINDOWS.length) return;
  s.coaching = both.map((q) => {
    const nums = ratings(s.teams[q]), spent = s.money[q], men = coach(nums, spent).map((x) => ({ ...x, id: s.teams[q][x.place].id, name: s.teams[q][x.place].name }));
    nums.forEach((x, p) => { s.teams[q][p].rating = x; });
    s.money[q] = 0;
    return { spent, men };
  });
  s.phase = 'kickoff';
  events.push({ type: 'coaching', sides: clone(s.coaching), onPaper: onPaper(s.teams.map(ratings), c) });
}

const endFacts = (s) => ({ normalTime: s.normalTime && s.normalTime.slice(), bars: s.bars.slice() });
const endMatch = (s, events, winner, how) => finish(s, events, winner, how, { ...endFacts(s), why: both.map((q) => why(s, q, winner, how)) });

function play(s, choices, events, timeouts) {
  const c = s.config;
  if (s.phase === 'window') return playWindow(s, choices, events, timeouts);
  if (s.phase === 'kickoff' || s.phase === 'halftime') {
    const half = s.phase === 'halftime' ? 1 : 0;
    s.plans[half] = clone(choices);
    s.history.push({ phase: s.phase, choices: clone(choices) });
    events.push(planEvent(s, half, choices, timeouts));
    const men = elevens(s);
    for (const a of halfList(half, men.map(ratings), choices, c)) if (!half || a.minute <= c.lateFrom) playAttack(s, a, men, events);
    if (half) s.phase = 'late';
    else { s.firstHalf = { score: s.score.slice(), bars: s.bars.slice() }; s.phase = 'halftime'; }
    events.push({ type: half ? 'seventy' : 'half', score: s.score.slice(), bars: s.bars.slice() });
    return;
  }
  const men = elevens(s), nums = men.map(ratings);
  if (s.phase === 'late') {
    s.calls = choices.slice();
    s.history.push({ phase: 'late', choices: choices.slice() });
    const { list, dropped, added } = lateList(lateRest(nums, s.plans[1], c), nums, s.plans[1], choices, c);
    events.push({ type: 'calls', calls: choices.slice(), dropped, added, timeouts });
    for (const a of list) playAttack(s, a, men, events);
    s.normalTime = s.score.slice();
    events.push({ type: 'full_time', score: s.score.slice(), bars: s.bars.slice() });
    if (s.score[0] !== s.score[1]) return endMatch(s, events, s.score[0] > s.score[1] ? 0 : 1, 'goals');
    s.phase = 'nextgoal';
    s.first = firstToGo(s.bars, nums, c);
    s.barsAt90 = s.bars.slice();
    s.bars = [0, 0];
    events.push({ type: 'extra_time', nextGoal: true, rounds: c.goldenMax, times: c.goldenMul, first: s.first.seat, reason: s.first.reason, barsAt90: s.barsAt90.slice(), score: s.score.slice() });
    return;
  }
  s.history.push({ phase: 'nextgoal', round: s.round, choices: clone(choices) });
  events.push({
    type: 'picks', round: s.round, picks: clone(choices), first: s.first.seat, timeouts,
    through: both.map((q) => brief(men[q][WING[choices[q].through]])), marks: both.map((q) => brief(men[1 - q][WING[choices[q].mark]])),
  });
  const inTurn = s.first.seat !== null, scored = [];
  for (const a of nextGoalList(nums, choices, s.first.seat, s.round, c)) if (playAttack(s, a, men, events)) { scored.push(a.seat); if (inTurn) break; }
  if (scored.length === 1) return endMatch(s, events, scored[0], 'next_goal');
  s.resting = choices.map((p) => p.through);
  s.round++;
  if (s.round < c.goldenMax) return;
  const [a, b] = both.map((q) => need(s.bars, nums, q, c));
  endMatch(s, events, a === b ? null : a < b ? 0 : 1, a === b ? 'draw' : 'closer');
}

const game = { legal, defaultChoice };
/** With a timeout the choice may be half made: the open parts get the default. */
export function resolve(s, c0, c1, opts) {
  const fill = (x, seat) => (opts?.timeouts?.[seat] && x != null ? complete(s, x, seat) : x);
  return resolveWith(game, s, fill(c0, 0), fill(c1, 1), opts, play, endFacts);
}
export const leave = (s, seat) => leaveWith(s, seat, endFacts);

// ---- why (4.12): three facts, always in the same order ----

function why(s, seat, winner, how) {
  const total = (l) => l.reduce((t, a) => t + a.chance, 0), out = [];
  const groups = (l, key) => { const m = new Map(); for (const a of l) { const k = key(a); if (!m.has(k)) m.set(k, []); m.get(k).push(a); } return [...m.values()]; };
  const paid = (m) => s.teams[seat].find((x) => x.id === m.id).paid;
  // 1. My signing who added most pressure. Equal: the cheaper. No signing attacked: the kid who added most.
  const mine = groups(s.attacks.filter((a) => a.seat === seat), (a) => a.man.id)
    .sort((x, y) => (paid(y[0].man) > 0) - (paid(x[0].man) > 0) || total(y) - total(x) || paid(x[0].man) - paid(y[0].man))[0];
  if (mine) out.push({ kind: 'signing', seat, man: mine[0].man, paid: paid(mine[0].man), goals: mine.filter((a) => a.goal).length, pressure: total(mine) });
  // 2. A duel the winner of the match won, the same men facing each other, leaving out the man in line 1. After a draw: the biggest.
  const key = (a) => [a.man, ...a.facing].map((m) => m.id).join(), over = (a) => a.man.rating - average(a.facing), big = (x, y) => total(y) - total(x) || y.length - x.length;
  const all = groups(s.attacks.filter((a) => a.man.id !== mine?.[0].man.id), key).map((l) => ({ l, seat: l[0].seat, best: Math.max(...l.map(over)), goal: l.some((a) => a.goal) }));
  const first = (ok, order = big) => all.filter(ok).sort((x, y) => order(x.l, y.l))[0];
  const duel = (winner !== null && (first((g) => g.seat === winner && g.best > 0)
    ?? first((g) => g.seat !== winner && g.best < 0 && !g.goal, (x, y) => y.length - x.length || total(y) - total(x)) // his defence won it
    ?? first((g) => g.seat === winner))) || first(() => true);
  if (duel) {
    const { l, seat: by } = duel, top = l.reduce((x, y) => (over(y) > over(x) ? y : x)), won = by === winner ? by : duel.best > 0 ? by : duel.best < 0 && !duel.goal ? 1 - by : null;
    out.push({ kind: 'duel', seat: by, won, man: top.man, facing: top.facing, midfield: top.why === 'mid', pressure: total(l), attacks: l.length, allDay: l.some((a) => a.minute <= 45) && l.some((a) => a.minute > 45) });
  }
  // 3. What decided it.
  if (winner === null || how === 'closer') { const now = pitchNow(s); return [...out, { kind: how, winner, need: both.map((q) => need(s.bars, now, q, s.config)) }]; }
  // The goal that put the winner ahead for good: the last one that made it winner + 1.
  const a = s.attacks.filter((x) => x.goal && x.seat === winner && x.score[winner] === x.score[1 - winner] + 1).at(-1), call = a.why === 'forward' || a.why === 'break';
  out.push({ kind: call ? 'call' : 'goal', winner, man: a.man, facing: a.facing, minute: a.minute, why: a.why, reason: a.reason, chance: a.chance, last: s.score[winner] - s.score[1 - winner] === 1 && a === s.attacks.filter((x) => x.goal).at(-1), calls: call ? s.calls.slice() : null });
  return out;
}

const names = (men) => men.map((m) => m.name).join(' and ');
const average = (men) => men.reduce((t, m) => t + m.rating, 0) / men.length;
/** The three lines of D10 for a seat: whyLines(result.why[seat], seat). Empty after a leave or timeouts. */
export function whyLines(facts, seat) {
  return (facts ?? []).map((f) => {
    if (f.kind === 'signing') return `${f.man.name}, ${f.paid ? `${f.paid}M` : 'academy kid'}: ${f.goals ? `${f.goals} goal${f.goals > 1 ? 's' : ''}` : `${f.pressure} on the bar`}`;
    if (f.kind === 'duel') {
      const day = f.allDay ? ' all day' : '';
      if (f.won === 1 - f.seat) return `${names(f.facing)} stopped ${f.man.name}${day}`;
      return `${f.man.name} ${f.man.rating > average(f.facing) ? 'beat' : 'kept at'} ${names(f.facing)}${day}: ${f.pressure} on the bar`;
    }
    if (f.kind === 'draw') return 'No goal in extra time, and both bars needed the same';
    if (f.kind === 'closer') return `No goal in extra time. ${f.winner === seat ? 'You were' : 'They were'} closer`;
    if (f.kind === 'call') return `${f.winner === seat ? 'You' : 'They'} ${f.why === 'forward' ? 'went all forward' : 'hit on the break'} at 70 minutes, and ${f.man.name} scored in minute ${f.minute}`;
    const how = f.why === 'nextgoal' ? 'scored the winner after 90' : f.last ? `scored the winner in minute ${f.minute}` : `put ${f.winner === seat ? 'you' : 'them'} ahead for good in minute ${f.minute}`;
    return `${f.man.name} ${how}. ${reasonLine({ ...f, seat: f.winner, goal: true }, seat)}`;
  });
}

// ---- view and previews ----

const starKind = (p) => (p === 9 ? 'ST' : lineOf(p) === 'FWD' ? 'W' : lineOf(p));
const topBy = (men, key) => clone(men.reduce((a, b) => (b[key] > a[key] ? b : a)));

export function getPlayerView(s, seat) {
  const c = s.config, v = baseView(game, s, seat), nums = s.teams.map(ratings), inWindow = s.phase === 'window';
  if (Array.isArray(v.clock)) v.clock = v.clock[s.window] ?? 0;
  const sameRole = s.history.filter((h) => (isPlan(s) ? 'through' in Object(h.choices[0]) : h.phase === s.phase));
  Object.assign(v, {
    window: s.window, places: inWindow ? WINDOWS[s.window].places.slice() : [], market: clone(s.market), money: s.money.slice(), teams: clone(s.teams),
    onPaper: onPaper(nums, c), duels: duels(inWindow ? nums : pitchNow(s), c, s.window), coaching: clone(s.coaching),
    stars: ['GK', 'CB', 'FB', 'MID', 'W', 'ST'].map((k) => topBy(s.market.filter((m) => starKind(m.place) === k).map((m) => m.star), 'rating')),
    dearest: WINDOWS.map((w, i) => ({ window: i, name: w.name, man: topBy(w.places.map((p) => s.market[p].star), 'price') })).filter((x) => x.window > s.window),
    rows: inWindow ? WINDOWS[s.window].places.map((p) => rowOf(s, seat, p)) : null,
    half: inWindow ? null : halfOf(s), plans: clone(s.plans), calls: clone(s.calls), bars: s.bars.slice(), firstHalf: clone(s.firstHalf), attacks: clone(s.attacks), normalTime: clone(s.normalTime),
    men: null, holds: null, need: null, forwards: null, bench: null, changesLeft: null, attacksLeft: null, round: s.round, roundsLeft: null, resting: s.resting.slice(), first: clone(s.first), barsAt90: clone(s.barsAt90),
    recent: lastSix(sameRole.flatMap((h) => (h.phase === 'window' ? h.choices[1 - seat] : [clone(h.choices[1 - seat])]))),
  });
  if (inWindow) return v;
  const men = elevens(s), on = men.map(ratings);
  v.men = men;
  v.holds = both.map((q) => holds(on[q][GK], c));
  v.need = both.map((q) => need(s.bars, on, q, c));
  v.bench = both.map((q) => benchOf(s, q, men[q]));
  if (isPlan(s)) v.forwards = forwards(men, c, s.resting, s.phase === 'nextgoal');
  if (s.phase === 'halftime') v.changesLeft = c.subs;
  if (s.phase === 'late') { const rest = lateRest(on, s.plans[1], c); v.attacksLeft = both.map((q) => rest.filter((a) => a.seat === q).length); }
  if (s.phase === 'nextgoal') v.roundsLeft = c.goldenMax - s.round;
  return v;
}

/** One place of the open window: the three men and whom they would face. */
function rowOf(s, seat, p) {
  const c = s.config, m = s.market[p], them = s.teams[1 - seat], l = WING.indexOf(p), k = MIDS.indexOf(p), b = FACES.findIndex((f) => f.includes(p));
  const facing = l >= 0 ? FACES[l] : k >= 0 ? [OPPMID[k]] : b >= 0 ? [WING[b]] : [];
  const sale = (x) => ({ ...clone(x), sameOffer: x.prefers === seat ? 'you' : 'them', withMore: x.price + c.push, affordable: both.map((q) => x.price <= s.money[q]) });
  return {
    place: p, short: PLACES[p].short, name: PLACES[p].name, star: sale(m.star), solid: sale(m.solid), kid: brief(s.teams[seat][p]),
    faces: facing.map((q) => ({ ...brief(them[q]), open: s.market[q].window >= s.window })), // open: still for sale, so "60 for now"
  };
}

/** The three bench men, whom each may replace, and what that adds now. suggested: the usual change (4.8), a place or null. used: he is on the pitch. */
function benchOf(s, seat, men) {
  const used = swaps(s.plans[1]?.[seat].subs).map(([b]) => b);
  const usual = s.phase === 'halftime' ? usualChanges(ratings(s.teams[seat]), s.config) : [null, null, null];
  return LINE_PLACES.map((ps, i) => {
    const man = brief(s.teams[seat][11 + i]);
    return { index: i, man, used: used.includes(11 + i), suggested: usual[i], canReplace: s.phase === 'halftime' ? ps.map((p) => ({ place: p, name: PLACES[p].name, man: men[p], adds: man.rating - men[p].rating })) : [] };
  });
}

/**
 * What the screen shows for a choice before it is sent. Parts not picked yet may be null.
 * window: { spend, left, ready, tooDear, onPaper, duels }. onPaper has my men in and the rival as he stands now.
 * plans: { ready, through, mark, forwards, duels, subs, changesLeft }. The rival's substitutions are not known.
 * late: { name, line, against }: attacks still to come for each side, by rival call.
 */
export function preview(view, choice) {
  const c = view.config, { seat, rival } = view;
  if (view.phase === 'window') {
    const { places } = view, list = choice ?? places.map(() => null), costs = list.map((o, i) => (o ? cost(view.market[places[i]], o, c) : 0));
    const spend = costs.reduce((a, b) => a + b, 0), left = view.money[seat] - spend, nums = view.teams.map(ratings);
    list.forEach((o, i) => { if (o && o !== 'kid') nums[seat][places[i]] = view.market[places[i]][kindOf(o)].rating; });
    return {
      choice, spend, left, ready: list.every((o) => o !== null) && left >= 0, tooDear: places.map((p, i) => OFFERS.filter((o) => cost(view.market[p], o, c) > left + costs[i])),
      onPaper: onPaper(nums, c), duels: duels(nums, c, view.window).filter((d) => places.some((p) => d.places[seat].includes(p))),
    };
  }
  if (view.phase === 'late') {
    const nums = view.men.map(ratings), rest = lateRest(nums, view.plans[1], c);
    return {
      choice, name: CALL_NAMES[choice], line: CALL_LINES[choice],
      against: CALLS.map((other) => {
        const l = lateList(rest, nums, view.plans[1], seat ? [other, choice] : [choice, other], c).list;
        return { rival: other, name: CALL_NAMES[other], attacksLeft: both.map((q) => l.filter((a) => a.seat === q).length), hugeChance: l.find((a) => a.why === 'break')?.seat ?? null };
      }),
    };
  }
  if (!isPlan(view)) return { choice };
  const p = choice ?? {}, half = view.phase === 'halftime', subs = (half && p.subs) || [null, null, null];
  const men = half ? both.map((q) => eleven(view.teams[q], 1, q === seat ? subs : null, c)) : view.men, f = forwards(men, c, view.resting, view.phase === 'nextgoal');
  return {
    choice, ready: p.through != null && p.mark != null, through: p.through == null ? null : f[seat][p.through], mark: p.mark == null ? null : f[rival][p.mark],
    forwards: f, duels: duels(men.map(ratings), c),
    subs: swaps(subs).map(([b, at]) => ({ place: at, on: brief(view.teams[seat][b]), off: brief(view.men[seat][at]), adds: view.teams[seat][b].rating - view.men[seat][at].rating })),
    changesLeft: half ? c.subs - swaps(subs).length : null,
  };
}

// ---- words (4.12) ----

/** One line of reason under an attack: an attack event, or a record from view.attacks. seat: who reads it; without it, the rival's words. */
export function reasonLine(a, seat) {
  const n = a.man.name, many = a.facing.length > 1;
  switch (a.reason) {
    case 'knocking': return `${a.seat === seat ? 'You' : 'They'} kept knocking. ${n} puts it in`;
    case 'midfield': return `${n} beats ${a.facing[0].name} in midfield and shoots`;
    case 'open_defence': return `${seat === undefined || a.seat === seat ? 'Their' : 'Your'} defence is open. ${n} is through`;
    case 'two_men': return `Two men on ${n}${a.goal ? ', and still he scores' : ''}`;
    case 'too_good': return `${n} ${a.man.rating} against ${a.facing.map((m) => m.rating).join(' and ')}. Too good`;
    case 'close': return `${n} is only just better than ${names(a.facing)}`;
    default: return a.man.rating === average(a.facing) ? `${n} is no better than ${names(a.facing)}` : `${names(a.facing)} ${many ? 'together are' : 'is'} too good for ${n}`;
  }
}
/** "Loxley 76 v Petch 70" */
export const duelLine = (a) => `${a.man.name} ${a.man.rating} v ${a.facing.map((m) => `${m.name} ${m.rating}`).join(' and ')}`;

export function caption(e, seat) {
  const me = seat, them = 1 - seat;
  switch (e.type) {
    case 'deal': {
      const mine = e.got[me], theirs = e.got[them];
      if (e.winner === null) return `${mine.kind === 'kid' ? `${mine.name} stays` : `${mine.name} signs for ${mine.paid}M`}${theirs.kind === 'kid' ? '' : `. They sign ${theirs.name} for ${theirs.paid}M`}`;
      const how = e.reason === 'more' ? `${e.winner === me ? 'You' : 'They'} offered more` : `Same offer: he joins ${e.winner === me ? 'you' : 'them'}`;
      if (e.winner === me) return `You both wanted ${mine.name}. ${how}`;
      if (mine.kind !== 'kid') return `${how}. You get ${mine.name} instead, ${mine.paid}M`;
      return `${how}. ${mine.name} stays${e.place > GK && e.place < STARTERS ? '. A bench man can replace him at half-time' : ''}`;
    }
    case 'window_closed': return `Window ${e.window + 1} of ${WINDOWS.length} closed. You have ${e.money[me]}M, they have ${e.money[them]}M`;
    case 'coaching': { const x = e.sides[me]; return x.spent ? `Your last ${x.spent}M goes into coaching: ${x.men.map((m) => `${m.name} ${m.from} to ${m.to}`).join(', ')}` : 'No money left for coaching'; }
    case 'plans': return `You play through ${e.through[me].name}, two men on ${e.marks[me].name}. They play through ${e.through[them].name}, two men on ${e.marks[them].name}`;
    case 'picks': return `${e.through[me].name} for you, ${e.through[them].name} for them`;
    case 'attack': return `${duelLine(e)}. ${e.goal ? 'GOAL' : `${e.result}. +${e.chance} on the bar. ${e.toGo} to go`}`;
    case 'seventy': return '20 minutes left. What do we do?';
    case 'calls': return `You: ${CALL_NAMES[e.calls[me]]}. They: ${CALL_NAMES[e.calls[them]]}`;
    case 'full_time': return `90 minutes. ${scoreText(e.score, seat)}`;
    case 'extra_time': {
      const first = e.first === null ? 'All level: both attacks count' : `${e.first === me ? 'You attack' : 'They attack'} first: ${e.first === me ? 'your' : 'their'} ${e.reason === 'bar' ? 'bar was fuller' : 'midfield is better'}`;
      return `Next goal wins. Bars start again. Chances count ${{ 2: 'twice', 3: 'three times', 4: 'four times' }[e.times] ?? `${e.times} times`}. ${first}`;
    }
    case 'match_end': if (e.how === 'closer') return `No goal. ${e.winner === me ? 'You were closer: you win' : 'They were closer: they win'}`; break;
    default:
  }
  return commonCaption(e, seat);
}
