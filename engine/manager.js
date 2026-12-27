// The Gaffer (GDD section 3). Pure rules.
import { rng, shuffle, baseState, baseView, resolveWith, leaveWith, finish, lastSix, commonCaption, clone, scoreText } from './shared.js';

export const id = 'manager';
export const STYLES = ['press', 'keep', 'break'];
export const STYLE_NAMES = { press: 'High press', keep: 'Keep the ball', break: 'Hit on the break' };
export const FORMATIONS = ['Defensive 5-4-1', 'Balanced 4-4-2', 'Attacking 3-4-3'];
export const POSITIONS = ['Defender', 'Midfielder', 'Forward'];
export const CHANGES = ['none', 'up', 'down', 'sub0', 'sub1'];

export const config = {
  spells: 6, extraSpells: 1, minutes: 15, maxTimeouts: 3, maxTimeoutsTotal: 5,
  clock: { draft: 12, formation: 10, spell: 20 },
  cards: [{ rating: 87, stamina: 'low' }, { rating: 84, stamina: 'medium' }, { rating: 80, stamina: 'high' }],
  benchCards: [{ rating: 86, stamina: 'low' }, { rating: 84, stamina: 'medium' }, { rating: 82, stamina: 'high' }],
  tire: { low: 5, medium: 3, high: 1 }, pressTire: 2,
  bar: 100, base: 16, win: 36, lose: 20, shape: 8, fav: 2, favFrom: 72, minGain: 5,
};

/** Press beats Keep, Keep beats Break, Break beats Press. */
export const beats = (a, b) => (STYLES.indexOf(a) + 1) % 3 === STYLES.indexOf(b);
export const strength = (p) => p.rating - p.tired;

export function create({ seed = 1, config: over } = {}) {
  const s = baseState(id, seed, config, over, 'draft');
  const r = rng(seed);
  s.boards = [0, 1, 2, 3, 4].map((round) => {
    const cards = shuffle(round < 3 ? s.config.cards : s.config.benchCards, r), favs = shuffle(STYLES, r);
    return cards.map((c, i) => ({ id: `${round}-${i}`, pos: round < 3 ? round : i, rating: c.rating, stamina: c.stamina, fav: favs[i] }));
  });
  Object.assign(s, { round: 0, picks: [[], []], sides: null, spell: 0, extra: 0 });
  return s;
}

/** Changes a side may make now. */
export function changesFor(side) {
  return CHANGES.filter((c) => c === 'none' || (c === 'up' && side.shape < 2) || (c === 'down' && side.shape > 0)
    || (c === 'sub0' && side.bench[0]) || (c === 'sub1' && side.bench[1]));
}

export function legal(s, seat) {
  if (s.phase === 'over') return [];
  if (s.phase !== 'spell') return [0, 1, 2];
  return changesFor(s.sides[seat]).flatMap((change) => STYLES.map((style) => ({ style, change })));
}

export function defaultChoice(s, seat) {
  if (s.phase === 'over') return null;
  if (s.phase === 'draft') return Math.max(0, s.boards[s.round].findIndex((c) => c.stamina === 'medium'));
  if (s.phase === 'formation') return 1;
  return { style: s.sides[seat].style ?? 'keep', change: 'none' };
}

/** The side after its change, before the spell is played. */
export function applyChange(side, { style, change }) {
  const n = { ...side, style, line: side.line.slice(), bench: side.bench.slice() };
  if (change === 'up') n.shape++;
  if (change === 'down') n.shape--;
  if (change === 'sub0' || change === 'sub1') {
    const i = change === 'sub0' ? 0 : 1, p = side.bench[i];
    n.line[p.pos] = { ...p, tired: 0 };
    n.bench[i] = null;
  }
  return n;
}

/** What the men on the pitch who like this style add to the gain: more when strong and fresh, never less than 0 (C9). */
export const menBonus = (line, style, c) => line.reduce((sum, p) => sum + (p.fav === style ? c.fav * Math.max(0, strength(p) - c.favFrom) : 0), 0);

/** Pressure gained by me (C9). All whole numbers. */
export function gain(me, them, c) {
  const v = c.base + (beats(me.style, them.style) ? c.win : 0) - (beats(them.style, me.style) ? c.lose : 0)
    + strength(me.line[2]) - strength(them.line[0]) + Math.floor((strength(me.line[1]) - strength(them.line[1])) / 2)
    + c.shape * (me.shape - 1 + them.shape - 1) + menBonus(me.line, me.style, c);
  return Math.max(c.minGain, v);
}

/** Plays one spell: changes, Pressure, goals, tiredness (C7). Returns new sides, gains and goals. */
export function playSpell(a, b, ca, cb, c) {
  const x = applyChange(a, ca), y = applyChange(b, cb), gains = [gain(x, y, c), gain(y, x, c)], goals = [0, 0];
  const sides = [x, y].map((s, i) => {
    let bar = s.bar + gains[i];
    while (bar >= c.bar) { bar -= c.bar; goals[i]++; }
    return { ...s, bar, line: s.line.map((p) => ({ ...p, tired: p.tired + c.tire[p.stamina] + (s.style === 'press' ? c.pressTire : 0) })) };
  });
  return { sides, gains, goals };
}

