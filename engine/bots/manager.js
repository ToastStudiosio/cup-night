import { pick, soft, solve, normalise } from '../shared.js';
import { STYLES, changesFor, playSpell, menBonus } from '../manager.js';
import { best } from './memo.js';
import { READ, read, lean, answer } from './reader.js';

/**
 * easy: seen = chance to notice a style used 1, 2, 3 or more spells in a row, round = the same for a pattern over 2 or 3 spells
 * that was right 0, 1, 2 or more times, men = chance to look at whom the rival's men suit when he noticed nothing, answer = how hard
 * he then leans to what beats it, drafts = share of picks that look for one favourite style.
 * hard: fits = trust in patterns of 1 (a repeat), 2 and 3 spells that were right 0, 1, 2, 3 or more times, squad = trust before the first spell
 * that a rival with 0 to 5 men of one favourite plays it. t = how loosely he answers. Results: sim/MANAGER_RESULTS.md.
 */
export const knobs = {
  easy: { random: 0.2, t: 0.8, bonusPer: 12, answer: 5, seen: [0.1, 0.55, 1], round: [0, 0.6, 0.9], men: 0.25, drafts: 0.6, attack: 0.5, defend: 0.4, sub: 0.5, tired: 8 },
  hard: { ...READ, from: 0.3, max: 0.6, t: 0.11, fits: [[0.1, 0.4, 0.7, 0.75], [0, 0.3, 0.6, 0.7], [0, 0.3, 0.6, 0.7]], squad: [0, 0, 0, 0, 0.2, 0.3] },
};
const N = [0, 1, 2];
const actions = (side) => changesFor(side).flatMap((change) => STYLES.map((style) => ({ style, change })));
const bonuses = (line, c) => STYLES.map((s) => menBonus(line, s, c));

/** How many spells in a row the last style has been used. */
const run = (h) => { let i = h.length; while (i && h[i - 1] === h[h.length - 1]) i--; return h.length - i; };

/**
 * Patterns that come round every 1, 2 or 3 spells: 1 is a repeat. Returns [{ next, seen }]: the style that comes next if the
 * pattern goes on, and how many spells in a row, up to the last, it was right.
 */
export const patterns = (h) => [1, 2, 3].filter((p) => h.length >= p).map((p) => {
  let seen = 0;
  while (h.length - 1 - seen - p >= 0 && h[h.length - 1 - seen] === h[h.length - 1 - seen - p]) seen++;
  return { next: h[h.length - p], seen };
});

/** Draft: men who like the same style. Rating and stamina balance out. extra(card) adds a preference. */
export function draftPick(v, r, extra = () => 0) {
  return best(v.board.map((x) => 3 * v.myPicks.filter((p) => p.fav === x.fav).length + r() * 3 + extra(x)));
}

export function easy(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).easy;
  if (v.phase === 'draft') return r() < k.drafts ? draftPick(v, r) : Math.floor(r() * v.board.length);
  if (v.phase === 'formation') return Math.floor(r() * 3);
  const me = v.sides[v.seat];
  if (r() < k.random) return v.legal[Math.floor(r() * v.legal.length)];
  const f = bonuses(me.line, v.config).map((x) => x / k.bonusPer), h = v.history.map((x) => STYLES.indexOf(x.choices[v.rival].style)), n = h.length;
  // A pattern over 2 or 3 spells that has come round, if he sees it; else the last style again.
  const round = patterns(h).slice(1).sort((x, y) => y.seen - x.seen)[0], again = n ? run(h) : 0;
  if (round && round.seen > again - 1 && r() < k.round[Math.min(round.seen, k.round.length - 1)]) f[(round.next + 2) % 3] += k.answer;
  else if (n && r() < k.seen[Math.min(again, k.seen.length) - 1]) f[(h[n - 1] + 2) % 3] += k.answer;
  else if (r() < k.men) f[(best(bonuses(v.sides[v.rival].line, v.config)) + 2) % 3] += k.answer;
  const style = STYLES[pick(soft(f, k.t), r)], lead = v.score[v.seat] - v.score[v.rival];
  let change = 'none';
  if (v.spellsLeft <= 3 && lead < 0 && me.shape < 2 && r() < k.attack) change = 'up';
  else if (v.spellsLeft <= 2 && lead > 0 && me.shape > 0 && r() < k.defend) change = 'down';
  else for (const i of [0, 1]) if (me.bench[i] && me.line[me.bench[i].pos].tired >= k.tired && r() < k.sub) change = `sub${i}`;
  return { style, change };
}

