/* A mesh network. Each router knows the distance to every other router and sends a packet to the least busy
   neighbour that brings it closer. Blocking a path changes the distances, so packets go another way. */
Kit.add('noc', root => {
  const { stage, text, box, glow, clamp, calm, ICE } = Kit, WARN = '255,143,125';
  root.innerHTML = `
  <div class="mesh"><canvas role="img" aria-label="A grid of routers with packets moving between them"></canvas><div class="links"></div></div>
  <div class="row"><button type="button" class="btn line small" data-do="cut">Block a path</button><button type="button" class="btn line small" data-do="clear">Open all paths</button>
    <label class="slide"><span>Traffic</span><input type="range" min="1" max="10" value="4"></label></div>
  <p class="read" aria-live="polite"></p>`;
  const cv = root.querySelector('canvas'), pads = root.querySelector('.links'), read = root.querySelector('.read'), slide = root.querySelector('input');
  let C, R, N, pos, links, dist, load, pk = [], shut = new Set(), rate = 4, next = 0, born = 0, done = 0, hops = 0, extra = 0, lost = 0, tour, trail = [], clock = 0, warm = [], heat;
  const key = (a, b) => a < b ? `${a}-${b}` : `${b}-${a}`, open = (a, b) => !shut.has(key(a, b));
  const near = n => { const x = n % C, y = n / C | 0, o = []; if (x) o.push(n - 1); if (x < C - 1) o.push(n + 1); if (y) o.push(n - C); if (y < R - 1) o.push(n + C); return o; };
  const straight = (a, b) => Math.abs(a % C - b % C) + Math.abs((a / C | 0) - (b / C | 0));
  function learn() { dist = Array.from({ length: N }, (_, to) => { const d = new Int16Array(N).fill(-1), q = [to]; d[to] = 0; for (const n of q) for (const m of near(n)) if (open(n, m) && d[m] < 0) { d[m] = d[n] + 1; q.push(m); } return d; }); }
  function build() {
    const c = view.w > 640 ? 7 : 4, r = c === 7 ? 4 : 5; if (c !== C) { C = c; R = r; N = C * R; shut.clear(); pk = []; warm = new Float32Array(N); heat = {}; tour = { a: C * (R >> 1), b: C * (R >> 1) + C - 1, busy: false }; learn(); say(); }
    const mx = c === 7 ? 46 : 32, my = 34, sx = (view.w - 2 * mx) / (C - 1), sy = (view.h - 2 * my) / (R - 1); pos = n => [mx + (n % C) * sx, my + (n / C | 0) * sy];
    links = []; for (let n = 0; n < N; n++) for (const m of near(n)) if (m > n) links.push([n, m]);
    pads.innerHTML = ''; links.forEach(([a, b]) => {
      const [x, y] = pos(a), [u, v] = pos(b), e = document.createElement('button'), flat = y === v; e.type = 'button'; e.dataset.k = key(a, b);
      Object.assign(e.style, { left: (flat ? x + 20 : x - 22) + 'px', top: (flat ? y - 22 : y + 20) + 'px', width: (flat ? u - x - 40 : 44) + 'px', height: (flat ? 44 : v - y - 40) + 'px' });
      e.setAttribute('aria-label', `Path between router ${a + 1} and router ${b + 1}`); e.setAttribute('aria-pressed', !open(a, b)); e.onclick = () => flip(e.dataset.k); pads.append(e);
    });
  }
  function flip(k) { shut.has(k) ? shut.delete(k) : shut.add(k); Kit.tick(shut.has(k) ? 2 : 5); learn(); sync(); }
  function sync() { pads.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', shut.has(b.dataset.k))); say(); view.wake(); }
  function say() {
    const d = dist[tour.b][tour.a], s = straight(tour.a, tour.b), cut = shut.size;
    read.textContent = d < 0 ? 'There is no way through now, so packets wait. Open a path to let them move again.' : `${cut ? `${cut} path${cut > 1 ? 's' : ''} blocked. ` : 'Tap any path between two routers to block it. '}The bright packet crosses in ${d} hops${d > s ? `, ${d - s} more than the straight line` : ''}.`;
  }
  function send(a, b, star) { pk.push({ at: a, to: null, b, a, p: 0, hops: 0, star, w: 0 }); born++; }
  function hop(p) {
    if (dist[p.b][p.at] < 0) return; const d = dist[p.b][p.at]; let best = null, low = 1e9;
    for (const m of near(p.at)) if (open(p.at, m) && dist[p.b][m] === d - 1) { const q = (heat[p.at + '>' + m] || 0) * 9 + warm[m] + Math.random() * .4; if (q < low) { low = q; best = m; } }
    if (best === null || heat[p.at + '>' + best]) return; heat[p.at + '>' + best] = 1; p.to = best; p.p = 0;
  }
  function move(dt) {
    clock += dt; next -= dt; if (next <= 0) { next = .9 / rate; if (pk.length < 90) { const a = Math.random() * N | 0; let b = Math.random() * N | 0; if (a !== b) send(a, b); } }
    if (!tour.busy && dist[tour.b][tour.a] >= 0) { tour.busy = true; send(tour.a, tour.b, true); trail = [tour.a]; }
    for (const p of pk) {
      if (p.to === null) { if (p.at === p.b) p.dead = true; else hop(p); if (p.to === null) continue; }
      p.p += dt * (p.star ? 2.1 : 2.6); if (p.p < 1) continue; heat[p.at + '>' + p.to] = 0; p.at = p.to; p.to = null; p.hops++; warm[p.at] += 1; if (p.star) { trail.push(p.at); Kit.tick(p.at % 5); }
      if (p.at === p.b) { p.dead = true; done++; hops += p.hops; if (p.star) { tour.busy = false; const a = tour.a; tour.a = tour.b; tour.b = a; } }
    }
    pk = pk.filter(p => !p.dead); for (let i = 0; i < N; i++) warm[i] *= Math.exp(-dt * 3);
  }
  const view = stage(cv, (g, w, h, dt) => {
    if (!pos) return false; move(dt);
    for (const [a, b] of links) {
      const [x, y] = pos(a), [u, v] = pos(b), on = open(a, b), dx = Math.sign(u - x), dy = Math.sign(v - y), len = Math.hypot(u - x, v - y); g.lineWidth = 2;
      if (on) { g.strokeStyle = 'rgba(255,255,255,.16)'; for (const o of [-3, 3]) { g.beginPath(); g.moveTo(x + dy * o, y + dx * o); g.lineTo(u + dy * o, v + dx * o); g.stroke(); } }
      else { g.strokeStyle = `rgba(${WARN},.9)`; const k = len * .3, mx = (x + u) / 2, my = (y + v) / 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx * k, y + dy * k); g.moveTo(u, v); g.lineTo(u - dx * k, v - dy * k); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.moveTo(mx - 6, my - 6); g.lineTo(mx + 6, my + 6); g.moveTo(mx + 6, my - 6); g.lineTo(mx - 6, my + 6); g.stroke(); }
    }
    if (trail.length) { g.strokeStyle = `rgba(${ICE},.55)`; g.lineWidth = 2.5; g.lineJoin = 'round'; g.beginPath(); trail.forEach((n, i) => { const [x, y] = pos(n); i ? g.lineTo(x, y) : g.moveTo(x, y); }); const s = pk.find(p => p.star); if (s && s.to !== null) { const [x, y] = pos(s.at), [u, v] = pos(s.to); g.lineTo(x + (u - x) * s.p, y + (v - y) * s.p); } g.stroke(); }
    for (const p of pk) if (!p.star && p.to !== null) { const [x, y] = pos(p.at), [u, v] = pos(p.to), s = p.p * p.p * (3 - 2 * p.p), o = 3, dx = Math.sign(u - x), dy = Math.sign(v - y); glow(g, x + (u - x) * s - dy * o, y + (v - y) * s + dx * o, 8, .75); }
    const wait = new Uint8Array(N); pk.forEach(p => { if (p.to === null) wait[p.at]++; });
    for (let n = 0; n < N; n++) { const [x, y] = pos(n), q = 14, end = n === tour.a || n === tour.b; g.fillStyle = '#0c0f14'; box(g, x - q, y - q, 2 * q, 2 * q, 7); g.fill(); g.fillStyle = `rgba(${ICE},${clamp(warm[n] * .16 + wait[n] * .06, 0, .8)})`; g.fill(); g.lineWidth = end ? 2 : 1.25; g.strokeStyle = end ? `rgb(${ICE})` : 'rgba(255,255,255,.34)'; g.stroke(); }
    const s = pk.find(p => p.star); if (s) { const [x, y] = pos(s.at), [u, v] = s.to === null ? [x, y] : pos(s.to), k = s.to === null ? 0 : s.p * s.p * (3 - 2 * s.p); glow(g, x + (u - x) * k, y + (v - y) * k, 17, 1); }
    return !calm;
  });
  view.onsize = build; slide.oninput = () => { rate = +slide.value; };
  root.querySelector('.row').onclick = e => { const d = e.target.dataset.do; if (!d) return; if (d === 'clear') { shut.clear(); learn(); sync(); return; }
    /* block a path the bright packet would use, but never one that cuts the network in two */
    const on = trail.length > 2 ? trail.slice(1).map((n, i) => key(trail[i], n)) : [], pool = [...on.filter(k => !shut.has(k)), ...links.map(([a, b]) => key(a, b)).filter(k => !shut.has(k)).sort(() => Math.random() - .5)];
    for (const k of pool) { shut.add(k); learn(); if (dist[0].every(d => d >= 0)) { Kit.tick(2); return sync(); } shut.delete(k); } learn(); };
  if (calm) { root.querySelector('.row').addEventListener('click', () => { for (let i = 0; i < 200; i++) move(.03); view.wake(); }); }
  root.noc = { state: () => ({ C, R, done, born, moving: pk.length, avg: hops / Math.max(1, done), shut: shut.size, d: dist[tour.b][tour.a] }), flip, move, links: () => links.map(([a, b]) => key(a, b)), used: () => pk.filter(p => p.to !== null).map(p => key(p.at, p.to)) };
});
