/* Crackstone drawing kit, lifted from docs/design/draw.js and made a module. Pure functions: SVG text out. No state, no DOM.
 Changed from the mockup: blocks sit inside their square, no color-mix(), stone parts are exported for sprites.js.
 Units: one square = 100. All colours come from CSS variables in crackstone.css.
 Position: { pieces:[[x,y]..], stones:[[x,y,dots]..], blocks:[[x,y]..] }, x from the left, y from the TOP, 0 to 4. */
const S = 100, FR = 16, N = 5, W = N * S + FR * 2, SKIRT = 9;
const f = n => +n.toFixed(1), v = n => `var(--${n})`;
const rnd = s => () => ((s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0) >>> 0) / 4294967296;
const pts = a => a.map(p => f(p[0]) + ',' + f(p[1])).join(' ');
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up right down left

/* ---------- shared definitions: put once in the page ---------- */
const DEFS = `<svg class="cs-defs" width="0" height="0" aria-hidden="true"><defs>
  <radialGradient id="cs-lamp" cx=".42" cy=".36" r=".68"><stop offset="0" style="stop-color:var(--lamp-0)"/><stop offset=".45" style="stop-color:var(--lamp-1)"/><stop offset=".82" style="stop-color:var(--lamp-2)"/><stop offset="1" style="stop-color:var(--lamp-3)"/></radialGradient>
  <linearGradient id="cs-skirt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" style="stop-color:var(--lamp-3)"/><stop offset=".4" style="stop-color:var(--lamp-2)"/><stop offset="1" style="stop-color:var(--lamp-4)"/></linearGradient>
  <radialGradient id="cs-pool"><stop offset=".25" style="stop-color:var(--lamp-2)" stop-opacity=".5"/><stop offset=".6" style="stop-color:var(--lamp-3)" stop-opacity=".17"/><stop offset="1" style="stop-color:var(--lamp-3)" stop-opacity="0"/></radialGradient>
  <radialGradient id="cs-halo"><stop offset=".3" style="stop-color:var(--lamp-1)" stop-opacity=".75"/><stop offset="1" style="stop-color:var(--lamp-2)" stop-opacity="0"/></radialGradient>
  <linearGradient id="cs-cell" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--floor-lo)"/><stop offset=".12" style="stop-color:var(--floor)"/><stop offset="1" style="stop-color:var(--floor-hi)"/></linearGradient>
  <linearGradient id="cs-frame" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--tray-hi)"/><stop offset="1" style="stop-color:var(--tray)"/></linearGradient>
  <linearGradient id="cs-cup" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--cup)"/><stop offset="1" style="stop-color:var(--cup-hi)"/></linearGradient>
  <clipPath id="cs-in"><rect x="-4" y="-4" width="508" height="508" rx="13"/></clipPath>
  <filter id="cs-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="5"/></filter>
  <filter id="cs-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.2"/></filter>
  <filter id="cs-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 .9 -.42"/></filter>
</defs></svg>`;

/* ---------- floor and tray: never changes during a board, so bake it once ---------- */
function tray() {
  let c = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) c += `<rect x="${x * S + 2.5}" y="${y * S + 2.5}" width="95" height="95" rx="9" fill="url(#cs-cell)"/><path d="M${x * S + 11} ${y * S + 96.6}h78" stroke="${v('floor-edge')}" stroke-width="1.8" stroke-linecap="round"/>`;
  return `<rect x="${-FR}" y="${-FR}" width="${W}" height="${W + 12}" rx="24" fill="${v('tray-lo')}"/><rect x="${-FR}" y="${-FR}" width="${W}" height="${W}" rx="24" fill="url(#cs-frame)"/><path d="M8 ${-FR + 1.5}H492" stroke="${v('tray-edge')}" stroke-width="2.5" stroke-linecap="round"/><rect x="-4" y="-4" width="508" height="508" rx="13" fill="${v('groove')}"/>${c}`;
}

