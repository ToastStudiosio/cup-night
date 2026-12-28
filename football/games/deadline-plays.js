/* DEADLINE DAY, the football. Every kind of man attacks in his own ways: wingers go outside, cut inside or get a switch; strikers run through,
   head crosses or turn; midfielders win it, play one-twos or drive on. The result always comes from the engine, this only shows it.
   All written as an attack up the picture down the left. For a man on the right the script is mirrored. Times are ms on the picture's clock. */
import { lineup, id } from '../plays.js';

export const ROLE = ['GK', 'CB1', 'CB2', 'LB', 'RB', 'LM', 'CM', 'RM', 'LW', 'ST', 'RW']; // place on the pitch -> role
const SWAP = { LB: 'RB', RB: 'LB', LM: 'RM', RM: 'LM', LW: 'RW', RW: 'LW', CB1: 'CB2', CB2: 'CB1' };
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/** Which script. n counts the attacks of this man, so that the same man does not do the same thing twice running. */
export const LISTS = {
  wing: ['outside', 'inside', 'switch'], ST: ['through', 'cross', 'turn', 'over'], mid: ['win', 'onetwo', 'drive'], break: ['break'],
  dullWing: ['slide', 'read', 'charged'], dullST: ['headed', 'charged', 'read', 'long'], dullMid: ['slide', 'read', 'charged'],
};
export function scriptFor(a, n) {
  const kind = a.role === 'ST' ? 'ST' : /M$/.test(a.role) ? 'mid' : 'wing', list = a.why === 'break' ? LISTS.break : LISTS[a.word === 'little' && !a.goal ? { ST: 'dullST', mid: 'dullMid', wing: 'dullWing' }[kind] : kind];
  return list[n % list.length];
}

/** The camera while the ball is on its way: goal near the top (or the bottom for theirs), as much pitch as fits. */
export function wide(S, ms = 0) { const [a, b] = S.inset, m = S.W / 47, h = (S.H - a - b) / m; S.look_at({ x: 34, y: h / 2 - (S.flip ? 5 : 8.4), m, s: Math.min(29, Math.max(24, h * m / 14)), k: 0.13 }, ms); return S; }
function near(S, x = 34, ms = 420) { const [a, b] = S.inset, m = S.W / 38, h = (S.H - a - b) / m; S.look_at({ x: 34 + (x - 34) * 0.3, y: h / 2 - (S.flip ? 4.6 : 9), m, s: Math.min(35, h * m / 11.5), k: 0.17 }, ms); }

/**
 * a = { side, role, foes: [roles], marked, word: little half good big, goal, why, squads, script }
 * Returns { duel, shot, word, end, goal, me }: ms to when they meet, he shoots, it is decided, and all is over.
 */
