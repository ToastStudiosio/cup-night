/* DEADLINE DAY, buying: the six stars, the window, the deals one by one, and both teams when the last window has closed. */
import * as engine from '../../engine/deadline.js';
import { el, pic } from '../cards.js';
import { Scene } from '../pitch.js';
import { calmDown } from '../plays.js';
import { PLACES, WINDOWS, M, kitOf, TALL, ask, say, duelOf, passive, over, close, teamMap, forSale, gain } from './deadline-parts.js';

const paper = (ctx, x) => { ctx.moment('Expected|goals'); ctx.score(x[ctx.me].toFixed(1), x[ctx.them].toFixed(1)); };
const moneyRow = (ctx, money, note, button) => el(`<div class="money"><div>${money[ctx.me]}M<small>${note}</small></div>${button ? '<button class="wins" data-teams>Teams<br>and market</button>' : '<span class="wins"></span>'}<div><small>rival</small>${money[ctx.them]}M</div></div>`);

/** Before the first window: what 100M can buy. */
export async function stars(ctx) {
  const v = ctx.view, first = `<div class="six">${v.stars.map((m) => `<div class="card buy star"><div class="im">${pic(m.name, 'free', { crop: '-36 8 272 168' })}</div><div class="rate">${m.rating}</div><div class="ft"><i>${m.name}</i><i>${m.price}M</i></div><div class="fan">${PLACES[m.place].name}, window ${WINDOWS.findIndex((w) => w.places.includes(m.place)) + 1}</div></div>`).join('')}</div>`;
  ctx.moment('million|each'); ctx.score(v.money[ctx.me], v.money[ctx.them]); ctx.status(null); ask(ctx, `${v.config.budget}M to spend`, '11 places, 3 on the bench, 5 windows. Six stars you may want:');
  const box = el(`<div class="fogbox pad">${first}</div>`); ctx.stage.append(box); let all = false;
  await passive(ctx, v.config.starsClock * 2, [['all', 'See everyone', true], ['go', 'Open window 1']], (id) => { if (id === 'go') return true; all = !all; box.innerHTML = all ? forSale(v) : first; ctx.dock.querySelector('[data-go="all"]').innerHTML = all ? 'See the stars' : 'See everyone'; ask(ctx, all ? 'Everyone for sale' : `${v.config.budget}M to spend`, all ? 'The star first, then the solid man.' : '11 places, 3 on the bench, 5 windows. Six stars you may want:'); return false; });
}

