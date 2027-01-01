/* Draw a digit; 64 hidden neurons and 10 output neurons spike as you draw. js/spikes.js does the arithmetic. */
Kit.add('digits', root => {
  const { stage, text, box, clamp, calm, ICE, glow } = Kit, SLOW = 16, net = new Spikes(DIGITS), N = net.N;
  root.innerHTML = `
  <div class="mind"><div class="pad"><canvas class="ink" aria-label="Drawing area. Draw one digit with a finger or the mouse." role="img" style="touch-action:none"></canvas></div>
    <canvas class="cells" aria-hidden="true"></canvas><ol class="guess" aria-hidden="true">${[...Array(10)].map((_, i) => `<li><b>${i}</b><i></i></li>`).join('')}</ol></div>
  <div class="row"><button type="button" class="btn line small" data-do="clear">Clear</button><button type="button" class="btn line small" data-do="show">Draw one for me</button><p class="read" aria-live="polite">Please draw a digit from 0 to 9.</p></div>
  <figure><canvas class="raster" aria-hidden="true"></canvas><figcaption>Each dot is one spike: the hidden neurons above the line, the ten output neurons below it. Time runs about ${SLOW} times slower than in the network.</figcaption></figure>`;
  const ink = root.querySelector('.ink'), read = root.querySelector('.read'), rowsOut = [...root.querySelectorAll('.guess li')];
  let strokes = [], fire = new Float32Array(N), out = new Float32Array(10), votes = [], log = [], quiet = 0, best = -1, sinceInk = 1e9;
  const small = document.createElement('canvas'); small.width = small.height = 28; const sg = small.getContext('2d', { willReadFrequently: true });
  /* the same preparation the training pictures had: fit into 20 x 20, centre by weight, then halve to 14 x 14 */
  function look() {
    const pts = strokes.flat(); if (!pts.length) { net.rest(); votes = []; best = -1; return null; }
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const k = 18 / Math.max(x1 - x0, y1 - y0, .16), paint = (dx, dy) => { sg.fillStyle = '#000'; sg.fillRect(0, 0, 28, 28); sg.strokeStyle = sg.fillStyle = '#fff'; sg.lineWidth = 2.5; sg.lineCap = sg.lineJoin = 'round'; for (const s of strokes) { sg.beginPath(); s.forEach(([x, y], i) => { const u = (x - (x0 + x1) / 2) * k + 14 + dx, v = (y - (y0 + y1) / 2) * k + 14 + dy; i ? sg.lineTo(u, v) : (sg.moveTo(u, v), sg.lineTo(u + .01, v)); }); sg.stroke(); } return sg.getImageData(0, 0, 28, 28).data; };
    let d = paint(0, 0), m = 0, cx = 0, cy = 0; for (let i = 0; i < 784; i++) { const v = d[i * 4]; m += v; cx += v * (i % 28); cy += v * (i / 28 | 0); } if (!m) return null; d = paint(Math.round(13.5 - cx / m), Math.round(13.5 - cy / m));
    const x = new Float32Array(196); for (let i = 0; i < 784; i++) x[(i / 28 >> 1) * 14 + (i % 28 >> 1)] += d[i * 4] / 1020 * 1.3; for (let i = 0; i < 196; i++) x[i] = Math.min(1, x[i]); net.see(x); return x;
  }
  net.onspike = (t, j, k) => { if (j >= 0) fire[j] = 1; else { out[k] = 1; votes.push([t, k]); } log.push([t, j, k]); };
  function decide() {
    votes = votes.filter(([t]) => t > net.now - .12); const c = new Float32Array(10); for (const [, k] of votes) c[k]++; let b = 0; for (let k = 1; k < 10; k++) if (c[k] > c[b]) b = k; const top = c[b];
    rowsOut.forEach((li, k) => { li.style.setProperty('--n', top ? (c[k] / Math.max(6, top)).toFixed(3) : 0); li.classList.toggle('on', top > 2 && k === b); });
    if (top > 2 && b !== best) { best = b; Kit.tick(b % 6); } const line = !strokes.length ? 'Please draw a digit from 0 to 9.' : top > 2 && sinceInk > .5 ? c.some((n, k) => k !== b && n > top * .55) ? `This may be a ${best}. A larger, simpler shape makes it easier to read.` : `I read this as ${best}.` : 'Reading as you draw.'; if (read.textContent !== line) read.textContent = line;
  }
  const pad = stage(ink, (g, w, h) => {
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1; for (let i = 1; i < 14; i++) { g.beginPath(); g.moveTo(i * w / 14, 0); g.lineTo(i * w / 14, h); g.moveTo(0, i * h / 14); g.lineTo(w, i * h / 14); g.stroke(); }
    if (!strokes.length) { g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = w * .06; g.lineCap = 'round'; g.beginPath(); g.moveTo(w * .4, h * .3); g.quadraticCurveTo(w * .66, h * .16, w * .6, h * .4); g.quadraticCurveTo(w * .54, h * .55, w * .37, h * .74); g.lineTo(w * .66, h * .74); g.stroke(); }
    g.lineCap = g.lineJoin = 'round'; for (const [width, col] of [[.13, `rgba(${ICE},.16)`], [.075, '#e9f0ff']]) { g.lineWidth = w * width; g.strokeStyle = col; for (const s of strokes) { g.beginPath(); s.forEach(([x, y], i) => i ? g.lineTo(x * w, y * h) : (g.moveTo(x * w, y * h), g.lineTo(x * w + .01, y * h))); g.stroke(); } } return false;
  });
  const cells = stage(root.querySelector('.cells'), (g, w, h, dt) => {
    if (net.awake && !calm) { net.run(net.now + dt / SLOW); sinceInk += dt; decide(); rast.wake(); }
    const n = 8, p = Math.min(w, h) / n, ox = (w - p * n) / 2, oy = (h - p * n) / 2; let busy = false;
    for (let j = 0; j < N; j++) { const x = ox + (j % n + .5) * p, y = oy + ((j / n | 0) + .5) * p, e = fire[j], v = net.awake && net.next[j] < Infinity ? .16 : .05; g.fillStyle = `rgba(${ICE},${v})`; g.beginPath(); g.arc(x, y, p * .3, 0, 7); g.fill(); if (e > .02) { glow(g, x, y, p * (.34 + .3 * e), e); fire[j] = e * Math.exp(-dt * 7); busy = true; } }
    return busy || (net.awake && !calm);
  });
  const rast = stage(root.querySelector('.raster'), (g, w, h) => {
    const span = .16, now = net.now, split = h * .72; log = log.filter(([t]) => t > now - span); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, split, w, 1);
    for (const [t, j, k] of log) { const x = w - (now - t) / span * w; if (j >= 0) { g.fillStyle = `rgba(${ICE},.75)`; g.fillRect(x - 1, 4 + j / N * (split - 10), 2.2, 2.2); } else { g.fillStyle = k === best ? '#fff' : `rgba(${ICE},.7)`; g.fillRect(x - 1, split + 6 + k / 10 * (h - split - 10), 2.6, Math.max(2.6, (h - split - 10) / 10 - 1.4)); } } return false;
  });
  const at = e => { const r = ink.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)]; }; let drawing = false, fresh = 0;
  const seen = () => { look(); sinceInk = 0; if (calm) { net.run(net.now + .12); sinceInk = 9; decide(); rast.wake(); } pad.wake(); cells.wake(); };
  ink.addEventListener('pointerdown', e => { drawing = true; try { ink.setPointerCapture(e.pointerId); } catch {} if (sinceInk > 3 && best >= 0 && strokes.length) wipe(); strokes.push([at(e)]); seen(); });
  ink.addEventListener('pointermove', e => { if (!drawing) return; const s = strokes[strokes.length - 1]; for (const q of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) s.push(at(q)); if (performance.now() - fresh > 45) { fresh = performance.now(); seen(); } else pad.wake(); });
  for (const n of ['pointerup', 'pointercancel']) ink.addEventListener(n, () => { if (drawing) { drawing = false; seen(); } });
  function wipe() { strokes = []; net.rest(); votes = []; best = -1; clearInterval(auto); decide(); pad.wake(); cells.wake(); rast.wake(); }
  /* a few hand-drawn shapes for the button */
  const arc = (cx, cy, rx, ry, a, b, n = 18) => [...Array(n + 1)].map((_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; }), line = (...p) => p.flatMap((q, i) => i ? [...Array(9)].map((_, k) => [p[i - 1][0] + (q[0] - p[i - 1][0]) * (k + 1) / 9, p[i - 1][1] + (q[1] - p[i - 1][1]) * (k + 1) / 9]) : [q]);
  const samples = { 3: [[...arc(.47, .34, .17, .15, 200, 440), ...arc(.47, .64, .2, .17, 280, 520)]], 7: [line([.3, .24], [.7, .24], [.44, .8])], 2: [[...arc(.5, .36, .19, .16, 195, 385), ...line([.66, .46], [.32, .77], [.71, .77])]], 0: [arc(.5, .5, .19, .28, -95, 265, 30)], 4: [line([.42, .22], [.3, .55], [.7, .55]), line([.6, .3], [.57, .8])], 1: [line([.54, .22], [.47, .8])], 9: [[...arc(.5, .37, .16, .15, 0, 360, 24), ...line([.66, .37], [.6, .8])]] }; let turn = 0, auto;
  function show() { wipe(); const keys = Object.keys(samples), s = samples[keys[turn++ % keys.length]]; if (calm) { strokes = s.map(q => q.slice()); return seen(); } let i = 0, k = 0; auto = setInterval(() => { if (!s[i]) return clearInterval(auto); if (!k) strokes.push([]); strokes[i].push(s[i][k++]); if (k >= s[i].length) { i++; k = 0; } seen(); }, 34); }
  root.querySelector('.row').onclick = e => { const d = e.target.dataset.do; if (d === 'clear') wipe(); if (d === 'show') show(); };
  root.digits = { samples, show, wipe, net, read: s => { wipe(); strokes = s; look(); net.run(net.now + .12); sinceInk = 9; decide(); return best; } };
});
