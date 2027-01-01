// Runs the same gate list and simulator as the page over every pair of numbers at every precision.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', '..'); global.window = global;
for (const f of ['js/data/mul8.js', 'js/gates.js']) new Function(fs.readFileSync(path.join(root, f), 'utf8'))();
const [part, of] = (process.argv[2] || '0/1').split('/').map(Number), g = new Gates(MUL8), keep = [255, 252, 240], want = []; let seen = 0, bad = 0; const act = [0, 0, 0];
g.set({ rst: 1, clk: 0, start: 0, prec: 0, a: 0, b: 0 }); g.clock(); g.set({ rst: 0 });
for (let prec = 0; prec < 3; prec++) { const t0 = g.toggles;
  for (let n = part; n < 65536; n += of) { const m = (n * 40503) & 65535, a = m >> 8, b = m & 255; g.set({ start: 1, prec, a, b }); want.push((a & keep[prec]) * (b & keep[prec])); g.clock(); if (g.get('valid')) { seen++; if (g.get('p') !== want.shift()) bad++; } }
  act[prec] = (g.toggles - t0) / Math.ceil(65536 / of); }
g.set({ start: 0 }); for (let i = 0; i < 3; i++) { g.clock(); if (g.get('valid')) { seen++; if (g.get('p') !== want.shift()) bad++; } }
console.log('checked', seen, 'wrong', bad, 'left', want.length, 'average signal changes per product at 8, 6, 4 bits:', act.map(x => x.toFixed(1)).join(', '));