const SPREAD = [-1.3, -0.5, 0, 0.5, 1.3];
/** Projects both bars to full time from sides x and y with n spells left. Higher is better for x. */
export function outlook(x, y, gx, gy, n, c) {
  const mark = (g1, b1, g2, b2) => (g1 !== g2 ? Math.sign(g1 - g2) : 0.6 * Math.sign(b1 - b2));
  if (n === 0) return mark(gx, x.bar, gy, y.bar);
  const total = (p, k, tired) => k * (p.rating - tired) - ((c.tire[p.stamina] + 0.33 * c.pressTire) * k * (k - 1)) / 2;
  const lines = (s) => s.line.map((p, pos) => {
    let b = total(p, n, p.tired);
    for (const z of s.bench) if (z && z.pos === pos) for (let k = 1; k < n; k++) b = Math.max(b, total(p, k, p.tired) + total(z, n - k, 0));
    return b;
  });
  const lx = lines(x), ly = lines(y), open = c.shape * (x.shape + y.shape - 2) * n;
  // What a side's favourite styles are still worth, as its men tire.
  const fav = (s) => {
    let t = 0;
    for (let k = 0; k < n; k++) {
      const line = s.line.map((p) => ({ ...p, tired: p.tired + k * (c.tire[p.stamina] + 0.33 * c.pressTire) })), [a, b, d] = bonuses(line, c).sort((q, z) => z - q);
      t += 0.5 * a + 0.3 * b + 0.2 * d;
    }
    return t;
  };
  const G = (a, b, s) => c.base * n + a[2] - b[0] + 0.5 * (a[1] - b[1]) + open + fav(s) + ((c.win - c.lose) / 3) * n;
  const ex = G(lx, ly, x), ey = G(ly, lx, y), sd = ((0.55 * (c.win + c.lose)) / 2) * Math.sqrt(n);
  let t = 0;
  for (const i of SPREAD) {
    const bx = x.bar + ex + i * sd, g1 = gx + Math.floor(bx / c.bar), b1 = bx - Math.floor(bx / c.bar) * c.bar;
    for (const j of SPREAD) {
      const by = y.bar + ey + j * sd, f = Math.floor(by / c.bar);
      t += mark(g1, b1, gy + f, by - f * c.bar);
    }
  }
  return t / 25;
}

export function hard(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).hard;
  if (v.phase === 'draft') return draftPick(v, r);
  if (v.phase === 'formation') return Math.floor(r() * 3);
  const c = v.config, me = v.sides[v.seat], op = v.sides[v.rival], A = actions(me), O = actions(op);
  const M = A.map((a) => O.map((b) => {
    const o = playSpell(me, op, a, b, c);
    return outlook(o.sides[0], o.sides[1], v.score[v.seat] + o.goals[0], v.score[v.rival] + o.goals[1], v.spellsLeft - 1, c);
  }));
  const g = solve(M, 150);
  // Five habits a manager may have (GDD 3.6). Style i is beaten by style i + 2.
  const past = (seat) => v.history.map((x) => STYLES.indexOf(x.choices[seat].style)), theirs = past(v.rival), mine = past(v.seat);
  const n = theirs.length, beater = (s) => (s + 2) % 3, even = [1, 1, 1].map((x) => x / 3), used = [1, 1, 1], base = [0, 0, 0];
  theirs.forEach((s) => { used[s]++; });
  const si = O.map((o) => STYLES.indexOf(o.style));
  O.forEach((_, j) => { base[si[j]] += g.q[j]; });
  const last = (s) => (n ? lean(3, s) : even);
  const guesses = [
    normalise(base.map((x) => x + 0.01)), lean(3, best(bonuses(op.line, c))), normalise(used),
    last(theirs[n - 1]), last(beater(mine[n - 1])), last(beater(beater(theirs[n - 1]))),
  ];
  let { trust, expected } = read(memory.read ??= {}, guesses, n ? theirs[n - 1] : null, k);
  // The same style again and again, a pattern that comes round, or a squad picked for one style: believe it sooner, more with every spell.
  const fits = n ? patterns(theirs).map((x, i) => ({ next: x.next, sure: k.fits[i][Math.min(x.seen, k.fits[i].length - 1)] }))
    : [{ next: best(bonuses(op.line, c)), sure: k.squad[[...op.line, ...op.bench].filter((p) => p?.fav === STYLES[best(bonuses(op.line, c))]).length] }];
  const sure = Math.max(...fits.map((x) => x.sure));
  if (sure > trust) {
    // The surest counts most. Two patterns that disagree cancel out, and so does the trust.
    const w = fits.map((x) => x.sure ** 2), all = w.reduce((x, y) => x + y, 0), mix = [0, 0, 0];
    fits.forEach((x, i) => lean(3, x.next, 0.9).forEach((y, s) => { mix[s] += (y * w[i]) / all; }));
    trust = sure; expected = mix;
  }
  // Spread the expected styles over his changes in the solved mix's proportions.
  const q = O.map((o, j) => (base[si[j]] > 1e-6 ? (g.q[j] * expected[si[j]]) / base[si[j]] : o.change === 'none' ? expected[si[j]] : 0));
  return A[answer(g.p, M.map((row) => row.reduce((x, y, j) => x + y * q[j], 0)), trust, k.t, r)];
}