/* ---------- block: a square pillar of the tray itself. Square, dull, no dots ---------- */
function block(x, y) {
  const X = x * S, Y = y * S;
  const a = [X + 7, Y + 4, X + 93, Y + 86], b = [X + 24, Y + 19, X + 76, Y + 68], q = (p, c) => `<polygon points="${pts(p)}" fill="${v(c)}"/>`;
  return `<g class="cs-block"><rect x="${X + 7}" y="${Y + 10}" width="86" height="84" rx="6" fill="${v('tray-lo')}"/>` +
    q([[a[0], a[1]], [a[2], a[1]], [b[2], b[1]], [b[0], b[1]]], 'block-0') + q([[a[0], a[1]], [b[0], b[1]], [b[0], b[3]], [a[0], a[3]]], 'block-1') + q([[a[2], a[1]], [a[2], a[3]], [b[2], b[3]], [b[2], b[1]]], 'block-3') + q([[a[0], a[3]], [b[0], b[3]], [b[2], b[3]], [a[2], a[3]]], 'block-4') +
    `<rect x="${b[0]}" y="${b[1]}" width="52" height="49" fill="${v('block-2')}"/><path d="M${a[0] + 1} ${a[1] + 1}H${a[2] - 1}" stroke="${v('tray-edge')}" stroke-width="2.4"/></g>`;
}

/* ---------- piece: a round lamp. Always the brightest thing on the board ---------- */
function lamp(cx, cy, r) { // the glowing face only; also used, small, inside a stone's cup
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#cs-lamp)"/><ellipse cx="${f(cx - r * .28)}" cy="${f(cy - r * .4)}" rx="${f(r * .36)}" ry="${f(r * .2)}" fill="#fff" opacity=".75" transform="rotate(-24 ${f(cx - r * .28)} ${f(cy - r * .4)})"/>`;
}
function piece(x, y, o = {}) {
  const cx = x * S + 50, lift = o.picked ? 11 : 0, cy = y * S + 46 - lift, r = 38;
  return `<g class="cs-piece${o.picked ? ' is-picked' : ''}"><ellipse cx="${cx}" cy="${y * S + 63 + lift * .4}" rx="${40 - lift * .3}" ry="${32 - lift * .3}" fill="#000" opacity="${o.picked ? .5 : .62}" filter="url(#cs-soft)"/>` +
    `<path d="M${cx - r} ${cy}v${SKIRT}a${r} ${r} 0 0 0 ${2 * r} 0v${-SKIRT}z" fill="url(#cs-skirt)"/>` + lamp(cx, cy, r) +
    `<path d="M${cx - r + 6} ${cy + 9}a${r - 5} ${r - 5} 0 0 0 ${2 * r - 12} 0" fill="none" stroke="${v('lamp-0')}" stroke-width="3" stroke-linecap="round" opacity=".5"/>` +
    (o.picked ? `<circle cx="${cx}" cy="${cy + 3}" r="${r + 9}" fill="none" stroke="${v('text')}" stroke-width="4.5"/>` : '') + '</g>';
}
const pool = (x, y) => `<circle cx="${x * S + 50}" cy="${y * S + 52}" r="128" fill="url(#cs-pool)"/>`;

/* ---------- stone: an angular boulder with one cup for each piece it needs ---------- */
const OUT = [
  [[-24, -44], [19, -45], [41, -24], [44, 14], [26, 41], [-16, 44], [-42, 26], [-45, -14]],
  [[-15, -45], [26, -42], [45, -15], [41, 24], [15, 44], [-27, 41], [-45, 13], [-40, -26]],
  [[-28, -41], [12, -46], [40, -30], [45, 8], [31, 38], [-9, 45], [-38, 32], [-46, -7]]];
const CUPS = { 1: [[0, 0]], 2: [[-14.5, -13], [14.5, 13]], 3: [[9, -17.5], [12.5, 15], [-19.5, 1]] }, CUPR = { 1: 19, 2: 15.5, 3: 13.8 };
const shape = (x, y) => OUT[(x * 2 + y) % 3];
/* which cup does each touching piece fill: try every pairing, keep the one where light travels least across the stone.
   Returns [[side, cup]..]. More pieces than cups can only happen on a crack; the extra ones get no cup. */
