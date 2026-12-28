// Sound, adapted from the baseball playable. Everything is made in code: no files, no samples, original tunes.
// ?mute=1 and ?auto=1 never open the speakers. Use: snd.play('goal'); the cue list is in web/README.md.
const root = window;
  const Q = new URLSearchParams(location.search), never = Q.has('mute') || Q.has('auto'), KEY = 'football-1v1-sound';
  let ac = null, K = null, inMatch = false, on = true; try { on = localStorage.getItem(KEY) !== 'off'; } catch (e) { /* storage may be blocked */ }
  const LONG = ['cheer', 'groan', 'goal', 'goalaway', 'rise', 'start', 'half', 'win', 'lose', 'draw'];

  // A sound kit on any audio context, so the same sounds can be measured without playing them.
  function kit(c, dest) {
    const master = c.createGain(), comp = c.createDynamicsCompressor(); master.gain.value = 0.85; comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 12; comp.attack.value = 0.002; comp.release.value = 0.15; master.connect(comp); comp.connect(dest);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, SR = 24000;
    const buf = (sec, fill) => { const b = c.createBuffer(1, SR * sec, SR), d = b.getChannelData(0); fill(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] /= m || 1; return b; };
    const noise = buf(2, d => { for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; });
    // a crowd: 26 voices, every one with whole cycles in 3 s so that it loops without a click
    const voices = buf(3, d => { for (let v = 0; v < 26; v++) { const f = Math.round((v % 2 ? 150 : 250) * (0.8 + rnd() * 0.6) * 3) / 3, p = rnd(), w = 1 + Math.floor(rnd() * 5), a = rnd() * 6.28, dep = 0.4 + rnd() * 1.4; for (let i = 0; i < d.length; i++) { const t = i / SR, s = Math.sin(6.28318 * w * 1.0 * t / 3 + a), x = (f * t + p + dep * s) % 1; d[i] += ((x < 0 ? x + 1 : x) * 2 - 1) * (0.65 + 0.35 * s); } } for (let i = 0; i < d.length; i++) d[i] += (rnd() - 0.5) * 7; });
    const claps = buf(3, d => { for (let k = 0; k < 420; k++) { const at = Math.floor(rnd() * d.length), a = 0.3 + rnd() * 0.7; for (let i = 0; i < 260; i++) d[(at + i) % d.length] += (rnd() * 2 - 1) * a * Math.exp(-i / 55); } });
    const organ = c.createPeriodicWave(new Float32Array(9), new Float32Array([0, 1, 0.75, 0.45, 0.4, 0, 0.18, 0, 0.16]));
    let bus = c.createGain(); bus.connect(master);
    const env = (g, t, a, peak, hold, rel) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + a + hold); g.gain.exponentialRampToValueAtTime(peak * 0.04, t + a + hold + rel * 0.85); g.gain.linearRampToValueAtTime(0, t + a + hold + rel); };
    const src = (b, t, len, o, { type = 'bandpass', f = 1000, f2 = f, q = 0.8, a = 0.005, peak = 0.5, hold = 0, rel = len, rate = 1, rate2 = rate, loop = false }) => {
      const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), end = t + a + hold + rel; s.buffer = b; s.loop = loop; s.playbackRate.setValueAtTime(rate, t); s.playbackRate.linearRampToValueAtTime(rate2, end); l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, t); l.frequency.exponentialRampToValueAtTime(f2, end); env(g, t, a, peak, hold, rel); s.connect(l); l.connect(g); g.connect(o); s.start(t, loop ? rnd() * 2 : rnd()); s.stop(end + 0.02); };
    const tone = (t, f, f2, len, peak, o, type = 'sine') => { const s = c.createOscillator(), g = c.createGain(); s.type = type; s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(f2, t + len); env(g, t, 0.002, peak, 0, len); s.connect(g); g.connect(o); s.start(t); s.stop(t + len + 0.03); };
    const HZ = n => 440 * Math.pow(2, (n - 69) / 12);
    const play = (t, notes, beat, peak, o) => { let at = t; for (const [n, len] of notes) { for (const m of [].concat(n)) if (m) for (const cents of [-5, 5]) { const s = c.createOscillator(), g = c.createGain(), d = len * beat; s.setPeriodicWave(organ); s.frequency.value = HZ(m); s.detune.value = cents; env(g, at, 0.012, peak / Math.sqrt([].concat(n).length), Math.max(0.02, d * 0.72), Math.max(0.05, d * 0.3)); s.connect(g); g.connect(o); s.start(at); s.stop(at + d * 1.1 + 0.1); } at += len * beat; } };
    const crowd = (t, o, x) => src(voices, t, 1, o, { loop: true, ...x }), clap = (t, o, peak, hold, rel) => src(claps, t, 1, o, { loop: true, type: 'highpass', f: 900, q: 0.5, a: 0.12, peak, hold, rel });
    // a round is sung: two lines of the same tune, crowd voices under it. Original.
    const drum = (t, o, p = 0.6) => { tone(t, 135, 58, 0.24, p, o); src(noise, t, 0.05, o, { type: 'lowpass', f: 900, f2: 200, a: 0.001, rel: 0.07, peak: p * 0.6 }); };
    const whistle = (t, o, len = 0.5, p = 0.16) => { for (const f of [2350, 2430]) { const s = c.createOscillator(), g = c.createGain(), v = c.createOscillator(), vg = c.createGain(); s.type = 'triangle'; s.frequency.value = f; v.frequency.value = 38; vg.gain.value = 70; v.connect(vg); vg.connect(s.frequency); env(g, t, 0.015, p, len * 0.75, len * 0.25); s.connect(g); g.connect(o); s.start(t); v.start(t); s.stop(t + len + 0.05); v.stop(t + len + 0.05); } };
    const horn = (t, o, notes, beat, p) => play(t, notes, beat, p, o);
    const CUE = {
      tap: (t, o) => tone(t, 560, 430, 0.06, 0.2, o, 'triangle'),
      lock: (t, o) => { src(noise, t, 0.05, o, { type: 'lowpass', f: 2200, f2: 500, a: 0.001, rel: 0.07, peak: 1.1 }); tone(t, 190, 80, 0.12, 0.7, o); },
      tick: (t, o) => tone(t, 980, 940, 0.06, 0.14, o, 'square'),
      slap: (t, o) => { for (const d of [0, 0.035]) { src(noise, t + d, 0.04, o, { type: 'bandpass', f: 1900, f2: 800, q: 0.7, a: 0.001, rel: 0.06, peak: 0.9 }); tone(t + d, 240, 130, 0.07, 0.35, o); } },
      kick: (t, o) => { src(noise, t, 0.05, o, { type: 'lowpass', f: 3000, f2: 600, a: 0.001, rel: 0.08, peak: 1.5 }); tone(t, 230, 70, 0.15, 1, o); },
      net: (t, o) => { src(noise, t, 0.2, o, { type: 'highpass', f: 2400, f2: 1300, a: 0.01, rel: 0.3, peak: 0.42 }); tone(t, 140, 70, 0.12, 0.35, o); },
      glove: (t, o) => { src(noise, t, 0.06, o, { type: 'lowpass', f: 2400, f2: 500, a: 0.001, rel: 0.09, peak: 1.5 }); tone(t, 200, 90, 0.12, 0.8, o); },
      tackle: (t, o) => { src(noise, t, 0.12, o, { type: 'lowpass', f: 1500, f2: 300, a: 0.002, rel: 0.16, peak: 1 }); tone(t, 120, 60, 0.14, 0.7, o); },
      pass: (t, o) => { src(noise, t, 0.03, o, { type: 'lowpass', f: 2000, f2: 700, a: 0.001, rel: 0.05, peak: 0.8 }); tone(t, 260, 120, 0.08, 0.5, o); },
      flip: (t, o) => { for (let i = 0; i < 3; i++) src(noise, t + i * 0.05, 0.02, o, { type: 'highpass', f: 2500, a: 0.001, rel: 0.03, peak: 0.35 }); },
      whistle: (t, o) => whistle(t, o, 0.45),
      drum: (t, o) => drum(t, o),
      rise: (t, o) => crowd(t, o, { f: 450, f2: 1000, q: 0.6, a: 0.75, hold: 0.05, rel: 0.4, peak: 0.42, rate: 0.95, rate2: 1.2 }),
      cheer: (t, o, big) => { crowd(t, o, { f: 850, f2: 1050, q: 0.6, a: 0.14, hold: big ? 0.8 : 0.35, rel: big ? 1.1 : 0.8, peak: big ? 0.6 : 0.36, rate: 1.12, rate2: 1.2 }); clap(t + 0.12, o, big ? 0.3 : 0.17, big ? 0.9 : 0.5, 0.9); },
      groan: (t, o, big) => crowd(t, o, { type: 'lowpass', f: 900, f2: 380, q: 0.8, a: 0.14, hold: 0.25, rel: big ? 1.0 : 0.6, peak: big ? 0.42 : 0.26, rate: 0.98, rate2: 0.68 }),
      goal: (t, o) => { crowd(t, o, { f: 900, f2: 1250, q: 0.5, a: 0.07, hold: 1.5, rel: 1.3, peak: 0.85, rate: 1.2, rate2: 1.32 }); clap(t + 0.2, o, 0.33, 1.3, 1.1); whistle(t + 0.1, o, 0.55, 0.1); for (const d of [0.05, 0.42, 0.79, 0.975, 1.16, 1.53, 1.9]) drum(t + d, o, 0.75); horn(t + 0.42, o, [[[60, 67], 1], [[64, 72], 1], [[67, 76], 0.5], [[67, 76], 0.5], [[69, 77], 1], [[67, 72, 79], 2.4]], 0.185, 0.17); },
      goalaway: (t, o) => { crowd(t, o, { f: 620, f2: 760, q: 0.7, a: 0.12, hold: 0.9, rel: 1, peak: 0.4, rate: 1.05, rate2: 1.1 }); crowd(t + 0.05, o, { type: 'lowpass', f: 800, f2: 330, q: 0.8, a: 0.15, hold: 0.4, rel: 1.1, peak: 0.42, rate: 0.95, rate2: 0.64 }); whistle(t + 0.1, o, 0.4, 0.07); },
      start: (t, o) => { whistle(t, o, 0.7, 0.14); crowd(t + 0.3, o, { f: 850, q: 0.6, a: 0.4, hold: 0.6, rel: 1.1, peak: 0.36, rate: 1.1 }); for (const d of [0.5, 0.87, 1.24, 1.42, 1.6]) drum(t + d, o, 0.5); },
      half: (t, o) => { whistle(t, o, 0.25, 0.13); whistle(t + 0.35, o, 0.7, 0.13); },
      win: (t, o) => { for (const d of [0, 0.32]) whistle(t + d, o, 0.2, 0.09); play(t + 0.5, [[[60, 64, 67], 1], [[60, 64, 67], 1], [[65, 69, 72], 1], [[67, 71, 74], 1], [[64, 67, 76], 1.5], [[62, 65, 74], 0.5], [[60, 64, 72], 2], [[65, 69, 77], 1], [[64, 67, 76], 1], [[62, 67, 74], 1], [[59, 67, 74], 1], [[60, 67, 72, 84], 3]], 0.2, 0.15, o); for (let i = 0; i < 12; i++) drum(t + 0.5 + i * 0.4 - (i % 4 === 3 ? 0.1 : 0), o, 0.5); crowd(t, o, { f: 900, f2: 1150, q: 0.5, a: 0.2, hold: 2.6, rel: 1.6, peak: 0.55, rate: 1.18, rate2: 1.25 }); clap(t, o, 0.28, 2.8, 1.4); },
      lose: (t, o) => { whistle(t, o, 0.2, 0.08); whistle(t + 0.32, o, 0.6, 0.08); play(t + 1, [[[57, 60, 64], 1.5], [[55, 59, 62], 1.5], [[53, 57, 60], 1.5], [[52, 55, 60], 3]], 0.26, 0.09, o); clap(t + 0.9, o, 0.12, 1.4, 1.4); },
      draw: (t, o) => { whistle(t, o, 0.5, 0.08); play(t + 0.7, [[[60, 65, 69], 1.5], [[60, 64, 67], 1.5], [[60, 65, 69], 1.5], [[59, 62, 67], 3]], 0.24, 0.12, o); clap(t + 0.7, o, 0.15, 1.6, 1.4); },
    };
    // the quiet murmur of the stands during a match
    const bedG = c.createGain(); bedG.gain.value = 0; bedG.connect(master); let bedOn = false;
    const bed = v => { if (v && !bedOn) { bedOn = true; const s = c.createBufferSource(), l = c.createBiquadFilter(); s.buffer = voices; s.loop = true; s.playbackRate.value = 0.92; l.type = 'bandpass'; l.frequency.value = 480; l.Q.value = 0.5; s.connect(l); l.connect(bedG); s.start(); } bedG.gain.setTargetAtTime(v, c.currentTime, 0.4); };
    const hush = () => { const old = bus; old.gain.setTargetAtTime(0, c.currentTime, 0.07); setTimeout(() => old.disconnect(), 700); bus = c.createGain(); bus.connect(master); };
    return { CUE, bed, hush, play: (n, x, t = c.currentTime + 0.005) => CUE[n](t, LONG.includes(n) ? bus : master, x) };
  }

  const S = {
    log: [], cues: ['tap', 'lock', 'tick', 'slap', 'kick', 'net', 'glove', 'tackle', 'pass', 'flip', 'whistle', 'drum', 'rise', 'cheer', 'groan', 'goal', 'goalaway', 'start', 'half', 'win', 'lose', 'draw'],
    get on() { return on; },
    get state() { return ac ? ac.state : 'none'; },
    unlock() { // browsers only allow sound after a tap
      if (never || !on || document.hidden) return; try { const A = root.AudioContext || root.webkitAudioContext; if (!A) return; if (!ac) { ac = new A(); K = kit(ac, ac.destination); if (inMatch) K.bed(0.05); } if (ac.state !== 'running') { const p = ac.resume(); if (p) p.catch(() => {}); } } catch (e) { ac = K = null; }
    },
    play(n, x) { if (on) { S.log.push(n); if (S.log.length > 400) S.log.shift(); } if (on && K && ac.state === 'running') try { K.play(n, x); } catch (e) { /* the game must go on without sound */ } },
    match(v) { inMatch = v; if (K) K.bed(v ? 0.05 : 0); },
    hush() { if (K) K.hush(); },
    toggle() { S.set(!on); },
    set(v) { on = v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* not saved */ } if (!on) { if (ac) ac.suspend().catch(() => {}); if (K) K.hush(); } else { S.unlock(); S.play('tap'); } },
    async measure(n, x) { const c = new OfflineAudioContext(1, 44100 * 5, 44100), k = kit(c, c.destination); k.play(n, x, 0.5); return (await c.startRendering()).getChannelData(0); },
  };
  for (const e of ['pointerdown', 'pointerup', 'keydown', 'click']) document.addEventListener(e, S.unlock, true);
  document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend().catch(() => {}); else S.unlock(); });
export const snd = S;
