/* BUILD-UP on the grass: who stands where, which way the ball goes, and what everyone does about it. Orders for lowview.js, in metres from the man who plays.
   Nothing here decides anything: the result comes from the engine's `move` event. */
import { along, small } from '../lowview.js';
const PI = Math.PI;
export const COLOR = ['#FFC91F', '#6126A8', '#D92B74'], PLAYS = ['wide', 'middle', 'direct'], CALLS = ['wings', 'pack', 'press'];
export const GOAL_AT = { attack: [33, 21, 11.5], defend: [42.8, 54.4, 59.6] };
/* ---------- who has the ball ---------- */
const START = { you: [['Vask', 6], ['Sefu', 8], ['Quayle', 10]], rival: [['Kone', 6], ['Silvano', 8], ['Marchetti', 10]] }, WIDE = { you: [['Ruiz', 11], ['Adeyo', 9], ['Tully', 7]], rival: [['Diallo', 7], ['Okoro', 9], ['Salas', 11]] };
/** The man on the ball (c) and the three he can find: left, middle, right. Follows the moves of this attack, so a reload finds the same men. */
export function chain(v) {
  const side = v.role === 'attack' ? 'you' : 'rival', s = { side, c: START[side][(v.attack >> 1) % 3], to: WIDE[side].slice() };
  for (const h of v.history) if (h.attack === v.attack && h.extra === v.extra && h.to && h.to < 3) { const i = PLAYS.indexOf(h.play), r = s.to[i]; s.to[i] = s.c; s.c = r; }
  return s;
}
const you = (man, x, z, o = {}) => ({ id: `you:${man[0]}`, who: man[0], num: man[1], side: 'you', x, z, H: 0, move: 'run', ph: 1.2, k: 1.12, ...o }), riv = (man, x, z, o = {}) => ({ id: `rival:${man[0]}`, who: man[0], num: man[1], side: 'rival', x, z, H: PI, move: 'ready', k: 1.12, ...o });
const THEM = { a: ['Silvano', 8], b: ['Kone', 6], c: ['Marchetti', 7], d: ['Lund', 4], e: ['Brandt', 5], k: ['Bakker', 1] }, US = { a: ['Nwosu', 2], b: ['Moran', 4], c: ['Sefu', 3], k: ['Haas', 1] };
/** The same man in the next zone is another figure: he is run past, not turned round. */
const here = (list, z, keep) => list.map((m) => (m.id === keep ? m : { ...m, id: `${m.id}:${z}` }));

