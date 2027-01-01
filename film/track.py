# How the picture moves from each film frame to the next, so the page can fill the time between two pictures.
# Also: the outline of the name on the lid, as the first picture shows it.
import sys; sys.argv = sys.argv[:1]
from more import *
from film import T
import json, numpy as np
from mathutils.geometry import intersect_line_plane
def cam_maps():
    bpy.context.view_layer.update(); w, h = S.render.resolution_x, S.render.resolution_y
    P = np.array(CO.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(), x=w, y=h)) @ np.array(CO.matrix_world.inverted())
    return P, np.linalg.inv(P)
def see(P, X):
    q = np.c_[X, np.ones(len(X))] @ P.T; return np.c_[(q[:, 0] / q[:, 3] + 1) / 2, (1 - q[:, 1] / q[:, 3]) / 2], q[:, 3]
def ground(Pi, uv, z):       # where picture points meet a level plane
    n = np.c_[uv[:, 0] * 2 - 1, 1 - uv[:, 1] * 2]; a = np.c_[n, -np.ones(len(n)), np.ones(len(n))] @ Pi.T; b = np.c_[n, np.ones(len(n)) * .99, np.ones(len(n))] @ Pi.T
    a = a[:, :3] / a[:, 3:]; b = b[:, :3] / b[:, 3:]; t = (z - a[:, 2]) / (b[:, 2] - a[:, 2]); return a + (b - a) * t[:, None], t
def fit(p, q):
    M, *_ = np.linalg.lstsq(np.c_[p, np.ones(len(p))], q, rcond=None); return [round(float(v), 5) for v in M.T.ravel()]
U = np.array([(x, y) for x in np.linspace(.3, 1, 8) for y in np.linspace(.08, .95, 8)]); UP = np.array([(x, y) for x in np.linspace(.03, .97, 8) for y in np.linspace(.03, .62, 8)])
LIDP = np.array([(x, y, .375, 1) for x in np.linspace(-1.7, 1.7, 7) for y in np.linspace(-1.7, 1.7, 7)])
out = {}
for kind, (w, h) in (('l', (1280, 720)), ('p', (600, 1000))):
    S.render.resolution_x, S.render.resolution_y = w, h; por = kind == 'p'; uv = UP if por else U
    res = []
    for k in range(len(T) - 1):
        pose(T[k], por); P0, I0 = cam_maps(); M0 = np.array(CH.matrix_world); pose(T[k + 1], por); P1, _ = cam_maps(); M1 = np.array(CH.matrix_world)
        if T[k] < 40: p, _ = see(P0, (LIDP @ M0.T)[:, :3]); q, _ = see(P1, (LIDP @ M1.T)[:, :3])
        else:
            X, t = ground(I0, uv, .33); ok = (t > 0) & (np.abs(X[:, 0]) < 9) & (np.abs(X[:, 1]) < 9); X = X[ok]; p, q = uv[ok], see(P1, X)[0]
        res.append(fit(p, q))
    out[kind] = res; D_ = []
    for i in range(7):
        n = STEPS[kind]; r = []
        for k in range(n):
            dive(i, k / n, por); P0, I0 = cam_maps(); dive(i, (k + 1) / n, por); P1, _ = cam_maps(); X, t = ground(I0, uv, .345); ok = (t > 0) & (np.abs(X[:, 0]) < 3) & (np.abs(X[:, 1]) < 3); r.append(fit(uv[ok], see(P1, X[ok])[0]))
        D_.append(r)
    out['d' + kind] = D_
    pose(0, por); P0, _ = cam_maps(); o = [o for o in C.objects if o.type == 'FONT' and o.data.body == 'CHARAN KRISHNA'][0]; me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); W_ = np.array(o.matrix_world)
    V = np.array([v.co for v in me.vertices]); top = V[:, 2].max() - 1e-5; faces = [f for f in me.polygons if all(V[v, 2] > top for v in f.vertices)]; cnt = {}
    for f in faces:
        vs = list(f.vertices)
        for a, b in zip(vs, vs[1:] + vs[:1]): cnt[(a, b)] = 1
    edge = {a: b for a, b in cnt if (b, a) not in cnt}; loops = []
    while edge:
        a, b = edge.popitem(); L = [a]
        while b != L[0]: L.append(b); b = edge.pop(b)
        loops.append(L)
    X = (np.c_[V, np.ones(len(V))] @ W_.T)[:, :3]; q, _ = see(P0, X); out['n' + kind] = [[round(float(c), 5) for v in L for c in q[v]] for L in sorted(loops, key=lambda L: V[L, 0].min())]
    print(kind, len(res), 'loops', len(loops), sum(len(L) for L in loops), 'largest step', max(abs(r[2] + (r[0] - 1) * .5 + r[1] * .5) for r in res), max(abs(r[5] + r[3] * .5 + (r[4] - 1) * .5) for r in res))
json.dump(out, open(D + '/track.json', 'w'), separators=(',', ':')); print('KB', os.path.getsize(D + '/track.json') // 1024)
