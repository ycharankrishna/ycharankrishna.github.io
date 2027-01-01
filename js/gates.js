/* An event-driven gate simulator: every gate takes one unit of time, so signals ripple as they do in silicon. */
window.Gates = class {
  constructor(m) {
    this.m = m; const n = m.nets; this.v = new Uint8Array(n); this.v[1] = 1;
    this.fan = Array.from({ length: n }, () => []); m.gates.forEach((g, i) => { for (const k of new Set(g.slice(2, 5))) if (k > 1) this.fan[k].push(i); });
    this.kind = m.gates.map(g => m.kinds[g[0]]); this.trace = null; this.toggles = 0;
    this.step(m.gates.map((_, i) => i)); this.toggles = 0;
  }
  calc(i) {
    if (this.bad && this.bad[0] === i) return this.bad[1];      /* a broken gate gives the same answer whatever comes in */
    const g = this.m.gates[i], v = this.v, a = v[g[2]], b = v[g[3]];
    switch (this.kind[i]) {
      case 'NOT': return a ^ 1; case 'AND': return a & b; case 'OR': return a | b; case 'XOR': return a ^ b; case 'NAND': return a & b ^ 1;
      case 'NOR': return (a | b) ^ 1; case 'XNOR': return a ^ b ^ 1; case 'ANDNOT': return a & (b ^ 1); case 'ORNOT': return a | (b ^ 1); default: return v[g[4]] ? b : a;
    }
  }
  /* settle from a set of gates to look at; records [time, gate] for every change when asked */
  step(look, t = 0) {
    while (look.length) {
      t++; const now = []; for (const i of look) { const y = this.calc(i); if (y !== this.v[this.m.gates[i][1]]) now.push([i, y]); }
      const next = new Set(); for (const [i, y] of now) { const n = this.m.gates[i][1]; this.v[n] = y; this.toggles++; if (this.trace) this.trace.push([t, i]); for (const k of this.fan[n]) next.add(k); }
      look = [...next]; if (t > 500) throw Error('the gates never settle');
    }
    return t;
  }
  change(nets) { const s = new Set(); for (const [n, y] of nets) if (this.v[n] !== y) { this.v[n] = y; for (const k of this.fan[n]) s.add(k); } return this.step([...s]); }
  set(o) { const c = []; for (const k in o) this.m.ports[k].forEach((n, i) => c.push([n, o[k] >> i & 1])); return this.change(c); }
  get(k) { return this.m.ports[k].reduce((s, n, i) => s + this.v[n] * 2 ** i, 0); }
  clock() { const q = this.m.flops.map(([d, q, r]) => [q, r && this.v[r] ? 0 : this.v[d]]); q.forEach(([n, y]) => { if (this.v[n] !== y) this.toggles++; }); return this.change(q); }
};
/* The floorplan both multiplier demos use: every cell in its stage, in order of logic depth. */
Gates.stages = M => {
  const from = new Map(); M.gates.forEach((q, i) => from.set(q[1], i)); const part = new Array(M.gates.length).fill(-1), P = M.probe;
  const claim = (nets, s) => { const st = nets.map(n => from.get(n)); while (st.length) { const i = st.pop(); if (i === undefined || part[i] >= 0) continue; part[i] = s; for (const n of M.gates[i].slice(2, 5)) st.push(from.get(n)); } };
  const D = names => { const q = new Set(names.flatMap(k => P[k] || M.ports[k])); return M.flops.filter(f => q.has(f[1])).map(f => f[0]); };
  claim(D(['x', 'y']), 0); claim(D(['s', 'c']), 1); claim(D(['p']), 2); part.forEach((p, i) => { if (p < 0) part[i] = 2; });
  return [0, 1, 2].map(s => M.gates.map((_, i) => i).filter(i => part[i] === s).sort((a, b) => M.gates[a][5] - M.gates[b][5]));
};
Gates.place = (parts, w, h) => {
  const gap = 26, cell = [], tags = []; let pitch = 40, cols;
  for (; pitch > 5; pitch -= .25) { const rows = Math.floor(h / pitch); cols = parts.map(p => Math.ceil(p.length / rows)); if (cols.reduce((a, b) => a + b) * pitch + 2 * gap <= w) break; }
  const rows = Math.floor(h / pitch); let x = (w - cols.reduce((a, b) => a + b) * pitch - 2 * gap) / 2;
  parts.forEach((p, s) => { p.forEach((i, k) => { cell[i] = [x + Math.floor(k / rows) * pitch, (k % rows) * pitch + (h - rows * pitch) / 2]; }); tags.push([x + cols[s] * pitch / 2, ['Trim', 'Multiply and compress', 'Add'][s], cols[s] * pitch]); x += cols[s] * pitch + gap; });
  return { cell, tags, pitch };
};
