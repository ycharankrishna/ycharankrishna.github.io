/* The film behind the page: a rendered chip that moves as the page scrolls.
   assets/film/list.js says which pack holds which picture; packs arrive coarse to fine. */
{
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = t => t * t * (3 - 2 * t), pad = n => String(n).padStart(3, '0');
const root = document.documentElement, film = $('#film'), g = film.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, BLACK = '4,5,6', LIST = window.FILM || {}, WAY = window.TRACK || {};
const light = calm || !!(navigator.connection && navigator.connection.saveData), mouse = !calm && matchMedia('(hover: hover) and (pointer: fine)').matches;
root.classList.add('js');

/* assets/film/track.js says how the view moves from each picture to the next. With it, the time between two
   pictures is filled by moving the nearest one a little, so the camera glides instead of stepping. */
const STILL = [1, 0, 0, 0, 1, 0];
const step = (t, k) => t && k >= 0 && k * 6 + 6 <= t.length ? STILL.map((v, j) => v + t[k * 6 + j] / 1e4) : STILL;
const then = (a, b) => [a[0] * b[0] + a[1] * b[3], a[0] * b[1] + a[1] * b[4], a[0] * b[2] + a[1] * b[5] + a[2], a[3] * b[0] + a[4] * b[3], a[3] * b[1] + a[4] * b[4], a[3] * b[2] + a[4] * b[5] + a[5]];
const undo = ([a, b, c, d, e, f]) => { const k = 1 / (a * e - b * d); return [e * k, -b * k, (b * f - c * e) * k, -d * k, a * k, (c * d - a * f) * k]; };
const some = (m, t) => m.map((v, j) => STILL[j] + (v - STILL[j]) * t);
function carry(t, n, f) {      /* where picture n has moved to by the time the camera is at f */
  let m = STILL, k = n;
  if (f >= n) { for (; k + 1 <= f; k++) m = then(step(t, k), m); return f > k ? then(some(step(t, k), f - k), m) : m; }
  for (; k - 1 >= f; k--) m = then(undo(step(t, k - 1)), m); return f < k ? then(some(undo(step(t, k - 1)), k - f), m) : m;
}

/* ---- pictures: compressed in `store`, and only those near the camera unpacked in `open` ---- */
let kind = '', store = {}, unpacked = new Map(), run = 0;
window.film = pack => Object.assign(store, pack);
function load() {
  const k = innerWidth / innerHeight < .8 ? 'p' : 'l';
  if (k === kind || !LIST[k]) return;
  kind = k; store = {}; asked = {}; dive = null; unpacked.forEach(b => b.close && b.close()); unpacked.clear();
  const mine = ++run, n = light ? LIST[k].rest : LIST[k].packs;
  let i = 0, got = 0;
  const next = () => {
    if (mine !== run || i >= n) return;
    const s = document.createElement('script'); s.src = `${LIST.dir || 'assets/film/'}${k}${i++}.js`;
    s.onload = s.onerror = () => { s.remove(); if (mine !== run) return; root.style.setProperty('--got', ++got / n); if (got === n) root.classList.add('full'); wake(); next(); };
    document.head.append(s);
  };
  root.classList.remove('full'); next(); next(); next();
}
function fetchPic(name) {
  if (unpacked.has(name)) return unpacked.get(name);
  const data = store[kind + name]; if (!data) return null;
  unpacked.set(name, null);
  const raw = atob(data), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  const blob = new Blob([bytes], { type: 'image/webp' }), mine = run;
  const slow = () => new Promise((y, n) => { const im = new Image(); im.onload = () => y(im); im.onerror = n; im.src = URL.createObjectURL(blob); });
  (window.createImageBitmap ? createImageBitmap(blob).catch(slow) : slow()).then(b => {
    if (mine !== run || !unpacked.has(name)) return b.close && b.close();
    unpacked.set(name, b); wake();
  }, () => unpacked.delete(name));
  return null;
}
const script = src => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = () => { s.remove(); y(); }; s.onerror = n; document.head.append(s); });
const photo = src => { const i = new Image(); i.src = src; i.ok = false; i.decode().then(() => { i.ok = true; wake(); }, () => {}); return i; };
let came = null, gap = 1e9, at0 = 0, late = false, goal0 = 0;
/* the unpacked picture nearest to f; asks for the ones the camera is about to need */
function near(f, v) {
  const n = Math.round(f), dir = v < 0 ? -1 : 1, want = [];
  for (let d = 0, q = 0; d < 40 && q < 14; d++) { const k = n + dir * d; if (store[kind + pad(k)]) { want.push(k); q++; } }
  for (let d = 1, q = 0; d < 40 && q < 4; d++) { const k = n - dir * d; if (store[kind + pad(k)]) { want.push(k); q++; } }
  want.forEach(k => fetchPic(pad(k)));
  let best = null; gap = 1e9;
  const open = [...unpacked].filter(([name, b]) => b && /^\d/.test(name));
  for (const [name, b] of open) { const d = Math.abs(name - f); if (d < gap) { gap = d; best = b; at0 = +name; } }
  for (const [name, b] of open) if (b !== best && Math.abs(name - f) > 12 && !want.includes(+name)) { b.close && b.close(); unpacked.delete(name); }
  return best;
}

