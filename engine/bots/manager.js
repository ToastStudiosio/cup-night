import { pick, soft, solve, normalise } from '../shared.js';
import { STYLES, changesFor, playSpell, menBonus } from '../manager.js';
import { best } from './memo.js';
import { READ, read, lean, answer } from './reader.js';

export const knobs = {
  easy: { random: 0.2, t: 0.8, bonusPer: 12, answer: 3, seen: 0.3, seenTwice: 0.6, attack: 0.5, defend: 0.4, sub: 0.6, tired: 8 },
  hard: { ...READ, from: 0.3, max: 0.6, t: 0.06 },
};
const N = [0, 1, 2];
const actions = (side) => changesFor(side).flatMap((change) => STYLES.map((style) => ({ style, change })));
const bonuses = (line, c) => STYLES.map((s) => menBonus(line, s, c));

/** Draft: men who like the same style. Rating and stamina balance out. extra(card) adds a preference. */
export function draftPick(v, r, extra = () => 0) {
  return best(v.board.map((x) => 3 * v.myPicks.filter((p) => p.fav === x.fav).length + r() * 3 + extra(x)));
}

export function easy(v, r, memory = {}) {
  const k = (memory.knobs ?? knobs).easy;
  if (v.phase === 'draft') return Math.floor(r() * v.board.length);
  if (v.phase === 'formation') return Math.floor(r() * 3);
  const me = v.sides[v.seat];
  if (r() < k.random) return v.legal[Math.floor(r() * v.legal.length)];
  const f = bonuses(me.line, v.config).map((x) => x / k.bonusPer), h = v.history.map((x) => STYLES.indexOf(x.choices[v.rival].style)), n = h.length;
  if (n && r() < (n > 1 && h[n - 1] === h[n - 2] ? k.seenTwice : k.seen)) f[(h[n - 1] + 2) % 3] += k.answer;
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
  const { trust, expected } = read(memory.read ??= {}, guesses, n ? theirs[n - 1] : null, k);
  // Spread the expected styles over his changes in the solved mix's proportions.
  const q = O.map((o, j) => (base[si[j]] > 1e-6 ? (g.q[j] * expected[si[j]]) / base[si[j]] : o.change === 'none' ? expected[si[j]] : 0));
  return A[answer(g.p, M.map((row) => row.reduce((x, y, j) => x + y * q[j], 0)), trust, k.t, r)];
}
