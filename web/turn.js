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
 * paint({ picked, ready, label, sound }) shows it; done(choice, timedOut) is called once.
 */
export function chooser({ fallback, paint, done }) {
  let choice, picked = false, ready = false, over = false;
  const end = (c, timedOut) => { if (over) return; over = true; done(c, timedOut); };
  return {
    get choice() { return choice; }, get over() { return over; },
    select(c, label, o = {}) { if (over) return; const had = picked; choice = c; picked = c !== null && c !== undefined; ready = picked && o.ready !== false; paint({ picked, ready, label, sound: picked || had }); },
    commit: (c) => end(c ?? choice, false),
    lock() { if (ready) end(choice, false); },
    timeout: () => end(picked ? choice : fallback, true),
    stop() { over = true; },
  };
}
