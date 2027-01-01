/* One letter over UART, SPI or I2C. Each frame is a list of steps; the wires, the bits and the words all follow from it. */
Kit.add('buses', root => {
  const { stage, text, box, glow, wave, clamp, calm, ICE } = Kit, id = root.id || 'b';
  root.innerHTML = `
  <div class="row"><label class="letter"><span>Letter</span><input type="text" maxlength="1" value="K" autocomplete="off" autocapitalize="off" spellcheck="false"></label>
    <fieldset class="pick"><legend>Protocol</legend>${['UART', 'SPI', 'I2C'].map((t, i) => `<label><input type="radio" name="bus-${id}" value="${t}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset>
    <button type="button" class="btn line small" data-do="play">Pause</button></div>
  <figure><canvas class="wires" role="img" aria-label="Two chips joined by the wires of the chosen protocol"></canvas></figure>
  <p class="say" aria-live="off"></p>
  <figure><canvas class="wave" role="img"></canvas></figure>
  <label class="slide full"><span>Move through the message</span><input type="range" min="0" max="100" value="0" step="0.1"></label>`;
  const inp = root.querySelector('.letter input'), say = root.querySelector('p.say'), bar = root.querySelector('.full input'), btn = root.querySelector('[data-do]'), wv = root.querySelector('.wave');
  let bus = 'UART', F, t = 0, on = !calm, hold = 0, wasAt = -1;
  const bin = n => n.toString(2).padStart(8, '0'), code = c => { const n = c.codePointAt(0); return n < 256 ? n : 63; };
  /* a frame: steps [{t, d, say, bit, lane}], lanes {name: [[time, level]]}, and which way each lane travels */
  function frame() {
    const ch = inp.value || 'K', n = code(ch), b = bin(n), S = [], L = {}, lane = (k, v) => (L[k] = [[0, v]]), put = (k, at, v) => L[k].push([at, v]), nice = `${ch} is ${n}, or ${b} in binary`; let e = 0;
    const step = (d, words, bit, to) => { S.push({ t: e, d, say: words, bit, to }); e += d; };
    if (bus === 'UART') {
      lane('TX', 1); step(1, `The line rests high. ${nice}.`); put('TX', e, 0); step(1, 'Start bit. The line goes low to say that a byte is coming.');
      [...b].reverse().forEach((v, i) => { put('TX', e, +v); step(1, `Data bit ${i}, lowest first: ${v}.`, +v); }); put('TX', e, 1); step(1, 'Stop bit. The line goes high again.'); step(1.2, `All eight bits have arrived, and the receiver has ${ch}. There is no clock wire: both sides agree on the speed beforehand.`);
    } else if (bus === 'SPI') {
      lane('CS', 1); lane('SCLK', 0); lane('MOSI', 0); step(1, `Nothing is selected yet. ${nice}.`); put('CS', e, 0); step(.7, 'Chip select goes low, so this device knows the message is for it.');
      [...b].forEach((v, i) => { put('MOSI', e, +v); put('SCLK', e + .5, 1); put('SCLK', e + 1, 0); step(1, `Bit ${7 - i}, highest first: ${v}. The receiver reads it as the clock rises.`, +v); }); put('MOSI', e + .2, 0); step(.7, 'The clock stops.'); put('CS', e, 1); step(1.2, `Chip select goes high, and the receiver has ${ch}. SPI needs more wires, but it is fast and simple.`);
    } else {
      lane('SCL', 1); lane('SDA', 1); const clk = () => { put('SCL', e + .3, 1); put('SCL', e + .8, 0); }, A = '1010000'; step(1, `Both lines rest high. ${nice}.`); put('SDA', e + .3, 0); put('SCL', e + .8, 0); step(1, 'Start. The data line falls while the clock is still high.');
      [...A].forEach((v, i) => { put('SDA', e + .05, +v); clk(); step(1, `Address bit ${6 - i}: ${v}. The controller is calling device 0x50.`); }); put('SDA', e + .05, 0); clk(); step(1, 'Write bit: 0. The controller wants to send.'); put('SDA', e + .05, 0); clk(); step(1, 'Acknowledge. The device pulls the line low to answer.', undefined, 1);
      [...b].forEach((v, i) => { put('SDA', e + .05, +v); clk(); step(1, `Data bit ${7 - i}, highest first: ${v}.`, +v); }); put('SDA', e + .05, 0); clk(); step(1, 'Acknowledge again. The byte has arrived.', undefined, 1); put('SCL', e + .3, 1); put('SDA', e + .7, 1); step(1, 'Stop. The data line rises while the clock is high.'); step(1.2, `The receiver has ${ch}. Two wires can serve many devices, because each one has an address.`);
    }
    F = { S, L, end: e, ch, n, b, first: bus === 'UART' }; Object.values(L).forEach(q => q.sort((a, b) => a[0] - b[0]));
    wv.style.height = 26 + 44 * Object.keys(L).length + 'px'; wv.setAttribute('aria-label', `${bus} waveform for the letter ${ch}, ${b} in binary`); t = Math.min(t, e); tell();
  }
  const now = () => { let i = F.S.length - 1; while (i > 0 && t < F.S[i].t) i--; return i; }, level = (k, at) => { let v = F.L[k][0][1]; for (const [q, n] of F.L[k]) if (q <= at) v = n; return v; };
  function tell() { const i = now(); if (say.textContent !== F.S[i].say) say.textContent = F.S[i].say; bar.value = t / F.end * 100; bar.setAttribute('aria-valuetext', F.S[i].say); if (i !== wasAt) { if (wasAt >= 0 && on && F.S[i].bit !== undefined) Kit.tick(F.S[i].bit ? 4 : 1); wasAt = i; } }
  const got = at => F.S.filter(s => s.bit !== undefined && at >= s.t + s.d * .7);
  const wires = stage(root.querySelector('.wires'), (g, w, h, dt) => {
    if (on) { if (t < F.end) { t = Math.min(F.end, t + dt * 1.55); } else if ((hold += dt) > 2.4) { hold = 0; t = 0; } tell(); view.wake(); }
    const bw = Math.min(190, w * .29), by = 12, bh = h - 24, x0 = 1, x1 = w - bw - 1, done = got(t), narrow = w < 560, chip = (x, name, sub) => { g.fillStyle = '#0c0f14'; box(g, x, by, bw, bh, 12); g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1.25; g.stroke(); text(g, name, x + bw / 2, by + 22, narrow ? 14 : 15, '#aab0bc', 'center'); text(g, sub, x + bw / 2, by + bh / 2, narrow ? 40 : 56, '#f3f5f8', 'center', 500); };
    const arrived = done.length === 8; chip(x0, 'Sender', F.ch); chip(x1, 'Receiver', arrived ? F.ch : '');
    const bits = (x, fn) => { const s = (bw - 20) / 8; for (let i = 0; i < 8; i++) { const v = fn(i); text(g, v === null ? '·' : v, x + 10 + (i + .5) * s, by + bh - 20, narrow ? 13 : 17, v === null ? 'rgba(255,255,255,.3)' : '#f3f5f8', 'center', 500); } };
    bits(x0, i => F.b[i]); bits(x1, i => { const k = F.first ? 7 - i : i; return k < done.length ? F.b[i] : null; });
    const names = Object.keys(F.L), i = now(), s = F.S[i], a = x0 + bw, b = x1; names.forEach((k, q) => { const y = by + bh * (q + 1) / (names.length + 1), v = level(k, t); g.strokeStyle = v ? `rgba(${ICE},.9)` : 'rgba(255,255,255,.22)'; g.lineWidth = v ? 2.5 : 2; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.stroke(); text(g, k, (a + b) / 2, y - 12, 14, '#aab0bc', 'center');
      if ((k === 'TX' || k === 'MOSI' || k === 'SDA') && (s.bit !== undefined || s.to)) { let p = clamp((t - s.t) / s.d / .7); if (s.to) p = 1 - p; const x = a + (b - a) * p; if (p < 1 && p > 0) { glow(g, x, y, 24, .9); text(g, s.to ? '' : String(s.bit), x, y + 1, 14, '#07090d', 'center', 640); } } });
    return on;
  });
  const view = stage(wv, (g, w, h) => {
    const names = Object.keys(F.L), left = 52, X = q => left + q / F.end * (w - left - 2), rh = (h - 26) / names.length; F.S.forEach(s => { if (s.bit !== undefined) { g.fillStyle = `rgba(${ICE},${t >= s.t && t < s.t + s.d ? .26 : .09})`; g.fillRect(X(s.t) + .5, 0, X(s.t + s.d) - X(s.t) - 1, h - 26); text(g, String(s.bit), (X(s.t) + X(s.t + s.d)) / 2, h - 10, w < 560 ? 12 : 14, t >= s.t ? '#f3f5f8' : 'rgba(255,255,255,.4)', 'center', 500); } });
    names.forEach((k, i) => { const y = i * rh + rh * .24, q = rh * .52; text(g, k, 0, y + q / 2, 14, '#aab0bc'); wave.bits(g, X, y, q, F.L[k], F.end, 'rgba(255,255,255,.24)', 1.5); g.save(); g.beginPath(); g.rect(0, 0, X(t), h); g.clip(); wave.bits(g, X, y, q, F.L[k], F.end, `rgb(${ICE})`, 2); g.restore(); });
    g.fillStyle = '#fff'; g.fillRect(X(t) - .75, 0, 1.5, h - 26); return false;
  });
  const play = v => { on = v; btn.textContent = v ? 'Pause' : 'Play'; hold = 0; wires.wake(); };
  btn.onclick = () => { if (!on && t >= F.end) t = 0; play(!on); }; bar.oninput = () => { t = bar.value / 100 * F.end; play(false); tell(); view.wake(); };
  inp.onfocus = () => inp.select(); inp.oninput = () => { if (!inp.value) return; t = 0; wasAt = -1; frame(); if (!calm) play(true); wires.wake(); view.wake(); };
  root.querySelector('fieldset').onchange = e => { bus = e.target.value; t = 0; wasAt = -1; frame(); if (!calm) play(true); wires.wake(); view.wake(); };
  frame(); play(on); root.buses = { frame: () => F, set: (b, c) => { bus = b; inp.value = c; frame(); return F; }, level };
});