/* ---- where the page is ---- */
const beats = $$('[data-f]').map(el => ({ el, f: +el.dataset.f, hold: $('.hold', el), say: $('.say', el), top: .5, items: [] }));
const rest = $('#rest'), contact = $('#contact'), bar = $('#bar'), map = $('#map'), spots = $$('a', map), first = beats.length - spots.length;
let asked, dive = null, voice = calm ? 1 : 0, intro = null;
let W, H, reach = .66, endTop = .4, marks = [], goal = { f: 0, board: 0, end: 0 }, cur = { ...goal }, vel = 0, sharp = 0, pan = 0, px = 0, py = 0, mx = 0, my = 0;
function measure() {
  W = innerWidth; H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, Math.max(1, 2400 / W), 2.5);
  film.width = Math.round(W * dpr); film.height = Math.round(H * dpr);
  marks = beats.map(b => { const t = b.el.getBoundingClientRect().top + scrollY; return { a: t, b: t + H * .3, f: b.f }; });
  reach = clamp(1.7 * $('.say', beats[1].el).getBoundingClientRect().right / W, .66, 1.25);     /* the dark backing is as wide as the words */
  if (wide !== W) phrase(); beats.forEach(b => { b.top = b.say.offsetTop / H; });
  load(); read();
}
/* headings are cut into the lines they are set in, so each line can arrive by itself */
let wide = 0;
function phrase() {
  if (calm || !window.Lines) return; wide = W;
  beats.forEach(b => {
    b.items = [...b.say.children].flatMap(e => /^H[1-3]$/.test(e.tagName) ? Lines.cut(e).map(el => ({ el, line: true })) : e.matches('ul') ? [...e.children].map(el => ({ el })) : [{ el: e }]); b.o = -1;
  });
}
function between(y) {       /* index of the beat we are leaving and how far we are to the next one */
  let i = marks.length - 1; while (i > 0 && y < marks[i].a) i--;
  const m = marks[i], n = marks[i + 1];
  return [i, n && y > m.b ? clamp((y - m.b) / (n.a - m.b)) : 0];
}
function read() {
  const y = scrollY, [i, t] = between(y), m = marks[i], n = marks[i + 1] || m;
  const rise = el => clamp((H * .92 - el.getBoundingClientRect().top) / (H * .5));
  goal = { f: m.f + (n.f - m.f) * (calm ? Math.round(t) : smooth(t)), board: rise(rest), end: rise(contact) };
  endTop = clamp($('h2', contact).getBoundingClientRect().top / H);
  pan = clamp((y - rest.offsetTop + H) / (rest.offsetHeight + H));
  bar.classList.toggle('on', y > 40);
  wake();
}
/* the words follow the camera, not the scrollbar. Each line is tied to the last stretch of the move, so a heading
   arrives line by line as the picture comes to rest, and leaves the same way. */
const NEAR = .35, FAR = 11, ebb = Math.log(FAR / NEAR);
function words() {
  let p = -1; const back = dive && dive.to === 1;
  beats.forEach((b, i) => {
    const d = cur.f - b.f, far = Math.abs(d), t = Math.min(voice, calm ? +(far < .5) : far >= FAR ? 0 : far <= NEAR ? 1 : 1 - Math.log(far / NEAR) / ebb), fade = 1 - smooth(clamp(cur.board * 3.4)), o = t > 0 ? fade : 0;
    if (o || b.o !== 0) {     /* unseen words stay in the page for screen readers and find-in-page */
      b.hold.style.opacity = o.toFixed(3); b.hold.style.transform = calm || !cur.board ? '' : `translateY(${(-cur.board * 40).toFixed(1)}px)`;
      const up = d > 0 || back ? -1 : 1, n = b.items.length - 1 || 1, key = t + up * 2;
      if (b.key !== key || b.o === -1) b.items.forEach(({ el, line }, j) => {
        const e = smooth(clamp(t * 1.9 - (up < 0 ? n - j : j) / n * .9)), y = (1 - e) * up;
        if (line) el.style.transform = e === 1 ? '' : `translateY(${(y * 122).toFixed(1)}%)`; else { el.style.opacity = e === 1 ? '' : e.toFixed(3); el.style.transform = e === 1 ? '' : `translateY(${(y * 20).toFixed(1)}px)`; }
      });
      b.key = key; b.o = o;
    }
    const here = t > .5 && o > .5; if (here && !b.hold.classList.contains('here') && b.was) Sound.tick(i); b.was = true; b.hold.classList.toggle('here', here);
    if (i >= first && far <= 18) p = i - first;
  });
  map.classList.toggle('on', cur.f > marks[first].f - 12 && cur.board < .3 && !dive);
  spots.forEach((s, i) => i === p ? s.setAttribute('aria-current', 'true') : s.removeAttribute('aria-current'));
}