function fill(dots, sides) {
  const use = sides.slice(0, dots), score = (s, c) => CUPS[dots][c][0] * SIDES[s][0] + CUPS[dots][c][1] * SIDES[s][1]; let best = null, top = -1e9;
  (function go(i, free, sum, got) { if (i === use.length) { if (sum > top + 1e-6) { top = sum; best = got; } return; } free.forEach(c => go(i + 1, free.filter(k => k !== c), sum + score(use[i], c), [...got, [use[i], c]])); })(0, CUPS[dots].map((c, i) => i), 0, []);
  return best;
}

function stoneBody(x, y, sides) {
  const cx = x * S + 50, cy = y * S + 46, o = shape(x, y), T = o.map(p => [p[0] * .8, p[1] * .8 - 2]); let g = '';
  g += `<ellipse cx="${cx}" cy="${cy + 17}" rx="45" ry="38" fill="#000" opacity=".6" filter="url(#cs-soft)"/>`;
  g += `<polygon points="${pts(o.map(p => [cx + p[0], cy + p[1] + (p[1] > -10 ? SKIRT : 0)]))}" fill="${v('stone-3')}"/>`;
  o.forEach((p, i) => { // bevel faces, lit from the top left; a face beside a piece takes its light
    const q = o[(i + 1) % 8], a = T[i], b = T[(i + 1) % 8], nx = q[1] - p[1], ny = -(q[0] - p[0]), L = Math.hypot(nx, ny), k = (nx * -.5 + ny * -.86) / L;
    const face = pts([p, q, b, a].map(t => [cx + t[0], cy + t[1]]));
    g += `<polygon points="${face}" fill="${v('stone-3')}"/><polygon points="${face}" fill="${v('stone-0')}" opacity="${f((k + 1) * .5)}"/>`;
    const s = sides.find(s => (SIDES[s][0] * nx + SIDES[s][1] * ny) / L > .72); if (s !== undefined) g += `<polygon points="${pts([p, q, b, a].map(t => [cx + t[0], cy + t[1]]))}" fill="${v('lamp-1')}" opacity=".72"/>`;
  });
  g += `<polygon points="${pts(T.map(t => [cx + t[0], cy + t[1]]))}" fill="${v('stone-1')}"/>`;
  const R = rnd(x * 31 + y * 7 + 5); let sp = '';
  for (let i = 0; i < 26; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * 32, w = .8 + R() * 1.5; sp += `<circle cx="${f(cx + Math.cos(a) * r)}" cy="${f(cy - 2 + Math.sin(a) * r)}" r="${f(w)}" fill="${v(i % 3 ? 'stone-2' : 'stone-0')}"/>`; }
  return g + sp;
}
function cup(cx, cy, r, on, o = {}) {
  let g = `<circle cx="${cx}" cy="${cy + 1.6}" r="${r + 1.6}" fill="${v('stone-0')}"/><circle cx="${cx}" cy="${cy}" r="${r + .8}" fill="url(#cs-cup)"/>`;
  if (on) g += `<circle cx="${cx}" cy="${cy}" r="${r * 1.75}" fill="url(#cs-halo)"/><circle cx="${cx}" cy="${cy}" r="${r + .4}" fill="${v('cup')}"/>` + lamp(cx, cy, r - 2.6);
  else if (o.next) g += `<circle cx="${cx}" cy="${cy}" r="${r - 3.4}" fill="${v('lamp-1')}" fill-opacity=".45" stroke="${v('lamp-1')}" stroke-width="3"/>`;
  return g;
}
/* a thread of light from the touching side to the cup it fills */
function beam(cx, cy, dots, s, c) {
  const d = SIDES[s], e = [cx + d[0] * 43, cy + 2 + d[1] * 43], t = [cx + CUPS[dots][c][0], cy + CUPS[dots][c][1]], L = Math.hypot(t[0] - e[0], t[1] - e[1]), n = [-(t[1] - e[1]) / L, (t[0] - e[0]) / L], w = CUPR[dots] * .55;
  const at = p => Math.atan2(p[1] - (e[1] + t[1]) / 2, p[0] - (e[0] + t[0]) / 2);
  const p = pts([[e[0] - d[1] * 13, e[1] - d[0] * 13], [e[0] + d[1] * 13, e[1] + d[0] * 13], [t[0] + n[0] * w, t[1] + n[1] * w], [t[0] - n[0] * w, t[1] - n[1] * w]].sort((a, b) => at(a) - at(b)));
  return `<polygon points="${p}" fill="${v('lamp-2')}" filter="url(#cs-glow)"/><polygon points="${p}" fill="${v('lamp-1')}" opacity=".88"/>`;
}
function stone(x, y, dots, sides, o = {}) {
  const cx = x * S + 50, cy = y * S + 44, F = fill(dots, sides), nx = o.next === undefined ? null : [o.next, CUPS[dots].map((c, i) => [i, c[0] * SIDES[o.next][0] + c[1] * SIDES[o.next][1]]).filter(k => !F.some(q => q[1] === k[0])).sort((p, q) => q[1] - p[1])[0]?.[0]]; let g = stoneBody(x, y, sides);
  const lit = {}; F.forEach(([s, c]) => { // a thread of light from the touching side to the cup it fills
    lit[c] = 1; g += beam(cx, cy, dots, s, c); });
  CUPS[dots].forEach((c, i) => { g += cup(cx + c[0], cy + c[1], CUPR[dots], lit[i], { next: nx && nx[1] === i }); });
  return `<g class="cs-stone" data-need="${dots}" data-lit="${F.length}">${g}</g>`;
}
/* the join: light in the gap between a piece and a stone it touches */
function join(x, y, s) {
  const d = SIDES[s], cx = x * S + 50 + d[0] * 52, cy = y * S + 49 + d[1] * 52, h = d[0] !== 0;
  return `<ellipse cx="${cx}" cy="${cy}" rx="${h ? 24 : 36}" ry="${h ? 36 : 24}" fill="url(#cs-halo)"/><ellipse cx="${cx}" cy="${cy}" rx="${h ? 13 : 19}" ry="${h ? 19 : 13}" fill="${v('lamp-1')}" filter="url(#cs-glow)"/>`;
}

