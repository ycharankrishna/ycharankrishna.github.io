/* On every page: the menu, the sound button, copy buttons, chart read-outs and the change from one page to the next. */
{
const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const menu = $('#menu'), burger = $('#burger');
const show = v => { menu.classList.toggle('open', v); burger.setAttribute('aria-expanded', v); burger.textContent = v ? 'Close' : 'Menu'; };
burger.onclick = () => show(!menu.classList.contains('open'));
menu.addEventListener('click', e => { if (e.target.closest('a')) show(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { show(false); burger.focus(); } });

/* Headings arrive line by line. cut() finds the lines a heading is set in and wraps each one; the words stay plain text. */
const whole = new WeakMap();
window.Lines = {
  cut(el) {
    if (whole.has(el)) el.innerHTML = whole.get(el); else whole.set(el, el.innerHTML);
    const parts = [];
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 1) { parts.push(n); continue; }
      if (n.nodeType !== 3) continue;
      const f = document.createDocumentFragment();
      for (const w of n.textContent.match(/\s+|[^\s-]+-?|-/g) || []) {
        if (/^\s/.test(w)) { f.append(' '); parts.push(null); } else { const s = document.createElement('span'); s.textContent = w; f.append(s); parts.push(s); }
      }
      n.replaceWith(f);
    }
    const rows = []; let y = -1e9;
    for (const p of parts) {
      if (!p) { if (rows.length) rows[rows.length - 1].push(' '); continue; }
      const r = p.getBoundingClientRect(); if (r.top > y + r.height * .5) { rows.push([]); y = r.top; }
      rows[rows.length - 1].push(p.attributes.length || p.children.length ? p : p.textContent);
    }
    el.textContent = '';
    return rows.map((row, i) => { const a = document.createElement('span'), b = document.createElement('span'); a.className = 'ln'; a.style.setProperty('--l', i); b.append(...row); a.append(b); el.append(a); return b; });
  }
};
if (!calm && 'IntersectionObserver' in window) {
  const heads = $$('.open h1, .top h1, .page h2, .contact h2, .two h2, .wide h2'), eye = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); eye.unobserve(e.target); } }), { rootMargin: '0px 0px -9% 0px' });
  const set = () => heads.forEach(h => { Lines.cut(h); h.classList.add('rises'); }); let w = innerWidth, late;
  Promise.race([document.fonts.load('500 40px "Mona Sans"'), new Promise(y => setTimeout(y, 350))]).catch(() => {}).then(() => { set(); requestAnimationFrame(() => heads.forEach(h => eye.observe(h))); document.fonts.ready.then(set); });
  addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; clearTimeout(late); late = setTimeout(set, 120); });
}

const sound = $('#sound'), told = () => { sound.setAttribute('aria-pressed', Sound.on); sound.textContent = Sound.on ? 'Sound on' : 'Sound off'; };
sound.onclick = () => { Sound.set(!Sound.on); told(); }; told();

const toast = $('#toast'); let gone;
const tell = t => { toast.textContent = t; toast.classList.add('on'); clearTimeout(gone); gone = setTimeout(() => toast.classList.remove('on'), 2200); };
$$('[data-copy]').forEach(b => b.onclick = async () => {
  const t = b.dataset.copy, what = b.classList.contains('btn') ? 'Email' : 'Citation';
  try { await navigator.clipboard.writeText(t); tell(what + ' copied'); }
  catch {
    const a = Object.assign(document.createElement('textarea'), { value: t }); a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); b.focus(); tell(ok ? what + ' copied' : 'Copy is blocked in this browser');
  }
});
$$('[data-print]').forEach(b => b.onclick = () => print());

