// Runs a whole match between two bots, for tests and simulations. Uses the same calls a screen would.
import { createBot } from './bots.js';
import { act, createMatch, tick } from './match.js';
import { getPlayerView } from './view.js';

export function playBotMatch({ seed, levels, config, onStep }) {
  let state = createMatch({ seed, config, names: [...levels] });
  const bots = levels.map((level, seat) => createBot({ level, seed: `${seed}:${seat}`, settings: state.config.bots }));
  for (let steps = 0; state.phase !== 'end'; steps++) {
    if (steps > 5_000) throw new Error(`Match ${seed} does not end`);
    const wishes = bots
      .map((bot, seat) => ({ seat, ...bot.next(getPlayerView(state, seat)) }))
      .filter((w) => w.action && w.at < state.phaseEndsAt)
      .sort((a, b) => a.at - b.at);
    if (!wishes.length) {
      state = tick(state, state.phaseEndsAt);
      onStep?.(state, null);
      continue;
    }
    const { seat, at, action } = wishes[0];
    const outcome = act(state, seat, action, at);
    if (!outcome.ok) throw new Error(`Match ${seed}: bot sent ${JSON.stringify(action)}: ${outcome.error}`);
    state = outcome.state;
    onStep?.(state, { seat, action });
  }
  return state;
}
