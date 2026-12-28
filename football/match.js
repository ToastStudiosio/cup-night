/* ONE MATCH, any engine. Turns, clocks, timeouts, the bot, the reveal and the result go through here.
   No drawing: everything seen is asked of `ui` (shell.js). The rival's choice is only read after ours is final. */
import { rng } from '../engine/shared.js';
import { makeBot } from '../engine/bots/index.js';

export class Left extends Error {}

/** The bot in a worker. If a phone cannot start one, it thinks on the main thread instead. */
export function botClient(id, level, seed) {
  let w = null, n = 0, local = null; const open = new Map(), key = `${id}-${seed}`;
  const here = (view) => (local ||= makeBot(id, level, rng(seed))).choose(view);
  const fail = (e) => { if (w) { console.warn('Bot worker stopped, thinking on the page instead.', e?.message || e); w.terminate(); w = null; } for (const [, p] of open) p.ok(here(p.view)); open.clear(); };
  try {
    w = new Worker(new URL('./bot-worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { const p = open.get(data.n); if (!p) return; if (data.error) return fail(data.error); open.delete(data.n); p.ok(data.choice); };
    w.onerror = fail; w.postMessage({ make: key, id, level, seed });
  } catch (e) { w = null; }
  return {
    choose: (view) => w ? new Promise((ok) => { open.set(++n, { ok, view }); w.postMessage({ n, bot: key, view }); const mine = n; setTimeout(() => open.has(mine) && fail(new Error('no answer in 6 s')), 6000); }) : Promise.resolve(here(view)),
    stop() { w?.terminate(); w = null; open.clear(); },
  };
}

/** Test hook: play the match with Easy on both sides and return the state `back` turns before its end. */
export function nearEnd(engine, seed, back) {
  const bots = [0, 1].map((s) => makeBot(engine.id, 'easy', rng(seed * 7 + s))), all = [engine.create({ seed })];
  while (all.at(-1).phase !== 'over') { const s = all.at(-1), o = engine.resolve(s, ...bots.map((b, i) => b.choose(engine.getPlayerView(s, i)))); if (o.error) throw new Error(o.error); all.push(o.state); }
  return all[Math.max(0, all.length - 1 - back)];
}

/**
 * Plays from the first turn to the result. Resolves with { view, state } or rejects with Left.
 * test = { back, auto, botDelay }. saved = what ui.save() was last given: the match goes on from there.
 */
export async function runMatch({ variant, engine, level, seed, seat, ui, test = {}, saved = null }) {
  const me = seat, them = 1 - seat, r = rng(seed ^ 0x5bd1e995), seen = new Set(saved?.seen ?? []), look = (s, who = me) => engine.getPlayerView(s, who);
  let state = saved ? saved.state : test.back ? nearEnd(engine, seed, test.back) : engine.create({ seed });
  const rival = botClient(engine.id, level, (seed * 31 + 7 + state.turn * 101) >>> 0), helper = test.auto ? botClient(engine.id, 'hard', (seed * 17 + 3) >>> 0) : null;
  const keep = () => ui.save?.({ state, seen: [...seen] });
  const publish = () => ui.debug?.({ state, seat, seed, level, engine });
  try {
    publish(); keep();
    await ui.begin(look(state), !!saved);
    while (state.phase !== 'over') {
      const view = look(state), turn = variant.turn(view), key = turn.key ?? `${view.phase}/${turn.role}`;
      const factor = seen.has(key) ? 1 : variant.firstTurnClockFactor ?? 2; seen.add(key);
      // The thinking time is drawn before the choice is known, so it can say nothing about it.
      const think = ui.sleep(test.botDelay ?? 1200 + r() * 2300), choosing = rival.choose(look(state, them));
      const mine = await ui.pick({ view, turn, seconds: (turn.seconds ?? view.clock) * factor, auto: helper && helper.choose(view) });
      ui.waiting(mine);
      const [their] = await ui.live(Promise.all([choosing, think, mine.timedOut ? ui.sleep(variant.missPause ?? 2200) : mine.rang ? ui.sleep(1600) : null]));
      const timeouts = [false, false]; timeouts[me] = mine.timedOut;
      const c = []; c[me] = mine.choice; c[them] = their;
      let o = engine.resolve(state, c[0], c[1], { timeouts });
      if (o.error) { // a bug, never a player's fault: the default is played so that the match goes on
        console.error(`Choice refused: ${o.error}`, c); const bad = Number(o.error.slice(-1)); if (bad === 0 || bad === 1) c[bad] = engine.defaultChoice(state, bad); o = engine.resolve(state, c[0], c[1], { timeouts });
        if (o.error) { c[me] = engine.defaultChoice(state, me); c[them] = engine.defaultChoice(state, them); o = engine.resolve(state, c[0], c[1], { timeouts }); }
      }
      state = o.state; publish(); keep();
      const after = look(state);
      await ui.reveal({ before: view, after, events: o.events, mine: c[me], theirs: c[them], timedOut: mine.timedOut });
      for (const card of ui.cards(o.events, after)) await ui.card(card);
    }
    const view = look(state);
    if (!['timeouts', 'left'].includes(view.result.how)) await ui.finish(view);
    return { view, state };
  } finally { rival.stop(); helper?.stop(); }
}
