# Turns the renders of more.py and the measurements of track.py into what the site loads. Run after pack.py.
#   assets/blocks/{project}-in.webp   where the camera lands, and the first view of each project page
#   assets/film/d{l|p}{n}.js          the pictures on the way down
#   assets/shine/*.webp               the same views under one low light, for the glow that follows the pointer
#   assets/film/track.js              how the view moves from each picture to the next, and the outline of the name on the lid
import os, sys, glob, json, base64, io
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
sys.argv = sys.argv[:1]
from pack import grade
D = os.path.dirname(os.path.abspath(__file__)); A = os.environ.get('ASSETS') or os.path.join(os.path.dirname(D), 'assets')
ID = ['nemus', 'reachability', 'zeromac', 'multiplier', 'securebiofuse', 'pso', 'riscv-noc']; STEPS = dict(l=14, p=10)

def webp(src, q, graded=True, size=None):
    im = Image.open(src).convert('RGB'); im = grade(im) if graded else im
    if size: im = im.resize(size, Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
def one(j):
    kind, src, out, q = j
    if kind == 'dive': return out, webp(src, q)
    open(out, 'wb').write(webp(src, q, kind != 'shine', (1440, 810) if kind == 'shine' else None)); return out, None

def thin(p, tol):      # drop points that a straight line already passes through
    if len(p) < 3: return p
    (x0, y0), (x1, y1) = p[0], p[-1]; n = ((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5
    d = [abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / n if n > 1e-9 else ((x - x0) ** 2 + (y - y0) ** 2) ** .5 for x, y in p]; i = max(range(len(p)), key=d.__getitem__)
    return thin(p[:i + 1], tol)[:-1] + thin(p[i:], tol) if d[i] > tol else [p[0], p[-1]]
def track():
    t = json.load(open(D + '/track.json')); e4 = lambda m: [round((v - (j in (0, 4))) * 1e4) for j, v in enumerate(m)]; out = {}
    for k in 'lp':
        out[k] = [v for m in t[k] for v in e4(m)]; out['d' + k] = [[v for m in d for v in e4(m)] for d in t['d' + k]]
        out['n' + k] = []
        for q in t['n' + k]:
            p = list(zip(q[::2], q[1::2])); p = thin(p + p[:1], .00016)[:-1]; out['n' + k].append([round(v * 1e4, 1) for c in p for v in c])
    open(A + '/film/track.js', 'w').write('window.TRACK=' + json.dumps(out, separators=(',', ':')) + ';\n'); print('track KB', os.path.getsize(A + '/film/track.js') // 1024, 'name points', sum(len(q) // 2 for q in out['nl']))

if __name__ == '__main__':
    os.makedirs(A + '/shine', exist_ok=True); J = []; have = lambda p: os.path.exists(p)
    for k, tail in (('l', ''), ('p', '-tall')):
        for i, n in enumerate(ID):
            if have(f'{D}/in_{k}/{i}.png'): J.append(('in', f'{D}/in_{k}/{i}.png', f'{A}/blocks/{n}-in{tail}.webp', 76))
            J += [('dive', p, f'{k}d{i}-{s:02d}', 50) for s in range(1, STEPS[k]) for p in [f'{D}/dive_{k}/{i}_{s:02d}.png'] if have(p)]
    for p in glob.glob(f'{D}/shine_x/*.png'):
        n = os.path.basename(p)[:-4]
        if '.part' not in n: J.append(('shine', p, f'{A}/shine/{ID[int(n[2])] + "-in" if n.startswith("in") else n}.webp', 52))
    with ProcessPoolExecutor(int(os.environ.get('N', '4'))) as e: R = {k: v for k, v in e.map(one, J) if v}
    for k in 'lp':
        for i in range(7):
            f = {n: base64.b64encode(v).decode() for n, v in sorted(R.items()) if n.startswith(f'{k}d{i}-')}
            if f: open(f'{A}/film/d{k}{i}.js', 'w').write('film(' + json.dumps(f, separators=(',', ':')) + ')')
    track(); print(len(J), 'pictures; way down KB', [os.path.getsize(p) // 1024 for p in sorted(glob.glob(A + '/film/d[lp]?.js'))], 'landings KB', [os.path.getsize(p) // 1024 for p in sorted(glob.glob(A + '/blocks/*-in*.webp'))], 'light KB', [os.path.getsize(p) // 1024 for p in sorted(glob.glob(A + '/shine/*.webp'))])