/* ---- drawing ---- */
function cover(im, zoom, dx, dy, fx = .5, m = STILL, over = false) {
  const iw = im.width, ih = im.height, s = Math.max(film.width / iw, film.height / ih) * zoom, w = iw * s, h = ih * s, x = (film.width - w) * fx + dx, y = (film.height - h) * .5 + dy;
  if (m === STILL) return g.drawImage(im, x, y, w, h);
  const gaps = x + w * Math.max(m[2], m[1] + m[2]) > 0 || y + h * Math.max(m[5], m[3] + m[5]) > 0 || x + w * Math.min(m[0] + m[2], m[0] + m[1] + m[2]) < film.width || y + h * Math.min(m[4] + m[5], m[3] + m[4] + m[5]) < film.height;
  if (gaps && !over) g.drawImage(im, x, y, w, h);      /* a moved picture can leave a sliver at the edge: the same picture fills it */
  g.setTransform(w * m[0] / iw, h * m[3] / iw, w * m[1] / ih, h * m[4] / ih, x + w * m[2], y + h * m[5]); g.drawImage(im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
}
function black(a) { g.globalAlpha = a; g.fillStyle = `rgb(${BLACK})`; g.fillRect(0, 0, film.width, film.height); }
function shade(x0, y0, x1, y1, a, b) {
  const s = g.createLinearGradient(x0, y0, x1, y1);
  s.addColorStop(0, `rgba(${BLACK},${a})`); s.addColorStop(.5, `rgba(${BLACK},${b})`); s.addColorStop(1, `rgba(${BLACK},0)`);
  g.fillStyle = s; g.fillRect(0, 0, film.width, film.height);
}
/* on upright screens the backing rises to the top line of the words */
function veil(top) {
  const h = film.height, a = h * top, y = a - h * .17, s = g.createLinearGradient(0, h, 0, y), at = v => clamp((h - v) / (h - y));
  s.addColorStop(0, `rgba(${BLACK},.96)`); s.addColorStop(at(a + h * .1), `rgba(${BLACK},.9)`); s.addColorStop(at(a), `rgba(${BLACK},.72)`); s.addColorStop(1, `rgba(${BLACK},0)`);
  g.fillStyle = s; g.fillRect(0, 0, film.width, h);
}
function top(f) {
  let i = beats.length - 1; while (i > 0 && f < beats[i].f) i--;
  const a = beats[i], b = beats[i + 1] || a, t = b === a ? 0 : smooth(clamp((f - a.f) / (b.f - a.f)));
  return a.top + (b.top - a.top) * t;
}
function draw() {
  const w = film.width, h = film.height, port = kind === 'p', kx = -px * w * .007, ky = -py * h * .007;
  black(1); g.imageSmoothingQuality = 'high';
  if (dive) { plunge(kx, ky); return; }
  if (cur.board < 1) {
    let im = near(cur.f, vel), m = STILL; if (im && !calm && at0 !== cur.f) m = carry(WAY[kind], at0, cur.f);
    if (came && came.ok && Math.abs(cur.f - came.f) < .35) { im = came; gap = 0; m = STILL; }
    if (im) { cover(im, 1.03, kx, ky, .82, m); if ((!still || gap < .6 || late || Math.abs(cur.f - goal0) > 2) && !(intro && intro.t < .8)) root.classList.add('lit'); }
    if (sharp) { const b = fetchPic('h' + pad(Math.round(cur.f))); if (b) { g.globalAlpha = sharp; cover(b, 1.03, kx, ky, .82); g.globalAlpha = 1; } }
    if (lamp && !cur.board) shine(pad(Math.round(cur.f)), kx, ky, .82);
    if (port) veil(top(cur.f)); else shade(0, 0, w * reach, 0, .94, .78);
    if (cur.board) black(cur.board);
  }
  if (cur.board > .5 || cur.end) root.classList.add('lit');
  if (cur.board > .01 && cur.end < 1) { const b = fetchPic('board'); if (b) { g.globalAlpha = cur.board * .2; cover(b, 1.25, kx, (.5 - pan) * h * .2 + ky); } }
  if (cur.end || cur.board > .5) {
    const e = fetchPic('end');
    if (cur.end) {
      black(cur.end); if (e) cover(e, 1.03, kx, ky - (port ? h * .1 : 0)); if (lamp && cur.end === 1) shine('end', kx, ky, .5);
      if (port) veil(endTop); else shade(0, 0, 0, h * .74, .95, .8);
    }
  }
  g.globalAlpha = 1;
}

/* ---- down into a block ----
   When a project opens, the camera goes on into its block, and the project page begins with that close view.
   assets/film/d*.js hold the pictures on the way. If they have not arrived, the two ends are enough to make the move. */
const ends = $$('.beat .more a[href*="projects/"]').map(a => /projects\/([\w-]+)/.exec(a.getAttribute('href'))[1]), doors = {}, steps = () => WAY['d' + kind][0].length / 6;
const door = i => { const k = kind + i; return doors[k] = doors[k] || photo(`assets/blocks/${ends[i]}-in${kind === 'p' ? '-tall' : ''}.webp`); };
function ask(i) { if (calm || i < 0 || !WAY.dl || asked[i]) return; asked[i] = 1; door(i); if (!light) script(`${LIST.dir || 'assets/film/'}d${kind}${i}.js`).then(wake, () => {}); }
const mid = (i, k) => fetchPic(`d${i}-${String(k).padStart(2, '0')}`);
const origin = i => { const f = beats[first + i].f; return fetchPic('h' + pad(f)) || (came && came.ok && came.f === f ? came : null) || fetchPic(pad(f)); };
function plunge(kx, ky) {
  const { i, u } = dive, w = film.width, h = film.height, n = steps(), f = u * n, t = WAY['d' + kind][i], pic = k => k <= 0 ? origin(i) : k >= n ? (door(i).ok ? door(i) : null) : mid(i, k);
  let a = Math.floor(f), b = Math.ceil(f); while (a > 0 && !pic(a)) a--; while (b < n && !pic(b)) b++;
  const A = pic(a), B = b > a ? pic(b) : null, far = A && B && b - a > 2, q = B ? (A ? smooth(clamp(((f - a) / (b - a) - .25) * 2)) : 1) : 0;
  /* too few pictures so far: go through the dark, and never show two views at once */
  if (far) { const v = (f - a) / (b - a) * 2; cover(v < 1 ? A : B, 1.03, kx, ky, .82, v < 1 ? carry(t, a, f) : STILL); black(smooth(clamp(v < 1 ? v * 1.1 : (2 - v) * 1.1))); }
  else if (A && q < 1) cover(A, 1.03, kx, ky, .82, carry(t, a, f)); if (q && !far) { g.globalAlpha = q; cover(B, 1.03, kx, ky, .82, carry(t, b, f), !!A); g.globalAlpha = 1; }
  /* the dark backing turns from the one here into the one on the project page */
  g.globalAlpha = 1 - u; if (kind === 'p') veil(top(cur.f)); else shade(0, 0, w * reach, 0, .94, .78); g.globalAlpha = u;
  const s = kind === 'p' ? g.createLinearGradient(0, h, 0, 0) : g.createLinearGradient(0, 0, w, 0); (kind === 'p' ? [[0, .96], [.44, .86], [.66, 0]] : [[0, .95], [.34, .84], [.54, .42], [.76, 0]]).forEach(([x, o]) => s.addColorStop(x, `rgba(${BLACK},${o})`)); g.fillStyle = s; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
  if (A || B) root.classList.add('lit');
}
const hush = e => e.preventDefault(), hold = on => { for (const n of ['wheel', 'touchmove']) (on ? addEventListener : removeEventListener)(n, hush, { passive: false }); };
function swim(to, ms, done) { dive.from = dive.u; dive.to = to; dive.ms = ms; dive.t = 0; dive.done = done; hold(true); wake(); }
/* true when the camera takes over from the link */
window.fly = (el, href) => {
  const b = beats.find(b => b.el === el), i = beats.indexOf(b) - first; if (calm || !WAY.dl || i < 0 || Math.abs(cur.f - b.f) > 4 || cur.board) return false; if (dive) return true;
  ask(i); cur.f = goal.f = b.f; vel = 0; lamp = 0; for (let k = 1; k < steps(); k++) mid(i, k); hold(true); const since = performance.now(); let gone = false;
  const leave = () => { if (gone) return; gone = true; try { sessionStorage.same = tilt(); history.replaceState(null, '', '#' + b.el.id); } catch {} location.href = href; };
  const start = () => { if (!dive && origin(i)) { dive = { i, u: 0, to: 1 }; wake(); } if (dive && door(i).ok) swim(1, 1250, leave); else if (performance.now() - since > 900) leave(); else setTimeout(start, 30); };
  start(); return true;
};
function surface() { if (origin(dive.i) && door(dive.i).ok && (light || store[`${kind}d${dive.i}-01`] || performance.now() > dive.by)) swim(0, 1300, () => { dive = null; hold(false); if (still) still.remove(); }); }

/* ---- a soft light that follows the pointer while the picture rests: the same view, lit from one low side ---- */
let lamp = 0, lx = .7, ly = .5, inside = false; const lamps = {}, glass = document.createElement('canvas'), gl = glass.getContext('2d');
const lampFor = n => lamps[n] = lamps[n] || photo(`assets/shine/${n}.webp`);
function shine(n, kx, ky, fx) {
  const im = lamps[n]; if (!im || !im.ok) return; const s = Math.max(film.width / im.width, film.height / im.height) * 1.03, ox = (film.width - im.width * s) * fx + kx, oy = (film.height - im.height * s) * .5 + ky, R = Math.min(film.width * .25, film.height * .46), x = lx * film.width, y = ly * film.height, S = Math.ceil(R * 1.3);
  if (glass.width !== S) glass.width = glass.height = S; gl.globalCompositeOperation = 'source-over'; gl.clearRect(0, 0, S, S); gl.drawImage(im, (x - R - ox) / s, (y - R - oy) / s, 2 * R / s, 2 * R / s, 0, 0, S, S);
  const q = gl.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); for (const [a, o] of [[0, 1], [.3, .78], [.6, .32], [.85, .06], [1, 0]]) q.addColorStop(a, `rgba(0,0,0,${o})`); gl.globalCompositeOperation = 'destination-in'; gl.fillStyle = q; gl.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = .5 * smooth(lamp); g.drawImage(glass, x - R, y - R, 2 * R, 2 * R); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}

