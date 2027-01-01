/* Runs lab/mul8/mul8.v, already turned into gates by Yosys, one gate at a time. */
Kit.add('multiplier', root => {
  const { el, stage, text, box, wave, clamp, calm, ICE } = Kit, M = MUL8, CYC = 7, KEEP = [255, 252, 240];
  root.innerHTML = `
  <form class="sum"><label><span>First number</span><input inputmode="numeric" type="number" min="0" max="255" value="173"></label><b aria-hidden="true">×</b>
    <label><span>Second number</span><input inputmode="numeric" type="number" min="0" max="255" value="94"></label><b aria-hidden="true">=</b><output aria-live="polite"></output></form>
  <div class="row"><fieldset class="pick"><legend>Precision</legend>${['8 bits', '6 bits', '4 bits'].map((t, i) => `<label><input type="radio" name="prec-${root.id || 'm'}" value="${i}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset>
    <button type="button" class="btn line small">Run it again</button></div>
  <figure><canvas class="gates" aria-hidden="true"></canvas><figcaption class="read" aria-live="polite"></figcaption></figure>
  <figure><canvas class="wave" role="img"></canvas><figcaption>The waveform of this calculation, taken from the simulated gates. x and y are the two numbers held by the first stage. s and c are the last two rows, and p is their sum.</figcaption></figure>
  <details><summary>Read the Verilog</summary><pre tabindex="0"><code></code></pre></details>`;
  const [ia, ib] = root.querySelectorAll('.sum input'), out = root.querySelector('output'), read = root.querySelector('.read');
  root.querySelector('code').innerHTML = M.src.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(\/\/.*)|\b(module|endmodule|input|output|wire|reg|assign|always|posedge|begin|end|if|else|genvar|generate|endgenerate|for)\b/g, (m, c, k) => c ? `<i>${c}</i>` : `<b>${k}</b>`);

  const P = M.probe, parts = Gates.stages(M); let cell = [], tags = [], pitch = 10;
  const floor = stage(root.querySelector('.gates'), drawGates); floor.onsize = () => { ({ cell, tags, pitch } = Gates.place(parts, floor.w, floor.h - 30)); };

  let run = null, t = 0, glow = new Float32Array(M.gates.length);
  function go() {
    const a = clamp(Math.round(+ia.value || 0), 0, 255), b = clamp(Math.round(+ib.value || 0), 0, 255), prec = +root.querySelector('fieldset input:checked').value, g = new Gates(M), sig = {}, flips = [], ups = [];
    const probe = k => (P[k] || M.ports[k]).reduce((s, n, i) => s + (n > 1 ? g.v[n] : n) * 2 ** i, 0), put = (k, at, v) => { const q = sig[k] = sig[k] || []; if (!q.length || q[q.length - 1][1] !== v) q.push([at, v]); };
    g.set({ rst: 1, start: 0, prec, a: 0, b: 0 }); g.clock(); g.set({ rst: 0 }); const start = Uint8Array.from(M.gates, q => g.v[q[1]]); let ans = null; g.toggles = 0;
    for (let c = 0; c < CYC; c++) {     /* rising edge at c, inputs change at c + .5 */
      g.trace = []; g.clock(); for (const [u, i] of g.trace) flips.push([c + u / 48, i]);
      for (const k of ['x', 'y', 's', 'c', 'p']) put(k, c, String(probe(k))); put('valid', c, probe('valid')); if (probe('valid') && ans === null) ans = probe('p');
      if (c === 0 || c === 1) { g.trace = []; g.set(c ? { start: 0 } : { start: 1, a, b }); for (const [u, i] of g.trace) flips.push([c + .5 + u / 48, i]); }
      put('start', c + .5, c ? 0 : 1); if (c === 0) { put('a', 0, '0'); put('b', 0, '0'); put('start', 0, 0); sig.start = [[0, 0], [.5, 1]]; sig.a = [[0, '0'], [.5, String(a)]]; sig.b = [[0, '0'], [.5, String(b)]]; }
    }
    const exact = a * b, off = exact - ans; out.textContent = ans.toLocaleString('en'); run = { sig, flips, start, state: start.slice(), i: 0 };
    read.textContent = `${M.gates.length} gates and ${M.flops.length} flip-flops worked this out with ${g.toggles.toLocaleString('en')} signal changes. ${off ? `The exact answer is ${exact.toLocaleString('en')}, so this one is ${(off / exact * 100).toFixed(1)}% low.` : prec ? 'Here the shorter numbers still give the exact answer.' : 'The answer is exact.'}`;
    root.querySelector('.wave').setAttribute('aria-label', `Waveform: start goes high for one clock with a ${a} and b ${b}. Three clock edges later valid goes high and p is ${ans}.`);
    glow.fill(0); t = calm ? CYC : 0; if (calm) play(CYC); floor.wake(); view.wake(); lastCycle = -1;
  }
  let lastCycle = -1;
  function play(to) { while (run.i < run.flips.length && run.flips[run.i][0] <= to) { const k = run.flips[run.i++][1]; run.state[k] ^= 1; glow[k] = 1; } }
  function drawGates(g, w, h, dt) {
    if (!run || !cell.length) return false; if (t < CYC) { t = Math.min(CYC, t + dt * 1.15); play(t); view.wake(); const c = Math.floor(t); if (c !== lastCycle) { lastCycle = c; Kit.tick(c); } } let busy = t < CYC;
    const s = pitch - Math.max(1.5, pitch * .16), r = Math.min(4, s * .22);
    M.gates.forEach((_, i) => { const [x, y] = cell[i], e = glow[i]; g.fillStyle = run.state[i] ? `rgba(${ICE},.30)` : 'rgba(255,255,255,.055)'; box(g, x, y, s, s, r); g.fill(); if (e > .02) { g.fillStyle = `rgba(226,236,255,${e * .95})`; g.fill(); glow[i] = e * Math.exp(-dt * 5.5); busy = true; } });
    tags.forEach(([x, n, wide]) => { g.font = `450 14px ${Kit.FONT}`; const m = g.measureText(n).width; text(g, n, m > wide + 24 ? clamp(x, m / 2, w - m / 2) : x, h - 9, 14, '#aab0bc', 'center'); }); return busy;
  }
  const rows = [['clk'], ['start'], ['a', 1], ['b', 1], ['x', 1], ['y', 1], ['s', 1], ['c', 1], ['p', 1], ['valid']], view = stage(root.querySelector('.wave'), (g, w, h) => {
    if (!run) return false; const left = w < 560 ? 46 : 74, X = q => left + q / CYC * (w - left - 2), rh = (h - 8) / rows.length, clk = []; for (let c = 0; c < CYC; c++) clk.push([c, 1], [c + .5, 0]);
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; for (let c = 1; c < CYC; c++) { g.beginPath(); g.moveTo(X(c), 0); g.lineTo(X(c), h); g.stroke(); }
    rows.forEach(([k, bus], i) => { const y = 4 + i * rh + rh * .16, q = rh * .66; text(g, k, 0, y + q / 2, 14, '#aab0bc'); if (k === 'clk') wave.bits(g, X, y, q, clk, t, 'rgba(255,255,255,.4)', 1.3); else if (bus) wave.words(g, X, y, q, run.sig[k], t, k === 'p' ? `rgb(${ICE})` : 'rgba(255,255,255,.34)', k === 'p' ? `rgba(${ICE},.16)` : 'rgba(255,255,255,.045)', '#f3f5f8', w < 560 ? 12 : 13); else wave.bits(g, X, y, q, run.sig[k], t, `rgb(${ICE})`); });
    if (t < CYC) { g.fillStyle = `rgba(${ICE},.8)`; g.fillRect(X(t) - .75, 0, 1.5, h); } return false;
  });
  let wait; const later = () => { clearTimeout(wait); wait = setTimeout(go, 260); };
  root.querySelector('form').onsubmit = e => { e.preventDefault(); go(); }; [ia, ib].forEach(i => { i.oninput = later; i.onblur = () => { i.value = clamp(Math.round(+i.value || 0), 0, 255); }; });
  root.querySelector('fieldset').onchange = go; root.querySelector('.btn').onclick = go; go();
});
