// Bakes every part of the board to pictures once, at the size it will be shown. Moving a picture is cheap;
// drawing blurs every frame is not. Units are those of draw.js: one square = 100.
import * as D from './draw.js';

const PAD = 4;
const css = (svg) => {
  const s = getComputedStyle(document.documentElement);
  return svg.replace(/var\(--([\w-]+)\)/g, (_, n) => s.getPropertyValue(`--${n}`).trim());
};
const defs = () => D.DEFS.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

/** name, width, height, where (0, 0) of the part lies in it, drawing */
function parts() {
  const list = [];
  const add = (name, w, h, svg, ox = w / 2, oy = h / 2) => list.push({ name, w, h, ox, oy, svg });
  add('tray', D.W, D.W + 12, D.tray() + `<rect x="${-D.FR}" y="${-D.FR}" width="${D.W}" height="${D.W}" rx="24" filter="url(#cs-grain)" opacity=".12"/>`, D.FR, D.FR);
  // Everything below is drawn round the centre of its square.
  const at = (svg) => `<g transform="translate(-50 -50)">${svg}</g>`;
  add('pool', 260, 260, at(D.pool(0, 0)));
  add('block', 104, 110, at(D.block(0, 0)));
  const body = D.piece(0, 0);
  add('shadow', 130, 120, at(body.match(/<ellipse[^>]*filter[^>]*>/)[0]));
  add('piece', 92, 100, at(body.replace(/<ellipse[^>]*filter[^>]*>/, '')));
  for (let i = 0; i < 3; i++) add(`stone${i}`, 128, 128, at(D.stoneBody(i === 1 ? 2 : i === 2 ? 1 : 0, 0, []).replace(/^/, `<g transform="translate(${i === 1 ? -200 : i === 2 ? -100 : 0} 0)">`) + '</g>'));
  for (const n of [1, 2, 3]) {
    const r = D.CUPR[n];
    add(`cup${n}`, 44, 46, D.cup(0, 0, r, false));
    add(`lit${n}`, 72, 72, D.cup(0, 0, r, true).replace(/^<circle[^>]*><circle[^>]*>/, ''));
    for (let s = 0; s < 4; s++) for (let c = 0; c < n; c++) add(`beam${n}${s}${c}`, 118, 118, D.beam(0, 0, n, s, c));
  }
  for (let s = 0; s < 4; s++) add(`join${s}`, 90, 90, `<g transform="translate(${-50 - D.SIDES[s][0] * 52} ${-49 - D.SIDES[s][1] * 52})">${D.join(0, 0, s)}</g>`);
  add('halo', 220, 220, '<circle r="105" fill="url(#cs-halo)"/>');
  return list;
}

let sheet = null;
let baking = null;

/** scale: device pixels for one unit. Baking again is only needed when the board gets clearly bigger. */
export function bake(scale) {
  if (sheet && sheet.scale >= scale * 0.98) return Promise.resolve(sheet);
  if (baking) return baking.then(() => bake(scale));
  baking = make(Math.min(scale, 3)).then((s) => { sheet = s; baking = null; return s; }, (e) => { baking = null; throw e; });
  return baking;
}
export const sprites = () => sheet;

async function make(scale) {
  const list = parts();
  const width = 1100;
  let x = 0; let y = 0; let row = 0;
  for (const p of [...list].sort((a, b) => b.h - a.h)) {
    if (x + p.w + PAD > width) { x = 0; y += row + PAD; row = 0; }
    p.x = x; p.y = y; x += p.w + PAD; row = Math.max(row, p.h);
  }
  const height = y + row;
  const W = Math.ceil(width * scale); const H = Math.ceil(height * scale);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W / scale} ${H / scale}">${defs()}`
    + list.map((p) => `<svg x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" viewBox="${-p.ox} ${-p.oy} ${p.w} ${p.h}">${p.svg}</svg>`).join('') + '</svg>';
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(css(svg))}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  canvas.getContext('2d').drawImage(img, 0, 0, W, H);
  const map = new Map(list.map((p) => [p.name, p]));
  return {
    scale,
    canvas,
    draw(ctx, name, cx, cy, alpha = 1, sx = 1, sy = sx) {
      if (alpha <= 0.004) return;
      const p = map.get(name);
      ctx.globalAlpha = alpha > 1 ? 1 : alpha;
      ctx.drawImage(canvas, p.x * scale, p.y * scale, p.w * scale, p.h * scale, cx - p.ox * sx, cy - p.oy * sy, p.w * sx, p.h * sy);
      ctx.globalAlpha = 1;
    },
  };
}