const FIRST = 'football-1v1-deadline-window', newcomer = () => { try { return !localStorage.getItem(FIRST); } catch { return false; } }, learned = () => { try { localStorage.setItem(FIRST, 'done'); } catch { /* blocked: he sees the help again */ } };
const base = (o) => (o ? o.replace('+', '') : null);
/** What my picks change in expected goals, in words. The rival buys too: he is given the solid man in every open row, before and after, so nothing is measured against his kids. */
export function effect(v, list) {
  const { seat: me, rival: them } = v, nums = v.teams.map((t) => t.map((m) => m.rating)); v.places.forEach((p) => { nums[them][p] = v.market[p].solid.rating; }); const was = engine.onPaper(nums, v.config);
  v.places.forEach((p, i) => { const k = base(list[i]); if (k && k !== 'kid') nums[me][p] = v.market[p][k].rating; }); return gain(was, engine.onPaper(nums, v.config), me);
}
export function pick(ctx) {
  const v = ctx.view, c = v.config, me = ctx.me, n = v.places.length, list = v.places.map(() => null), w = WINDOWS[v.window], title = `Window ${v.window + 1} of ${WINDOWS.length}: ${w.name.replace('goalkeeper and', 'keeper,')}`; let P = engine.preview(v, list);
  calmDown(ctx.field(Scene)); ask(ctx, title, w.line);
  const bar = moneyRow(ctx, v.money, '', true), change = el('<p class="gain" aria-live="polite"></p>'), guide = v.window === 0 && newcomer(); ctx.status(bar); ctx.dock.append(change); paper(ctx, v.onPaper); // the last settled numbers: new ones come with the deals, when the rival's men are known too
  const kinds = [['star', (r) => r.star], ['solid', (r) => r.solid], ['kid', (r) => r.kid]];
  const box = el(`<div class="fogbox rows">${v.rows.map((r, i) => `<section class="place" data-i="${i}"><div class="lab"><b>${r.place > 10 ? r.name[6].toUpperCase() + r.name.slice(7) : r.name}</b><span></span><button class="push" data-push hidden></button></div><div class="cards buys">${kinds.map(([k, get]) => { const m = get(r); return `<button class="card buy ${k}" data-opt data-k="${k}" aria-label="${m.name}, ${m.rating}, ${k === 'kid' ? 'free' : `${m.price}M`}"><span class="im"></span><span class="rate">${m.rating}</span><span class="ft"><i${m.name.length > 9 ? ' class="long"' : ''}>${m.name}</i>${k === 'kid' ? '' : `<i class="pr">${m.price}M</i>`}</span><span class="fan"></span></button>`; }).join('')}${facing(ctx, r)}</div></section>`).join('')}</div>`); ctx.stage.append(box);
  const secs = [...box.children], shown = {};
  function paint() {
    P = engine.preview(v, list); const done = list.filter(Boolean).length, diff = effect(v, list), lit = guide ? list.indexOf(null) : -1;
    change.innerHTML = !done ? 'Pick a man to see what he changes' : diff ? `If they buy the cheaper men: <b>${diff}</b>` : 'If they buy the cheaper men: <b>no change</b>'; box.classList.toggle('guide', lit >= 0); secs.forEach((s, i) => s.classList.toggle('lit', i === lit));
    bar.firstElementChild.innerHTML = `${P.left}M<small>${done ? `left if you get ${done === 1 ? 'him' : done === 2 ? 'both' : `all ${n}`}` : 'to spend'}</small>`;
    v.rows.forEach((r, i) => {
      const s = secs[i], o = list[i], on = base(o), plus = !!o?.endsWith('+');
      for (const [k, get] of kinds) {
        const b = s.querySelector(`[data-k="${k}"]`), m = get(r), dear = P.tooDear[i].includes(k), is = on === k; b.classList.toggle('on', is); b.classList.toggle('dear', dear); b.setAttribute('aria-pressed', is);
        const kit = is || k === 'kid' ? kitOf(true, r.place) : 'free', key = `${i}${k}`; if (shown[key] !== kit) { shown[key] = kit; b.querySelector('.im').innerHTML = pic(m.name, kit, { crop: k === 'kid' ? TALL : '-36 8 272 160' }); }
        const f = b.querySelector('.fan'); if (k === 'kid') { f.textContent = 'Free kid'; continue; } b.querySelector('.pr').textContent = M(is && plus ? m.withMore : m.price);
        f.textContent = dear ? 'Too dear' : is && plus ? 'Your 2M more wins ties' : m.sameOffer === 'you' ? 'If tied: yours' : 'If tied: theirs'; if (is && plus) f.textContent = '2M more offered'; f.className = `fan ${dear ? '' : is && plus ? 'y' : m.sameOffer === 'you' ? 'y' : 't'}`;
      }
      const push = s.querySelector('[data-push]'); push.hidden = !on || on === 'kid'; push.textContent = plus ? 'Offering 2M more' : 'Offer 2M more'; push.classList.toggle('yes', plus); push.classList.toggle('no', !plus && P.tooDear[i].includes(`${on}+`)); push.setAttribute('aria-pressed', plus);
      s.querySelector('.lab span').textContent = r.place > 10 ? tired(ctx, r, on) : push.hidden ? hint(r) : ''; versus(ctx, s, r, P, on);
    });
    const label = done === n ? `Send ${n} offers, ${P.spend}M` : `Pick ${n - done} more`; if (done) ctx.select(list.slice(), label, { ready: P.ready }); else { ctx.select(null); }
  }
  box.onclick = (e) => {
    if (ctx.over) return; const s = e.target.closest('.place'), b = e.target.closest('[data-k]'), push = e.target.closest('[data-push]'); if (!s) return; const i = +s.dataset.i, r = v.rows[i];
    if (push) { const o = list[i]; if (o.endsWith('+')) list[i] = base(o); else if (P.tooDear[i].includes(`${o}+`)) return say(ctx, `2M more is too much: you have ${P.left}M left.`); else { list[i] = `${o}+`; say(ctx, `Wins him if you both want him. Paid even if they don't want him.`); } return paint(); }
    if (!b) return; const k = b.dataset.k; if (base(list[i]) === k) list[i] = null;
    else if (P.tooDear[i].includes(k)) { const free = P.left + (list[i] ? engine.cost(v.market[r.place], list[i], c) : 0); ctx.snd.play('tick'); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return say(ctx, `${r[k].name} costs ${r[k].price}M, you have ${free}M for him. Tap a picked man to free his money.`); }
    else list[i] = k; say(ctx, w.line); paint();
  };
  bar.querySelector('[data-teams]').onclick = () => { if (ctx.over) return; ctx.snd.play('tap'); if (ctx.stage.querySelector('.over')) return close(ctx); teams(ctx, P); };
  ctx.memo.show = (choice) => { choice.forEach((o, i) => { list[i] = o; }); paint(); };
  paint();
}
const hint = (r) => (r.place === 0 || r.place > 10 ? '' : r.faces.some((f) => f.open) ? `his man is still for sale` : `faces ${r.faces.map((f) => f.name).join(', ')}`);
/** The fourth, blue card of a row: whom he would face. For the keeper: what they need for a goal. For the bench: when he plays. */
function facing(ctx, r) {
  if (r.place === 0) return '<div class="vs hold"><small>Their bar</small><b class="big"></b><small>full is a goal</small></div>';
  if (r.place > 10) { const w = weakest(ctx, r); return `<div class="vs hold"><small>May replace</small><b class="wk">${w.name}</b><b class="big">${w.rating}</b><small>tired</small></div>`; }
  return `<div class="vs">${r.faces.map((m) => `<div class="v1"><span class="im">${pic(m.name, 'rival', { crop: r.faces.length > 1 ? '36 50 128 72' : '40 14 120 140' })}</span><b class="n">${m.rating}</b><i>${m.name}</i></div>`).join('')}<span class="fan"></span></div>`;
}
/** The starter a bench man helps most: the weakest of his line, as he will be at half-time. */
export function weakest(ctx, r) { const v = ctx.view, team = v.teams[ctx.me], late = engine.onPitch(team.map((m) => m.rating), 1, null, v.config), [a, b] = { D: [1, 5], M: [5, 8], F: [8, 11] }[PLACES[r.place].short[1]]; let k = a; for (let p = a; p < b; p++) if (late[p] < late[k]) k = p; return { name: team[k].name, rating: late[k] }; }
const tired = (ctx, r, on) => { if (!on) return 'plays from half-time'; const d = r[on].rating - weakest(ctx, r).rating; return `${d > 0 ? `+${d}` : d || 'Same'} at half-time`; };
function versus(ctx, s, r, P, on) {
  if (r.place > 10) return; const v = ctx.view; if (r.place === 0) { const m = on ? r[on] : r.kid; s.querySelector('.big').textContent = engine.holds(m.rating, v.config); return; }
  const f = s.querySelector('.vs .fan'), d = P.duels.find((q) => q.places[ctx.me].includes(r.place)), open = r.faces.some((m) => m.open), gap = Math.round(d.gap * 10) / 10; s.querySelector('.vs').className = `vs ${on ? (d.lead === null ? '' : d.lead === ctx.me ? 'win' : 'lose') : ''}`;
  f.textContent = on ? (d.lead === null ? 'Level' : open ? `+${gap} for now` : d.lead === ctx.me ? `You +${gap}` : `Rival +${gap}`) : open ? 'For now' : 'He faces';
}
/** Behind one tap: my team and their men, what is still to come, and everyone for sale. */
function teams(ctx, P) {
  const v = ctx.view, nums = v.teams[ctx.me].map((m) => ({ ...m })), list = P.choice; v.places.forEach((p, i) => { const k = base(list[i]); if (k && k !== 'kid') nums[p] = v.market[p][k]; });
  const all = v.duels.map((d) => P.duels.find((q) => q.id === d.id) ?? d), later = v.dearest.length ? `<div class="lab"><b class="h">Still to come</b><span>the dearest man of each window</span></div><div class="later">${v.dearest.map((x) => `<div><small>Window ${x.window + 1}</small><b>${x.man.name}</b><span>${x.man.rating}, ${x.man.price}M</span></div>`).join('')}</div>` : '';
  const o = over(ctx, `<div class="lab"><b class="h">Your team</b><span><i class="kw y">beats his man</i> <i class="kw r">loses to him</i></span></div>${teamMap(nums, all, ctx.me, v.places)}<p class="note">${list.some(Boolean) ? `Your picks: <b>${effect(v, list) || 'no change in goals'}</b> goals, if your rival takes the cheaper man in every row.` : 'Your picks are shown here too, once you have made them.'}</p>${later}<button class="chg" data-all><span></span><b>Everyone for sale</b><i>Open</i></button>`, 'Back to the offers');
  o.querySelector('[data-all]').onclick = () => { ctx.snd.play('tap'); over(ctx, forSale(v), 'Back to the offers'); };
}
export function locked(ctx, choice, timedOut) {
  close(ctx); learned(); const v = ctx.view, full = engine.complete(v, choice), spend = engine.preview(v, full).spend; ctx.memo.show(full);
  ask(ctx, timedOut ? 'Time up' : 'Offers sent', timedOut ? 'Open places were filled for you. Your rival still decides.' : 'Waiting for your rival. They cannot see them.'); ctx.button(`Offers sent, ${spend}M`);
}