/* ---- project pages ---- */
/* the next page begins with the picture that is already up, so nothing has to change but the words */
const keep = (on = '') => { try { sessionStorage.same = [root.style.getPropertyValue('--px') || 0, root.style.getPropertyValue('--py') || 0, on].join(); } catch {} };
const ahead = $('.ahead'), push = ahead && $('.push', ahead); let opened = false;
const end = () => document.documentElement.scrollHeight - innerHeight;
/* The next project opens when a visitor reaches the end, stops, and then keeps scrolling. Gliding to a stop never opens it. */
function open(href) {
  if (opened) return; opened = true; const go = () => { keep(1); root.classList.add('onward'); location.href = href; };
  if (calm || end() - scrollY < 3) return go(); scrollTo({ top: end(), behavior: 'smooth' }); const t = performance.now(), wait = () => end() - scrollY < 3 || performance.now() - t > 1100 ? go() : setTimeout(wait, 30); wait();
}
if (ahead && !calm) {
  const link = $('a', ahead), hint = $('span', push), view = $('.view img', ahead); hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Keep swiping to open' : 'Keep scrolling to open';
  let sum = 0, shown = 0, armed = true, rest = 0, hand = null, raf = 0, ready = false;
  const draw = () => { raf = 0; const t = Math.min(1, sum); shown += (t - shown) * .28; if (Math.abs(t - shown) < .004) shown = t; push.style.setProperty('--n', shown.toFixed(3)); if (shown !== t) raf = requestAnimationFrame(draw); }, show = () => { raf = raf || requestAnimationFrame(draw); };
  const add = n => { if (!armed || opened) return; sum = Math.max(0, sum + n); show(); if (sum >= 1) { armed = false; open(link.href); } };
  const slide = () => { rest = performance.now(); const h = innerHeight, t = Math.max(0, Math.min(1, 1 - (end() - scrollY) / h)); view.style.setProperty('--z', (1.03 + .13 * (1 - t) ** 2).toFixed(4)); ahead.style.setProperty('--t', t.toFixed(3)); if (end() - scrollY > 40) { armed = true; sum = 0; show(); } };
  addEventListener('scroll', slide, { passive: true }); addEventListener('resize', slide); slide(); if (end() - scrollY < 40 && scrollY) armed = false;
  let last = 0, came = 0, drop; addEventListener('wheel', e => { const now = e.timeStamp, pause = now - last > 180; last = now; if (e.ctrlKey || end() - scrollY > 2) { ready = false; came = 0; return; } came = came || now; if (pause && (now - came > 450 || now - rest > 450)) ready = true; if (!ready) return; add(e.deltaY * (e.deltaMode ? 30 : 1) / 260); clearTimeout(drop); drop = setTimeout(() => { if (!opened) { sum = 0; show(); } }, 700); }, { passive: true });
  addEventListener('touchstart', e => { hand = e.touches.length === 1 && end() - scrollY < 3 ? e.touches[0].clientY : null; }, { passive: true });
  addEventListener('touchmove', e => { if (hand === null || opened) return; if (end() - scrollY > 3) { hand = null; sum = 0; return show(); } sum = 0; add((hand - e.touches[0].clientY - 12) / 110); }, { passive: true });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { hand = null; if (!opened) { sum = 0; show(); } }, { passive: true });
  addEventListener('pageshow', e => { if (!e.persisted) return; opened = false; armed = false; sum = 0; show(); root.classList.remove('onward'); slide(); });
}
/* a soft light on the block that follows the pointer */
const scene = $('.scene'), block = scene && /blocks\/([\w-]+)-in/.exec($('img', scene).src);
if (block && !calm && matchMedia('(hover: hover) and (pointer: fine) and (min-aspect-ratio: 4/5)').matches) {
  const glow = new Image(); let x = 0, y = 0, tx = 0, ty = 0, raf = 0, on = false; glow.className = 'glow'; glow.alt = '';
  const move = () => { raf = 0; x += (tx - x) * .11; y += (ty - y) * .11; glow.style.setProperty('--lx', x.toFixed(1) + 'px'); glow.style.setProperty('--ly', y.toFixed(1) + 'px'); if (Math.abs(tx - x) + Math.abs(ty - y) > .5) raf = requestAnimationFrame(move); };
  glow.onload = () => { $('picture', scene).append(glow); addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; if (!on) { on = true; x = tx; y = ty; glow.classList.add('on'); } if (scrollY < innerHeight) raf = raf || requestAnimationFrame(move); }, { passive: true }); root.addEventListener('pointerleave', () => { on = false; glow.classList.remove('on'); }); };
  addEventListener('load', () => { glow.src = `../assets/shine/${block[1]}-in.webp`; });
}

/* Pages cross over by themselves where the browser can do it. Elsewhere the words fade out and in. */
const native = 'onpagereveal' in window && CSS.supports('view-transition-name', 'a');
if (!native && !calm) root.classList.add('soft');
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button || a.target || a.hasAttribute('download')) return;
  const u = new URL(a.href); if (u.protocol !== location.protocol || u.host !== location.host || (u.pathname === location.pathname && u.search === location.search)) return;
  /* between a project on the chip and its page the picture stays, and only the words change */
  const beat = a.closest('.beat'), next = a.closest('.ahead');
  if (beat && window.fly && fly(beat, a.href)) { e.preventDefault(); return; }
  if (next) { e.preventDefault(); return open(a.href); } if (a.closest('.back') && scrollY < innerHeight * .3) keep();
  if (native || calm) return; e.preventDefault(); root.classList.add('leaving'); setTimeout(() => { location.href = a.href; }, 240);
});
addEventListener('pageswap', e => { const v = e.viewTransition; if (v) for (const p of [v.ready, v.finished, v.updateCallbackDone]) p.catch(() => {}); });
addEventListener('pageshow', () => { root.classList.remove('leaving'); });
/* the browser's own Back button, from the top of a project page to its block on the chip */
addEventListener('pageswap', e => { const to = e.activation && e.activation.entry && e.activation.entry.url, here = /projects\/([\w-]+?)(\.html)?$/.exec(location.pathname); if (to && here && !opened && scrollY < innerHeight * .3 && new URL(to).hash === '#' + here[1]) keep(); });

