/* DEADLINE DAY. Face to face with the man for sale. The number is the control.
   Every score shown comes from engine.preview(), the view and the engine's events. */
import * as engine from '../../engine/auction.js';
import { YOURS, THEIRS } from '../cast.js';
import { el, still, sofar, low, plural } from '../ui.js';
import { C, fig, ball, crowd, layer, goalFrame, portrait, tape, clamp01, ease, easeIn, mix, span } from '../art.js';
import { dimScene } from '../show.js';

const { POSITIONS } = engine, LETTER = ['F', 'M', 'D'];
/* The eight men for sale, in the order they come up. Invented names. They wear both shirts until somebody signs them. */
const MEN = [['Milo', 'Ferrant', 14, 4], ['Arlo', 'Dunn', 22, 1], ['Zeki', 'Marand', 19, 3], ['Cai', 'Rook', 17, 0], ['Teo', 'Brask', 21, 2], ['Pavel', 'Orsk', 16, 1], ['Jory', 'Castell', 23, 4], ['Dario', 'Lench', 18, 3]].map(([first, last, n, look]) => ({ first, last, name: `${first} ${last}`, n, look }));
const man = (id) => MEN[id % MEN.length], stars = (n) => '★'.repeat(n), M = (n) => `${n}M`, dash = (a, b) => `${a}-${b}`;

/** Half my shirt, half theirs: he could still go either way. */
function forSale(c, W, H, m, full) {
  for (const [x, side] of [[0, 'you'], [W / 2, 'rival']]) { c.save(); c.beginPath(); c.rect(x, 0, W / 2 + (x ? 1 : 0), H); c.clip(); portrait(c, W, H, { sale: 1, side, look: m.look, n: m.n, full }); c.restore(); }
}

/** A club's men by position: the ones who play in white, a spare one dimmed. */
function lineup(squad, slots) {
  return `<div class="places">${LETTER.map((l, pos) => {
    const men = squad.filter((p) => p.pos === pos).map((p) => p.stars).sort((a, b) => b - a), cells = Array.from({ length: Math.max(slots, men.length) }, (_, i) => `<i class="${men[i] ? (i < slots ? 'in' : 'spare') : ''}">${men[i] ? `${men[i]}★` : ''}</i>`);
    return `<p aria-label="${POSITIONS[pos]}"><b>${l}</b>${cells.join('')}</p>`;
  }).join('')}</div>`;
}
const club = (title, money, squad, slots, cls = '') => `<div class="club ${cls}"><small>${title}</small><span class="money">${M(money)}</span>${lineup(squad, slots)}</div>`;

/* ---------------------------------------------------------------- the market, before the first player */
async function before(ctx) {
  const v = ctx.view, m = v.market, look = v.config.lookClock;
  ctx.setJob({ role: 'Market', where: `You both have ${M(v.config.budget)}` }); ctx.scene(dimScene);
  const box = el(`<div class="market">${m.map((p, i) => `<div class="lot"><canvas></canvas><em>${i + 1}</em><b>${POSITIONS[p.pos]}</b><span class="stars">${stars(p.stars)}</span></div>`).join('')}</div>`);
  ctx.stage.append(box); ctx.dock.append(el(`<div class="ask">Look at the market. They come up in this order. With no signings it ends ${dash(v.score[ctx.me], v.score[ctx.them])}.</div>`));
  box.querySelectorAll('canvas').forEach((cv, i) => still(cv, (c, W, H) => forSale(c, W, H, man(m[i].id), 1)));
  await ctx.clock(look);
}

