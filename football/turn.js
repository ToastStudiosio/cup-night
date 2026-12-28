// One turn's choice, without the page, so that it can be tested.

/** Adds `extra` to `base`, keeping getters live (a spread would freeze ctx.over and ctx.choice at their first value). */
export const give = (base, extra) => Object.defineProperties(base, Object.getOwnPropertyDescriptors(extra));

/**
 * Counts down from `seconds`. paint(left) about ten times a second, then done() once at 0.
 * An aborted `signal` stops it for good: a match that was left never paints the clock of the next one.
 */
export function countdown(seconds, { signal, paint, done, now = () => performance.now(), every = 100 }) {
  const t0 = now(); let id = null; const stop = () => { clearInterval(id); id = null; signal.removeEventListener('abort', stop); };
  if (signal.aborted) return stop;
  const tick = () => { const left = seconds - (now() - t0) / 1000; paint(left); if (left <= 0 && id !== null) { stop(); done?.(); } };
  id = setInterval(tick, every); signal.addEventListener('abort', stop, { once: true }); tick(); return stop;
}

/**
 * What the player has chosen so far. `ready: false` keeps a choice for a timeout while Lock stays shut.
 * paint({ picked, ready, label, sound }) shows it; done(choice, timedOut, rang) is called once.
 * When the clock rings, a complete choice is sent as it is and is no miss (rang = true). Without one it is a miss: what there is, or the fallback.
 */
export function chooser({ fallback, paint, done }) {
  let choice, picked = false, ready = false, over = false;
  const end = (c, timedOut, rang = false) => { if (over) return; over = true; done(c, timedOut, rang); };
  return {
    get choice() { return choice; }, get over() { return over; },
    select(c, label, o = {}) { if (over) return; const had = picked; choice = c; picked = c !== null && c !== undefined; ready = picked && o.ready !== false; paint({ picked, ready, label, sound: picked || had }); },
    commit: (c) => end(c ?? choice, false),
    lock() { if (ready) end(choice, false); },
    timeout: () => (picked && ready ? end(choice, false, true) : end(picked ? choice : fallback, true, true)),
    stop() { over = true; },
  };
}

/**
 * Which taps count. A tap meant for the last screen must never choose on this one: for `quiet` ms after a change nothing counts, nor a tap that began before it.
 * After that a tap is a leftover only if it goes on where the taps before the change were (within `near` px), within `pace` ms of the one before, and at most `most` ms after the change.
 * A tap anywhere else is a choice: it counts and ends the guard. Never let an ignored tap make the guard last longer.
 */
export function tapGate({ now = () => performance.now(), quiet = 400, near = 40, pace = 500, most = 1200 } = {}) {
  let changed = -1e9, last = -1e9, down = -1e9, at = [0, 0], spot = null, bad = false;
  return {
    /** own: the player's own tap opened this (a list on the same screen), so his next tap is not a leftover: only the quiet time counts. */
    change(own = false) { changed = now(); spot = !own && changed - last <= pace ? spot ?? at : null; },
    /** A finger went down at x, y. True if it counts. */
    down(x = 0, y = 0) {
      const n = now(), same = spot && Math.hypot(x - spot[0], y - spot[1]) <= near; if (spot && (!same || n - last > pace || n - changed > most)) spot = null;
      last = down = n; at = [x, y]; bad = n - changed < quiet || !!spot; return !bad;
    },
    /** The click that follows it. */
    click: () => !bad && down >= changed,
  };
}
