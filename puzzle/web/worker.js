// The slow thinking, off the page's thread: the bots' plans and the hint search.
import { think } from './think.js';

onmessage = ({ data: { id, job, args } }) => {
  try { postMessage({ id, value: think[job](...args) }); } catch (e) { postMessage({ id, error: String(e?.stack || e) }); }
};
