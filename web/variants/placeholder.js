/* Plain but playable: every legal choice is a button. Used until a variant has its own screens. */
import { el, plural } from '../ui.js';
import { flatPitch, fig, ball } from '../art.js';
const words = (c) => typeof c === 'object' && c ? Object.values(c).join(' ') : String(c);
export const placeholder = (engine) => ({
  how: ['These screens are not built yet.', 'Pick any choice, then Lock. The rules underneath are the real ones.', 'Most goals wins.'],
  turn: (v) => ({ role: 'Choose', where: `${v.phase}, turn ${v.turn + 1}`, prompt: 'Pick one' }),
  pick(ctx) {
    ctx.scene((c, W, H) => { flatPitch(c, W, H); fig(c, W * 0.35, H * 0.7, H * 0.4, { side: 'you', n: 9 }); fig(c, W * 0.65, H * 0.7, H * 0.4, { side: 'rival', n: 4, face: 1 }); ball(c, W / 2, H * 0.72, 10); });
    const box = el(`<div class="ph">${ctx.view.legal.map((c, i) => `<button class="plain" data-opt data-i="${i}">${words(c)}</button>`).join('')}</div>`);
    box.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; box.querySelectorAll('.on').forEach((x) => x.classList.remove('on')); b.classList.add('on'); const c = ctx.view.legal[+b.dataset.i]; ctx.select(c, `Play ${words(c)}`); };
    ctx.dock.append(box);
  },
  reveal(ctx) {
    const line = ctx.events.map((e) => engine.caption(e, ctx.me)).filter(Boolean);
    return { calls: [{ label: 'You', value: words(ctx.mine) }, { label: 'Rival', value: words(ctx.theirs) }], shout: 'Played', why: line[0] || 'Turn played.', draw: (c, W, H) => flatPitch(c, W, H),
      goals: ctx.events.filter((e) => e.type === 'goal' && !e.replay).map((e) => ({ mine: e.seat === ctx.me, score: e.score, how: '' })) };
  },
  result: (ctx) => [['Turns:', plural(ctx.view.turn, 'turn')]],
});