function play(s, choices, events, timeouts) {
  const c = s.config;
  if (s.phase === 'draft') {
    // Picks and timeouts stay secret until the draft is done: the default pick is public knowledge.
    [0, 1].forEach((i) => s.picks[i].push(s.boards[s.round][choices[i]]));
    events.push({ type: 'draft_picked', round: s.round });
    if (++s.round === s.boards.length) { s.phase = 'formation'; events.push({ type: 'squads', squads: clone(s.picks) }); }
    return;
  }
  if (s.phase === 'formation') {
    s.sides = [0, 1].map((i) => ({
      line: s.picks[i].slice(0, 3).map((p) => ({ ...p, tired: 0 })), bench: s.picks[i].slice(3).map((p) => ({ ...p })),
      shape: choices[i], style: null, bar: 0,
    }));
    s.phase = 'spell';
    events.push({ type: 'kick_off', formations: choices.slice(), timeouts });
    return;
  }
  const o = playSpell(s.sides[0], s.sides[1], choices[0], choices[1], c);
  const from = s.sides.map((x) => x.bar);
  const subs = choices.map((ch, i) => (ch.change.startsWith('sub') ? { on: s.sides[i].bench[+ch.change[3]], off: s.sides[i].line[s.sides[i].bench[+ch.change[3]].pos] } : null));
  s.sides = o.sides;
  s.history.push({ spell: s.spell, choices: clone(choices), gains: o.gains, goals: o.goals, extra: s.extra });
  const better = beats(choices[0].style, choices[1].style) ? 0 : beats(choices[1].style, choices[0].style) ? 1 : null;
  events.push({
    type: 'spell', spell: s.spell, minute: s.spell * c.minutes, extra: s.extra, choices: clone(choices), subs: clone(subs), timeouts,
    styleWinner: better, reason: better === null ? 'same_style' : 'style_beats', gains: o.gains.slice(), barsFrom: from, bars: s.sides.map((x) => x.bar), goals: o.goals.slice(),
  });
  for (const i of [0, 1]) for (let g = 0; g < o.goals[i]; g++) { s.score[i]++; events.push({ type: 'goal', seat: i, score: s.score.slice() }); }
  s.spell++;
  const [x, y] = s.score;
  if (s.spell < c.spells) {
    if (s.spell * 2 === c.spells) events.push({ type: 'half', score: s.score.slice() });
    return;
  }
  if (x !== y) return finish(s, events, x > y ? 0 : 1, s.extra ? 'extra_time' : 'goals');
  if (s.extra < c.extraSpells) { s.extra++; events.push({ type: 'extra_time', round: s.extra, rounds: c.extraSpells, score: s.score.slice() }); return; }
  const [p, q] = s.sides.map((z) => z.bar);
  finish(s, events, p === q ? null : p > q ? 0 : 1, p === q ? 'draw' : 'bar', { bars: [p, q] });
}

const game = { legal, defaultChoice };
export const resolve = (s, c0, c1, opts) => resolveWith(game, s, c0, c1, opts, play);
export const leave = (s, seat) => leaveWith(s, seat);

export function getPlayerView(s, seat) {
  const draft = s.phase === 'draft';
  // A match that ends during the draft keeps the rival's picks hidden, except from the rival.
  const open = s.picks[0].length === s.boards.length;
  return {
    ...baseView(game, s, seat), round: s.round, board: draft ? clone(s.boards[s.round]) : null, myPicks: clone(s.picks[seat]),
    squads: open ? clone(s.picks) : null, sides: clone(s.sides), spell: s.spell, extra: s.extra,
    spellsLeft: s.extra ? 1 : s.config.spells - s.spell, minute: s.spell * s.config.minutes,
    recent: lastSix(s.history.map((h) => h.choices[1 - seat].style)),
  };
}

/**
 * draft: the card. formation: its name and what it does to both bars each spell.
 * spell: both bars after the spell against each rival style, if they change nothing, what a sub adds,
 * and what my own men add to this style once the change is made.
 */
export function preview(view, choice) {
  const c = view.config;
  if (view.phase === 'draft') return { choice, card: view.board[choice] };
  if (view.phase === 'formation') return { choice, name: FORMATIONS[choice], bothGainPerSpell: c.shape * (choice - 1) };
  const me = view.sides[view.seat], them = view.sides[view.rival];
  let sub = null;
  if (choice.change.startsWith('sub')) {
    const on = me.bench[+choice.change[3]], off = me.line[on.pos];
    sub = { on, off, rating: on.rating, adds: on.rating - strength(off) };
  }
  return {
    choice, note: 'If they change nothing', sub,
    menBonus: menBonus(applyChange(me, choice).line, choice.style, c),
    // My own tiredness when the spell is over: defender, midfielder, forward.
    tiredAfter: playSpell(me, them, choice, { style: 'keep', change: 'none' }, c).sides[0].line.map((p) => p.tired),
    against: STYLES.map((rival) => {
      const o = playSpell(me, them, choice, { style: rival, change: 'none' }, c);
      return { rival, myGain: o.gains[0], theirGain: o.gains[1], myBar: o.sides[0].bar, theirBar: o.sides[1].bar, myGoals: o.goals[0], theirGoals: o.goals[1] };
    }),
  };
}

export function caption(e, seat) {
  if (e.type === 'spell') {
    const m = STYLE_NAMES[e.choices[seat].style], t = STYLE_NAMES[e.choices[1 - seat].style], g = `Pressure: you +${e.gains[seat]}, they +${e.gains[1 - seat]}`;
    if (e.styleWinner === null) return `Both ${m}. ${g}`;
    return e.styleWinner === seat ? `Your ${m} beats their ${t}. ${g}` : `Their ${t} beats your ${m}. ${g}`;
  }
  if (e.type === 'draft_picked') return `Round ${e.round + 1} picked`;
  if (e.type === 'squads') return 'The squads are in';
  if (e.type === 'kick_off') return `Kick-off. You: ${FORMATIONS[e.formations[seat]]}. They: ${FORMATIONS[e.formations[1 - seat]]}`;
  if (e.type === 'extra_time') return `${scoreText(e.score, seat)} after 90 minutes. One more spell, then the fuller bar wins`;
  return commonCaption(e, seat);
}
