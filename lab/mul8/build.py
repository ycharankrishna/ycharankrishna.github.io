#!/usr/bin/env python3
"""Turns mul8.v into the gate list that the web page simulates.

    pip install yowasp-yosys && python3 build.py        (Icarus Verilog runs the testbench: iverilog, vvp)

To show another design, keep the same ports (clk, rst, start, prec, a, b, valid, p), replace mul8.v and run this again.
"""
import json, os, subprocess, sys, tempfile
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, '..', '..', 'js', 'data', 'mul8.js')
src = open(os.path.join(here, 'mul8.v')).read(); KINDS = ['NOT', 'AND', 'OR', 'XOR', 'NAND', 'NOR', 'XNOR', 'ANDNOT', 'ORNOT', 'MUX']
with tempfile.TemporaryDirectory() as t:
    open(t + '/mul8.v', 'w').write(src)
    subprocess.run([os.environ.get('YOSYS', 'yowasp-yosys'), '-q', '-p', 'read_verilog mul8.v; synth -flatten -top mul8; dfflegalize -cell $_DFF_P_ x -cell $_SDFF_PP0_ x; '
                    'abc -g AND,OR,XOR,MUX,NAND,NOR,XNOR,ANDNOT,ORNOT; opt_clean -purge; write_json m.json'], cwd=t, check=True)
    m = json.load(open(t + '/m.json'))['modules']['mul8']
ids = {'0': 0, '1': 1}; net = lambda b: ids.setdefault(b, len(ids))
ports = {k: [net(b) for b in v['bits']] for k, v in m['ports'].items()}
gates, flops = [], []
for c in m['cells'].values():
    k, q = c['type'].strip('$_'), {a: net(b[0]) for a, b in c['connections'].items()}
    if k == 'SDFF_PP0': flops.append([q['D'], q['Q'], q['R']])
    elif k == 'DFF_P': flops.append([q['D'], q['Q'], 0])
    else: gates.append([KINDS.index(k), q['Y'], q['A'], q.get('B', 0), q.get('S', 0)])
probe = {k: [net(b) for b in m['netnames'][k]['bits']] for k in ('x', 'y', 's', 'c') if k in m['netnames']}      # registers shown in the waveform
by = {g[1]: g for g in gates}      # logic depth, for drawing
def depth(n, seen=()):
    if n not in by: return 0
    if n not in done: done[n] = 1 + max(depth(i) for i in by[n][2:])
    return done[n]
done = {}; gates = [g + [depth(g[1])] for g in gates]; gates.sort(key=lambda g: g[5])
data = dict(kinds=KINDS, nets=len(ids), ports=ports, probe=probe, gates=gates, flops=flops, src=src)
os.makedirs(os.path.dirname(out), exist_ok=True); open(out, 'w').write('window.MUL8=' + json.dumps(data, separators=(',', ':')) + ';\n')
print(len(gates), 'gates', len(flops), 'flip-flops', 'deepest path', gates[-1][5], 'gates;', os.path.getsize(out) // 1024, 'KB')
