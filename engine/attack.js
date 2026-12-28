// Build-Up v3 (docs/v3/BUILDUP_RULES.md). Pure rules. Same colour stops; otherwise the bigger number wins.
import { rng, soft, baseState, baseView, resolveWith, leaveWith, finish, lastSix, commonCaption, scoreText, who } from './shared.js';
import { TABLES } from './attack_tables.js';

export const id = 'attack';
/** Kept in every state. A saved match with another version is from older rules: drop it, no loss recorded (V-14). */
export const VERSION = 3;
/** Index 0, 1, 2 is always the same slot, colour and icon. Call i stops play i. */
export const PLAYS = ['wide', 'middle', 'direct'];
export const CALLS = ['wings', 'pack', 'press'];
export const ZONES = ['Midfield', 'Final third', 'Box', 'Goal'];
/** Results in the order they get better for the attacker. */
export const RESULTS = ['stopped', 'forward', 'box', 'goal'];
/** plays and rows are by zone. rows: the rival's word on a card's three rows. short: the word in the reveal line. */
export const LABELS = {
  plays: { wide: ['Wing', 'Wing', 'Wing'], middle: ['Middle', 'Middle', 'Middle'], direct: ['Long ball', 'Shoot', 'Shoot'] },
  calls: { wings: 'Guard the wings', pack: 'Pack the middle', press: 'Press the ball' },
  rows: { wide: ['Wing', 'Wing', 'Wing'], middle: ['Middle', 'Middle', 'Middle'], direct: ['Long', 'Shoot', 'Shoot'], wings: ['Guard', 'Guard', 'Guard'], pack: ['Pack', 'Pack', 'Pack'], press: ['Press', 'Press', 'Press'] },
  short: { wings: 'Guard', pack: 'Pack', press: 'Press' },
  results: { stopped: 'Stopped', forward: 'Forward', box: 'Box', goal: 'Goal' },
};

export const config = {
  attacks: 5, extraRounds: 5, extraZone: 1, maxTimeouts: 3, maxTimeoutsTotal: 5,
  clock: { move: 12 },
  justUsed: 2, through: 5,
  // The "Numbers suggest" line. near: how close two chances must be to name both. width: base and span of a block, in %.
  suggest: { stakes: { stopped: 0, forward: 0.45, box: 0.6, goal: 1 }, t: 0.2, near: 0.03, width: [22, 34] },
};
const N = [0, 1, 2], THIRDS = [1 / 3, 1 / 3, 1 / 3];

/** Numbers as they stand on the cards: the card just used is lower. last: 0-2, or -1 for none. */
export const shown = (numbers, last, c) => numbers.map((x, i) => (i === last ? x - c.justUsed : x));

/** The one place that says what a play does against a call (B6). att, def: the numbers on the cards. The rules, the cards, the hint line and the bots all use it. */
export function outcome(att, def, zone, p, q, c) {
  const a = att[p], d = def[q];
  if (p === q) return { result: 'stopped', reason: 'same', to: null };
  if (a < d) return { result: 'stopped', reason: 'lower', to: null };
  const wide = a - d >= c.through, to = Math.min(3, zone + (p === 2 || wide ? 2 : 1));
  return { result: RESULTS[to], reason: p !== 2 && wide ? 'through' : 'higher', to };
}

export function create({ seed = 1, config: over } = {}) {
  const s = baseState(id, seed, config, over, 'move'), r = rng(seed), c = s.config;
  // One table for each zone of each round. Both sides' nth attack uses round n; extra time goes on from there.
  s.deck = Array.from({ length: c.attacks + c.extraRounds }, () => N.map(() => TABLES[Math.floor(r() * TABLES.length)]));
  Object.assign(s, { version: VERSION, attack: 0, extra: 0, reads: [0, 0], used: [{ play: null, call: null }, { play: null, call: null }] });
  startAttack(s, 0, 0);
  return s;
}

const roundOf = (s) => (s.extra ? s.config.attacks + s.extra - 1 : s.attack >> 1);
/** "Attack 2 of 5". In extra time the round: "2 of 5" too. */
const count = (s) => (s.extra ? { number: s.extra, of: s.config.extraRounds } : { number: (s.attack >> 1) + 1, of: s.config.attacks });

function startAttack(s, seat, zone, events) {
  Object.assign(s, { attacker: seat, zone });
  events?.push({ type: 'attack_start', seat, zone, ...count(s), attack: s.attack, extra: s.extra });
}

/** The three numbers of both sides here and now. */
function cards(s) {
  const [att, def] = s.deck[roundOf(s)][s.zone], c = s.config;
  return { att: shown(att, PLAYS.indexOf(s.used[s.attacker].play), c), def: shown(def, CALLS.indexOf(s.used[1 - s.attacker].call), c) };
}