/* ---------- crack, t from 0 to 1. Keyframes used in the spec: .15 flare, .45 split, .8 dust ---------- */
function crack(x, y, dots, sides, t) {
  const cx = x * S + 50, cy = y * S + 44, o = shape(x, y), R = rnd(x * 13 + y * 5 + 3), hub = [3, -4]; let g = '';
  const J = o.map(p => { const k = .5 + (R() - .5) * .14, a = (R() - .5) * 12; return [hub[0] + (p[0] - hub[0]) * k - p[1] * a / 60, hub[1] + (p[1] - hub[1]) * k + p[0] * a / 60]; });
  if (t < .3) { // flare: every dot is lit and light runs through the seams
    g = stone(x, y, dots, sides);
    let s = '', h = [cx + hub[0], cy + hub[1]];
    [0, 2, 3, 5, 6].forEach(i => { const p = [cx + o[i][0], cy + o[i][1]], dx = p[0] - h[0], dy = p[1] - h[1], L = Math.hypot(dx, dy), n = [-dy / L, dx / L], q = (k, off, w) => [h[0] + dx * k + n[0] * (off + w), h[1] + dy * k + n[1] * (off + w)], z = [[.0, 0, 3.6], [.3, 5, 3], [.52, -4, 2.6], [.78, 4, 2.2], [1.02, 0, 1.2]]; s += `M${pts(z.map(a => q(a[0], a[1], a[2])).concat(z.slice().reverse().map(a => q(a[0], a[1], -a[2]))))}z`; });
    return g + `<path d="${s}" fill="${v('lamp-2')}" stroke="${v('lamp-2')}" stroke-width="9" filter="url(#cs-glow)"/><path d="${s}" fill="#fff"/>`;
  }
  const e = Math.min(1, (t - .3) / .7), out = 8 + e * 46, fade = e < .45 ? 1 : 1 - (e - .45) / .6;
  g += `<circle cx="${cx}" cy="${cy}" r="${f(78 + e * 26)}" fill="url(#cs-halo)" opacity="${f(1 - e * .85)}"/>`;
  for (let i = 0; i < 8; i++) { // eight shards, two sizes, thrown out and down
    const p = o[i], q = o[(i + 1) % 8], a = J[i], b = J[(i + 1) % 8], poly = i % 2 ? [p, q, b, a] : [p, q, b, hub, a], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], L = Math.hypot(...m), dx = m[0] / L * out, dy = m[1] / L * out + e * e * 16, rot = (R() - .5) * 70 * e, sc = 1 - e * .5;
    const P = poly.map(t => [cx + t[0], cy + t[1]]);
    g += `<g transform="translate(${f(dx)} ${f(dy)}) rotate(${f(rot)} ${f(cx + m[0] * .7)} ${f(cy + m[1] * .7)}) translate(${f((cx + m[0] * .7) * (1 - sc))} ${f((cy + m[1] * .7) * (1 - sc))}) scale(${f(sc)})" opacity="${f(fade)}"><polygon points="${pts(P.map(t => [t[0], t[1] + 7]))}" fill="${v('stone-3')}"/><polygon points="${pts(P)}" fill="${v(i % 3 ? 'stone-1' : 'stone-0')}" stroke="${v('lamp-2')}" stroke-width="${f(3.4 * (1 - e))}" stroke-linejoin="round"/></g>`;
  }
  for (let i = 0; i < 14; i++) { const a = R() * 6.28, r = 16 + (30 + R() * 38) * e, z = (1.6 + R() * 2.8) * (1 - e * .4); g += `<circle cx="${f(cx + Math.cos(a) * r)}" cy="${f(cy + Math.sin(a) * r + e * 10)}" r="${f(z)}" fill="${v(i % 2 ? 'lamp-1' : 'stone-0')}" opacity="${f(1 - e * .7)}"/>`; }
  return `<g class="cs-crack">${g}</g>`;
}

