/* The menu, in order. fits(state): can a saved match still be played? A match saved under older rules is dropped without a word. */
/* To add a game: write games/<id>.js (contract in README.md) and set ready: true. */
import { pic } from '../cards.js';
const faces = (list, cols, crop) => (box) => { box.innerHTML = `<div class="faces" style="grid-template-columns:repeat(${cols},1fr)">${list.map(([n, k]) => pic(n, k, { crop })).join('')}</div>`; };
export const GAMES = [
  { id: 'attack', title: 'Build-Up', line: 'Dodge their colour. Bring the ball to the goal.', minutes: 4, ready: true, fits: (state) => state.version === 3, art: async (box) => (await import('./attack.js')).art(box) },
  { id: 'pens', title: 'Twelve Yards', line: 'A toss for first kick. Then out-guess them.', minutes: 3, ready: true, fits: (state) => 'first' in state, art: async (box) => (await import('./pens.js')).art(box) },
  { id: 'manager', title: 'The Gaffer', line: 'Pick your men. Run the match.', minutes: 5, ready: true, art: faces([['Moran', 'you'], ['Kone', 'rival']], 2, '36 6 128 190') },
  { id: 'deadline', title: 'Deadline Day', line: 'Sign a full team. Watch it play theirs.', minutes: 8, ready: true, art: faces([['Adeyo', 'you'], ['Ruiz', 'free'], ['Vask', 'you'], ['Sefu', 'you'], ['Lund', 'free'], ['Tully', 'you'], ['Marchetti', 'you'], ['Ito', 'free']], 4, '44 14 112 150') },
];
export const load = async (id) => ({ ...GAMES.find((g) => g.id === id), ...(await import(`./${id}.js`)).default });
/** A saved match that can go on. */
export const playable = (s) => GAMES.some((g) => g.id === s?.id && g.ready && s.state?.phase && (!g.fits || g.fits(s.state)));