/* ---------------------------------------------------------------- bidding */
function pick(ctx) {
  const v = ctx.view, me = ctx.me, them = ctx.them, cash = v.money[me], top = v.legal.at(-1), p = v.player, who = man(p.id), slots = v.config.slots, info = ctx.engine.preview(v, 0); let bid = null;
  ctx.strip.append(el(`<div class="queue"><span>${v.toCome.length ? 'Still to come' : 'The last player'}</span>${v.toCome.map((q) => `<div class="q">${LETTER[q.pos]}<small>${q.stars}★</small></div>`).join('')}</div>`));
  ctx.scene(dimScene);
  const table = el(`<div class="table">${club('You have', cash, v.squads[me], slots)}<div class="sale"><canvas></canvas><h2>${who.name}</h2><div class="stars" aria-label="${plural(p.stars, 'star')}">${stars(p.stars)}</div><p>${POSITIONS[p.pos]}</p></div>${club('Rival has', v.money[them], v.squads[them], slots, 'rival')}</div>`);
  const what = (cls, label, s, seat) => { const same = seat !== undefined && effect(p, seat, v.squads, v.config).still; return `<div class="wi ${cls}">${label}<b class="${same ? 'same' : ''}">${same ? `No change<small>${STILL[same][seat === me ? 0 : 1]}</small>` : dash(...s)}</b></div>`; };
  const boxes = el(`<div class="whatif">${what('you', 'If you sign him', info.ifYouSign, me)}${what('', 'Now', info.now)}${what('rival', 'If they do', info.ifTheySign, them)}</div>`);
  const equal = { you: 'you get him', them: 'rival gets him', off: 'deal off' }[info.equalBid];
  const past = el(`<div class="past">${sofar(v.recent, 'Rival so far', 'latest first')}<span>Same bid:<br>${equal}</span></div>`);
  const chips = el(`<div class="chips">${Array.from({ length: 11 }, (_, i) => `<button class="chip" data-opt data-bid="${i}" ${i > top ? 'disabled' : ''}>${i}</button>`).join('')}<button class="chip all" data-opt data-bid="${top}" data-all ${top ? '' : 'disabled'}>All in</button></div>`);
  const row = el('<div class="bidrow"><button class="plain" data-opt data-step="-1" aria-label="One less">−</button><div data-lock></div><button class="plain" data-opt data-step="1" aria-label="One more">+</button></div>');
  const [less, more] = row.querySelectorAll('button');
  const paint = () => {
    chips.querySelectorAll('.chip').forEach((b) => { const on = bid !== null && ('all' in b.dataset ? bid === top && top > 0 : +b.dataset.bid === bid); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    less.disabled = bid === null || bid <= 0; more.disabled = bid === null ? top === 0 : bid >= top;
  };
  const set = (n) => { bid = Math.max(0, Math.min(top, n)); paint(); ctx.select(bid, `Bid ${bid}, leaves ${ctx.engine.preview(v, bid).moneyLeftIfWon}`); };
  chips.onclick = (e) => { const b = e.target.closest('[data-bid]'); if (b && !b.disabled) set(+b.dataset.bid); };
  row.onclick = (e) => { const b = e.target.closest('[data-step]'); if (b && !b.disabled) set(bid === null ? 0 : bid + +b.dataset.step); };
  ctx.stage.append(table); ctx.dock.append(boxes, past, chips, row); paint();
  still(table.querySelector('canvas'), (c, W, H) => forSale(c, W, H, who, 1));
  if (top === 0) set(0); // no money left: the only bid there is
  ctx.show = (n) => { bid = n; paint(); };
}
const locked = (ctx, choice) => ctx.show(choice);

/* ---------------------------------------------------------------- the reveal */
const HIT = 1000;
/** side: 'you', 'rival' or null when the deal is off. */
export function drawDeal(c, W, H, t, { who, side, calm }) {
  const gy = H * 0.7, after = t - HIT, glad = side && after > 0;
  crowd(W, gy, { top: Math.min(90, H * 0.2), z: 1.5, seed: 41 }).draw(c, t, { jump: glad && !calm ? clamp01(after / 200) : 0, side: side || 'both', sway: true });
  layer(c, 'deal-grass', W, H, (x) => { x.fillStyle = C.grass; x.fillRect(0, gy, W, H); x.fillStyle = C.grass2; x.fillRect(0, gy + (H - gy) * 0.45, W, H); x.strokeStyle = C.chalk; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2, gy); x.lineTo(W / 2, H); x.stroke(); });
  const h = Math.min(H * 0.52, W * 0.86), y = H * 0.86, go = ease(span(t, 420, HIT)), dir = side === 'you' ? -1 : side === 'rival' ? 1 : 0, wait = calm || t > 420 ? 0 : Math.sin(t / 70) * 0.06;
  const x = W * (0.5 + dir * 0.2 * go), up = glad && !calm ? Math.abs(Math.sin(after / 155)) * h * 0.09 * clamp01(1.6 - after / 1300) : 0, turn = side ? 0 : ease(span(t, 700, HIT)), o = { n: who.n, look: who.look, face: 1 };
  if (!glad) { // still nobody's man: both shirts
    for (const [s, x0] of [['you', -W], ['rival', 0]]) { c.save(); c.beginPath(); c.rect(x + x0, 0, W, H); c.clip(); fig(c, x, y, h, { ...o, side: s, tilt: 0, arms: [0.35 + wait * 3, 0.35 - wait * 3].map((a) => a + turn * 0.5), sad: !side && after > 0 }); c.restore(); }
    return;
  }
  const lift = calm ? 1 : ease(span(after, 0, 220)); fig(c, x, y - up, h, { ...o, side, happy: 1, arms: [mix(0.35, 2.7, lift), mix(0.35, 2.7, lift)], bend: -0.25 });
  // the winner's scarf over his head
  const hw = h * 0.27, sy = y - up - mix(h * 0.6, h * 1.0, lift), wave = calm ? 0 : Math.sin(t / 95) * h * 0.02, line = () => { c.beginPath(); c.moveTo(x - hw, sy + wave); c.quadraticCurveTo(x, sy + h * 0.05 - wave, x + hw, sy - wave); c.stroke(); };
  c.lineCap = 'butt'; for (const [col, w, d] of [[C.ink, 0.105, []], [side === 'you' ? C.you : C.rival, 0.078, []], [side === 'you' ? '#14223B' : '#fff', 0.078, [h * 0.055, h * 0.055]]]) { c.strokeStyle = col; c.lineWidth = h * w; c.setLineDash(d); line(); } c.setLineDash([]);
  if (side === 'you' && !calm) tape(c, W, H, after, { n: 50, seed: 9, keepOut: [0.12, 0.5] });
}

/**
 * What signing `player` does to the score, worked out from the two squads as they were before the deal.
 * up: goals he adds for his side. down: goals of the other side he stops. still: why nothing moved.
 */
export function effect(player, seat, squads, c) {
  const with_ = squads.map((q, i) => (i === seat ? [...q, player] : q)), a = engine.liveScore(...squads, c), b = engine.liveScore(...with_, c), o = 1 - seat, { pos } = player;
  const up = b[seat] - a[seat], down = a[o] - b[o], same = engine.starsIn(with_[seat], pos, c.slots) === engine.starsIn(squads[seat], pos, c.slots);
  return { up, down, still: up || down ? null : same ? 'spare' : pos === 2 && a[o] === 0 ? 'none' : pos === 0 && a[seat] === c.cap ? 'full' : 'short' };
}
/* why he changes nothing, under "No change": [if I sign him, if they do] */
const STILL = { spare: ['not in your best 2', 'not in their best 2'], none: ['no goals to stop', 'no goals to stop'], full: ['most goals already', 'most goals already'], short: ['not enough yet', 'not enough yet'] };
/** One line: what the deal did to the score and why. */
export function because(e, me, squads, c) {
  const mine = e.winner === me, { up, down, still } = effect(e.player, e.winner, squads, c), role = low(POSITIONS[e.player.pos]), who = `${mine ? 'Your' : 'Their'} new ${role}`, of = mine ? 'their' : 'your';
  if (still) return `No change: ${{ spare: `he is not in ${mine ? 'your' : 'their'} best two.`, none: `${mine ? 'they' : 'you'} had no goals to stop.`, full: `${mine ? 'you' : 'they'} had the most goals already.`, short: `this ${role} is not enough yet.` }[still]}`;
  const adds = `adds ${plural(up, 'goal')}`, stops = `stops ${down} of ${of} goals`;
  return `${who} ${up && down ? `${adds} and ${stops}` : up ? adds : stops}.`;
}

/** e = the engine's deal event, squads as they were before it. Returns [shout, reason, good, second line]. */
export function words(e, me, squads, c) {
  const mine = e.winner === me, [a, b] = [e.score[me], e.score[1 - me]], same = e.scoreBefore.join() === e.score.join(), why = e.winner === null ? '' : because(e, me, squads, c);
  const now = `If it ended now: ${same ? 'still ' : ''}${a === b ? `level, ${dash(a, b)}` : a > b ? `${dash(a, b)} to you` : `${dash(b, a)} to them`}.`;
  if (e.winner === null) return ['Deal off', 'Same bid, same money. Nobody gets him.', null, `The score stays ${dash(a, b)}.`];
  if (e.reason === 'more_money') return ['Same bid!', mine ? 'You had more money. He’s yours.' : 'They had more money. He’s theirs.', mine, why];
  return [mine ? 'He’s yours!' : 'Gone', why, mine, now];
}

function reveal(ctx) {
  const e = ctx.event('deal'); if (!e) return null;
  const me = ctx.me, them = ctx.them, [shout, why, good, why2] = words(e, me, ctx.before.squads, ctx.before.config), who = man(e.player.id), side = e.winner === null ? null : e.winner === me ? 'you' : 'rival';
  const told = () => ctx.setJob({ role: e.winner === null ? 'No deal' : 'Signed', def: side !== 'you', where: `${who.name}, ${low(POSITIONS[e.player.pos])} ${stars(e.player.stars)}` });
  const purse = el(`<div class="purse"><div class="you">You have<b>${M(e.moneyBefore[me])}</b></div><div class="rival">Rival has<b>${M(e.moneyBefore[them])}</b></div></div>`), out = purse.querySelectorAll('b');
  const count = e.winner === null || !e.paid ? [] : Array.from({ length: 8 }, (_, i) => [HIT + i * 60, () => { out[side === 'you' ? 0 : 1].textContent = M(Math.round(mix(e.moneyBefore[e.winner], e.money[e.winner], (i + 1) / 8))); }]);
  return {
    calls: [{ label: 'You bid', value: e.bids[me], size: 52 }, { label: 'Rival bid', value: e.bids[them], size: 52 }],
    draw: (c, W, H, t) => drawDeal(c, W, H, t, { who, side, calm: ctx.calm }), hit: HIT, big: true, good, shout, size: shout.length > 9 ? 54 : 66, why, why2: why2 || '', dock: purse, at: [[420, 'rise'], [HIT, 'flip'], [HIT, told], ...count],
  };
}

/* ---------------------------------------------------------------- full time: the score told goal by goal */
/** k 0..1 the run and the shot, then goal: true once it is in. */
export function drawReplay(c, W, H, t, { mine, who, k, goal, since, calm }) {
  const gy = H * 0.56, g = { x: W * 0.17, y: gy - H * 0.34, w: W * 0.66, h: H * 0.34 }, side = mine ? 'you' : 'rival';
  crowd(W, gy - 8, { top: 6, seed: 21, z: 1.2 }).draw(c, t, { jump: goal && !calm ? clamp01(since / 150) : 0, side, sway: !goal && !calm });
  layer(c, 'replay-grass', W, H, (x) => { for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? C.grass : C.grass2; x.fillRect(0, gy - 2 + i * (H - gy) / 6, W, (H - gy) / 6 + 1); } x.strokeStyle = C.chalk; x.lineWidth = 4; x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke(); });
  const dir = who ? (who.n % 2 ? -1 : 1) : 1, to = [W / 2 + dir * g.w * 0.3, g.y + g.h * 0.34], from = [W / 2 - dir * W * 0.12, H * 0.86], fly = clamp01((k - 0.45) / 0.55), u = 1 - (1 - fly) ** 1.4, ring = goal ? (calm ? 0.8 : 1 + 0.4 * Math.exp(-since / 170) * Math.cos(since / 42)) : 0;
  goalFrame(c, g.x, g.y, g.w, g.h, 6, { mesh: 11, bulge: goal ? [...to, 64 * ring] : 0 }); if (!who) return;
  const h = Math.min(H * 0.42, W * 0.5), run = ease(clamp01(k / 0.45)), kick = k < 0.36 ? 0 : k < 0.5 ? (k - 0.36) / 0.14 : Math.max(0, 1 - (k - 0.5) / 0.4);
  fig(c, W / 2 - dir * g.w * 0.2 * ease(fly), gy + 6, h * 0.62, { side: mine ? 'rival' : 'you', keeper: 1, face: 1, n: 1, look: mine ? 0 : 1, tilt: -dir * 0.9 * ease(fly), arms: [mix(0.9, 2.9, fly), mix(0.9, 2.9, fly)], sad: goal });
  if (!goal || since < 500) ball(c, mix(from[0], to[0], u), mix(from[1], to[1], u) - Math.sin(u * Math.PI) * H * 0.06, mix(15, 11, u), t / 80); else ball(c, to[0], gy - 6, 11, 2);
  fig(c, from[0] - dir * mix(W * 0.26, 24, run), H * 0.95, h, { side, n: who.n, look: who.look, kick: dir > 0 ? kick : kick * 0.6, tilt: kick * -0.1 * dir, arms: goal ? [2.7, 2.7] : [0.5, 0.5] });
}