let raf = 0, was = 0;
function wake() { raf = raf || requestAnimationFrame(tick); }
function tick(now) {
  raf = 0; let dt = clamp(now - was, 4, 50) / 1000, busy = false; was = now;
  if (calm) { cur = { ...goal }; vel = 0; }
  else {
    /* a critically damped spring: starts gently, arrives gently, never overshoots */
    const w = 8.5; for (let q = 0; q < 4; q++) { vel += (w * w * (goal.f - cur.f) - 2 * w * vel) * dt / 4; cur.f += vel * dt / 4; }
    if (Math.abs(goal.f - cur.f) < .02 && Math.abs(vel) < .3) { cur.f = goal.f; vel = 0; } else busy = true;
    for (const n of ['board', 'end']) { const d = goal[n] - cur[n]; if (Math.abs(d) < .003) cur[n] = goal[n]; else { cur[n] += d * (1 - Math.exp(-dt * 9)); busy = true; } }
  }
  const at = beats.some(b => Math.abs(cur.f - b.f) < .35), hi = at && unpacked.get('h' + pad(Math.round(cur.f)));
  if (!at) { sharp = 0; for (const [n, b] of unpacked) if (/^[hd]/.test(n) && b) { b.close && b.close(); unpacked.delete(n); } }
  else if (!hi) { fetchPic('h' + pad(Math.round(cur.f))); sharp = 0; }
  else if (sharp < 1) { sharp = Math.min(1, sharp + dt * 4); busy = true; }
  if (dive) {
    if (!dive.ms && !dive.to) surface();
    if (dive && dive.ms) { dive.t = Math.min(1, dive.t + dt * 1000 / dive.ms); const t = dive.t; dive.u = dive.from + (dive.to - dive.from) * t * t * t * (t * (6 * t - 15) + 10); if (t === 1 && dive.done) { const f = dive.done; dive.done = null; requestAnimationFrame(f); } }
    busy = busy || (dive ? dive.ms && dive.t < 1 : true);
  }
  /* words wait for the lights, and for the camera to come back up */
  const speak = !(intro && intro.t < 1) && (!dive || (dive.to === 0 && dive.u < .05)) && (root.classList.contains('lit') || now > 4500) ? 1 : 0;
  if (voice !== speak) { voice = calm ? 1 : clamp(voice + (speak ? dt / .85 : -dt / .3)); busy = true; }
  if (mouse && kind === 'l' && !dive) {
    const n = cur.end === 1 ? 'end' : at && !cur.board && sharp === 1 ? pad(Math.round(cur.f)) : '', want = n && inside && !light && lampFor(n).ok ? 1 : 0; if (lamp !== want) { lamp = clamp(lamp + (want ? dt / .9 : -dt / .25)); busy = true; }
    const e = 1 - Math.exp(-dt * 6.5), tx = mx / 2 + .5, ty = my / 2 + .5; lx += (tx - lx) * e; ly += (ty - ly) * e; if (lamp && Math.abs(tx - lx) + Math.abs(ty - ly) > .0008) busy = true;
  }
  const k = 1 - Math.exp(-dt * 5); px += (mx - px) * k; py += (my - py) * k; if (Math.abs(mx - px) + Math.abs(my - py) > .004) busy = true;
  words(); draw(); if (busy) wake(); rested(!busy);
}

