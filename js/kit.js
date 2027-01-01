/* Shared by the demos: a crisp canvas that only draws while it is on screen, and small helpers. */
window.Kit = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, ICE = '157,193,255', FONT = '"Mona Sans", "Helvetica Neue", Arial, sans-serif';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), el = (html, root) => { const t = document.createElement('template'); t.innerHTML = html.trim(); const e = t.content.firstElementChild; if (root) root.append(e); return e; };
  function stage(cv, draw) {
    const g = cv.getContext('2d'), s = { g, w: 0, h: 0, seen: false, wake, size }; let raf = 0, was = 0;
    function size() { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2.5); if (!r.width) return; s.w = r.width; s.h = r.height; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); s.d = d; if (s.onsize) s.onsize(); wake(); }
    function wake() { raf = raf || requestAnimationFrame(tick); }
    function tick(now) { raf = 0; const dt = Math.min(.05, (now - was) / 1000); was = now; if (!s.w) return; g.setTransform(s.d, 0, 0, s.d, 0, 0); g.clearRect(0, 0, s.w, s.h); if (draw(g, s.w, s.h, dt, now / 1000) && s.seen && !document.hidden) wake(); }
    new ResizeObserver(size).observe(cv); new IntersectionObserver(([e]) => { s.seen = e.isIntersecting; if (s.seen) wake(); }, { rootMargin: '80px' }).observe(cv);
    document.addEventListener('visibilitychange', wake); if (document.fonts) document.fonts.ready.then(wake); return s;
  }
  const text = (g, t, x, y, size = 14, color = '#aab0bc', align = 'left', weight = 450) => { g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(t, x, y); };
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  const glow = (g, x, y, r, a = 1, c = ICE) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(.22, `rgba(${c},${a * .75})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  /* A logic-analyser row. bits: [[time, 0|1], ...]   words: [[time, 'text'|null], ...] */
  const wave = {
    bits(g, X, y, h, ev, end, color, width = 1.75) { g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round'; g.beginPath(); let v = ev[0][1]; g.moveTo(X(ev[0][0]), y + (v ? 0 : h)); for (const [t, n] of ev.slice(1)) { if (t > end) break; if (n === v) continue; g.lineTo(X(t), y + (v ? 0 : h)); g.lineTo(X(t), y + (n ? 0 : h)); v = n; } g.lineTo(X(end), y + (v ? 0 : h)); g.stroke(); },
    words(g, X, y, h, ev, end, color, fill, ink = '#f3f5f8', fs = 13) {
      ev.forEach(([t, s], i) => {
        if (t > end) return; const n = i + 1 < ev.length ? ev[i + 1][0] : Infinity, a = X(t), b = X(Math.min(n, end)), k = Math.min(4, (b - a) / 2), m = y + h / 2; g.lineWidth = 1.4;
        if (s === null) { g.strokeStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.moveTo(a, m); g.lineTo(b, m); g.stroke(); return; }
        g.beginPath(); g.moveTo(a, m); g.lineTo(a + k, y); g.lineTo(b - (n <= end ? k : 0), y); if (n <= end) g.lineTo(b, m); g.lineTo(b - (n <= end ? k : 0), y + h); g.lineTo(a + k, y + h); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = color; g.stroke();
        g.font = `500 ${fs}px ${FONT}`; if (g.measureText(s).width < b - a - 6) text(g, s, (a + b) / 2, m + .5, fs, ink, 'center', 500);
      });
    }
  };
  const makers = {}, start = root => root.querySelectorAll('[data-demo]').forEach(e => { if (!e.dataset.on && makers[e.dataset.demo]) { e.dataset.on = 1; e.classList.add('demo'); makers[e.dataset.demo](e); } });
  return { calm, ICE, FONT, clamp, el, stage, text, box, glow, wave, add(n, f) { makers[n] = f; if (document.readyState !== 'loading') start(document); else addEventListener('DOMContentLoaded', () => start(document)); }, tick(k) { if (window.Sound) Sound.tick(k); } };
})();
