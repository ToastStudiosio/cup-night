/* Fictional players, shared by every variant so that a man keeps his face and number. look is 0-4 for fig()/portrait(). */
const make = (list) => list.map(([first, last, n, look]) => ({ name: `${first} ${last}`, first, last, n, look }));
export const YOURS = make([['Marlo', 'Finch', 9, 4], ['Ivo', 'Lund', 8, 1], ['Sam', 'Okoro', 10, 3], ['Dex', 'Moran', 6, 2], ['Nilo', 'Vask', 7, 0], ['Bram', 'Tully', 5, 1], ['Eli', 'Quayle', 4, 4], ['Rafe', 'Oduya', 11, 3]]);
export const THEIRS = make([['Otto', 'Grubb', 11, 2], ['Kit', 'Sorrel', 9, 0], ['Remy', 'Tarn', 10, 4], ['Jun', 'Hoshi', 7, 1], ['Theo', 'Wexley', 8, 3], ['Lars', 'Pindle', 5, 2], ['Abel', 'Marsh', 4, 0], ['Cass', 'Orlo', 6, 1]]);
