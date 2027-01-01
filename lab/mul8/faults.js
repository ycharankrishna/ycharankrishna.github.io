// How easy is each fault to find? Puts every gate output at 0 and then at 1, tries all 65,536 pairs of numbers at 8 bits,
// and counts the pairs whose answer comes out wrong.   Run: node lab/mul8/faults.js      Writes js/data/faults.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..'); global.window = global;
new Function(fs.readFileSync(path.join(root, 'js/data/mul8.js'), 'utf8'))();
const M = MUL8, N = 2048, n = M.nets, K = M.gates.map(g => M.kinds[g[0]]), v = Array.from({ length: n }, () => new Int32Array(N));
v[1].fill(-1); M.ports.start.forEach(k => v[k].fill(-1));
for (let i = 0; i < 65536; i++) { const w = i >> 5, b = 1 << (i & 31); M.ports.a.forEach((k, j) => { if (i >> 8 >> j & 1) v[k][w] |= b; }); M.ports.b.forEach((k, j) => { if (i >> j & 1) v[k][w] |= b; }); }
const order = M.gates.map((_, i) => i).sort((a, b) => M.gates[a][5] - M.gates[b][5]);
function run(bad, to) {
  for (const [, q] of M.flops) v[q].fill(0);
  for (let c = 0; c < 5; c++) {        // the numbers stand still while five clocks carry them through the three stages
    for (const i of order) {
      const g = M.gates[i], y = v[g[1]], a = v[g[2]], b = v[g[3]], s = v[g[4]]; if (i === bad) { y.fill(to ? -1 : 0); continue; }
      switch (K[i]) {
        case 'NOT': for (let w = 0; w < N; w++) y[w] = ~a[w]; break; case 'AND': for (let w = 0; w < N; w++) y[w] = a[w] & b[w]; break; case 'OR': for (let w = 0; w < N; w++) y[w] = a[w] | b[w]; break;
        case 'XOR': for (let w = 0; w < N; w++) y[w] = a[w] ^ b[w]; break; case 'NAND': for (let w = 0; w < N; w++) y[w] = ~(a[w] & b[w]); break; case 'NOR': for (let w = 0; w < N; w++) y[w] = ~(a[w] | b[w]); break;
        case 'XNOR': for (let w = 0; w < N; w++) y[w] = ~(a[w] ^ b[w]); break; case 'ANDNOT': for (let w = 0; w < N; w++) y[w] = a[w] & ~b[w]; break; case 'ORNOT': for (let w = 0; w < N; w++) y[w] = a[w] | ~b[w]; break;
        default: for (let w = 0; w < N; w++) y[w] = (s[w] & b[w]) | (~s[w] & a[w]);
      }
    }
    if (c < 4) { const d = M.flops.map(([d]) => v[d].slice()); M.flops.forEach(([, q], j) => v[q].set(d[j])); }
  }
}
const out = [...M.ports.p, ...M.ports.valid], ones = x => { x -= x >>> 1 & 0x55555555; x = (x & 0x33333333) + (x >>> 2 & 0x33333333); return (x + (x >>> 4) & 0x0f0f0f0f) * 0x01010101 >>> 24; };
run(-1); const good = out.map(k => v[k].slice()); let wrong = 0;
for (let i = 0; i < 65536; i++) { let p = 0; M.ports.p.forEach((_, j) => { p += (good[j][i >> 5] >>> (i & 31) & 1) * 2 ** j; }); if (p !== (i >> 8) * (i & 255) || !(good[16][i >> 5] >>> (i & 31) & 1)) wrong++; }
const T = [[], []]; for (const to of [0, 1]) for (let i = 0; i < M.gates.length; i++) { run(i, to); let c = 0; for (let w = 0; w < N; w++) { let d = 0; out.forEach((k, j) => { d |= v[k][w] ^ good[j][w]; }); c += ones(d); } T[to].push(c); }
fs.writeFileSync(path.join(root, 'js/data/faults.js'), 'window.FAULTS=' + JSON.stringify(T) + ';\n');
const all = T.flat(), at = q => all.filter(c => c > 0).sort((a, b) => a - b)[Math.floor(q * all.filter(c => c > 0).length)];
console.log('good design wrong on', wrong, 'pairs;', all.length, 'faults; never seen:', all.filter(c => !c).length, 'rarer than 1 in 200:', all.filter(c => c && c < 328).length, 'rarest', Math.min(...all.filter(c => c)), 'middle', at(.5), 'of 65536');
