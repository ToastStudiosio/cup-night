/* The rival thinks here, off the main thread. It receives its own player view and nothing else. */
import { rng } from '../engine/shared.js';
import { makeBot } from '../engine/bots/index.js';
const bots = new Map();
onmessage = ({ data: m }) => {
  try {
    if (m.make) { bots.clear(); bots.set(m.make, makeBot(m.id, m.level, rng(m.seed))); return; }
    postMessage({ n: m.n, choice: bots.get(m.bot).choose(m.view) });
  } catch (e) { postMessage({ n: m.n, error: String(e && e.stack || e) }); }
};
