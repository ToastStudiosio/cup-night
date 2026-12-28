/* The menu, in order. To add a game: write games/<id>.js (contract in README.md) and set ready: true. */
import { pic } from '../cards.js';
const faces = (list, cols, crop) => (box) => { box.innerHTML = `<div class="faces" style="grid-template-columns:repeat(${cols},1fr)">${list.map(([n, k]) => pic(n, k, { crop })).join('')}</div>`; };
export const GAMES = [
  { id: 'attack', title: 'Build-Up', line: 'Pick a play. Beat their defence. Score.', minutes: 5, ready: true, art: async (box) => (await import('./attack.js')).art(box) },
  { id: 'pens', title: 'Twelve Yards', line: 'Penalties. Guess where they go.', minutes: 3, ready: true, art: async (box) => (await import('./pens.js')).art(box) },
  { id: 'manager', title: 'The Gaffer', line: 'Pick your men. Run the match.', minutes: 5, ready: true, art: faces([['Moran', 'you'], ['Kone', 'rival']], 2, '36 6 128 190') },
  { id: 'deadline', title: 'Deadline Day', line: 'Sign a full team. Watch it play theirs.', minutes: 8, ready: true, art: faces([['Adeyo', 'you'], ['Ruiz', 'free'], ['Vask', 'you'], ['Sefu', 'you'], ['Lund', 'free'], ['Tully', 'you'], ['Marchetti', 'you'], ['Ito', 'free']], 4, '44 14 112 150') },
];
export const load = async (id) => ({ ...GAMES.find((g) => g.id === id), ...(await import(`./${id}.js`)).default });