/* ---------- while I choose ---------- */
export function choice(v, W, H, dead = []) {
  const s = chain(v), z = v.zone, few = small(H), gz = GOAL_AT[v.role][z], c = s.c, A = (i) => (dead[i] ? 0.35 : 1);
  if (v.role === 'attack') {
    const me = you(c, -0.92, 0, { H: 0.13, ph: 0.95, v: 0.42, name: c[0].toUpperCase(), k: few ? 0.86 : 0.9, front: true }), [L, , R] = s.to, far = [15, 14, 9.6][z], T = THEM, men = [me];
    if (z === 0) men.push(you(L, -4.9, 15.8, { H: 0.3, ph: 2, k: 1.25 }), riv(T.a, -2.5, 13.6, { k: 1.25 }), riv(T.b, 0.35, 14.6, { k: 1.25 }), riv(T.c, 5.9, 15.4, { k: 1.25, H: PI + 0.2 }), riv(T.d, -2.4, 25, { k: 1.3 }), riv(T.e, 2.1, 26, { k: 1.3 }));
    if (z === 1) men.push(you(L, -4.7, 13.6, { H: 0.4, ph: 2, k: 1.2 }), you(R, 5.4, 12.4, { H: -0.4, ph: 4, k: 1.2 }), riv(['Juric', 2], -2.7, 11.6, { k: 1.2 }), riv(T.d, 0.2, 13, { k: 1.2 }), riv(T.e, 2.7, 11, { k: 1.2 }));
    if (z === 2) men.push(you(L, -4.9, 9.4, { H: 0.4, ph: 2, k: 1.1 }), riv(['Juric', 2], -2.35, 8.7, { k: 1.1 }), riv(T.d, -0.75, 8.2, { k: 1.1 }), riv(T.e, 1.9, 8.4, { k: 1.1 }));
    men.push(riv(T.k, z ? 0.2 : 0, gz - [0.6, 0.7, 0.5][z], { gk: 1, k: 1.25 }));
    const sky = z === 0 ? [few ? [3.1, 6.4, 5] : [3.5, 7, 7.2], [few ? 2.9 : 3.1, 19, 0.3]] : z === 1 ? [few ? [3.1, 6.4, 5] : [3.5, 7, 7.2], [few ? 2.9 : 3.1, gz + 0.2, 1.2]] : [few ? [2.8, 5.6, 3.8] : [3, 5.6, 5.2], [2.5, gz, 1.1]];
    return { s, gz, men: here(men, z, me.id), ball: [0.36, 0.62, 1], lanes: [
      { i: 0, col: COLOR[0], pts: z === 2 ? [[-0.1, 1.2], [-3.3, 2.6], [few ? -4 : -3.5, few ? 8 : 7.4]] : few ? [[-0.1, 1.2], [-3.9, 2.8], [-4.8, 11.6]] : [[-0.1, 1.2], [-3.9, 3.2], [-3.9, far - 1.6]], w: z === 2 ? 0.6 : 0.72, head: z === 2 ? 1.6 : 2.2, len: z === 2 ? 2 : 2.4, a: A(0) }, { i: 1, col: COLOR[1], pts: [[0.3, 1.6], [0.3, 5], [0.3, far - 3.2]], w: 0.62, head: 2.2, len: 2.4, a: A(1) },
      { i: 2, col: COLOR[2], air: true, pts: [[0.86, 1.4, 0.05], ...sky], w: 0.4, head: [4.4, 3.4, 2.7][z], len: [4, 4, 2.2][z], a: A(2) }] };
  }
  const bx = -0.25, bz = 7.4, [L, M, R] = s.to, run = { move: 'run', k: 1.15 };
  const men = [riv(R, 5.4, 15, { ...run, ph: 1 }), riv(L, -5, 14, { ...run, ph: 3.4 }), riv(M, 2.4, 17.5, { ...run, ph: 2.2 }), riv(c, -0.45, 8.1, { move: 'run', ph: 1.1, v: 0.5, k: 1.4 }), you(US.b, few ? 1.22 : 1.24, 0, { H: -0.2, move: 'side', ph: 0.7, name: 'MORAN', k: few ? 0.76 : 0.8, front: true })];
  return { s, gz, men: here(men, z, `rival:${c[0]}`).map((m) => (m.who === 'Moran' ? { ...m, id: 'you:Moran' } : m)), ball: [bx, bz, 1.4], lanes: [
    { i: 0, col: COLOR[0], pts: [[bx - 0.35, bz - 0.4], [-2.5, 6.2], [-2.1, 1.3]], w: 0.5, head: 2.2, len: 1.1, down: true, a: A(0) }, { i: 1, col: COLOR[1], pts: [[bx, bz - 0.8], [-0.5, 5], [-0.95, 1.2]], w: 0.5, head: 2.2, len: 1.1, down: true, a: A(1) },
    { i: 2, col: COLOR[2], air: true, pts: [[bx + 0.35, bz - 0.2, 0.2], few ? [1.7, 5.4, 4] : [1.9, 5.4, 5.6], [0.62, 1.9, 0.4]], w: 0.32, head: 2.4, len: 1.1, a: A(2) }] };
}
/** Put the choice on the screen. how: 'cut' to it, or 'run' there from the last reveal with the camera. */
export function set(S, v, sh, how, dead) {
  const q = choice(v, S.W, S.H, dead), run = how === 'run' && !S.calm, step = v.role === 'attack' ? 1 : -1, ms = run ? 450 : 0; S.clear();
  if (how !== 'still') { if (!run) S.cut(S.calm ? 150 : 240); }
  const shift = run ? step * Math.max(4, Math.abs(S.gz - q.gz)) : 0;
  S.shot(v.role, { gz: q.gz, sh }, ms); S.cast(q.men, ms, { shift }); const [x, z, k] = q.ball, man = q.men.find((m) => m.id === `${q.s.side}:${q.s.c[0]}`);
  if (run) { S.b.kTo = k; S.give(man.id, x - man.x, z - man.z, 380); const m = S.men.get(man.id); if (m?.go) m.go.dash = true; } else { S.ballAt(x, z, { k }); }
  S.ways = []; if (run) S.at(260, () => S.lanes(q.lanes, 260, { grow: true })); else S.lanes(q.lanes, how === 'still' ? 0 : 300, { grow: how !== 'still' }); if (S.calm) S.draw(); return q;
}