/** Why the top bar moved in a deal: the number that moved most, and the signing that did it. was: engine totals before it. teams: ratings by seat before it. '' when nothing moved. */
export function whyMoved(e, was, teams, me, c) {
  const d = [0, 1].map((s) => Math.round((e.onPaper[s] - was[s]) * 10) / 10), k = Math.abs(d[me]) >= Math.abs(d[1 - me]) ? me : 1 - me; if (!d[k]) return '';
  // each signing alone: the one that moves this number the same way, and further, is the reason
  const alone = (s) => { const n = teams.map((t) => t.slice()), b = engine.onPaper(n, c)[k]; n[s][e.place] = e.got[s].rating; return (engine.onPaper(n, c)[k] - b) * Math.sign(d[k]); }, s = alone(1 - me) >= alone(me) ? 1 - me : me, by = e.got[s].kind === 'kid' ? 1 - s : s;
  return `${by === me ? 'You' : 'They'} signed ${e.got[by].name} ${e.got[by].rating}: <b>${d[k] > 0 ? '+' : ''}${d[k].toFixed(1)} for ${k === me ? 'you' : 'them'}</b>`;
}
/** The offers opened, one place at a time. */
export async function deals(ctx) {
  const all = ctx.eventsOf('deal'), men = ctx.before.teams.map((t) => t.slice()), S = ctx.field(Scene); ctx.memo.deals = (ctx.memo.deals ?? 0) + 1; const withWhy = (money, why) => { const b = el('<div></div>'); b.append(moneyRow(ctx, money, 'left'), el(`<p class="moved">${why || '&nbsp;'}</p>`)); return b; }; ctx.score(ctx.before.onPaper[ctx.me].toFixed(1), ctx.before.onPaper[ctx.them].toFixed(1)); // not the offers' preview: the deals are not known yet
  let was = ctx.before.onPaper;
  for (const e of all) {
    const why = whyMoved(e, was, men.map((t) => t.map((m) => m.rating)), ctx.me, ctx.view.config); was = e.onPaper;
    const me = ctx.me, them = ctx.them, p = e.place, [mine, theirs] = [e.got[me], e.got[them]], clash = e.winner !== null, won = e.winner === me; for (const s of [0, 1]) men[s][p] = { ...e.got[s], place: p };
    ctx.clear(); calmDown(S); S.men.clear(); S.labels(); S.under = []; S.b.show = false; S.ringOn = false; S.attack = 'you'; S.flip = false; ctx.moment(PLACES[p].name.replace(' ', '|')); const settled = () => { ctx.score(e.onPaper[me].toFixed(1), e.onPaper[them].toFixed(1)); ctx.status(withWhy(e.money, why)); }; if (clash) ctx.status(withWhy(e.moneyBefore, '')); else settled();
    const bid = (s) => (e.wanted[s] ? `${e.wanted[s]}, ${e.offered[s]}M` : 'No offer'); ctx.calls(bid(me), bid(them), !!ctx.late); ctx.cover(136);
    const h = ctx.H - 136, z = Math.min(100, (h - 104) / 2.95), m = S.W / 42, y = 52 + h / m * 0.345; // room for the duel above their raised arms and for the names under their feet
    S.look_at({ x: 34, y: 52, m, s: z, k: 0.4 }, 0);
    const put = (k, side, x, name, gk) => { S.add({ id: k, side, who: name, gk: gk && side !== 'free', num: [1, 5, 6, 3, 2, 8, 6, 7, 11, 9, 10, 12, 14, 15][p], x, y }); S.home(k, x, y); S.man(k).H = S.man(k).want = Math.PI; return k; };
    if (clash) { put('him', 'free', 34, e.wanted[me], p === 0); S.act('him', 'idle', null, { face: Math.PI }); S.label('him', 'Both want him'); await ctx.play(won ? 900 : 1000, { min: 250 }); S.remove('him'); settled(); }
    const a = put('mine', 'you', clash && won ? 34 : 14, mine.name, p === 0), b = put('theirs', 'rival', clash && !won ? 34 : 54, theirs.name, p === 0), joy = ['punch', 'roar', 'clap', 'sky'][p % 4];
    S.label(a, mine.name, mine.rating); S.label(b, theirs.name, theirs.rating); S.go(a, [won ? 28 : 23, y], 420, { ease: 'out' }); S.go(b, [45, y], 420, { ease: 'out' });
    S.at(400, () => { const mood = (k, t) => { S.act(k, t, null, { face: Math.PI }); S.mood(k, t === 'hips' || t === 'head' ? 'grim' : t === 'idle' ? 'calm' : 'roar'); }; mood(a, clash ? (won ? joy : 'hips') : mine.kind === 'kid' ? 'idle' : 'clap'); mood(b, clash ? (won ? 'hips' : joy) : theirs.kind === 'kid' ? 'idle' : 'clap'); });
    const d = e.duels.find((q) => q.places[me].includes(p)); if (p < 11 && d) ctx.stage.append(el(`<div class="tduel${d.places[me].length + d.places[them].length > 2 ? ' tall' : ''}">${duelOf(d, men, me)}</div>`));
    if (ctx.calm) S.jump(700); const title = clash ? (won ? 'He is yours' : mine.kind === 'kid' ? `${mine.name} stays` : `You get ${mine.name}`) : mine.kind === 'kid' ? `${mine.name} stays` : `${mine.name} signs`;
    ctx.third(mine.name, kitOf(true, p), title, `${ctx.late && e === all[0] ? ctx.late : ''}${engine.caption(e, me)}.`, won ? 'roar' : clash ? 'grim' : 'smile'); if (clash) { ctx.snd.play(won ? 'cheer' : 'groan'); ctx.buzz(won ? 25 : 12); } else ctx.snd.play('flip');
    await ctx.play(420, { min: 0 }); await ctx.hold(e.seconds * 1000 + (clash ? 1300 : ctx.memo.deals < 2 ? 900 : 400), 350);
  }
  ctx.cover(0);
}

