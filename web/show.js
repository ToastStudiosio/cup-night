/* The goal moment, the result picture and the start picture. Shared by all five variants. */
import { C, TAU, fig, ball, crowd, tape, layer, span, ease, easeIn, back, mix, flatPitch, goalFrame, portrait, arrow } from './art.js';

const hop = (t, period, height) => { const p = ((t % period) + period) % period / period; return Math.max(0, Math.sin(p * Math.PI)) * height; };
const squash = (c, x, y, k, f) => { c.save(); c.translate(x, y); c.scale(1 + k * 0.5, 1 - k); f(); c.restore(); };

function turf(c, W, H, from) { c.fillStyle = C.grass; c.fillRect(0, H * from, W, H); for (let i = 0; i < 5; i += 2) { c.fillStyle = C.grass2; c.fillRect(0, H * (from + i * 0.06), W, H * 0.06); } }
function flares(c, W, H, t, mine) {
  for (const [x, ph] of [[0.1, 0], [0.9, 1.4]]) {
    const k = 0.85 + 0.15 * Math.sin(t / 60 + ph * 5), g = c.createRadialGradient(W * x, H * 0.66, 3, W * x, H * 0.55, W * 0.5 * k);
    g.addColorStop(0, mine ? '#FFF3B0f2' : '#D9C2FFee'); g.addColorStop(0.18, mine ? '#FFC93E99' : '#A77BFF88'); g.addColorStop(1, '#0000'); c.fillStyle = g; c.fillRect(0, 0, W, H * 0.76);
    for (let i = 0; i < 7; i++) { const u = ((t / 1500 + i / 7) % 1), r = W * (0.03 + u * 0.13); c.fillStyle = mine ? `rgba(255,236,170,${0.24 * (1 - u)})` : `rgba(205,182,255,${0.22 * (1 - u)})`; c.beginPath(); c.arc(W * x + Math.sin(u * 5 + i) * 12 * u, H * (0.66 - u * 0.5), r, 0, TAU); c.fill(); }
  }
}
/* floodlight beams sweeping behind the crowd's favourite */
function beams(c, W, H, t) { c.save(); c.globalCompositeOperation = 'screen'; c.translate(W / 2, H * 0.62); for (let i = 0; i < 9; i++) { c.rotate(TAU / 9); c.save(); c.rotate(t / 2600); c.fillStyle = '#ffe98a1c'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-W * 0.13, -H); c.lineTo(W * 0.13, -H); c.fill(); c.restore(); } c.restore(); }

const POSES = ['hops', 'slide', 'scarf'];
/**
 * man = { n, look, keeper }. mine: true for the reader's goal. pose 0-2 varies the celebration.
 * calm: no hops, no tape, everything where it ends.
 */