/* ---------- the move itself ---------- */
/** e: the engine's move. mine: do I attack? Starts now: 450 ms to come together, the ball leaves at 500 and has arrived at 1200. */
export function play(S, v, e, mine) {
  const s = chain(v), z = e.zone, p = PLAYS.indexOf(e.play), q = CALLS.indexOf(e.call), goal = e.to === 3, stop = e.to === null, c = `${s.side}:${s.c[0]}`, r = s.to[p], rid = `${s.side}:${r[0]}`; S.b.trail = null;
  const D = (n) => (mine ? `rival:${THEM[n][0]}:r` : n === 'b' ? 'you:Moran' : `you:${US[n][0]}:r`); let gz, lane, men, spot, by, tStop = 1;
  // where along the lane he is met: the man of the lane he guarded, the man who steps across, or the man who was at the ball at once
  if (stop) { tStop = q === 2 ? (p === 2 ? 0.1 : 0.3) : q === p ? 0.86 : p === 2 ? 0.93 : 0.74; by = q === 0 ? (p === 0 ? 'a' : p === 2 ? 'c' : 'b') : q === 1 ? (p === 0 ? 'a' : p === 2 ? 'c' : 'b') : 'b'; }
  if (mine) {
    gz = [28, 17, 10.6][z]; const rz = Math.min(9.2, gz - 2.6), air = p === 2;
    spot = [[-2.3, rz - 0.4], [0.05, rz], [2.5, Math.min(12, gz - 2)]][p]; const ends = [[-1.75, rz + 0.4], [0.45, rz + 0.5], [2.5, spot[1] - 0.6, 0.2]];
    lane = air ? [[0.7, 1.4, 0.05], [2.7, 6, 5.4], goal ? [2.4, gz + 1.2, 1.4] : ends[2]] : p ? [[0.1, 1.2], [0.1, 5], ends[1]] : [[-0.1, 1], [-3.9, 2.8], ends[0]];
    const at = [[[-3.2, 6.8], [1.2, 8.2], [3.2, 7]], p === 0 ? [[-0.1, 7.4], [1.35, 6.6], [2.8, 7.6]] : [[-1.55, 6.6], [0.1, 6.1], [1.7, 6.6]], [[-2.1, 3.9], [0.75, 3.1], [2.2, 3.9]]][q], back = Math.min(17, gz - 2.6), kk = 1.35;
    men = [...['a', 'b', 'c'].map((n, i) => riv(THEM[n], at[i][0], at[i][1], { id: D(n), k: q === 2 ? 1.1 : kk })), riv(THEM.d, z === 2 ? -2.9 : 1.2, back, { id: D('d'), k: 1.3 }), riv(THEM.e, 4, back + 0.6, { id: D('e'), k: 1.3 }), riv(THEM.k, 0.1, gz - 0.5, { id: D('k'), gk: 1, k: 1.3 }),
      ...s.to.map((m, i) => (i === p ? you(m, spot[0] - (i === 1 ? -0.7 : 0.6), spot[1] + (stop ? 2.4 : -1.6), { k: 1.45, ph: 2, name: m[0].toUpperCase() }) : i === 1 ? null : you(m, i ? 5.4 : -4.8, Math.min(12, gz - 1.5), { k: 1.25, H: i ? -0.3 : 0.3, ph: 3 }))).filter(Boolean),
      you(s.c, p === 0 ? 0.95 : p === 1 ? -1.05 : -0.75, 0.9, { H: p === 0 ? -0.35 : p === 1 ? 0.16 : 0.3, name: s.c[0].toUpperCase(), k: 1.05, front: true })];
  } else {
    gz = GOAL_AT.defend[z] + 1; spot = [[-1.75, 3.7], [0, 3.5], [1.75, 3.7]][p]; const g = goal ? -4 : 2.7; // past us and in
    lane = p === 2 ? [[0.7, 8.7, 0.1], [1.9, 6.4, 4.6], goal ? [1.9, g, 0.8] : [1.5, 2.8, 0.2]] : p ? [[0.35, 8.6], [0.1, 6], [goal ? 0.2 : 0.35, g]] : [[0.2, 8.7], [-2.9, 7.2], [goal ? -1.1 : -1.3, g]];
    const at = [[[-2.75, 4.2], [0.6, 4.6], [2.75, 4.2]], [[-1.15, 4.4], [0.1, 3.9], [1.3, 4.4]], [[-1, 6.6], [0.45, 6], [1.7, 6.7]]][q], kk = q === 2 ? 1.25 : 1.2;
    men = [...['a', 'b', 'c'].map((n, i) => you(US[n], at[i][0], at[i][1], { id: D(n), k: kk, H: 0, move: 'ready', num: US[n][1] })), riv(s.c, 0.6, 9.4, { move: 'run', ph: 1.1, v: 0.5, k: 1.4 }),
      ...s.to.map((m, i) => (i === p ? riv(m, spot[0], 9, { move: 'run', ph: 1.1, k: 1.3 }) : riv(m, [-4.6, 2.4, 4.8][i], [13, 13, 14][i], { move: 'run', ph: i * 2, k: 1.2 })))];
  }
  // together
  for (const m of [...S.men.values()]) if (m.id.endsWith(`:${z}`)) { const id = m.id.slice(0, -1) + 'r', to = id === `${rid}:r` ? rid : id; S.men.delete(m.id); m.id = to; S.men.set(to, m); } // the men of the choice go on
  const now = here(men.filter((m) => !/^(you|rival):[A-Za-z]+:r$/.test(m.id) && m.id !== 'you:Moran'), 'r', c).map((m) => (m.id === `${rid}:r` ? { ...m, id: rid } : m)), rest = men.filter((m) => /:r$/.test(m.id) || m.id === 'you:Moran');
  S.shot('reveal', { gz }, 450); S.cast([...rest, ...now], 440); S.lanes([{ i: p, col: COLOR[p], air: p === 2, pts: lane, w: p === 2 ? 0.42 : 0.6, head: p === 2 ? (mine ? 2.6 : 1.7) : 2.3, len: p === 2 ? (mine ? 2.2 : 1.2) : 2, down: !mine }], 420);
  const from = mine ? [0.36, 0.62] : [lane[0][0], lane[0][1]]; S.b.kTo = mine ? 1.15 : 1.4; if (S.calm) S.ballAt(...from, { k: S.b.kTo }); else S.send([[S.b.x, S.b.z], [(S.b.x + from[0]) / 2, (S.b.z + from[1]) / 2], from], 420, { e: 'line', k: S.b.kTo });
  // the ball goes, and everybody after it
  S.at(330, () => S.act(c, 'kick', 420, { H: mine ? (p === 0 ? -0.7 : p === 1 ? 0.1 : 0.4) : PI + (p === 0 ? 0.6 : p === 2 ? -0.6 : 0), power: p === 2 ? 1 : 0.6 }));
  const met = along(lane, tStop), kEnd = mine ? 1.7 : 1.25, fly = stop ? (q === 2 ? 300 : 640) : goal && p !== 2 ? 400 : 660;
  S.at(500, () => {
    S.sound(p === 2 ? 'kick' : 'pass'); const tGoal = goal && p !== 2 ? 0.8 : tStop; S.send(lane, fly, { a: 0.02, b: tGoal, k: kEnd, trail: true });
    if (!stop) { if (!(goal && p === 2)) S.go(rid, spot[0], spot[1], fly, { H: mine ? 0.1 : PI, move: 'run', e: 'out' });
      for (const n of ['a', 'b', 'c']) { const m = S.men.get(D(n)); if (!m) continue; const near = along(lane, 0.55), d = near[0] - m.x; S.go(D(n), m.x + Math.max(-0.35, Math.min(0.35, d * 0.3)), m.z + (q === 2 ? (mine ? -0.7 : 0.5) : 0), 480, { e: 'in' }); } }
    else { const x = met[0], zz = met[1] + (mine ? 0.35 : -0.35); S.go(D(by), x + (mine ? -0.15 : -0.1), mine ? zz : Math.max(2.9, zz), fly * 0.92, { e: 'out', H: mine ? PI : 0.1 }); if (q !== 2) S.go(rid, x + (mine ? -1.4 : 1.3), mine ? met[1] + 1.6 : met[1] + 1, fly, { e: 'out' }); if (p === 2 && q !== 2) S.at(fly - 260, () => S.act(D(by), 'header', 480)); }
    if (goal && p === 2 && mine) S.act(D('k'), 'dive', 900, { dir: -1, high: 0.6, stay: true });
  });
  if (goal && p !== 2) S.at(500 + fly - 60, () => { S.act(rid, 'kick', 420, { power: 1 }); S.at(90, () => { S.sound('kick'); const b = [S.b.x, S.b.z, 0], to = mine ? [p ? 2.1 : -2.2, gz + 1.2, 1.4] : [b[0] * 0.6, -4, 1.2]; S.send([b, [(b[0] + to[0]) / 2, (b[1] + to[1]) / 2, 1.2], to], 240, { e: 'line', k: mine ? 1.3 : 1.2, trail: true }); if (mine) S.act(D('k'), 'dive', 700, { dir: p ? -1 : 1, high: 0.6, stay: true }); }); });
  if (goal && mine) S.at(1150, () => { S.bulgeAt = p === 0 ? [-2.2, 1.4] : [2.2, 1.4]; S.bg = null; S.sound('net'); });
  if (p === 2) S.at(500 + fly - 60, () => S.only(-1, 0)); // the arrow in the air has done its work: now the men are seen
  // what it did to them
  S.at(500 + fly + 40, () => {
    if (goal) return; 
    if (stop) {
      const hero = D(by), h = S.men.get(hero); S.sound('tackle'); S.shake = mine ? 0.5 : 0.25; if (h) S.ballAt(h.x + 0.35, h.z + (mine ? -0.5 : -0.55), { h: S.b.h * 0.3, k: kEnd });
      if (mine) { S.act(hero, 'trap', 420, { H: PI, mood: 'smile' }); S.at(430, () => S.act(hero, 'clap', null, { H: PI })); S.act(c, 'head', null, { H: 0.35 }); S.act(rid, 'hips', null, { H: 0.3 }); for (const n of ['a', 'b', 'c']) if (n !== by) S.act(D(n), 'clap', null, { H: PI, mood: 'smile' }); }
      else { S.act(hero, 'roar', null, { H: PI, mood: 'roar' }); const down = q === 2 ? c : rid; S.act(down, 'fall', null, { H: PI - 0.6, mood: 'grim' }); if (down !== c) S.act(c, 'head', null, { H: PI, mood: 'grim' }); for (const n of ['a', 'b', 'c']) if (n !== by) S.act(D(n), n === 'a' ? 'punch' : 'clap', null, { H: PI + (n === 'a' ? -0.4 : 0.4), mood: 'smile' }); }
    } else {
      const m = S.men.get(rid); if (m) S.give(rid, mine ? (p === 2 ? -0.5 : 0.45) : 0.35, mine ? 0.7 : -0.6, 120); if (!mine) S.act(rid, 'run', null, { mood: 'smile', H: PI });
      if (mine) { S.act(c, p === 1 ? 'punch' : 'run', null, { H: 0.1 }); for (const n of ['a', 'b', 'c']) S.act(D(n), n === 'b' ? 'beaten' : 'hips', null, { H: PI + (n === 'a' ? 0.5 : -0.5), mood: 'grim' }); }
      else for (const n of ['a', 'b', 'c']) S.act(D(n), n === 'b' ? 'hips' : 'beaten', null, { H: PI + (n === 'a' ? -0.3 : 0.4), mood: 'grim' });
    }
  });
}

