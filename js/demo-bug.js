/* Hide a fault in the small multiplier of this site, then let random tests look for it. The gates are the same ones
   the multiplier demo runs. js/data/faults.js says how many of the 65,536 pairs each fault changes (lab/mul8/faults.js). */
Kit.add('bug', root => {
  const { stage, text, box, clamp, calm, ICE } = Kit, M = MUL8, WARN = '255,143,125', EDGE = [0, 1, 255], MOST = 4000, id = root.id || 'bug', num = n => n.toLocaleString('en');
  const choice = (name, legend, a, b) => `<fieldset class="pick" data-of="${name}"><legend>${legend}</legend>${[a, b].map((t, i) => `<label><input type="radio" name="${name}-${id}" value="${i}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</fieldset>`;
  root.innerHTML = `
  <div class="row">${choice('stuck', 'The broken gate always gives', '0', '1')}${choice('aim', 'Tests', 'Plain random', 'Aim at the corners')}
    <button type="button" class="btn small" data-do="run"></button><button type="button" class="btn line small" data-do="hide">Hide one for me</button></div>
  <p class="read" aria-live="polite"></p>
  <div class="hunt"><figure><canvas class="gates" role="img"></canvas><figcaption>The ${M.gates.length} gates of the multiplier. Tap any gate to break it.</figcaption></figure>
    <figure><canvas class="bins" role="img"></canvas><figcaption>Coverage: each square fills when a test lands there. The corners are 0, 1 and 255.</figcaption></figure></div>
  <div class="board"><dl><div><dt>tests</dt><dd data-of="tests">0</dd></div><div><dt>right answers</dt><dd data-of="right">0</dd></div><div><dt>coverage</dt><dd data-of="cover">0%</dd></div></dl><ol class="log" aria-hidden="true"></ol></div>`;
  const q = s => root.querySelector(s), run = q('[data-do=run]'), more = q('[data-do=hide]'), read = q('.read'), log = q('.log'), stat = n => q(`[data-of=${n}]`), val = n => +q(`[data-of=${n}] input:checked`).value;
  const name = i => ({ NOT: 'an inverter', MUX: 'a multiplexer', ANDNOT: 'an AND-NOT gate', ORNOT: 'an OR-NOT gate' })[M.kinds[M.gates[i][0]]] || `${/^[AXNO]/.test(M.kinds[M.gates[i][0]]) && !/^N/.test(M.kinds[M.gates[i][0]]) ? 'an' : 'a'} ${M.kinds[M.gates[i][0]]} gate`;

  /* the design under test, and the bins that say where the tests have been */
  let dut, bad = null, mode = 'idle', tests, right, bins, edges, last, wrong, heat = new Float32Array(M.gates.length), shown = new Uint8Array(M.gates.length), full, clockT = 0, debt = 0;
  const fresh = fault => { const g = new Gates(M); g.set({ rst: 1, start: 0, prec: 0, a: 0, b: 0 }); g.clock(); g.set({ rst: 0 }); if (fault) { g.bad = fault; g.step([fault[0]]); } return g; };
  const ask = (g, a, b, see = () => {}) => { g.set({ start: 1, a, b }); see(); g.clock(); see(); g.set({ start: 0 }); g.clock(); see(); g.clock(); see(); return g.get('valid') ? g.get('p') : null; };
  const covered = () => (bins.reduce((s, n) => s + (n > 0), 0) + edges.reduce((s, n) => s + (n > 0), 0)) / 73;
  function clear() { tests = right = clockT = debt = 0; bins = new Uint16Array(64); edges = new Uint16Array(9); last = wrong = null; full = 0; log.textContent = ''; dut = fresh(bad); tell(); }
  function tell() { stat('tests').textContent = num(tests); stat('right').textContent = num(right); stat('cover').textContent = Math.floor(covered() * 100) + '%'; }
  function label() { run.textContent = { idle: 'Run the tests', ready: 'Run the tests', hunting: 'Pause', paused: 'Go on', caught: 'Hide another', over: 'Hide another' }[mode]; more.textContent = mode === 'caught' || mode === 'over' ? 'Look for it again' : 'Hide one for me'; more.hidden = mode === 'over' && !bad; }
  function set(m, words) { mode = m; if (words) read.textContent = words; label(); floor.wake(); map.wake(); }
  const pick = () => {       /* gates whose fault is neither obvious nor impossible to see */
    const y = val('stuck'), ok = M.gates.map((_, i) => i).filter(i => FAULTS[y][i] > 300 && FAULTS[y][i] < 12000); return ok[Math.random() * ok.length | 0];
  };
  function hide(i) { bad = [i, val('stuck')]; clear(); set('ready', `Gate ${i + 1}, ${name(i)}, now always gives ${bad[1]}. Nothing looks wrong from outside. Run the tests and see if they notice.`); Kit.tick(1); }

  const roll = n => Math.random() * n | 0, edge = v => EDGE.indexOf(v);
  function test() {
    const aim = val('aim') && Math.random() < .35, a = aim ? EDGE[roll(3)] : roll(256), b = aim ? (Math.random() < .7 ? EDGE[roll(3)] : roll(256)) : roll(256), got = ask(dut, a, b), want = a * b, ok = got === want;
    tests++; if (ok) right++; bins[(b >> 5) * 8 + (a >> 5)]++; if (edge(a) >= 0 && edge(b) >= 0) edges[edge(b) * 3 + edge(a)]++; last = { a, b, got, want, ok }; if (!full && covered() === 1) full = tests; return ok;
  }
  function write(t) { const li = document.createElement('li'); li.className = t.ok ? '' : 'no'; li.innerHTML = `<span>${t.a} × ${t.b}</span><span>${t.got === null ? 'no answer' : num(t.got)}</span><b>${t.ok ? 'right' : 'wrong'}</b>`; log.prepend(li); while (log.children.length > 4) log.lastChild.remove(); }
  function caught() {
    /* the same test once more on a good chip and the broken one, side by side: where they ever differ, the mistake passed */
    const good = fresh(null), again = fresh(bad), at = []; wrong = new Uint8Array(M.gates.length); ask(good, last.a, last.b, () => at.push(good.v.slice())); let k = 0; ask(again, last.a, last.b, () => { const v = at[k++]; M.gates.forEach((g, i) => { if (v[g[1]] !== again.v[g[1]]) wrong[i] = 1; }); });
    const share = FAULTS[bad[1]][bad[0]] / 655.36, often = share >= 10 ? Math.round(share) : share.toFixed(1); Kit.tick(0);
    set('caught', `Found on test ${num(tests)}. ${last.a} × ${last.b} should be ${num(last.want)}, but ${last.got === null ? 'no answer came' : `the answer was ${num(last.got)}`}. The mistake passed through the warm gates. This fault changes ${often}% of all 65,536 pairs, and coverage was ${Math.floor(covered() * 100)}% when it showed.`);
  }
  function over() {
    const c = bad ? FAULTS[bad[1]][bad[0]] : 0, cov = Math.floor(covered() * 100);
    if (!bad) return set('over', `${num(tests)} tests, and every answer was right. That is what we hope to see when nothing is hidden. Now tap a gate to break it.`);
    set('over', `${num(tests)} tests with ${cov}% coverage, and every answer was right. ${c ? `The fault is still there: it changes only ${Math.max(1, Math.round(c / 65.536)) / 10}% of all pairs.` : 'The fault is still there, but it never changes an answer, so comparing answers cannot find it.'} Coverage shows where we looked, not that nothing is wrong.`);
  }
  function hunt(dt) {        /* slowly at first, so each test can be followed, then faster */
    clockT += dt; debt += dt * Math.min(700, 2.6 + clockT ** 3 * 5); let n = 0;
    while (debt >= 1 && mode === 'hunting') { debt--; n++; const ok = test(); if (!ok || n === 1 && debt < 1 || tests < 12) write(last); if (!ok) { tell(); return caught(); } if (tests >= MOST) { tell(); return over(); } if (full === tests) read.textContent = `Every square was visited after ${num(tests)} tests, and the fault has not shown itself yet. The tests go on.`; }
    if (n) { tell(); Kit.tick(tests % 5); map.wake(); }
  }

  const plan = Gates.stages(M); let lay = null, pitch = 0;
  const floor = stage(q('.gates'), (g, w, h, dt) => {
    if (!lay) return false; if (mode === 'hunting') hunt(dt); let busy = mode === 'hunting'; const s = pitch - Math.max(1.5, pitch * .16), r = Math.min(4, s * .22);
    M.gates.forEach((q, i) => {
      const [x, y] = lay.cell[i], v = dut.v[q[1]]; if (v !== shown[i]) { shown[i] = v; if (mode !== 'caught') heat[i] = 1; } const e = heat[i]; box(g, x, y, s, s, r);
      if (mode === 'caught' && wrong[i]) { g.fillStyle = `rgba(${WARN},.86)`; g.fill(); } else { g.fillStyle = v ? `rgba(${ICE},${mode === 'caught' ? .16 : .30})` : 'rgba(255,255,255,.055)'; g.fill(); if (e > .02 && mode !== 'caught') { g.fillStyle = `rgba(226,236,255,${e * .7})`; g.fill(); } }
      if (e > .02) { heat[i] = e * Math.exp(-dt * 7); busy = true; } else heat[i] = 0;
    });
    if (bad) { const [x, y] = lay.cell[bad[0]]; g.strokeStyle = `rgb(${WARN})`; g.lineWidth = 2; box(g, x - 4, y - 4, s + 8, s + 8, r + 3); g.stroke(); }
    lay.tags.forEach(([x, n, wide]) => { g.font = `450 14px ${Kit.FONT}`; const m = g.measureText(n).width; text(g, n, m > wide + 24 ? clamp(x, m / 2, w - m / 2) : x, h - 9, 14, '#aab0bc', 'center'); }); return busy && !(calm && mode !== 'hunting');
  });
  floor.onsize = () => { lay = Gates.place(plan, floor.w, floor.h - 30); pitch = lay.pitch; };
  const map = stage(q('.bins'), (g, w, h) => {
    const c = Math.min((w - 62) / 11, (h - 34) / 8), x0 = Math.max(0, (w - c * 11 - 62) / 2), x1 = x0 + 8 * c + 58, y0 = 0, cell = (x, y, n, hit) => { g.fillStyle = n ? `rgba(${ICE},${Math.min(.85, .24 + Math.log2(n) * .1)})` : 'rgba(255,255,255,.06)'; box(g, x + 1, y + 1, c - 2, c - 2, 3); g.fill(); if (hit) { g.strokeStyle = mode === 'caught' ? `rgb(${WARN})` : '#f3f5f8'; g.lineWidth = 2; g.stroke(); } };
    for (let i = 0; i < 64; i++) cell(x0 + i % 8 * c, y0 + (i >> 3) * c, bins[i], last && (last.b >> 5) * 8 + (last.a >> 5) === i); for (let i = 0; i < 9; i++) cell(x1 + i % 3 * c, y0 + (1.0 + (i / 3 | 0)) * c, edges[i], last && edge(last.a) === i % 3 && edge(last.b) === (i / 3 | 0));
    EDGE.forEach((v, i) => { text(g, v, x1 + (i + .5) * c, y0 + c * .62, 13, '#aab0bc', 'center'); text(g, v, x1 - 7, y0 + (1.5 + i) * c, 13, '#aab0bc', 'right'); });
    text(g, 'Ranges of 32', x0 + 4 * c, y0 + 8 * c + 17, 14, '#aab0bc', 'center'); text(g, 'Corners', x1 + 1.5 * c, y0 + 4 * c + 17, 14, '#aab0bc', 'center'); return false;
  });
  const hit = e => { if (!lay) return -1; const r = q('.gates').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = -1, d = 22; lay.cell.forEach(([a, b], i) => { const k = Math.hypot(a + pitch / 2 - x, b + pitch / 2 - y); if (k < d) { d = k; best = i; } }); return best; };
  q('.gates').addEventListener('click', e => { const i = hit(e); if (i >= 0) hide(i); }); q('.gates').addEventListener('pointermove', e => { e.currentTarget.style.cursor = hit(e) >= 0 ? 'pointer' : ''; });
  const start = () => { clear(); set('hunting', bad ? 'Each test picks two numbers and compares the answer with the right one.' : 'Nothing is hidden yet, so every answer should be right.'); };
  more.onclick = () => { if (mode === 'caught' || mode === 'over') start(); else hide(pick()); }; q('[data-of=stuck]').onchange = () => { if (bad) hide(bad[0]); };
  run.onclick = () => { if (mode === 'caught' || mode === 'over') return hide(pick()); if (mode === 'hunting') return set('paused'); if (mode === 'paused') set('hunting'); else start(); };
  clear(); set('idle', 'Tap any gate to break it, or let me hide one for you.'); q('.gates').setAttribute('aria-label', 'The gates of the multiplier on a floorplan. The button “Hide one for me” does the same as tapping a gate.'); q('.bins').setAttribute('aria-label', 'A coverage map with 64 ranges and 9 corners. The coverage figure is written below.');
});