/* ---------- small marks ---------- */
const STAR = 'M12 1.8l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.6l-6.3 3.6 1.5-7.1L1.8 9.2 9 8.4z';
const star = (on, size = 22) => `<svg class="cs-star ${on ? 'on' : 'off'}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR}"/></svg>`;
const stars = (n, of = 3, size = 22) => Array.from({ length: of }, (_, i) => star(i < n, size)).join('');
const ICON = { undo: 'M9 5L4 10l5 5M4.6 10H14a5.5 5.5 0 0 1 0 11h-3', restart: 'M19.5 12a7.5 7.5 0 1 1-2.3-5.4M17.6 2.6v4.3h-4.3', hint: 'M9 17.5h6M10 21h4M12 3a6.3 6.3 0 0 0-3.6 11.4c.5.4.6.9.6 1.6h6c0-.7.1-1.2.6-1.6A6.3 6.3 0 0 0 12 3z', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', gear: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500v5M8 14.500v5', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' };
const icon = (n, s = 24) => `<svg class="cs-icon" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

/* one stone on its own, for menus and the ready screen */
const loose = (dots, size, i = 0) => `<svg width="${size}" height="${size}" viewBox="0 0 100 106" aria-hidden="true">${stone(0, 0, dots, []).replace(/^<g/, `<g transform="rotate(${i * 5 - 8} 50 48)"`)}</svg>`;

const broken = size => `<svg width="${size}" height="${size}" viewBox="52 48 196 196" aria-hidden="true">${crack(1, 1, 3, [], .5)}</svg>`;

export { DEFS, FR, W, SIDES, OUT, CUPS, CUPR, SKIRT, rnd, fill, tray, block, piece, pool, stone, stoneBody, cup, beam, join, crack, lamp, star, stars, icon, loose, broken };
