// Build-Up (GDD section 1). Pure rules.
import { rng, shuffle, baseState, baseView, resolveWith, leaveWith, finish, lastSix, commonCaption, who } from './shared.js';

export const id = 'attack';
export const PLAYS = ['wide', 'middle', 'direct'];
export const CALLS = ['wings', 'pack', 'press'];
export const ZONES = ['Midfield', 'Final third', 'Box'];
/** Call number that a play always beats. Play i is always stopped by call i. */
export const ALWAYS = [1, 2, 0];
export const LABELS = {
  plays: {
    wide: ['Down the wing', 'Beat the full-back', 'Far-post header'],
    middle: ['Through the middle', 'One-two', 'Cut-back'],
    direct: ['Long ball', 'Long shot', 'Blast it'],
  },
  calls: { wings: 'Guard the wings', pack: 'Pack the middle', press: 'Press the ball' },
  attackers: ['Playmaker', 'Winger', 'Striker'],
  defenders: ['Anchor', 'Full-back', 'Centre-back'],
};

export const config = {
  attacks: 5, extraRounds: 5, maxTimeouts: 3, maxTimeoutsTotal: 5,
  clock: { move: 12 },
  att: [8, 7, 5], def: [8, 6, 5],
  difficulty: [[0, 0, 1], [0, 0, 2], [0, 0, 0]],
  setup: 2, keep: 2, heldAt: -1, big: 3, counterSpace: 1,
  extraStart: { zone: 1, space: 1 },
};

/** What a play does against a call. pos = { zone, space, setup: 0-2 or null, held }. Used by rules, previews and bots. */
export function outcome(att, def, pos, p, d, c) {
  const { zone, space, setup, held } = pos;
  const m = att[zone][p] + space + (setup === p ? c.setup : 0) - def[zone][d] - c.difficulty[zone][p];
  const next = (p + 1) % 3;
  const move = (z, sp, h = held) => ({ zone: z, space: sp, setup: next, held: h });
  const cell = p === d ? 'stopped' : ALWAYS[p] === d ? 'always' : 'ratings';
  const lost = (reason) => ({ result: 'lost', cell, reason, m });
  const hold = (reason) => (held ? { ...lost('held_twice') } : { result: 'held', cell, reason, m, pos: move(zone, 0, true) });
  if (cell === 'stopped') return m >= c.keep ? hold('read_but_kept') : lost('read');
  if (cell === 'ratings' && m < 0) return m >= c.heldAt ? hold('ratings_close') : lost('ratings_lose');
  const reason = cell === 'always' ? 'beats_call' : 'ratings_win';
  if (zone === 2) return { result: 'goal', cell, reason, m };
  if (zone === 1 && p === 2) return cell === 'always' && m < 0 ? { result: 'corner', cell, reason, m, pos: move(2, 1) } : { result: 'goal', cell, reason, m };
  const bonus = cell === 'always' && m >= c.big ? 1 : 0;
  return { result: 'works', cell, reason, m, pos: p === 2 ? move(2, bonus) : move(zone + 1, 1 + bonus) };
}

export function create({ seed = 1, config: over } = {}) {
  const s = baseState(id, seed, config, over, 'move');
  const r = rng(seed);
  s.att = [0, 1, 2].map(() => shuffle(s.config.att, r));
  s.def = [0, 1, 2].map(() => shuffle(s.config.def, r));
  Object.assign(s, { attack: 0, extra: 0, reads: [0, 0], defended: [0, 0] });
  startAttack(s, 0, 0, 0, false);
  return s;
}

function startAttack(s, seat, zone, space, counter, events) {
  Object.assign(s, { attacker: seat, zone, space, setup: null, held: false, counter });
  events?.push({ type: 'attack_start', seat, zone, space, counter, attack: s.attack, extra: s.extra });
}

export const legal = (s, seat) => (s.phase === 'over' ? [] : (seat === s.attacker ? PLAYS : CALLS).slice());

export function defaultChoice(s, seat) {
  if (s.phase === 'over') return null;
  const v = PLAYS.map((n, p) => s.att[s.zone][p] + (s.setup === n ? s.config.setup : 0) - s.config.difficulty[s.zone][p]);
  const best = v.indexOf(Math.max(...v));
  return seat === s.attacker ? PLAYS[best] : CALLS[best];
}

const position = (s) => ({ zone: s.zone, space: s.space, held: s.held, setup: s.setup === null ? null : PLAYS.indexOf(s.setup) });

function play(s, choices, events, timeouts) {
  const a = s.attacker, d = 1 - a, c = s.config;
  const p = PLAYS.indexOf(choices[a]), q = CALLS.indexOf(choices[d]);
  const zone = s.zone, o = outcome(s.att, s.def, position(s), p, q, c);
  s.defended[d]++;
  if (o.cell === 'stopped' && !timeouts[d]) s.reads[d]++;
  const rec = { attacker: a, zone, play: choices[a], call: choices[d], result: o.result, attack: s.attack, extra: s.extra };
  s.history.push(rec);
  events.push({
    type: 'move', ...rec, cell: o.cell, reason: o.reason, margin: o.m, timeouts,
    ratings: [s.att[zone][p], s.def[zone][q]], usedSetup: s.setup === choices[a],
    to: o.pos ? o.pos.zone : null, space: o.pos ? o.pos.space : null, setup: o.pos ? PLAYS[o.pos.setup] : null,
  });
  if (o.pos) { Object.assign(s, { ...o.pos, setup: PLAYS[o.pos.setup] }); return; }
  if (o.result === 'goal') { s.score[a]++; events.push({ type: 'goal', seat: a, score: s.score.slice(), play: choices[a], zone }); }
  events.push({ type: 'attack_end', seat: a, result: o.result, zone, score: s.score.slice() });
  nextAttack(s, events, o.result === 'lost' && zone === 0);
}