export function goalScene(c, W, H, t, { mine = true, man = {}, pose = 0, calm = false } = {}) {
  const side = mine ? 'you' : 'rival', ground = 0.7, cr = crowd(W, H * ground, { top: H * 0.02, z: 1.7, seed: 51, split: mine ? 0.97 : 0.03, scarves: 0.42 });
  const T = calm ? 1500 : t, zoom = calm ? 1 : mix(1.16, 1, ease(t / 520));
  c.save(); c.translate(W / 2, H * 0.7); c.scale(zoom, zoom); c.translate(-W / 2, -H * 0.7);
  cr.draw(c, t, { jump: calm ? 0 : mine ? 1.25 : 0.7, sway: !calm });
  if (mine) beams(c, W, H, calm ? 0 : t); flares(c, W, H, T, mine); turf(c, W, H, ground);
  if (mine && !calm) tape(c, W, H * 0.98, t - 160, { n: 60, seed: 9 });
  const h = Math.min(H * 0.46, W * 0.9) * (mine ? 1 : 0.84), y = Math.min(H * 0.86, H - 88), o = { side, face: 1, happy: 1, n: man.n || 9, look: man.look ?? 4, keeper: man.keeper };
  const kind = mine ? POSES[pose % 3] : 'hops';
  // two team-mates hop in after him
  if (mine) for (const [s, n, look, d] of [[-1, 7, 1, 170], [1, 10, 2, 260]]) { const a = calm ? 1 : ease(span(t, d, d + 460)), x = W * (0.5 + s * mix(0.85, 0.33, a)), up = calm ? 0 : a < 1 ? Math.sin(a * Math.PI * 2) ** 2 * h * 0.1 : hop(t + d * 2, 430, h * 0.09);
    fig(c, x, y - 10 - up, h * 0.6, { side, n: n === o.n ? 8 : n, look: look === o.look ? 3 : look, face: 1, happy: 1, arms: s < 0 ? [2.6, 2.2] : [2.2, 2.6], tilt: s * -0.06 }); }
  const a = calm ? 1 : ease(span(t, 90, 520)), hy = calm ? 0 : t < 520 ? Math.abs(Math.sin(a * Math.PI * 1.5)) * h * 0.14 : t < 2000 ? hop(t - 520, 490, h * (mine ? 0.13 : 0.07)) : 0;
  const land = calm ? 0 : t > 520 && t < 2000 ? Math.max(0, 1 - Math.abs(((t - 520) % 490) / 490 * 8 - 0.4)) * 0.08 : 0, x = W * mix(mine ? -0.25 : 1.2, 0.5, a);
  squash(c, x, y - hy, land, () => {
    if (kind === 'slide') { const lean = calm ? -0.22 : mix(0.5, -0.24, back(span(t, 200, 620))) + Math.sin(t / 130) * 0.03; fig(c, 0, 0, h, { ...o, tilt: lean, arms: [2.35, 2.35], bend: 0.15 }); }
    else { const w = calm ? 0 : Math.sin(t / 95) * 0.16; fig(c, 0, 0, h, { ...o, arms: [2.7 + w, 2.7 - w], bend: -0.25, tilt: calm ? 0 : Math.sin(t / 245) * 0.05 });
      if (kind === 'scarf') { const hw = h * 0.21, sy = -h * 0.99, wv = calm ? 0 : Math.sin(t / 95) * h * 0.025; for (const [col, lw, dash] of [[C.ink, h * 0.095, []], [C.you, h * 0.07, []], ['#14223B', h * 0.07, [h * 0.05, h * 0.05]]]) { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'butt'; c.setLineDash(dash); c.beginPath(); c.moveTo(-hw - h * 0.05, sy + wv); c.quadraticCurveTo(0, sy + h * 0.05 - wv, hw + h * 0.05, sy - wv); c.stroke(); } c.setLineDash([]); } }
  });
  if (mine && !calm) tape(c, W, H, t - 120, { n: 46, seed: 23, keepOut: [0.24, 0.76] });
  c.restore();
}

/** Full time. won: true, false or null for a draw. */
export function resultScene(c, W, H, t, { won, calm }) {
  const g = 0.72, cr = crowd(W, H * g, { top: H * 0.02, z: 1.5, seed: 61, split: won === null ? 0.5 : won ? 0.97 : 0.06, scarves: 0.3 });
  cr.draw(c, t, { jump: calm ? 0 : won === null ? 0 : won ? 1 : 0.55, sway: !calm }); if (won) { beams(c, W, H, calm ? 0 : t); flares(c, W, H, calm ? 900 : t, true); } turf(c, W, H, g);
  if (won && !calm) tape(c, W, H, t % 5200, { n: 70, seed: 9 + Math.floor(t / 5200) });
  const h = Math.min(H * 0.42, W * 0.72), y = H * 0.9, men = won === null ? [[0.27, 9, 4, 'you'], [0.73, 9, 0, 'rival']] : [[0.18, 7, 1, 'you'], [0.82, 10, 3, 'you'], [0.5, 9, 4, 'you']];
  men.forEach(([x, n, look, side], i) => { const k = won !== null && i < 2 ? 0.66 : 0.92, up = won && !calm ? hop(t + i * 170, 520, h * 0.1) : 0;
    fig(c, W * x, y - (i < 2 && won !== null ? 8 : 0) - up, h * k, { side, n, look, face: 1, ...(won ? { happy: 1, arms: [2.6, 2.6], bend: -0.2 } : won === false ? { sad: 1, arms: [0.12, 0.12], bend: 0.05 } : { arms: [0.4, 0.4] }) }); });
  const top = c.createLinearGradient(0, 0, 0, H * 0.55); top.addColorStop(0, '#0C1B33f2'); top.addColorStop(0.6, '#0C1B33a0'); top.addColorStop(1, '#0C1B3300'); c.fillStyle = top; c.fillRect(0, 0, W, H * 0.55);
}

