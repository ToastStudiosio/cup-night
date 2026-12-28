/* DEADLINE DAY, the match itself. Every attack of both sides on the pitch, both bars growing under it, every goal in full. */
import * as engine from '../../engine/deadline.js';
import { el } from '../cards.js';
import { Scene } from '../pitch.js';
import { lineup, celebrate, calmDown, id } from '../plays.js';
import { attack, scriptFor, ROLE } from './deadline-plays.js';
import { CALL_NAMES, ask, squads } from './deadline-parts.js';
import { barsFor, firstWords } from './deadline-plan.js';

const plain = (s) => (/[.!?]$/.test(s) ? s : `${s}.`);
const WHY = { mid: ['Won in midfield', 'They win it in midfield'], forward: ['All forward', 'All forward for them'], break: ['You break', 'They break'], nextgoal: ['Your turn', 'Their turn'] };

export async function play(ctx) {
  const S = ctx.field(Scene), me = ctx.me, them = ctx.them, v = ctx.view, before = ctx.before, Q = squads(v.men, me), full = [v.holds[them], v.holds[me]], mem = ctx.memo; mem.n ??= {}; let skip = false, btn, bars, cap;
  // one frame for the whole stretch of play: pitch, bars under it, and Skip ahead, which is always there so that it gives nothing away
  const frame = () => { ctx.clear(); ctx.status(null); calmDown(S); S.labels(); S.yards(null); S.under = []; S.b.show = true; S.ringOn = true; const box = el('<div class="mbox"></div>'); bars = barsFor(ctx, { holds: v.holds, bars: at }); cap = el('<p class="cap"></p>'); box.append(bars.node, cap); ctx.dock.append(box); toGo(0); toGo(1); btn = ctx.button('Skip ahead'); btn.classList.add('quiet'); btn.onclick = () => { if (skip) return; skip = true; btn.classList.add('off'); btn.classList.remove('quiet'); btn.textContent = 'Skipping. Goals are shown'; }; ctx.layout(); };
  const at = before.bars.slice(), toGo = (i) => { const need = full[i] - (i ? at[them] : at[me]); cap.innerHTML = `${i ? 'Their' : 'Your'} bar: <b>${full[i] - need} of ${full[i]}</b>. Full bar is a goal.`; };
  const beat = async (moment, title, sub, word, text, ms, min = 700) => { ctx.moment(moment); if (title) ask(ctx, title, sub); if (word) { ctx.cover(ctx.H < 420 ? 96 : 110); ctx.third(null, null, word, text); } if (ctx.calm) S.jump(300); await ctx.hold(ms, min); ctx.stage.querySelector('.third')?.remove(); ctx.cover(0); };
  const stop = () => { skip = false; btn.style.visibility = 'hidden'; }; // nothing left to skip
  // their substitutes, by the man who came on: the player is told each time one of them takes part
  const cameOn = new Map((v.plans[1]?.[them].subs ?? []).flatMap((p, i) => (p === null ? [] : [[v.teams[them][11 + i].id, v.teams[them][p].name]]))), fresh = (e) => { const m = [e.man, ...e.facing].find((x) => cameOn.has(x.id)); return m ? ` ${m.name} came on for ${cameOn.get(m.id)}.` : ''; };
  const kickoff = () => { calmDown(S); for (const m of S.men.values()) m.shown = 1; S.labels(); lineup(S, Q, { attack: 'you', zone: 0, now: true }); S.give(id('you', 'CM')); S.look_at({ x: 34, y: 52, m: ctx.W / 60, s: 24, k: 0.1 }, 0); };
  // two centre backs often stand side by side: their plates go one under the other
  S.plates = (c, list) => { const put = []; Scene.prototype.plates.call(S, c, list.map((q) => { if (!q.m.label) return q; const w = q.m.label.length * 8 + 40; let y = q.y; for (const o of put) if (o.up === !!q.m.above && Math.abs(o.x - q.x) < (o.w + w) / 2 && Math.abs(o.y - y) < 23) y = q.m.above ? o.y - 23 : o.y + 23; put.push({ x: q.x, y, w, up: !!q.m.above }); return { ...q, y }; })); };
  frame(); if (before.phase !== 'nextgoal') ctx.score(before.score[me], before.score[them]);

  for (const e of ctx.events) {
    if (e.type === 'plans') {
      kickoff(); const p = e.through[me]; S.label(id('you', ROLE[p.place]), p.name, p.rating); ctx.moment(e.half ? "45'" : "0'"); ctx.calls(`Through ${e.through[me].name}`, `Through ${e.through[them].name}`, !!ctx.late); ctx.snd.play('whistle');
      const subs = e.subs[them].map((x) => `<strong>${x.on.name} came on for ${x.off.name}.</strong> `).join(''), t = `${subs}You put two men on ${e.marks[me].name}. They put two men on ${e.marks[them].name}.`;
      const n = ctx.third(null, null, e.half ? 'Second half' : 'Kick-off', `${ctx.late}${t}`); n.classList.add('slim'); if (ctx.calm) S.jump(300); await ctx.hold(e.half ? 3200 + 700 * e.subs[them].length : 3000, 700); n.remove();
    } else if (e.type === 'picks') { ctx.moment('After|90'); ctx.calls(`${e.through[me].name} attacks`, `${e.through[them].name} attacks`, !!ctx.late); kickoff(); const n = ctx.third(null, null, `Round ${e.round + 1} of ${v.config.goldenMax}`, `${ctx.late}You put two men on ${e.marks[me].name}. They put two men on ${e.marks[them].name}.`); n.classList.add('slim'); if (ctx.calm) S.jump(300); await ctx.hold(2400, 600); n.remove();
    } else if (e.type === 'attack') await one(e);
    else if (e.type === 'half') { stop(); ctx.snd.play('half'); kickoff(); S.write(`${e.score[me]} - ${e.score[them]}`); await beat('Half|time', 'Half-time', 'Now you can change things.', 'Half-time', `Everyone is tired now: ${v.config.tire} lower. Men from the bench are fresh.`, 2600); S.write(null); }
    else if (e.type === 'seventy') { stop(); ctx.snd.play('whistle'); kickoff(); S.write(`${e.score[me]} - ${e.score[them]}`); await beat("70'", '70 minutes', 'Time for one last call.', null, '', 1200, 400); S.write(null); }
    else if (e.type === 'calls') {
      kickoff(); ctx.moment("70'"); ctx.calls(CALL_NAMES[e.calls[me]], CALL_NAMES[e.calls[them]], !!ctx.late); const say = (s, who) => (e.dropped[s] || e.added[s] ? `${who} ${[e.dropped[s] ? `lose ${e.dropped[s]} attack${e.dropped[s] > 1 ? 's' : ''}` : '', e.added[s] ? `get ${e.added[s]} more` : ''].filter(Boolean).join(' and ')}` : ''), left = (s) => ctx.events.filter((x) => x.type === 'attack' && x.seat === s).length;
      const t = [say(me, 'You'), say(them, 'They')].filter(Boolean).join('. '), n = ctx.third(null, null, `You ${left(me)}, them ${left(them)}`, `${ctx.late}Attacks still to come. ${t ? plain(t) : 'Nothing changes.'}`); n.classList.add('slim'); if (ctx.calm) S.jump(300); await ctx.hold(3400, 700); n.remove();
    } else if (e.type === 'full_time') { stop(); ctx.snd.play('whistle'); if (e.score[0] !== e.score[1]) { kickoff(); S.write(`${e.score[me]} - ${e.score[them]}`); await beat('Full|time', 'Full time', e.score[me] > e.score[them] ? 'You win.' : 'They win.', null, '', 1800, 500); S.write(null); } }
    else if (e.type === 'extra_time') { kickoff(); S.write(`${e.score[me]} - ${e.score[them]}`); at[0] = at[1] = 0; bars.set([0, 0]); cap.textContent = `No goal after ${e.rounds} rounds: the side closer to a goal wins.`; ctx.snd.play('drum'); await beat('After|90', 'Level after 90 minutes', 'So you play on.', 'Next goal wins', `Bars start again. Chances count four times. ${firstWords(ctx, { seat: e.first, reason: e.reason })}`, 6500, 1200); S.write(null); }
    else if (e.type === 'match_end' && ['closer', 'draw'].includes(v.result.how)) { kickoff(); const w = v.result.winner, need = v.need; await beat('Final', `No goal after ${v.config.goldenMax} rounds`, 'So the side closer to a goal wins.', w === null ? 'Nobody was closer' : w === me ? 'You were closer' : 'They were closer', `You needed ${need[me]} more, they needed ${need[them]} more.`, 4200, 900); }
  }
  ctx.cover(0);

  async function one(e) {
    const mine = e.seat === me, k = mine ? 0 : 1, side = mine ? 'you' : 'rival', other = mine ? 'rival' : 'you', role = ROLE[e.man.place], who = `${e.seat}${e.man.id}`, chance = `${engine.WORDS[e.word]} +${e.chance}`;
    ctx.moment(e.why === 'nextgoal' ? 'After|90' : `${e.minute}'`); const grow = (ms) => { at[e.seat] = e.to; const p = bars.grow([at[me], at[them]], { goals: mine ? [+e.goal, 0] : [0, +e.goal], ms, speed: ctx.speed, onFull: () => ctx.snd.play('rise') }); toGo(k); return ctx.live(p); };
    if (skip && !e.goal) { ask(ctx, `${mine ? 'You' : 'They'}: ${e.man.name}, +${e.chance}`, `${chance.replace(/ \+.*/, '')}. ${e.goal ? '' : 'No goal.'}`, mine ? 'mine' : 'their'); await grow(260); await ctx.wait(130); return; }
    const t0 = performance.now(), n = (mem.n[who] = (mem.n[who] ?? Math.floor(Math.random() * 3)) + 1), a = { side, role, foes: e.facing.map((m) => ROLE[m.place]), marked: e.marked, word: e.word, goal: e.goal, why: e.why, squads: Q }; a.script = scriptFor(a, n);
    S.labels(); S.under = []; S.write(null); const r = attack(S, a); S.run(0.02); // a clean cut: the men stand there in full from the first moment
    const lead = WHY[e.why]?.[k] ?? (mine ? 'Your attack' : 'Their attack'); ask(ctx, `${lead}: ${e.man.name}`, `${engine.duelLine(e)}.${e.marked ? ' Two men on him.' : ''} <i>${chance}</i>`, mine ? 'mine' : 'their');
    // his plate and theirs on opposite sides, so that they do not lie on each other when the men meet
    for (const m of S.men.values()) m.above = false; S.label(r.me, e.man.name, e.man.rating); S.man(r.me).above = !mine; for (const m of e.facing) { const f = id(other, ROLE[m.place]); S.label(f, m.name, m.rating); S.man(f).above = mine; } toGo(k);
    if (ctx.calm) await ctx.hold(1000, 250); // less motion jumps to the outcome: first who against whom
    const total = r.word, was = performance.now(); await ctx.play(r.word, { min: 300 }); const tapped = !ctx.calm && (performance.now() - was) * ctx.speed < total * 0.85;
    if (e.goal) return goal(e, r, mine);
    ask(ctx, plain(e.result).slice(0, -1), `${plain(engine.reasonLine(e, me))}${fresh(e)}`, mine ? 'mine' : 'their'); const tag = el(`<div class="plus ${mine ? 'y' : 'r'}">+${e.chance} ${mine ? 'to your bar' : 'to their bar'}</div>`); ctx.stage.append(tag); const g = grow(e.word === 'little' ? 420 : 760); if (e.word !== 'little') ctx.snd.play(mine ? 'groan' : 'tick', false);
    await ctx.play(Math.max(60, r.end - r.word), { min: 250 }); await g; const left = e.seconds * 1000 + 250 - (performance.now() - t0) * ctx.speed; await ctx.hold(tapped ? 350 : Math.max(e.word === 'little' ? 200 : 450, left), 0); tag.remove();
  }
  async function goal(e, r, mine) {
    const name = e.man.name, last = e.why === 'nextgoal'; await ctx.play(Math.max(60, r.end - r.word), { min: 200 }); ctx.cover(ctx.H < 380 ? 100 : 124); S.label(r.me, null); ctx.score(e.score[me], e.score[them], true); ctx.snd.play(mine ? 'goal' : 'goalaway'); ctx.buzz(mine ? [60, 80, 90] : 30);
    ask(ctx, mine ? 'GOAL' : 'They score', last ? `${e.score[me]}-${e.score[them]}. That was the next goal.` : `${e.score[me]}-${e.score[them]}. ${mine ? 'Your' : 'Their'} bar was full, and starts again${e.to ? ` with ${e.to} left over` : ''}.`, mine ? 'mine' : 'their'); const g = bars.grow([mine ? e.to : at[me], mine ? at[them] : e.to], { goals: mine ? [1, 0] : [0, 1], ms: 900, speed: ctx.speed }); at[e.seat] = e.to; if (last) { cap.textContent = ''; stop(); } else toGo(mine ? 0 : 1);
    ctx.third(name, mine ? 'you' : 'rival', mine ? (last ? `${name} wins it!` : `Goal! ${name}`) : `${last ? 'It is over' : 'Goal for them'}`, `${plain(engine.reasonLine(e, me))}${fresh(e)}`, 'roar'); const c = celebrate(S, r.me, { big: mine }); await ctx.play(c.end, { min: 500 }); await ctx.live(g); await ctx.hold(mine ? 1300 : 1000, 0);
    ctx.stage.querySelector('.third')?.remove(); ctx.cover(0); calmDown(S);
  }
}
