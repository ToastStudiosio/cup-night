/* The registry. Fixed: each variant lives in its own two files, so nobody needs to edit this one. */
export const TICKETS = [
  { id: 'attack', title: 'Build-Up', line: 'Pick a way through them', minutes: '5 min' },
  { id: 'pens', title: 'Twelve Yards', line: 'Read the shooter, fool the keeper', minutes: '3 min' },
  { id: 'manager', title: 'The Gaffer', line: 'Draft a side, run the match', minutes: '5 min' },
  { id: 'auction', title: 'Deadline Day', line: 'Outbid them, not yourself', minutes: '3 min' },
  { id: 'overload', title: 'Overload', line: 'Find the gap before they do', minutes: '4 min' },
];
export async function load(id) {
  const t = TICKETS.find((x) => x.id === id); if (!t) throw new Error(`No variant ${id}`);
  const [mod, engine] = await Promise.all([import(`./${id}.js`), import(`../../engine/${id}.js`)]);
  return { ...t, ...mod.default, id, engine };
}