function nextAttack(s, events, lostInMidfield) {
  const c = s.config, n = c.attacks, [x, y] = s.score;
  s.attack++;
  if (!s.extra) {
    if (s.attack < 2 * n) {
      const half = s.attack >= n ? 1 : 0, start = s.attack === n;
      if (start) events.push({ type: 'half', score: s.score.slice() });
      const counter = lostInMidfield && !start;
      return startAttack(s, (s.attack + (half && n % 2 === 0 ? 1 : 0)) % 2, 0, counter ? c.counterSpace : 0, counter, events);
    }
    if (x !== y) return finish(s, events, x > y ? 0 : 1, 'goals');
  } else {
    if ((s.attack - 2 * n) % 2) return startAttack(s, 1 - s.attacker, c.extraStart.zone, c.extraStart.space, false, events);
    if (x !== y) return finish(s, events, x > y ? 0 : 1, 'extra_time');
  }
  if (s.extra < c.extraRounds) {
    s.extra++;
    const first = (s.extra - 1) % 2;
    events.push({ type: 'extra_time', round: s.extra, rounds: c.extraRounds, first, score: s.score.slice() });
    return startAttack(s, first, c.extraStart.zone, c.extraStart.space, false, events);
  }
  // Share of right reads: reads / moves defended, compared without dividing.
  const r0 = s.reads[0] * s.defended[1], r1 = s.reads[1] * s.defended[0];
  const extra = { reads: s.reads.slice(), defended: s.defended.slice() };
  finish(s, events, r0 === r1 ? null : r0 > r1 ? 0 : 1, r0 === r1 ? 'draw' : 'reads', extra);
}

const game = { legal, defaultChoice };
/** opts.timeouts = [bool, bool]. Returns { state, events } or { state, events: [], error }. */
export const resolve = (s, c0, c1, opts) => resolveWith(game, s, c0, c1, opts, play);
export const leave = (s, seat) => leaveWith(s, seat);

export function getPlayerView(s, seat) {
  const n = s.config.attacks, left = [0, 0];
  if (!s.extra) for (let i = s.attack; i < 2 * n; i++) left[(i + (i >= n && n % 2 === 0 ? 1 : 0)) % 2]++;
  const attacking = s.attacker === seat;
  return {
    ...baseView(game, s, seat), role: attacking ? 'attack' : 'defend', attacker: s.attacker,
    att: s.att.map((x) => x.slice()), def: s.def.map((x) => x.slice()),
    zone: s.zone, space: s.space, setup: s.setup, held: s.held, counter: s.counter,
    attack: s.attack, attacksLeft: left, extra: s.extra, reads: s.reads.slice(), defended: s.defended.slice(),
    recent: lastSix(s.history.filter((h) => (h.attacker === seat) === attacking).map((h) => (attacking ? h.call : h.play))),
  };
}

const show = (o) => (o.result === 'works' ? ZONES[o.pos.zone] : { goal: 'Goal', held: 'Held up', lost: 'Lost', corner: 'Corner' }[o.result]);

/**
 * The three printed results of an option, one per rival choice (GDD 1.4). The margin is left out on purpose.
 * extra: what is added to the attacker's rating (Space + set-up - difficulty); 0 for the defender.
 */
export function preview(view, choice) {
  const mine = view.role === 'attack', i = (mine ? PLAYS : CALLS).indexOf(choice);
  return {
    choice, rating: (mine ? view.att : view.def)[view.zone][i], setup: mine && view.setup === choice,
    extra: mine ? view.space + (view.setup === choice ? view.config.setup : 0) - view.config.difficulty[view.zone][i] : 0,
    against: (mine ? CALLS : PLAYS).map((rival, j) => {
      const o = outcome(view.att, view.def, position(view), mine ? i : j, mine ? j : i, view.config);
      return { rival, result: o.result, label: show(o), space: o.pos ? o.pos.space : null };
    }),
  };
}

const WHY = {
  read: 'Read it', read_but_kept: 'Read it, but they keep the ball', held_twice: 'Held up a second time', beats_call: 'Wrong call',
  ratings_win: 'Ratings win it', ratings_close: 'Too close to call', ratings_lose: 'Ratings stop it',
};
export function caption(e, seat) {
  if (e.type === 'move') {
    const name = LABELS.plays[e.play][e.zone], r = { goal: 'goal', works: `into the ${ZONES[e.to]}`, held: 'held up', lost: 'ball lost', corner: 'corner' }[e.result];
    return `${name} v ${LABELS.calls[e.call]}: ${r}. ${WHY[e.reason]}`;
  }
  if (e.type === 'attack_start') return `${who(e.seat, seat)} attack from ${ZONES[e.zone]}${e.counter ? '. Counter-attack: Space 1' : ''}`;
  if (e.type === 'attack_end') return e.result === 'lost' ? `${who(e.seat, seat)} lose the ball` : '';
  if (e.type === 'extra_time') return `Extra time, round ${e.round} of ${e.rounds}. One attack each from the Final third`;
  return commonCaption(e, seat);
}