/* ---------- the big pictures ---------- */
/** The ball is in the net. mine: he roars at us; theirs: my man has his hands on his head. */
export function scored(S, v, e, mine) {
  const s = chain(v), p = PLAYS.indexOf(e.play), who = p === 2 ? s.c : s.to[p], mate = p === 2 ? s.to[0] : s.c, x = mine ? 1.5 : -1.5; S.clear(); S.cut(120); S.ways = []; S.shot('goal', { gz: 7.2, sh: 0, joy: 1, bulge: [x, 1.6] }, 0); S.ballAt(x, 8.6, { h: 1.25, k: 1.15 }); S.shake = mine ? 0.9 : 0.4;
  S.cast(mine ? [you(who, 0.12, -1.55, { id: 'g1', H: PI, move: 'roar', mood: 'roar', front: true, ph: 1 }), you(mate, -1.75, 1.2, { id: 'g2', H: PI - 0.4, move: 'punch', mood: 'roar', k: 1, front: true })]
    : [riv(who, 1, 0.6, { id: 'g1', move: 'sky', mood: 'smile', k: 1, front: true }), you(US.k, 0.2, 6, { id: 'g3', gk: 1, move: 'slump', H: PI, mood: 'grim', k: 1.1 }), you(US.b, -0.52, -1.2, { id: 'g2', move: 'head', H: PI, mood: 'grim', k: 1.02, front: true })]); if (S.calm) S.jump(200);
}
/** Two captains. */
export function captains(S) { S.clear(); S.cut(200); S.ways = []; S.shot('extra', { gz: 21, sh: 0 }, 0); S.ballAt(0, -1.2, { k: 1 }); S.cast([riv(THEM.d, 1.4, 13, { k: 1.2 }), riv(['Juric', 2], -2, 12, { k: 1.2 }), riv(THEM.k, 0, 20, { gk: 1, k: 1.2 }), riv(['Kone', 6], 0.62, -1.1, { id: 'g1', move: 'folded', k: 1, front: true }), you(['Vask', 6], -0.62, -1.1, { id: 'g2', move: 'hips', H: PI, k: 1, front: true })]); if (S.calm) S.jump(100); }
/** Behind the three pairs: an empty ground. */
export function empty(S) { S.clear(); S.ways = []; S.shot('first', { gz: 26 }, 0); S.cast([]); S.b.show = false; S.draw(); }
/** After the match. won: true, false, or null for a draw. */
export function finale(S, won, sh) {
  S.clear(); S.cut(200); S.ways = []; S.b.show = false; S.shot('over', { gz: 20, sh, joy: won ? 1 : 0.4 }, 0); const u = (m, x, z, o) => you(m, x, z, { id: `e${m[0]}`, H: PI, ...o }), t = (m, x, z, o) => riv(m, x, z, { id: `e${m[0]}`, ...o });
  S.cast(won ? [u(['Vask', 6], -2.15, 3.2, { move: 'sky', H: PI - 0.2, mood: 'smile', k: 1 }), u(['Tully', 7], 2.2, 3.2, { move: 'punch', H: PI + 0.2, mood: 'roar', k: 1 }), u(['Adeyo', 9], 0, 0.7, { move: 'roar', mood: 'roar', k: 1.05, front: true })]
    : [t(['Okoro', 9], 2.3, 7, { move: won === null ? 'hips' : 'roar', mood: won === null ? 'grim' : 'roar', k: 1.1 }), t(['Diallo', 7], 3.6, 7.6, { move: won === null ? 'folded' : 'hug', mood: won === null ? 'grim' : 'smile', k: 1.1 }), u(['Adeyo', 9], 0, 0.7, { move: 'hips', mood: 'grim', k: 1.05, front: true })]); if (S.calm) S.jump(200);
}
/** The picture on the menu: my man, and three ways to go. */
export function poster(S) { S.shot('art', { gz: 21 }, 0); S.b.k = 1; S.cast([you(['Vask', 6], -0.92, 0, { H: 0.13, ph: 0.95, v: 0.42, name: 'VASK', k: 0.86, front: true }), riv(THEM.a, -2.4, 11.6, { k: 1.25 }), riv(THEM.b, 0.3, 13, { k: 1.25 }), riv(THEM.k, 0, 20.4, { gk: 1, k: 1.25 })]); S.ballAt(0.36, 0.62, { k: 1 }); S.lanes([{ i: 0, col: COLOR[0], pts: [[-0.1, 1.2], [-3.4, 3], [-3.4, 10]], w: 0.72, head: 2.2, len: 2.2 }, { i: 1, col: COLOR[1], pts: [[0.3, 1.6], [0.3, 5], [0.3, 9.6]], w: 0.62, head: 2.2, len: 2.2 }, { i: 2, col: COLOR[2], air: true, pts: [[0.86, 1.4, 0.05], [2.7, 6.4, 3.6], [2.4, 15, 0.5]], w: 0.4, head: 3.4, len: 3 }], 0); }