async function after(ctx) {
  const goals = ctx.eventsOf ? ctx.eventsOf('goal') : ctx.events.filter((e) => e.type === 'goal'), final = ctx.view.result.score, whole = ctx.view.config.replayClock * 1000, each = Math.min(2000, whole / Math.max(1, goals.length));
  const now = { mine: true, who: null, from: 0, len: 1, goal: false, at: 0 }, clock = () => performance.now(), job = (m) => ctx.setJob({ role: 'The match', where: m });
  ctx.strip.replaceChildren(); ctx.score(0, 0); job('Kick-off'); ctx.snd.play('whistle');
  ctx.scene((c, W, H) => drawReplay(c, W, H, clock(), { ...now, k: ctx.calm ? (now.goal ? 1 : 0) : clamp01((clock() - now.from) / now.len), since: ctx.calm ? 1e5 : clock() - now.at }), { loop: true });
  const list = el('<div class="scorers"><ul></ul><ul class="r"></ul></div>'), cols = list.querySelectorAll('ul'); ctx.dock.append(list);
  await ctx.wait(700);
  if (!goals.length) { job('Ninety minutes, no goals'); await ctx.wait(1800); }
  for (const g of goals) {
    const mine = g.seat === ctx.me, who = g.by === null || g.by === undefined ? { ...(mine ? YOURS : THEIRS)[0], last: 'A youth player' } : man(g.by), run = each * 0.45;
    Object.assign(now, { mine, who, from: clock(), len: run, goal: false }); job(`${g.minute} minutes`); if (run > 500) ctx.snd.play('kick');
    await ctx.wait(run); Object.assign(now, { goal: true, at: clock(), from: 0 });
    cols[mine ? 0 : 1].append(el(`<li><b>${g.minute}’</b> ${who.last}</li>`));
    await ctx.goal({ mine, score: g.score, man: who }, { ms: each - run, word: true });
  }
  ctx.score(final[ctx.me], final[ctx.them]); job('Full time'); ctx.snd.play('whistle'); await ctx.wait(900);
}