export function attack(S, a) {
  const other = a.side === 'you' ? 'rival' : 'you', right = a.role[0] === 'R' || ((a.role === 'ST' || a.role === 'CM') && Math.random() < 0.5);
  S.clear(); S.b.fly = null; lineup(S, a.squads, { attack: a.side, zone: 1, now: true }); for (const m of S.men.values()) { m.act = null; m.go = null; m.at = undefined; m.shown = m.shownTo = 1; m.mood = null; m.vx = m.vy = 0; }
  const X = (x) => (right ? 68 - x : x), R = (r) => (right ? SWAP[r] ?? r : r), A = (r) => id(a.side, r), D = (r) => id(other, r), at = (t, f) => S.at(t, f), P = (k) => S.man(k), pts = (p) => p.map(([x, y]) => [X(x), y]);
  const put = (k, x, y) => { const m = P(k); m.x = m.hx = X(x); m.y = m.hy = y; m.home = [X(x), y]; m.sway = 0.06; return k; }, run = (k, p, ms, o) => S.go(k, pts(Array.isArray(p[0]) ? p : [p]), ms, o);
  const me = A(a.role), foe = D(a.foes[0]), foe2 = a.foes[1] ? D(a.foes[1]) : null, gk = D('GK'), cm = A(a.role === 'CM' ? 'LM' : 'CM'), st = A('ST'), wingL = A(R('LW')), wingR = A(R('RW')), snd = (n) => S.sound(n);
  // the second man on him, when he is double-marked: the nearest of theirs who has no name in this duel
  const extra = a.marked ? D({ LW: 'RM', RW: 'LM', ST: 'CM' }[a.role]) : null, dull = a.word === 'little' && !a.goal; let T = 0;
  S.b.show = true; S.ringOn = true; S.look(gk, 'ball'); wide(S, 0);
  // the others play along: runs into the box, and their men go with them
  const support = (t = 0) => at(t, () => { for (const [k, d, to] of [[wingR, D(R('LB')), [47, 11]], [st, D(R('CB2')), [39, 10]], [wingL, D(R('RB')), [20, 13]]]) if (k !== me && ![foe, foe2].includes(d)) { run(k, to, 1900); S.go(d, [X(to[0] - 1.5), to[1] - 3.5], 2000); } else if (k !== me) run(k, to, 1900); });
  const chase = (t, p, ms) => { if (extra) at(t, () => run(extra, p, ms)); };
  const out = (o) => ({ me, ...o });

  /* ----- how it ends ----- */
  /** x: metres from the middle as he sees it from the left side. near post is negative. */
  function finish(t, { x, h = 1.2, ms = 340, wind = 210, curl = 0, from = me, head = false, gkX = null } = {}) {
    const sx = right ? -x : x; let q = { x: sx, h }, how = 'goal';
    if (!a.goal) {
      how = a.word === 'half' ? pick(['hold', 'smother', 'hold']) : a.word === 'good' ? pick(['parry', 'parry', 'smother']) : pick(['tip', 'parry']);
      q = { hold: { x: Math.sign(sx) * 1.3, h: 2.4 }, smother: { x: Math.sign(sx) * 1.5, h: 0.4 }, parry: { x: Math.sign(sx) * 5, h: pick([0.7, 2.4, 3]) }, tip: { x: Math.sign(sx) * 4.6, h: 4.8 } }[how];
    } else q = { x: Math.sign(sx) * Math.max(5.2, Math.abs(x)), h };
    at(t - 260, () => near(S, P(from).x)); at(t, () => { if (gkX !== null) S.home(gk, X(gkX), 1.8); S.shoot(from, { x: q.x, h: q.h, ms, curl: right ? -curl : curl, wind: head ? 0 : wind, head }); });
    const hit = t + (head ? 0 : wind) + ms, lead = Math.min(ms, 330); at(hit - lead, () => S.keep(gk, { x: q.x, h: q.h, ms: lead, beaten: !!a.goal }));
    if (a.goal) { at(hit, () => { S.bulge(34 + q.x, q.h, 1.2); S.b.fly = null; S.fly([34 + q.x * 0.94, -2.1], 210, { end: 0, e: 'line' }); }); return out({ shot: t, word: hit + 80, end: hit + 340, goal: true }); }
    at(hit, () => { snd('glove'); if (how === 'parry') S.fly([34 + Math.sign(q.x) * 17, 7], 640, { high: 2 }); else if (how === 'tip') S.fly([34 + q.x * 1.3, -5], 480, { high: 1.4, end: 3 }); else S.give(gk); });
    if (how === 'hold') at(hit + 260, () => S.act(gk, 'hold', null, { face: S.flip ? 0 : Math.PI }));
    at(hit + 330, () => S.act(from, pick(['head', 'hips']), null, { face: null })); return out({ shot: t, word: hit + 70, end: hit + 1000 });
  }
  /** The ball is taken off him at p. */
  function taken(k, t, p, how) {
    at(Math.max(0, t - 260), () => S.act(k, how === 'slide' ? 'slide' : 'block', how === 'slide' ? 700 : 480)); at(t, () => { snd('tackle'); S.dust(X(p[0]), p[1]); S.give(k); if (how === 'slide') S.act(me, 'fall', 1300, { stay: true }); });
    at(t + 260, () => { S.free(k); S.go(k, [X(p[0] + 5), p[1] + 9], 900, { ease: 'in' }); }); return out({ shot: null, word: t + 60, end: t + 760 });
  }

  /* ----- attacks that come to nothing: a second and a half, straight to the point ----- */
  if (dull) {
    const c = a.role === 'ST' ? [33, 23] : /M$/.test(a.role) ? [a.role === 'CM' ? 33 : 25, 31] : [14, 26];
    switch (a.script) {
      case 'slide': { put(me, c[0], c[1] + 6); put(foe, c[0] + 3, c[1] - 7); S.give(me); run(me, [[c[0], c[1] + 2], [c[0] + 0.5, c[1] - 2]], 660, { ease: 'line' }); run(foe, [c[0] + 1.4, c[1] - 3], 580, { ease: 'in' }); chase(0, [c[0] - 2.5, c[1] + 1], 640); return { duel: 0, ...taken(foe, 600, [c[0] + 1, c[1] - 3], 'slide') }; }
      case 'read': { put(cm, 34, 46); put(me, c[0], c[1] + 2); put(foe, c[0] + 4, c[1] - 3); S.give(cm); const p = [c[0] + 4, c[1] + 6]; S.pass(cm, [X(p[0]), p[1]], 400, { wind: 130 }); run(me, [c[0] + 1, c[1] + 3], 500); run(foe, p, 500, { ease: 'line' }); at(530, () => { snd('tackle'); S.give(foe); }); at(640, () => { S.go(foe, [X(p[0] + 8), p[1] + 9], 900, { ease: 'in' }); S.act(me, 'hips'); }); return out({ duel: 0, shot: null, word: 580, end: 1300 }); }
      case 'charged': { put(me, c[0] + 3, c[1] - 1); put(foe, c[0] + 6, c[1] - 7.5); S.give(me); S.act(me, 'kick', 500, { power: 1 }); run(foe, [c[0] + 4.6, c[1] - 5.2], 380, { ease: 'line' }); at(190, () => S.act(foe, 'block', 560)); chase(0, [c[0] + 1, c[1] - 4], 420); at(210, () => { snd('kick'); S.fly([X(c[0] + 5), c[1] - 5], 200, { end: 1 }); }); at(410, () => { snd('tackle'); S.fly([X(c[0] - 6), c[1] + 14], 900, { high: 5 }); }); at(640, () => S.act(me, 'head')); return out({ duel: 0, shot: null, word: 470, end: 1250 }); }
      case 'headed': { const w = wingL; put(w, 11, 18); put(me, 34, 13); put(foe, 31.5, 9); if (foe2) put(foe2, 38.5, 9); S.give(w); S.pass(w, [X(33), 8.6], 520, { high: 4, end: 4.6, wind: 130 }); run(me, [34.5, 10.4], 560); run(foe, [33, 8], 520); at(330, () => { S.act(foe, 'header', 680); S.act(me, 'header', 700); }); at(655, () => { snd('tackle'); S.fly([X(46), 33], 900, { high: 5 }); }); return out({ duel: 0, shot: null, word: 700, end: 1400 }); }
      default: { put(cm, 30, 45); put(me, 35, 22); put(foe, 32, 17); if (foe2) put(foe2, 40, 17); S.give(cm); S.pass(cm, [34, 5], 700, { high: 6, wind: 130 }); run(me, [[36, 14], [35, 10]], 900); run(foe, [32, 11], 900); S.go(gk, [34, 4.4], 620); at(830, () => { S.give(gk); S.act(gk, 'hold', null, { face: S.flip ? 0 : Math.PI }); snd('glove'); }); at(900, () => S.act(me, 'hips')); return out({ duel: 0, shot: null, word: 850, end: 1500 }); }
    }
  }

  /* ----- chances ----- */
  switch (a.script) {
    case 'outside': { // down the line, round his man, shot across the keeper
      put(me, 12, 37); put(foe, 17, 26); put(cm, 32, 45); S.give(cm); support(); T = S.pass(cm, me, 470, { wind: 140 }); run(me, [[10.5, 34], [10, 29]], T + 130); run(foe, [13.5, 24], T + 60); chase(100, [16, 32], T); const d = T + 60;
      at(d, () => { run(me, [[8.5, 23], [10.5, 14.5], [18, 9.5]], 960, { ease: 'line' }); run(foe, [[12.5, 21], [14.5, 15], [20.5, 13.5]], 1120); }); at(d + 260, () => S.act(foe, 'block', 520, { foot: right ? 1 : -1 })); chase(d, [15, 17], 1150); return { duel: d, ...finish(d + 980, { x: 6.2, h: pick([0.6, 1.4]), curl: 0.8, ms: 380 }) }; }
    case 'inside': { // comes in on his other foot and curls it
      const lb = A(R('LB')); put(me, 12, 34); put(foe, 19, 26); put(lb, 8, 48); S.give(lb); support(); T = S.pass(lb, me, 400, { wind: 130 }); run(me, [13, 30], T + 120); run(foe, [16, 24], T + 80); chase(200, [22, 29], T); const d = T + 80; at(d - 100, () => run(lb, [[6, 34], [7, 22]], 1500));
      at(d, () => { run(me, [[14, 26], [20, 23.5], [28.5, 18.5]], 1000, { ease: 'line' }); run(foe, [[13.5, 23], [19, 20], [24, 16]], 1160); }); at(d + 180, () => S.act(foe, 'slide', 760)); chase(d, [26, 23], 1000); return { duel: d, ...finish(d + 1000, { x: 6.4, h: pick([3.2, 4.2]), curl: -4.5, ms: 480 }) }; }
    case 'switch': { // a long ball from the other side, a touch, then straight at him
      const far = A(R('RM')); put(far, 53, 44); put(me, 11, 27); put(foe, 19, 20); S.give(far); support(300); T = S.pass(far, me, 800, { high: 8, wind: 150, end: 0.6 }); run(me, [12, 24], T); run(foe, [15.5, 18.5], T + 60); at(T - 60, () => S.act(me, 'trap', 300)); chase(300, [18, 26], T); const d = T + 200;
      at(d, () => { run(me, [[13.5, 20], [18.5, 15.5], [23, 12]], 800, { ease: 'line' }); run(foe, [[14, 17], [17, 13], [21, 9.5]], 900); }); at(d + 250, () => S.act(foe, 'block', 480)); chase(d, [22, 17], 850); return { duel: d, ...finish(d + 800, { x: -6, h: pick([0.6, 4.1]), ms: 300 }) }; }
    case 'through': { // between the centre backs, alone with the keeper
      put(cm, 31, 43); put(me, 36, 25); put(foe, 30, 18.5); if (foe2) put(foe2, 42, 18.5); S.give(cm); support(300); S.go(cm, [X(32), 39], 420, { ease: 'line' }); run(me, [[39.5, 23], [40, 20]], 620); const d = 560; chase(100, [34, 30], 600);
      at(d, () => { S.pass(cm, me, 640, { wind: 150 }); run(me, [[38, 17], [35.5, 10.5]], 1080, { ease: 'line' }); run(foe, [[31.5, 16], [32.5, 11.5]], 1200); if (foe2) run(foe2, [[41, 15.5], [39.5, 10.5]], 1240); }); at(d + 640, () => { S.go(gk, [34.5, 4.4], 480); if (foe2) S.act(foe2, 'slide', 760); }); return { duel: d, ...finish(d + 1120, { x: pick([-6, 6]), h: pick([0.5, 2.6]), ms: 260, wind: 180 }) }; }
    case 'cross': { // the winger gets to the line and he heads it
      const w = wingL; put(w, 12, 28); put(me, 38, 23); put(foe, 31, 13); if (foe2) put(foe2, 41, 13); put(D(R('RB')), 17, 21); S.give(w); run(w, [[9, 20], [9.5, 11]], 1000, { ease: 'line' }); run(D(R('RB')), [[13, 18], [13.5, 12]], 1050); run(wingR, [49, 10], 1700); const d = 760; run(me, [[39, 17], [36.5, 10]], 1560); run(foe, [33, 7.4], 1420); if (foe2) run(foe2, [39.5, 8], 1420); chase(200, [36, 15], 1200);
      at(1000, () => S.pass(w, [X(36.4), 7.4], 640, { high: 4.4, end: 5, wind: 150 })); const t = 1000 + 150 + 640; at(t - 330, () => { S.act(me, 'header', 700); if (!a.goal || a.marked) S.act(foe, 'header', 720); }); at(t - 700, () => S.home(gk, 35, 1.6)); return { duel: d, ...finish(t, { x: pick([-5.8, 6]), h: pick([1, 3.4]), ms: 270, head: true }) }; }
    case 'turn': { // back to goal, holds him off, turns
      put(cm, 32, 44); put(me, 35, 24); put(foe, 34, 17); if (foe2) put(foe2, 42, 16); S.give(cm); support(200); T = S.pass(cm, me, 460, { wind: 140 }); run(me, [35, 23], T, { face: 'ball' }); run(foe, [35, 19.6], T); at(T + 40, () => S.act(me, 'shield', 520)); const d = T + 60; chase(200, [31, 26], T);
      at(d + 480, () => { S.free(me); run(me, [[38, 21.5], [39.5, 17.5], [38, 14.8]], 640, { ease: 'line' }); run(foe, [[36.5, 19], [36, 15.5]], 760); if (foe2) run(foe2, [40.5, 11], 640); }); at(d + 640, () => S.act(foe, 'slide', 700)); return { duel: d, ...finish(d + 1120, { x: pick([-6.1, 6]), h: pick([0.6, 3]), ms: 310 }) }; }
    case 'over': { // over the top, he brings it down
      const cb = A('CB1'); put(cb, 24, 49); put(me, 37, 28); put(foe, 32, 20); if (foe2) put(foe2, 42, 21); S.give(cb); support(400); T = S.pass(cb, me, 900, { high: 10, wind: 170, end: 1.4 }); run(me, [[39, 22], [37.5, 17.5]], T); run(foe, [[33, 16], [34.5, 14]], T); if (foe2) run(foe2, [[41.5, 17], [41.5, 14]], T + 60); at(T - 90, () => S.act(me, 'trap', 320)); const d = T + 60; chase(400, [35, 24], T);
      at(d, () => { run(me, [[35.8, 15], [33, 12.2]], 520, { ease: 'line' }); if (foe2) S.act(foe2, 'block', 480); run(foe, [32, 9.4], 560); }); return { duel: d, ...finish(d + 540, { x: pick([-5.8, 5.8]), h: pick([1.8, 3.8]), ms: 280 }) }; }
    case 'win': { // takes it off his man in midfield, drives on, hits it from distance
      const x = a.role === 'CM' ? 33 : 22; put(foe, x + 3, 33); put(me, x - 5, 40); S.give(foe); run(foe, [[x + 2, 36], [x + 1, 38.5]], 560, { ease: 'line' }); run(me, [x + 0.4, 38.6], 520, { ease: 'in' }); at(340, () => S.act(me, 'slide', 460)); at(540, () => { snd('tackle'); S.dust(X(x + 1), 38.5); S.act(foe, 'fall', 1500, { stay: true }); S.give(me); }); support(700); const d = 560;
      at(d + 260, () => { S.free(me); run(me, [[x + 2, 32], [x + 5, 24.5]], 900, { ease: 'line' }); run(D(a.role === 'CM' ? R('CB1') : 'CM'), [x + 7, 17], 1000); }); return { duel: d, ...finish(d + 1180, { x: pick([-6.2, 6]), h: pick([2.6, 4.2]), ms: 520, wind: 240, curl: pick([-2, 2]) }) }; }
    case 'onetwo': { // round his man with a wall pass off the striker
      const x = a.role === 'CM' ? 32 : 22; put(me, x, 40); put(foe, x + 2, 33.5); put(st, 35, 22); S.give(me); run(me, [x, 37.5], 330, { ease: 'line' }); run(foe, [x + 0.6, 34.6], 420); const d = 380; at(d, () => S.pass(me, st, 330, { wind: 120 })); at(d + 160, () => { run(me, [[x - 1.5, 32], [x + 4, 25], [x + 7, 20]], 1060); run(foe, [[x + 1, 33], [x + 4, 27]], 1250); });
      at(d + 560, () => S.pass(st, me, 380, { wind: 110 })); at(d + 1000, () => run(st, [41, 13], 700)); run(wingR, [49, 12], 1700); run(wingL, [16, 14], 1700); return { duel: d, ...finish(d + 1230, { x: pick([-6, 6.2]), h: pick([0.6, 3.4]), ms: 420, curl: pick([-1.5, 1.5]) }) }; }
    case 'drive': { // a feint, his man goes to ground, and he keeps going
      const x = a.role === 'CM' ? 34 : 24; put(me, x, 42); put(foe, x + 1, 33); S.give(me); support(300); run(me, [[x - 0.4, 38], [x - 1.4, 35.6]], 620, { ease: 'line' }); run(foe, [x + 0.2, 33.6], 500); const d = 600; at(d, () => { run(me, [[x + 3.4, 33.4], [x + 5, 27], [x + 4, 21]], 980, { ease: 'line' }); S.act(foe, 'slide', 900); run(foe, [x - 4, 35], 420); }); at(d + 120, () => S.dust(X(x), 35));
      return { duel: d, ...finish(d + 980, { x: pick([-6.2, 6.2]), h: pick([0.6, 2.4, 4]), ms: 440, wind: 230, curl: pick([-1.5, 1.5]) }) }; }
    default: { // on the break: half the pitch open in front of him
      const h = (S.H - S.inset[0] - S.inset[1]) / (S.W / 47), y0 = Math.min(62, h + 6); for (const [r, x, y] of [['CB1', 26, 52], ['CB2', 44, 55], ['LB', 57, 62], ['RB', 12, 63], ['CM', 36, 70], ['LM', 48, 74], ['RM', 20, 75]]) put(D(r), right ? 68 - x : x, y); const mate = me === wingR ? wingL : wingR; put(me, 28, y0); put(mate, 46, y0 + 3); put(cm, 33, y0 + 10); S.give(cm);
      S.look_at({ y: y0 - 12 }, 0); T = S.pass(cm, me, 380, { wind: 110 }); run(me, [28, y0 - 6], T); const d = T + 60; at(d, () => { S.look_at({ y: h / 2 - (S.flip ? 5 : 8.4) }, 1500); run(me, [[29, 40], [33, 24], [34, 12.5]], 1750, { ease: 'line' }); run(mate, [[46, 38], [46, 14]], 1850); S.go(foe, [[X(27), 40], [X(30), 19]], 2100); if (foe2) S.go(foe2, [[X(42), 40], [X(39), 19]], 2150); for (const r of ['LB', 'RB', 'CM']) if (![foe, foe2].includes(D(r))) S.go(D(r), [P(D(r)).x, 34], 2300); }); at(d + 1300, () => S.go(gk, [34, 5], 480));
      return { duel: d, ...finish(d + 1760, { x: pick([-6, 6]), h: pick([0.5, 3.2]), ms: 270, wind: 190 }) }; }
  }
}