/* ---- when nobody is scrolling, signals run quietly along the wires in the picture ----
   assets/film/paths.js holds the wires as the camera sees them at each resting place: x, y, width, ... */
const sparks = $('#sparks'), z = sparks.getContext('2d'); let quiet, runs = [], wires = null, sraf = 0, swas = 0, due = 0;
function rested(v) {
  if (calm) return; if (!v) { clearTimeout(quiet); quiet = 0; sparks.classList.remove('on'); return; } if (quiet) return;
  quiet = setTimeout(() => {
    if (dive || intro) return; const q = cur.board ? -1 : beats.findIndex(b => Math.abs(cur.f - b.f) < .35) - first; if (q >= 0 && root.classList.contains('full')) { ask(q); if (!light) pause().then(make); }
    const at = cur.end > .97 ? 'end' : cur.board < .02 && beats.some(b => Math.abs(cur.f - b.f) < .35) ? pad(Math.round(cur.f)) : ''; wires = at && window.PATHS && PATHS[kind + at]; if (!wires) return;
    const d = Math.min(devicePixelRatio || 1, 1.5); sparks.width = W * d; sparks.height = H * d; runs = []; due = 0; sparks.classList.add('on'); sraf = sraf || requestAnimationFrame(flow);
  }, 900);
}
/* where a picture's corners are on the screen */
const frame = end => { const port = kind === 'p', [iw, ih] = port ? [600, 1000] : [1600, 900], k = Math.max(W / iw, H / ih) * 1.03, w = iw * k, h = ih * k; return [(W - w) * (end ? .5 : .82) - px * W * .007, (H - h) * .5 - py * H * .007 - (end && port ? H * .1 : 0), w, h]; };
function flow(now) {
  sraf = 0; if (intro || !sparks.classList.contains('on') || document.hidden) { runs = []; return; } const dt = Math.min(.05, (now - swas) / 1000); swas = now;
  const port = kind === 'p', end = cur.end > .5, [ox, oy, w, h] = frame(end);
  if ((due -= dt) < 0 && runs.length < 9) { due = .22 + Math.random() * .5; const p = wires[Math.random() * wires.length | 0]; if (!runs.some(r => r.p === p)) { const q = []; let L = 0; for (let i = 0; i < p.length; i += 3) { if (i) L += Math.hypot((p[i] - p[i - 3]) * w, (p[i + 1] - p[i - 2]) * h); q.push([p[i], p[i + 1], p[i + 2], L]); } runs.push({ p, q, L, s: 0, v: (90 + Math.random() * 90) * (L < 160 ? .6 : 1), back: Math.random() < .5 }); } }
  z.setTransform(sparks.width / W, 0, 0, sparks.height / H, 0, 0); z.clearRect(0, 0, W, H); z.globalCompositeOperation = 'lighter'; z.lineCap = 'round';
  const spot = (r, s) => { if (r.back) s = r.L - s; s = clamp(s, 0, r.L); let i = 1; while (i < r.q.length - 1 && r.q[i][3] < s) i++; const a = r.q[i - 1], b = r.q[i], t = b[3] > a[3] ? (s - a[3]) / (b[3] - a[3]) : 0; return [ox + (a[0] + (b[0] - a[0]) * t) * w, oy + (a[1] + (b[1] - a[1]) * t) * h, (a[2] + (b[2] - a[2]) * t) * w]; };
  const line = port ? H * (end ? endTop : top(cur.f)) : 0, see = (x, y) => end && !port ? smooth(clamp(y / (H * .74) - .1)) * .9 : port ? smooth(clamp((line - y) / (H * .16))) : smooth(clamp((x / (W * reach) - .42) / .5));
  for (const r of runs) {
    r.s += r.v * dt; const tail = Math.min(90, r.L * .6), n = 14; let a = spot(r, r.s - tail);
    for (let i = 1; i <= n; i++) { const b = spot(r, r.s - tail + tail * i / n), e = (i / n) ** 2 * see(b[0], b[1]) * clamp((r.L + tail - r.s) / 40) * clamp(r.s / 30); if (e > .01 && (a[0] !== b[0] || a[1] !== b[1])) { const t = Math.max(1, Math.min(7, b[2] * .8)); z.strokeStyle = `rgba(110,160,255,${.20 * e})`; z.lineWidth = t * 4; z.beginPath(); z.moveTo(a[0], a[1]); z.lineTo(b[0], b[1]); z.stroke(); z.strokeStyle = `rgba(205,224,255,${.85 * e})`; z.lineWidth = t; z.stroke(); } a = b; }
  }
  runs = runs.filter(r => r.s < r.L + Math.min(90, r.L * .6)); sraf = requestAnimationFrame(flow);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && sparks.classList.contains('on')) { swas = performance.now(); sraf = sraf || requestAnimationFrame(flow); } });

