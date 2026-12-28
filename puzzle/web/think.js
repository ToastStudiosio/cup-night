// Jobs that may take many milliseconds. Run in worker.js, or here on the page if workers are not available.
import { act, actSolo, planActions } from '../engine/index.js';

export const think = {
  plan: (view, options) => planActions(view, options),
  act: (state, seat, action, now) => act(state, seat, action, now),
  solo: (state, action, now) => actSolo(state, action, now),
};

/** A caller: think('plan', view, options) gives a promise. */
export function createThinker() {
  let worker = null; let next = 1; const waiting = new Map();
  const here = (job, args) => new Promise((done, fail) => setTimeout(() => { try { done(think[job](...args)); } catch (e) { fail(e); } }));
  const giveUp = () => { worker?.terminate(); worker = null; for (const w of waiting.values()) here(w.job, w.args).then(w.done, w.fail); waiting.clear(); };
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w?.fail(new Error(data.error)); else w?.done(data.value); };
    worker.onerror = (e) => { e.preventDefault?.(); giveUp(); };
  } catch { worker = null; }
  return (job, ...args) => (worker ? new Promise((done, fail) => { const id = next++; waiting.set(id, { job, args, done, fail }); worker.postMessage({ id, job, args }); }) : here(job, args));
}