/* ---------------------------------------------------------------- result */
function result(ctx) {
  const v = ctx.view, r = v.result, c = v.config, me = ctx.me, won = r.winner === me, w = r.winner, l = 1 - w, name = (s, own) => (s === me ? 'your' : 'their') + own; let how;
  if (r.how === 'goals') { // what put the goals there: the biggest gap between the two sides
    const S = (s, pos) => engine.starsIn(v.squads[s], pos, c.slots), [atk, dfc, mid] = [c.weights.attack * (S(w, 0) - S(l, 2)), c.weights.attack * (S(w, 2) - S(l, 0)), c.weights.midfield * (S(w, 1) - S(l, 1))], top = Math.max(atk, dfc, mid);
    how = top === atk ? `${name(w, ' forwards')} (${S(w, 0)}★) against ${name(l, ' defence')} (${S(l, 2)}★).` : top === dfc ? `${name(w, ' defence')} (${S(w, 2)}★) against ${name(l, ' forwards')} (${S(l, 0)}★).` : `${name(w, ' midfield')} (${S(w, 1)}★) against ${l === me ? 'yours' : 'theirs'} (${S(l, 1)}★).`;
  } else how = r.how === 'midfield' ? `Level on goals. ${won ? 'You' : 'They'} have more midfield stars: ${r.midfield[w]} to ${r.midfield[l]}.` : r.how === 'stars' ? `Level on goals and midfield. ${won ? 'You' : 'They'} have more stars playing: ${r.stars[w]} to ${r.stars[l]}.` : r.how === 'money' ? `Level on everything but money: ${won ? 'you' : 'they'} have ${M(r.money[w])} left, against ${M(r.money[l])}.` : 'level on goals, stars and money.';
  const beat = v.history.filter((h) => h.winner === me && h.bids[me] > h.bids[1 - me]), close = beat.filter((h) => h.bids[me] - h.bids[1 - me] <= 2).length;
  return [[w === null ? 'Draw:' : won ? 'Won by:' : 'Lost by:', how], ['Your read:', beat.length ? `you outbid them ${beat.length === 1 ? 'once' : beat.length === 2 ? 'twice' : `${beat.length} times`}, ${close === 0 ? 'never' : close === beat.length ? (close === 1 ? 'and' : 'always') : `${close} of them`} by 2M or less.` : 'you never outbid them.']];
}

export default {
  firstTurnClockFactor: 2,
  reveal_ms: { routine: 2600, big: 3200 },
  how: ['Eight players, one at a time. You both have 20M. Make a secret bid. The higher bid signs him and pays.', 'Forwards add goals, defenders stop them, midfielders help both and settle ties. Only your best two in each position play.', 'The live score shows who would win right now. Do not run out of money.'],
  turn: (v) => ({ role: 'Bid', prompt: 'Pick a bid', where: `Player ${v.lot + 1} of ${v.market.length} · If it ended now` }),
  before, pick, locked, reveal, after, result, cards: () => [],
};
