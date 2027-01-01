/* Soft sound, off until someone asks for it. Everything is made on the spot; there are no audio files. */
window.Sound = (() => {
  let ctx, out, pad, wet, on = false; try { on = sessionStorage.sound === '1'; } catch {}
  const NOTES = [220, 261.63, 329.63, 392, 440, 523.25, 659.25];
  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    /* a short, dark room */
    const n = ctx.sampleRate * 2.6 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { q += .22 * (Math.random() * 2 - 1 - q); d[i] = q * (1 - i / n) ** 3; } }
    wet = ctx.createConvolver(); wet.buffer = b; const w = ctx.createGain(); w.gain.value = .9; wet.connect(w).connect(out);
    pad = ctx.createGain(); pad.gain.value = .05; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = .4; pad.connect(f); f.connect(out); f.connect(wet);
    [[110, -3], [110, 4], [164.81, 0], [246.94, 3], [329.63, -4]].forEach(([hz, cents], i) => { const o = ctx.createOscillator(), g = ctx.createGain(), l = ctx.createOscillator(), a = ctx.createGain(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = hz; o.detune.value = cents; g.gain.value = [.5, .5, .4, .2, .12][i]; l.frequency.value = .05 + i * .023; a.gain.value = g.gain.value * .45; l.connect(a).connect(g.gain); o.connect(g).connect(pad); o.start(); l.start(); });
  }
  function apply() { if (on && !ctx) build(); if (!ctx) return; if (on) ctx.resume(); const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(on && !document.hidden ? .55 : 0, t, on ? .9 : .12); }
  let last = 0;
  const api = {
    get on() { return on; }, set(v) { on = v; try { sessionStorage.sound = v ? '1' : '0'; } catch {} apply(); if (v) setTimeout(() => api.tick(4), 200); },
    tick(k = 0) { if (!on || !ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (t - last < .06) return; last = t; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = NOTES[((k % 7) + 7) % 7]; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.085, t + .012); g.gain.exponentialRampToValueAtTime(.0004, t + .7); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + .75); }
  };
  document.addEventListener('visibilitychange', () => { if (ctx) apply(); });
  /* browsers wait for a first touch or key before a page may make sound */
  if (on) { const go = () => { removeEventListener('pointerdown', go); removeEventListener('keydown', go); if (on) apply(); }; addEventListener('pointerdown', go); addEventListener('keydown', go); }
  return api;
})();