export const legal = (s, seat) => (s.phase === 'over' ? [] : (seat === s.attacker ? PLAYS : CALLS).slice());

/** What the clock plays: the highest number on the cards now, the first if tied (B7). */
export function defaultChoice(s, seat) {
  if (s.phase === 'over') return null;
  const mine = seat === s.attacker, v = cards(s)[mine ? 'att' : 'def'];
  return (mine ? PLAYS : CALLS)[v.indexOf(Math.max(...v))];
}

function play(s, choices, events, timeouts) {
  const a = s.attacker, d = 1 - a, zone = s.zone, { att, def } = cards(s);
  const p = PLAYS.indexOf(choices[a]), q = CALLS.indexOf(choices[d]), o = outcome(att, def, zone, p, q, s.config);
  if (o.reason === 'same' && !timeouts[d]) s.reads[d]++;
  const rec = {
    attacker: a, zone, play: choices[a], call: choices[d], ...o, numbers: [att[p], def[q]],
    justUsed: [s.used[a].play === choices[a], s.used[d].call === choices[d]], attack: s.attack, extra: s.extra,
  };
  s.used[a].play = choices[a];
  s.used[d].call = choices[d];
  s.history.push(rec);
  events.push({ type: 'move', ...rec, numbers: rec.numbers.slice(), justUsed: rec.justUsed.slice(), timeouts });
  if (o.to !== null && o.to < 3) { s.zone = o.to; return; }
  if (o.to === 3) { s.score[a]++; events.push({ type: 'goal', seat: a, score: s.score.slice(), play: choices[a], zone }); }
  events.push({ type: 'attack_end', seat: a, result: o.result, zone, score: s.score.slice() });
  nextAttack(s, events);
}

function nextAttack(s, events) {
  const c = s.config, n = c.attacks, [x, y] = s.score;
  s.attack++;
  if (!s.extra) {
    if (s.attack < 2 * n) {
      if (s.attack === n) events.push({ type: 'half', score: s.score.slice() });
      return startAttack(s, (s.attack + (s.attack >= n && n % 2 === 0 ? 1 : 0)) % 2, 0, events);
    }
    if (x !== y) return finish(s, events, x > y ? 0 : 1, 'goals');
  } else {
    if ((s.attack - 2 * n) % 2) return startAttack(s, 1 - s.attacker, c.extraZone, events);
    if (x !== y) return finish(s, events, x > y ? 0 : 1, 'extra_time');
  }
  if (s.extra < c.extraRounds) {
    s.extra++;
    const first = (s.extra - 1) % 2;
    events.push({ type: 'extra_time', round: s.extra, rounds: c.extraRounds, first, score: s.score.slice() });
    return startAttack(s, first, c.extraZone, events);
  }
  const [m, k] = s.reads;
  finish(s, events, m === k ? null : m > k ? 0 : 1, m === k ? 'draw' : 'reads', { reads: s.reads.slice() });
}

const game = { legal, defaultChoice };
/** opts.timeouts = [bool, bool]. Returns { state, events } or { state, events: [], error }. */
export const resolve = (s, c0, c1, opts) => resolveWith(game, s, c0, c1, opts, play);
export const leave = (s, seat) => leaveWith(s, seat);

/** What the numbers alone say each side is likely to do (section 4). Knows nothing of choices, habits or bots. */
export function likely(att, def, zone, c) {
  const k = c.suggest, A = N.map((p) => N.map((q) => k.stakes[outcome(att, def, zone, p, q, c).result]));
  const playOf = (w) => soft(N.map((p) => N.reduce((x, q) => x + w[q] * A[p][q], 0)), k.t);
  const callOf = (w) => soft(N.map((q) => -N.reduce((x, p) => x + w[p] * A[p][q], 0)), k.t);
  const mix = (w) => w.map((x) => 0.25 + 0.25 * x);
  return { call: callOf(mix(playOf(THIRDS))), play: playOf(mix(callOf(THIRDS))) };
}

/** The line and the three blocks. The names are always in card order. */
function suggestion(view) {
  const c = view.config, mine = view.role === 'attack', keys = mine ? CALLS : PLAYS;
  const w = likely(view.att, view.def, view.zone, c)[mine ? 'call' : 'play'], top = Math.max(...w), near = N.filter((i) => top - w[i] <= c.suggest.near);
  // Names that count as level get blocks of the same width.
  const level = near.reduce((x, i) => x + w[i], 0) / near.length, chance = N.map((i) => (near.includes(i) ? level : w[i]));
  const names = near.length === 3 ? [] : near.map((i) => keys[i]), numbers = mine ? view.def : view.att, last = mine ? view.used.call : view.used.play;
  const words = names.map((k) => LABELS.rows[k][view.zone]);
  return {
    case: ['one', 'two', 'even'][near.length - 1], names, words, text: words.length ? `Numbers suggest ${words.join(' or ')}` : 'Numbers are even',
    blocks: keys.map((rival, i) => ({ rival, word: LABELS.rows[rival][view.zone], number: numbers[i], justUsed: last === rival, width: c.suggest.width[0] + c.suggest.width[1] * chance[i] })),
  };
}