/* arriving from a project page: open on that project, with its picture already there */
/* ---- the first visit: power reaches the chip along one wire and lights the name, and then the room ---- */
function power() {
  const wire = window.PATHS && PATHS[kind + '000'], sign = WAY['n' + kind];
  let seen = calm || light || !wire || !sign || location.hash || scrollY > 4;
  try { seen = seen || localStorage.lit; localStorage.lit = 1; } catch {}
  if (seen) return;
  root.classList.add('power', 'dawn');
  const d = Math.min(devicePixelRatio || 1, 2), ms = 1150; sparks.width = W * d; sparks.height = H * d; intro = { t: 0 };
  let was = 0, rush = 1, since = 0;
  const skip = () => { rush = 5; }, ways = ['wheel', 'pointerdown', 'keydown', 'touchstart']; ways.forEach(n => addEventListener(n, skip, { passive: true }));
  const [ox, oy, w, h] = frame(false), line = [];
  for (let i = wire[0].length - 3; i >= 0; i -= 3) line.push([ox + wire[0][i] * w, oy + wire[0][i + 1] * h]);
  /* it comes from the edge of the screen */
  { const [a, b] = line, n = 2 * Math.max(W, H) / Math.hypot(a[0] - b[0], a[1] - b[1]); line.unshift([a[0] + (a[0] - b[0]) * n, a[1] + (a[1] - b[1]) * n]); }
  { const [a, b] = line, at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], out = ([x, y]) => x < -20 || y < -20 || x > W + 20 || y > H + 20; let t = 0; while (t < 1 && out(at(t + .002))) t += .002; line[0] = at(t); }
  const run = [0]; for (let i = 1; i < line.length; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const L = run[run.length - 1], name = new Path2D(); let x0 = 1e9, x1 = 0;
  const along = s => { let i = 1; while (i < run.length - 1 && run[i] < s) i++; const t = clamp((s - run[i - 1]) / (run[i] - run[i - 1])); return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]; };
  for (const q of sign) { for (let i = 0; i < q.length; i += 2) { const x = ox + q[i] / 1e4 * w, y = oy + q[i + 1] / 1e4 * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); if (i) name.lineTo(x, y); else name.moveTo(x, y); } name.closePath(); }
  const path = (a, b, width, color) => { z.strokeStyle = color; z.lineWidth = width; z.beginPath(); z.moveTo(...along(a)); run.forEach((s, i) => { if (s > a && s < b) z.lineTo(...line[i]); }); z.lineTo(...along(b)); z.stroke(); };
  const go = now => {
    const dt = was ? Math.min(40, now - was) : 0; was = now; since += dt;
    const ready = gap < 40 || since > 6000, t = intro.t = Math.min(intro.t + dt * rush / ms, ready ? 9 : .79); wake();
    z.setTransform(d, 0, 0, d, 0, 0); z.clearRect(0, 0, W, H); z.globalCompositeOperation = 'lighter'; z.lineCap = z.lineJoin = 'round';
    const s = L * (1 - (1 - clamp(t / .46)) ** 1.8), off = 1 - smooth(clamp((t - .62) / .6)), thin = Math.max(1.5, W / 800);
    if (s > 1 && off) {
      path(0, s, thin * 5, `rgba(70,120,255,${.10 * off})`); path(0, s, thin, `rgba(150,185,255,${.55 * off})`);
      const head = clamp((.56 - t) / .1);
      if (head) {
        for (let i = 0; i < 5; i++) path(Math.max(0, s - (i + 1) * 34), s, thin * (1 + i * .1), `rgba(215,230,255,${.3 * head})`);
        const [x, y] = along(s), q = z.createRadialGradient(x, y, 0, x, y, 46); q.addColorStop(0, `rgba(235,243,255,${.95 * head})`); q.addColorStop(.12, `rgba(150,190,255,${.5 * head})`); q.addColorStop(1, 'rgba(90,140,255,0)'); z.fillStyle = q; z.fillRect(x - 46, y - 46, 92, 92);
      }
    }
    const lit = clamp((t - .4) / .38), gone = 1 - smooth(clamp((t - .95) / .7));
    if (lit && gone) {
      const a = x0 + (x1 - x0) * 1.35 * lit, b = a - (x1 - x0) * .35, q = z.createLinearGradient(b, 0, a, 0); q.addColorStop(0, `rgba(228,238,255,${gone})`); q.addColorStop(1, 'rgba(228,238,255,0)');
      z.save(); z.fillStyle = q; z.shadowColor = `rgba(95,145,255,${gone})`; z.shadowBlur = 26 * d; z.fill(name, 'evenodd'); z.shadowBlur = 7 * d; z.fill(name, 'evenodd'); z.restore();
    }
    if (t < 1.66) { requestAnimationFrame(go); return; }
    ways.forEach(n => removeEventListener(n, skip)); z.clearRect(0, 0, W, H); root.classList.remove('power'); intro = null; quiet = 0; wake();
  };
  requestAnimationFrame(go);
}