/* fetch the next page a moment before it is needed */
const near = new Set(), fetchSoon = e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a || near.has(a.href) || !/^https?:/.test(a.href)) return; const u = new URL(a.href); if (u.host !== location.host || u.pathname === location.pathname || /\.(?!html$)\w+$/.test(u.pathname)) return; near.add(a.href); const l = document.createElement('link'); l.rel = 'prefetch'; l.href = u.pathname; document.head.append(l); const m = /projects\/([\w-]+)(\.html)?$/.exec(u.pathname); if (m) { const i = new Image(); i.src = u.pathname.replace(/projects\/.*/, `assets/blocks/${m[1]}-in${innerWidth / innerHeight < .8 ? '-tall' : ''}.webp`); } };
document.addEventListener('pointerover', fetchSoon, { passive: true }); document.addEventListener('touchstart', fetchSoon, { passive: true }); document.addEventListener('focusin', fetchSoon);

/* Diagrams connect wire by wire and waves run from left to right, at the pace of the scroll.
   A figure only ever goes forward, and once it is well in view it finishes by itself, so nobody is left with half a drawing. */
if (!calm) {
  const figs = $$('.fig').map(f => { const plan = $$('svg[data-n]', f), runs = $$('.run', f).map(g => { const [a, b] = g.dataset.x.split(' ').map(Number), s = g.closest('svg'); return { a, b, bar: $('rect', s.getElementById(g.getAttribute('clip-path').slice(5, -1))), now: g.nextElementSibling }; }); return plan.length || runs.length ? { f, plan, runs, p: -1, t: 0, seen: 0 } : null; }).filter(Boolean);
  let raf = 0, was = 0; const ease = t => t * t * (3 - 2 * t);
  const paint = q => { q.plan.forEach(s => s.style.setProperty('--p', (q.p * (+s.dataset.n + .9)).toFixed(3))); const e = ease(q.p); q.runs.forEach(({ a, b, bar, now }) => { const x = a + (b - a) * e; bar.setAttribute('width', x - a); now.setAttribute('transform', `translate(${x.toFixed(1)} 0)`); now.setAttribute('opacity', e > 0 && e < 1 ? .8 * Math.min(1, (1 - e) * 12) : 0); }); };
  const tick = time => {
    raf = 0; const dt = Math.min(.05, (time - was) / 1000), h = innerHeight; was = time; let busy = false;
    for (const q of figs) {
      if (q.p === 1) continue; const r = q.f.getBoundingClientRect(); if (!r.height) continue; const tall = Math.min(r.height, h * .8), by = (h * .9 - r.top) / (tall * .8 + h * .12); q.t = Math.max(q.t, Math.min(1, by));
      if (by > .45 && r.bottom > 0) { q.seen += dt; if (q.seen > .5) q.t = Math.min(1, q.t + dt * .55); busy = true; }
      if (r.bottom < 0) q.t = 1; const old = q.p; if (q.p < 0) q.p = 0; const d = q.t - q.p; q.p = d < .002 && q.t === 1 ? 1 : q.p + Math.min(d * (1 - Math.exp(-dt * 7)), dt * 1.1); if (q.t - q.p > .002) busy = true; if (q.p !== old) paint(q);
    }
    if (busy) raf = requestAnimationFrame(tick);
  };
  const look = () => { raf = raf || requestAnimationFrame(tick); }; if (figs.length) { figs.forEach(q => { q.f.classList.add('draws'); q.p = 0; paint(q); }); addEventListener('scroll', look, { passive: true }); addEventListener('resize', look); addEventListener('load', look); look(); addEventListener('beforeprint', () => figs.forEach(q => { q.p = q.t = 1; paint(q); })); }
}

/* charts: the values under the pointer */
$$('[data-plot]').forEach(f => {
  const d = JSON.parse(f.dataset.plot), tip = $('.tip', f);
  f.addEventListener('pointermove', e => {
    const s = e.target.closest('svg'); if (!s) return; const tall = s.classList.contains('tl'), [l, r, w] = tall ? d.t : d.w, b = s.getBoundingClientRect(), k = b.width / w, x = Math.max(d.x[0], Math.min(d.x[1], d.x[0] + ((e.clientX - b.left) / k - l) / (r - l) * (d.x[1] - d.x[0])));
    const at = d.s.map(([n, p]) => { let q = p[0]; for (const c of p) if (Math.abs(c[0] - x) < Math.abs(q[0] - x)) q = c; return [n, q]; }), fx = l + (at[0][1][0] - d.x[0]) / (d.x[1] - d.x[0]) * (r - l), hair = $('.hair', s);
    hair.setAttribute('opacity', 1); hair.setAttribute('transform', `translate(${fx} 0)`); tip.textContent = `${Math.round(at[0][1][0] * 10) / 10}${d.u[0]}\n` + at.map(([n, q]) => `${n}  ${q[1] >= 100 ? Math.round(q[1]) : q[1].toFixed(q[1] < 10 ? 2 : 1)}${d.u[1]}`).join('\n');
    const fb = f.getBoundingClientRect(), px = b.left - fb.left + fx * k; tip.style.opacity = 1; tip.style.transform = `translate(${px + 14 + tip.offsetWidth > fb.width ? px - tip.offsetWidth - 14 : px + 14}px, ${Math.max(0, e.clientY - fb.top - tip.offsetHeight / 2)}px)`;
  });
  f.addEventListener('pointerleave', () => { tip.style.opacity = 0; $$('.hair', f).forEach(h => h.setAttribute('opacity', 0)); });
});
}
