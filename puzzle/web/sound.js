// Every sound is made here from short noise and sine bursts. Nothing is loaded.
let ctx = null; let out = null; let noise = null; let on = true; let forced = false;

export function setupSound({ muted }) {
  forced = muted;
  if (muted) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { forced = true; return; }
  try {
    ctx = new AC(); // opened while loading: opening it at the first tap costs up to 100 ms
    out = ctx.createDynamicsCompressor(); const g = ctx.createGain(); g.gain.value = 0.7; out.connect(g).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); let s = 7;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  } catch { forced = true; }
  const wake = () => { if (on && ctx?.state === 'suspended') ctx.resume(); };
  addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true);
}
export const setSound = (value) => { on = value; };

function tone(f, at, len, vol, { type = 'sine', to = f, attack = 0.003 } = {}) {
  const o = ctx.createOscillator(); const g = ctx.createGain(); const t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function burst(at, len, vol, freq, q = 1, type = 'bandpass') {
  const b = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain(); const t = ctx.currentTime + at;
  b.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  b.connect(f).connect(g).connect(out); b.start(t, (freq * 7 % 700) / 1000, len + 0.02);
}
const glass = (f, at, vol, len = 0.5) => { tone(f, at, len, vol); tone(f * 2.76, at, len * 0.4, vol * 0.3); };
const crack = (vol, at = 0) => {
  burst(at, 0.05, vol, 2600, 0.8); burst(at + 0.035, 0.09, vol * 0.8, 1300, 0.7);
  for (let i = 0; i < 6; i++) burst(at + 0.09 + i * 0.045 + (i % 2) * 0.017, 0.04, vol * 0.32 * (1 - i / 8), 1700 + i * 420, 3);
  tone(120, at + 0.01, 0.22, vol, { to: 48 });
};
const NOTES = [523, 587, 659, 784, 880, 988, 1175];
const SOUNDS = {
  pick: () => burst(0, 0.03, 0.22, 2400, 2),
  stop: (n = 1) => { tone(210 - n * 18, 0, 0.09 + n * 0.012, 0.5, { to: 70 }); burst(0, 0.045, 0.4, 620, 1); },
  cup: (n = 1) => glass(NOTES[Math.min(n, NOTES.length) - 1], 0.02, 0.22),
  crack: (n = 1) => crack(n > 1 ? 0.95 : 0.7),
  lastcrack: () => { crack(1); tone(70, 0.02, 0.5, 0.7, { to: 34 }); },
  solved: () => [523, 659].forEach((f, i) => glass(f, i * 0.13, 0.24, 0.6)),
  perfect: () => [523, 659, 988].forEach((f, i) => glass(f, i * 0.12, 0.26, 1.1)),
  nudge: () => tone(120, 0, 0.07, 0.28, { to: 90 }),
  undo: () => burst(0, 0.07, 0.16, 900, 1.2),
  ten: () => burst(0, 0.04, 0.3, 1500, 4),
  tap: () => burst(0, 0.025, 0.2, 1700, 2),
  won: () => { crack(0.9); [392, 523, 659, 784].forEach((f, i) => glass(f, 0.16 + i * 0.05, 0.2, 1.1)); },
  lost: () => { tone(180, 0, 0.12, 0.45, { to: 70 }); tone(196, 0.12, 1.0, 0.28); },
};
const FEEL = { stop: 8, crack: 18, lastcrack: 30, perfect: 20, won: 40 };

export function play(name, value) {
  if (on && !forced && ctx && document.visibilityState === 'visible') { try { if (ctx.state === 'running') SOUNDS[name]?.(value); } catch { /* sound is never worth a stop */ } }
  if (FEEL[name] && !forced && on) { try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(FEEL[name]); } catch { /* not on this device */ } }
}