const still = $('#still'), from = window.came, name = location.hash.slice(1), aim = name && (name === 'experience' ? $('#design') : document.getElementById(name));
const land = () => scrollTo({ top: aim.getBoundingClientRect().top + scrollY + (aim.matches('.page') ? 0 : 1), behavior: 'instant' });
if (aim) { if (still) root.classList.add('from'); land(); const at = scrollY; document.fonts.ready.then(() => { if (Math.abs(scrollY - at) < 2) land(); }); }
measure(); cur = { ...goal }; goal0 = cur.f; if (from && !calm && WAY.dl) { const i = beats.findIndex(b => b.el === aim) - first; if (i >= 0) { came = photo(`assets/blocks/${ends[i]}${kind === 'p' ? '-tall' : ''}.webp`); came.f = aim.dataset.f | 0; dive = { i, u: 1, to: 0, by: performance.now() + 1500 }; ask(i); setTimeout(() => { if (dive && !dive.ms) { dive = null; late = true; wake(); } }, 5000); setTimeout(wake, 1550); } } [px, py] = ['--px', '--py'].map(n => +root.style.getPropertyValue(n) || 0); mx = px; my = py;
power(); document.fonts.ready.then(() => { wide = 0; measure(); });
window.tilt = () => [px.toFixed(3), py.toFixed(3)].join();
if (still) setTimeout(() => { late = true; root.classList.add('lit'); wake(); setTimeout(() => still.remove(), 800); }, 8000);
addEventListener('scroll', read, { passive: true });
addEventListener('resize', () => {     /* turning a phone keeps your place in the film */
  const turned = innerWidth !== W && cur.board < .5, [i] = between(scrollY);
  measure(); if (turned) { scrollTo({ top: marks[i].a + (i ? 1 : 0), behavior: 'instant' }); read(); cur = { ...goal }; vel = 0; }
});
new ResizeObserver(measure).observe($('main'));
if (matchMedia('(hover: hover)').matches && !calm) addEventListener('pointermove', e => { if (dive) return; if (!inside) { inside = true; lx = e.clientX / W; ly = e.clientY / H; } mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; wake(); }, { passive: true });