export function startScene(c, W, H, t, calm, edge = H * 0.42) {
  const h = Math.max(H * 0.2, edge - 84); crowd(W, h + 60, { top: h * 0.42, seed: 11 }).draw(c, t, { sway: !calm });
  layer(c, 'startgrass' + (h | 0), W, H, (x) => { x.fillStyle = C.grass2; x.fillRect(0, h + 36, W, H); for (let i = 0; i < 12; i += 2) { x.fillStyle = C.grass; x.fillRect(0, h + 36 + i * (H - h) / 12, W, (H - h) / 12); } x.fillStyle = '#0C1B3399'; x.fillRect(0, h + 36, W, H); });
  const b = Math.min(190, (edge - 70) * 0.62), y = edge - 22, k = calm ? 0 : t % 4200, pass = k < 700 ? k / 700 : k > 2100 && k < 2800 ? 1 - (k - 2100) / 700 : k >= 700 && k <= 2100 ? 1 : 0;
  fig(c, W * 0.6, y - 8, b * 0.95, { side: 'you', n: 9, look: 3, face: 1, arms: [2.6, 0.5], kick: !calm && k < 260 ? 1 - k / 260 : 0 }); fig(c, W * 0.83, y, b, { side: 'rival', n: 4, look: 0, face: 1, arms: [0.5, 0.9], tilt: !calm && k > 2100 && k < 2400 ? -0.12 : 0 });
  ball(c, W * mix(0.68, 0.74, pass), y - Math.sin(pass * Math.PI) * 16, 9, pass * 5);
}

const word = (px) => `800 condensed ${px}px Futura,Impact,sans-serif`;
export const TICKET_ART = {
  attack(c, W, H) { flatPitch(c, W, H); arrow(c, [[W * 0.5, H * 0.9], [W * 0.12, H * 0.55], [W * 0.42, H * 0.12]], '#fff', 5); arrow(c, [[W * 0.55, H * 0.9], [W * 0.8, H * 0.18]], C.you, 7, 1); ball(c, W * 0.5, H * 0.86, 7); },
  pens(c, W, H) { c.fillStyle = C.grass; c.fillRect(0, 0, W, H); c.fillStyle = '#16305c'; c.fillRect(0, 0, W, H * 0.74); goalFrame(c, 9, 15, W - 18, H * 0.74 - 15, 4); fig(c, W * 0.62, H * 0.78, H * 0.56, { side: 'rival', keeper: 1, face: 1, tilt: 0.75, arms: [2.4, 2.6] }); ball(c, W * 0.25, H * 0.36, 7); },
  manager(c, W, H) { c.fillStyle = '#05080E'; c.fillRect(0, 0, W, H); c.font = word(H * 0.36); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#6DF08B'; c.fillText('14', W * 0.32, H * 0.52); c.fillStyle = '#FF6A55'; c.fillText('8', W * 0.72, H * 0.52); c.strokeStyle = '#38465C'; c.lineWidth = 3; c.strokeRect(5, 7, W - 10, H - 14); },
  auction(c, W, H) { portrait(c, W, H, { sale: 1, side: 'you', look: 4, n: 10 }); c.fillStyle = '#fff'; c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.roundRect(5, H - 28, 34, 22, 5); c.fill(); c.stroke(); c.fillStyle = C.ink; c.font = word(18); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('20', 22, H - 16); },
  overload(c, W, H) { flatPitch(c, W, H); c.strokeStyle = '#fff8'; for (const x of [W / 3, W * 2 / 3]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } fig(c, W * 0.13, H * 0.62, H * 0.42, { side: 'you', n: 7 }); fig(c, W * 0.28, H * 0.88, H * 0.42, { side: 'you', n: 9 }); fig(c, W * 0.5, H * 0.56, H * 0.42, { side: 'rival', n: 4, face: 1 }); fig(c, W * 0.82, H * 0.8, H * 0.42, { side: 'rival', n: 5, face: 1 }); },
};
/** The dimmed terrace behind cards, drafts and markets. */
export const dimScene = (c, W, H) => layer(c, 'dim', W, H, (x) => { crowd(W, H * 0.7, { top: H * 0.05, seed: 31 }).draw(x, 0, { sway: false }); x.fillStyle = C.grass2; x.fillRect(0, H * 0.7, W, H); x.fillStyle = '#0C1B33a8'; x.fillRect(0, 0, W, H); });