export function getPlayerView(s, seat) {
  const n = s.config.attacks, left = [0, 0], mine = s.attacker === seat, d = 1 - s.attacker;
  if (!s.extra) for (let i = s.attack; i < 2 * n; i++) left[(i + (i >= n && n % 2 === 0 ? 1 : 0)) % 2]++;
  const base = baseView(game, s, seat), past = s.history.filter((h) => (h.attacker === seat) === mine).map((h) => (mine ? h.call : h.play));
  const view = {
    ...base, role: mine ? 'attack' : 'defend', attacker: s.attacker, zone: s.zone, ...cards(s),
    used: { play: s.used[s.attacker].play, call: s.used[d].call },
    ...count(s), attack: s.attack, attacksLeft: left, extra: s.extra, reads: s.reads.slice(),
    // Never in the view: numbers of a zone not reached yet, in this round or a later one (B12).
    usedSoFar: (mine ? CALLS : PLAYS).map((k) => past.filter((x) => x === k).length), recent: lastSix(past),
    // Every attack that has ended, in order: for the rows of balls.
    attacks: s.history.filter((h) => h.to === null || h.to === 3).map((h) => ({ seat: h.attacker, extra: h.extra, goal: h.to === 3 })),
    lastChance: base.myTimeouts + 1 >= s.config.maxTimeouts || base.myTimeoutsTotal + 1 >= s.config.maxTimeoutsTotal,
  };
  view.cards = (mine ? PLAYS : CALLS).map((k) => preview(view, k));
  view.suggest = suggestion(view);
  view.last = s.history.length ? reveal(s.history.at(-1), seat) : null;
  return view;
}

/** Everything one card prints: its name, its number, and one result for each rival choice. */
export function preview(view, choice) {
  const mine = view.role === 'attack', i = (mine ? PLAYS : CALLS).indexOf(choice);
  const against = (mine ? CALLS : PLAYS).map((rival, j) => {
    const { result } = outcome(view.att, view.def, view.zone, mine ? i : j, mine ? j : i, view.config);
    return { rival, word: LABELS.rows[rival][view.zone], result, label: LABELS.results[result], good: (result === 'stopped') !== mine };
  });
  return {
    choice, name: mine ? LABELS.plays[choice][view.zone] : LABELS.calls[choice], number: (mine ? view.att : view.def)[i],
    justUsed: (mine ? view.used.play : view.used.call) === choice,
    dead: !against.some((x) => x.good), against,
  };
}

const STOPPED_BY = { wings: 'guarded the wings', pack: 'packed the middle', press: 'pressed the ball' };
/** The end of a move, for one seat. m is a `move` event, or a line of history (then nobody is marked "Time up"). */
export function reveal(m, seat) {
  const mine = m.attacker === seat, P = LABELS.plays[m.play][m.zone], C = LABELS.short[m.call], [a, d] = m.numbers, tag = m.result === 'stopped' ? (mine ? 'Ball lost.' : 'Your ball.') : '';
  const say = m.reason === 'same' ? `${mine ? 'They' : 'You'} ${STOPPED_BY[m.call]}.` : m.reason === 'lower' ? `${C} ${d} beat ${P} ${a}.`
    : `${P} ${a} beat ${C} ${d}.${m.reason === 'through' ? ' Clean through!' : ''}`;
  const card = (side) => ({
    choice: side ? m.call : m.play, name: side ? LABELS.calls[m.call] : P, number: m.numbers[side], justUsed: m.justUsed[side],
    timeUp: !!m.timeouts?.[side ? 1 - m.attacker : m.attacker],
  });
  return { word: m.result.toUpperCase(), good: (m.result === 'stopped') !== mine, line: tag ? `${say} ${tag}` : say, say, tag, result: m.result, reason: m.reason, zone: m.zone, to: m.to, mine: card(mine ? 0 : 1), rival: card(mine ? 1 : 0) };
}

export function caption(e, seat) {
  if (e.type === 'move') { const { word, line } = reveal(e, seat); return `${word}. ${line}`; }
  if (e.type === 'attack_start') return `${who(e.seat, seat)} attack from ${ZONES[e.zone]}. ${e.extra ? 'Extra time' : 'Attack'} ${e.number} of ${e.of}`;
  if (e.type === 'attack_end') return '';
  if (e.type === 'extra_time') return 'One attack each, from the Final third.';
  if (e.type === 'match_end' && e.how === 'reads') return `${e.winner === seat ? 'You win' : 'You lose'}, ${scoreText(e.score, seat)}. Level. More colour matches in defence wins.`;
  return commonCaption(e, seat);
}
