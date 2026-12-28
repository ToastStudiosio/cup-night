/* DEADLINE DAY. Buy a team in five windows, then watch it play theirs. The screens are in deadline-window, -plan and -match. */
import * as engine from '../../engine/deadline.js';
import { pic } from '../cards.js';
import * as market from './deadline-window.js';
import * as plan from './deadline-plan.js';
import { play } from './deadline-match.js';
import { TALL, hush, over, teamMap } from './deadline-parts.js';
import { Left } from '../match.js';
import { Scene } from '../pitch.js';

const pair = (a, b) => (box) => { box.innerHTML = `<div class="faces" style="grid-template-columns:1fr 1fr">${pic(a[0], a[1], { crop: TALL })}${pic(b[0], b[1], { crop: TALL })}</div>`; };
const how = { title: 'Sign a better team than theirs', sub: 'Then the two teams play.', rows: [
  { title: 'Sign your team', text: '100M, two men for sale in every place. Want the same man? The higher offer gets him.', art: pair(['Whitlow', 'you'], ['Kerrim', 'free']) },
  { title: 'Every man faces one of theirs', text: 'The better he is, the bigger the chance.', art: pair(['Calloway', 'you'], ['Halden', 'rival']) },
  { title: 'Chances fill the bar', text: 'A full bar is a goal. A better keeper makes the bar longer. You can change things at half-time and at 70 minutes.', art: (box) => { box.innerHTML = `<div class="howbars">${[['Small chance', 34], ['Big chance', 78], ['Goal!', 100]].map(([t, w]) => `<div><b>${t}</b><span class="bar"><i style="width:${w}%"></i></span></div>`).join('')}</div>`; } },
] };
const buying = (v) => v.phase === 'window';
/** Kits and faces for the picture at the end: who scored first, then the front three. */
function faces(ctx) { hush(700); const v = ctx.view, of = (s) => [...new Set([...v.attacks.filter((a) => a.seat === s && a.goal).map((a) => a.man.name).reverse(), ...[9, 8, 10].map((p) => (v.men?.[s] ?? v.teams[s])[p].name)])]; return { mine: of(ctx.me).slice(0, 3), theirs: of(ctx.them).slice(0, 2) }; }
/** No goal in next goal wins: how full both bars were, and the man who did most for the side that was closer. */
function onBars(v, f, me) {
  const them = 1 - me, side = f.winner ?? me, sum = new Map(); for (const a of v.attacks) if (a.why === 'nextgoal' && a.seat === side) sum.set(a.man.name, (sum.get(a.man.name) ?? 0) + a.chance);
  const [who] = [...sum].sort((a, b) => b[1] - a[1])[0], bar = (s) => `${v.bars[s]} of ${v.holds[1 - s]}`;
  return { who, kit: side === me ? 'you' : 'rival', mood: 'roar', title: 'What decided it', text: `No goal in extra time. Your bar: ${bar(me)}, ${f.need[me]} to go. Theirs: ${bar(them)}, ${f.need[them]} to go. ${f.winner === null ? 'Level.' : `${who} did most for ${side === me ? 'you' : 'them'}.`}` };
}
/** What the shell's result screen has no place for. It is built right after result() returns, so this waits for that and comes before the first picture. */
function dress(ctx) {
  const v = ctx.view, r = v.result, t = ctx.stage?.querySelector('.rtitle'), h = ctx.dock?.querySelector('.h'); if (!t || !h) return;
  if (r.how === 'closer') t.textContent = `You ${r.winner === ctx.me ? 'win' : 'lose'} on the bar`;
  const b = document.createElement('button'); b.className = 'lnk both'; b.textContent = 'See both teams'; h.append(b);
  const men = v.men ?? v.teams, came = (s) => (v.plans[1]?.[s].subs ?? []).flatMap((p, i) => (p === null ? [] : [`${v.teams[s][11 + i].name} came on for ${v.teams[s][p].name}`])).join(', ');
  b.onclick = () => over(ctx, [ctx.me, ctx.them].map((s, i) => `<div class="lab"><b class="h">${i ? 'Their team' : 'Your team'}</b>${i ? '' : '<span><i class="kw y">you win the duel</i> <i class="kw r">they win it</i></span>'}</div>${teamMap(men[s], v.duels, ctx.me, [], s)}${came(s) ? `<p class="note">${came(s)}.</p>` : ''}`).join(''), 'Back to the result');
}
function result(ctx) {
  queueMicrotask(() => { try { dress(ctx); } catch (e) { console.error(e); } });
  const v = ctx.view, r = v.result, facts = r.why?.[ctx.me] ?? [], lines = engine.whyLines(facts, ctx.me);
  return facts.map((f, i) => { if (f.kind === 'closer' || f.kind === 'draw') return onBars(v, f, ctx.me); const duel = f.kind === 'duel', seat = f.kind === 'goal' || f.kind === 'call' ? f.winner : duel ? f.won ?? f.seat : f.seat; return { who: (seat === (duel ? f.seat : seat) ? f.man : f.facing[0])?.name, kit: seat === ctx.me ? 'you' : 'rival', mood: duel ? 'smirk' : 'roar', title: { signing: 'Best signing', duel: r.winner === null ? 'Biggest duel' : r.winner === ctx.me ? 'A duel you won' : 'A duel they won' }[f.kind] ?? 'What decided it', text: /[.!?]$/.test(lines[i]) ? lines[i] : `${lines[i]}.` }; });
}
/** The match must go on when the browser stops sending frames to a page it still calls visible (seen in an app's web view):
    then the picture is moved on from here, or a reveal would wait for ever. Returns stop(). */
export function keepMoving(scene, now = () => performance.now()) {
  const id = setInterval(() => { const S = scene(); if (S && !S.dead && !S.calm && now() - S.last > 250) { S.advance(now()); S.draw(); } }, 40); return () => clearInterval(id);
}
const safe = async (f, ctx) => { try { await f(ctx); } catch (e) { if (e instanceof Left) throw e; console.error(e); } };
export default {
  engine, how, wait: false, firstTurnClockFactor: 1, faces, result,
  // the first of each kind has double time. Window 1 already has a long clock of its own
  turn: (v) => ({ key: v.phase, seconds: v.clock * (buying(v) || (v.phase === 'nextgoal' && v.round) ? 1 : 2), prompt: buying(v) ? 'Pick one man in every row' : v.phase === 'late' ? 'Tap a call to see what it does' : v.phase === 'nextgoal' ? 'Pick who takes your attack' : 'Pick who you play through' }),
  begin: (ctx) => (buying(ctx.view) && ctx.view.window === 0 ? safe(market.stars, ctx) : null),
  pick: (ctx) => { hush(); return (buying(ctx.view) ? market.pick(ctx) : ctx.view.phase === 'late' ? plan.late(ctx) : plan.pick(ctx)); },
  locked: (ctx, choice, timedOut) => (buying(ctx.view) ? market : plan).locked(ctx, choice, timedOut),
  // the engine has decided already: a fault in showing it must never cost the player the match
  async reveal(ctx) {
    const show = (f) => safe(f, ctx), stop = keepMoving(() => ctx.field?.(Scene));
    try { if (!buying(ctx.before)) return await show(play); await show(market.deals); if (ctx.event('coaching')) await show(market.closed); } finally { stop(); }
  },
  shown: (ctx, choice) => ctx.memo.show?.(choice),
};