document.documentElement.addEventListener('pointerleave', () => { inside = false; wake(); });
/* back from a project page that the browser kept whole: the camera is still down there, so bring it up */
addEventListener('pageshow', e => { if (e.persisted && dive && dive.u) { dive.ms = 0; dive.to = 0; dive.by = 0; wake(); } });
/* fetch the way down once the view has settled on a block, or as soon as a hand moves to the link */
for (const n of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(n, e => { const b = e.target.closest && e.target.closest('.beat .more'); if (b) ask(beats.findIndex(q => q.el === b.closest('.beat')) - first); }, { passive: true });

/* stopping between two beats glides on to the nearer one, so the page always rests on a clear view */
let idle, last = scrollY, way = 1, held = false;
const settle = () => {
  if (held || calm || dive) return; const [i, t] = between(scrollY); if (!t || t >= 1) return;
  const on = way > 0 ? t > .12 : t > .88; scrollTo({ top: Math.ceil(on ? marks[i + 1].a + 1 : marks[i].b - 1), behavior: 'smooth' });
};
addEventListener('scroll', () => { if (scrollY !== last) way = Math.sign(scrollY - last); last = scrollY; clearTimeout(idle); idle = setTimeout(settle, 170); }, { passive: true });
addEventListener('pointerdown', () => { held = true; }); addEventListener('touchstart', () => { held = true; }, { passive: true });
for (const e of ['pointerup', 'touchend', 'touchcancel']) addEventListener(e, () => { held = false; clearTimeout(idle); idle = setTimeout(settle, 170); }, { passive: true });

/* ---- links: near ones fly there, far ones dip to black and open on the new view ---- */
const wait = ms => new Promise(r => setTimeout(r, ms));
async function go(el, fly) {
  const top = el.getBoundingClientRect().top + scrollY + (el.matches('.page') ? 0 : 1);
  if (fly && !calm) return scrollTo({ top, behavior: 'smooth' });
  root.classList.add('cut'); await wait(calm ? 0 : 270);
  scrollTo({ top, behavior: 'instant' }); read(); cur = { ...goal }; vel = 0; await wait(calm ? 0 : 140); root.classList.remove('cut'); wake();
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey) return;
  const id = a.getAttribute('href').slice(1), el = document.getElementById(id); if (!el) return;
  e.preventDefault(); history.replaceState(null, '', '#' + id);
  const target = id === 'experience' ? $('#design') : el; target.tabIndex = -1; target.focus({ preventScroll: true });
  go(target, map.contains(a) || (id === 'experience' && scrollY < H));
});
document.addEventListener('focusin', e => { const b = beats.find(b => b.hold.contains(e.target)); if (b && Math.abs(cur.f - b.f) > 12) go(b.el, true); });

const links = $$('#menu a[href^="#"]:not(.btn)'), parts = links.map(a => $(a.getAttribute('href')));
const mark = () => parts.forEach((s, i) => { const r = s.getBoundingClientRect(); r.top < H * .5 && r.bottom > H * .5 ? links[i].setAttribute('aria-current', 'true') : links[i].removeAttribute('aria-current'); });
addEventListener('scroll', mark, { passive: true }); mark();

/* ---- the chip to turn: made while someone is reading, and before it is seen ---- */
const hand = $('#hand'), pause = () => new Promise(y => { const go = () => !calm && Math.abs(vel) > .5 ? setTimeout(go, 60) : window.requestIdleCallback ? requestIdleCallback(() => y(), { timeout: 300 }) : setTimeout(y, 24); go(); });
let made = false; function make() {
  if (made || !hand) return; made = true;
  const add = src => new Promise((y, n) => { const s = document.createElement('script'); s.src = src; s.onload = y; s.onerror = n; document.head.append(s); });
  add('js/data/chip.js').then(() => add('js/chip3d.js')).then(() => Chip3D(hand, pause)).then(c => { window.chip = c; }).catch(() => hand.classList.add('flat'));
}
if (hand) new IntersectionObserver((e, o) => { if (e.some(q => q.isIntersecting)) { o.disconnect(); make(); } }, { rootMargin: '900px' }).observe(hand);
}