/** The last window has closed: where the last money went, and all eleven duels. */
export async function closed(ctx) {
  const e = ctx.event('coaching'), v = ctx.view, mine = e.sides[ctx.me], theirs = e.sides[ctx.them], gains = (x) => Object.fromEntries(x.men.map((m) => [m.place, m.to - m.from])), plus = gains(mine), more = gains(theirs), k = mine.men.length, count = ['', 'your weakest man gets', 'your two weakest men get', 'your three weakest men get'][k] ?? `your ${k} weakest men get`;
  ctx.clear(); calmDown(ctx.field(Scene)); ctx.status(null); paper(ctx, v.onPaper); ctx.snd.play('half');
  ask(ctx, mine.spent ? `Last ${mine.spent}M goes into coaching` : 'Both teams are ready', mine.spent ? `${count[0].toUpperCase()}${count.slice(1)} better${k < 4 ? `: ${mine.men.map((m) => `${m.name} ${m.from} to ${m.to}`).join(', ')}` : ''}.` : 'You spent it all. This is who faces whom.');
  const group = (t, l) => `<div class="lab"><b>${t}</b></div>${l.map((d) => duelOf(d, v.teams, ctx.me, plus, more)).join('')}`, D = v.duels, by = (kind, who) => D.filter((d) => d.kind === kind && (who === undefined || d.attacker === who));
  ctx.stage.append(el(`<div class="fogbox eleven"><p class="note">${theirs.spent ? `Rival: last <b>${theirs.spent}M</b> into coaching, <b>${theirs.men.length} ${theirs.men.length > 1 ? 'men' : 'man'}</b> better (+).` : 'Your rival had no money left for coaching.'}</p>${group('Your attack', by('forward', ctx.me))}${group('Midfield', by('midfield'))}${group('Your defence', by('forward', ctx.them))}${group('Keepers', by('keeper'))}</div>`));
  await passive(ctx, v.config.closedClock * 2, [['go', 'Go on']]);
}

