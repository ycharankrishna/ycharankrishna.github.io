"""Works out the numbers behind the figures. Everything here is a small simulation made for the website."""
import math, random

def neuron(tau=20., th=1., I=1.35, T=80., step=4.):
    """One leaky integrate-and-fire neuron, exactly and with fixed steps (ms)."""
    gap = -tau * math.log((th - I) / (0 - I)); spikes = [gap * k for k in range(1, int(T / gap) + 1)]
    exact = []
    for i in range(401):
        t = T * i / 400; since = t - max([0] + [s for s in spikes if s <= t]); exact.append((t, I * (1 - math.exp(-since / tau))))
    v, t, coarse, late = 0., 0., [(0., 0.)], []
    while t < T - 1e-9:
        v += step * (I - v) / tau; t += step
        if v >= th: late.append(t); coarse.append((t, v)); v = 0.
        coarse.append((t, v))
    return dict(gap=gap, spikes=spikes, exact=exact, coarse=coarse, late=late)

def reach(seed=4):
    """A magnet current with bounded noise, and the range it could reach over the next few samples."""
    r = random.Random(seed); i, rows, limit, trip = 0., [], 1.12, None
    for k in range(121):
        drive = 1.0 if k < 62 else 1.0 + (k - 62) * .012; cut = trip is not None
        a = .06; n = r.uniform(-.018, .018); lo = hi = i
        for _ in range(8): lo += a * (drive - lo) - .018; hi += a * (drive - hi) + .018
        rows.append((k, i, lo if not cut else i * .55, hi if not cut else i * .9))
        if trip is None and hi > limit: trip = k
        i += (a * (drive - i) + n) if trip is None else -.11 * i
    first = next(k for k, *_ in rows if k == trip)
    return dict(rows=rows, limit=limit, trip=first)

def cordic(angle=37.5, n=12):
    z, rows, x, y = angle, [(0, angle)], 1., 0.
    for i in range(n):
        d = 1 if z >= 0 else -1; x, y = x - d * y * 2 ** -i, y + d * x * 2 ** -i; z -= d * math.degrees(math.atan(2 ** -i)); rows.append((i + 1, abs(z)))
    return rows

def swarm(seed=8, jobs=14, cores=4, birds=16, rounds=40):
    """Particle swarm against plain random search on one small scheduling problem, same number of tries."""
    r = random.Random(seed); cost = [r.randint(3, 20) for _ in range(jobs)]
    def span(p):
        load = [0] * cores
        for j in sorted(range(jobs), key=lambda j: -p[j]): load[load.index(min(load))] += cost[j]
        return max(load)
    def runs(s):
        q = random.Random(s); X = [[q.random() for _ in cost] for _ in range(birds)]; V = [[0.] * jobs for _ in X]; P = [x[:] for x in X]; pv = [span(x) for x in X]; g = min(range(birds), key=lambda i: pv[i]); G, gv = P[g][:], pv[g]; out = [gv]
        for t in range(rounds):
            w = .9 - .5 * t / rounds
            for i in range(birds):
                for j in range(jobs): V[i][j] = w * V[i][j] + 1.6 * q.random() * (P[i][j] - X[i][j]) + 1.6 * q.random() * (G[j] - X[i][j]); X[i][j] = min(1, max(0, X[i][j] + V[i][j]))
                c = span(X[i])
                if c < pv[i]: P[i], pv[i] = X[i][:], c
                if c < gv: G, gv = X[i][:], c
            out.append(gv)
        best = min(span([q.random() for _ in cost]) for _ in range(birds)); rnd = [best]
        for _ in range(rounds): best = min([best] + [span([q.random() for _ in cost]) for _ in range(birds)]); rnd.append(best)
        return out, rnd
    A = [runs(s) for s in range(60)]; mean = lambda k: [sum(a[k][t] for a in A) / len(A) for t in range(rounds + 1)]
    return dict(swarm=mean(0), random=mean(1), floor=math.ceil(sum(cost) / cores), tries=birds * (rounds + 1))

def coverage(bins=256, n=1800, seed=2):
    def one(steer):
        r = random.Random(seed); hit = set(); out = [(0, 0)]
        for t in range(1, n + 1):
            miss = [b for b in range(bins) if b not in hit] if steer and t > 256 else []
            hit.add(r.choice(miss) if miss and r.random() < .5 else r.randrange(bins))
            if t % 12 == 0: out.append((t, 100 * len(hit) / bins))
        return out, len(hit)
    (a, _), (b, _) = one(False), one(True); full = lambda s: next((t for t, v in s if v >= 100), None)
    return dict(random=a, steered=b, full_random=full(a), full_steered=full(b), expected=bins * sum(1 / k for k in range(1, bins + 1)))

if __name__ == '__main__':
    q = neuron(); print('neuron gap ms', round(q['gap'], 2), 'exact', [round(s, 2) for s in q['spikes']], 'stepped', q['late'])
    q = reach(); print('reach trip', q['trip'], 'peak', max(r[1] for r in q['rows']))
    print('cordic', [round(v, 3) for _, v in cordic()])
    q = swarm(); print('swarm', [round(v, 2) for v in q['swarm'][::8]], 'random', [round(v, 2) for v in q['random'][::8]], q['floor'], q['tries'])
    q = coverage(); print('coverage', q['full_random'], q['full_steered'], round(q['expected']), [round(v) for _, v in q['random'][::20]], [round(v) for _, v in q['steered'][::20]])
