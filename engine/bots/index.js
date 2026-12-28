// choose(view, rng, memory): the only thing a bot ever gets about the match is the player view.
import * as attack from './attack.js';
import * as pens from './pens.js';
import * as manager from './manager.js';
import * as auction from './auction.js';
import * as deadline from './deadline.js';
import * as overload from './overload.js';

export const BOTS = { attack, pens, manager, auction, deadline, overload };
export const LEVELS = ['easy', 'hard'];

/** A bot for one match. Make a new one for each match: its memory is about this rival. */
export function makeBot(id, level, rng, memory = {}) {
  const fn = BOTS[id][level];
  return { id, level, memory, choose: (view) => fn(view, rng, memory) };
}
