"""Draws the diagrams, waveforms and charts as SVG. Each one comes in a wide and a tall version, so words stay readable on phones.
   Parts carry their place in the order (--i), and waves and lines sit behind a window (.run), so js/site.js can draw them as a reader scrolls.
   Without that script every figure is simply complete."""
from html import escape as E
BLUE, WARM, INK, SOFT, LINE, FAINT = '#5f90f2', '#e0796a', '#f3f5f8', '#aab0bc', 'rgb(255 255 255/.3)', 'rgb(255 255 255/.1)'
_n = [0]

def svg(w, h, body, label, cls, attrs=''):
    return f'<svg class="{cls}" viewBox="0 0 {w} {h}" role="img" aria-label="{E(label, quote=True)}" {attrs}>{body}</svg>'

def pair(make, label, cap='', cls=''):
    """make(tall) returns (width, height, body) and, if needed, attributes for the svg"""
    out = ''.join(svg(*q[:3], label, 'tl' if t else 'wd', *q[3:]) for t in (0, 1) for q in [make(t)])
    return f'<figure class="fig {cls}">{out}' + (f'<figcaption>{cap}</figcaption>' if cap else '') + '</figure>'

def text(x, y, s, size=16, fill=SOFT, anchor='start', weight=450):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" font-weight="{weight}">{E(str(s))}</text>'

# ---- block diagrams ----
def blocks(nodes, edges, label, cap='A simplified block diagram of the idea.'):
    """nodes: id -> (title, note, wide (col, row[, span]), tall (col, row[, span]), kind)   edges: (a, b, words, how)"""
    def make(tall):
        cols = 2 if tall else 1 + max(n[2][0] + (n[2][2] if len(n[2]) > 2 else 1) - 1 for n in nodes.values())
        W, gx, gy, bh = (350, 28, 46, 74) if tall else (1160, 58, 62, 88); bw = (W - 4 - gx * (cols - 1)) / cols; at = {}; rows = 0
        for k, n in nodes.items():
            p = n[3 if tall else 2]; c, r, s = (*p, 1)[:3]; at[k] = (2 + c * (bw + gx), 8 + r * (bh + gy), bw * s + gx * (s - 1), bh); rows = max(rows, r + 1)
        H = 16 + rows * bh + (rows - 1) * gy; o = ''
        # a wire is drawn once the block it leaves is there, and its arrival brings up the next block
        turn = {k: 0 for k in nodes if all(e[1] != k for e in edges)} or {next(iter(nodes)): 0}; when = {}; left = list(range(len(edges))); now = 0
        while left:
            j = next((j for j in left if edges[j][0] in turn), None)
            if j is None: turn[edges[left[0]][0]] = now; continue
            now = max(now, turn[edges[j][0]]) + 1; when[j] = now; turn.setdefault(edges[j][1], now); left.remove(j)
        for j, e in enumerate(edges):
            a, b, words, how = (*e, '', '')[:4]; A, B = at[a], at[b]; ax, ay, bx, by = A[0] + A[2] / 2, A[1] + A[3] / 2, B[0] + B[2] / 2, B[1] + B[3] / 2; tx = ty = None
            over = min(A[0] + A[2], B[0] + B[2]) - max(A[0], B[0])
            if abs(ay - by) < 2:                       # same row
                d = 1 if bx > ax else -1; off = {'up': -14, 'down': 14}.get(how, 0); x0, x1 = (A[0] + A[2], B[0]) if d > 0 else (A[0], B[0] + B[2]); pts = [(x0 + 3 * d, ay + off), (x1 - 4 * d, ay + off)]; tx, ty = (x0 + x1) / 2, ay + off - 10
            elif over > 24:                            # one above the other
                d = 1 if by > ay else -1; x = (max(A[0], B[0]) + min(A[0] + A[2], B[0] + B[2])) / 2 + {'left': -22, 'right': 22}.get(how, 0); y0, y1 = (A[1] + A[3], B[1]) if d > 0 else (A[1], B[1] + B[3]); pts = [(x, y0 + 3 * d), (x, y1 - 4 * d)]; tx, ty = x + 12, (y0 + y1) / 2 + 5
            else:                                      # a corner: sideways, then up or down
                d = 1 if by > ay else -1; s = 1 if bx > ax else -1; y1 = B[1] if d > 0 else B[1] + B[3]; x0 = A[0] + A[2] if s > 0 else A[0]; pts = [(x0 + 3 * s, ay), (bx, ay), (bx, y1 - 4 * d)]
            (px, py), (qx, qy) = pts[-2:]; ux, uy = (qx > px) - (qx < px), (qy > py) - (qy < py); ux, uy = (ux, 0) if abs(qx - px) > abs(qy - py) else (0, uy); wing = lambda s: f'{qx - 7.5 * ux - 5 * s * uy:.1f} {qy - 7.5 * uy - 5 * s * ux:.1f}'
            o += f'<g class="e" style="--i:{when[j]}"><path class="w" pathLength="1" d="M' + ' '.join(f'{x:.1f} {y:.1f}' for x, y in pts) + f'" fill="none" stroke="{SOFT}" stroke-width="1.4" stroke-linejoin="round"/><path class="h" d="M{wing(1)}L{qx:.1f} {qy:.1f}L{wing(-1)}" fill="none" stroke="{SOFT}" stroke-width="1.4"/>'
            o += (f'<g class="h">{text(tx, ty, words, 14 if tall else 15, SOFT, "middle" if abs(ay - by) < 2 else "start")}</g>' if words and tx else '') + '</g>'
        for k, (x, y, w, h) in at.items():
            t, note, *_, kind = nodes[k]; hot = kind == 'key'; o += f'<g class="n" style="--i:{turn.get(k, 0)}"><rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h}" rx="13" fill="{"#101a31" if hot else "#0b0e13"}" stroke="{BLUE if hot else LINE}" stroke-width="{1.6 if hot else 1.2}"/>'
            f = 16 if tall else 18; o += text(x + w / 2, y + h / 2 + (-4 if note else 6), t, f, INK, 'middle', 540)
            if note: o += text(x + w / 2, y + h / 2 + (17 if tall else 20), note, 13.5 if tall else 15, SOFT, 'middle')
            o += '</g>'
        return W, H, o, f'style="--n:{now}" data-n="{now}"'
    return pair(make, label, cap, 'plan')

def window(x0, x1, H, body):
    """a part that is uncovered from left to right, with a thin line at the edge"""
    _n[0] += 1; k = f'r{_n[0]}'
    return f'<clipPath id="{k}"><rect x="{x0:.1f}" y="-30" width="{x1 - x0:.1f}" height="{H + 60}"/></clipPath><g class="run" data-x="{x0:.1f} {x1:.1f}" clip-path="url(#{k})">{body}</g><path class="now" d="M0 0V{H}" stroke="{BLUE}" stroke-width="1.5" opacity="0"/>'

# ---- waveforms ----
def waves(rows, end, label, cap='', marks=(), keep=None):
    """rows: (name, 'bit'|'clk'|'bus', [(time, value), ...])"""
    def make(tall):
        W, left, rh = (350, 74, 38) if tall else (1160, 170, 50); X = lambda t: left + t / end * (W - left - 4); o = ''; names = ''; top = 26 if marks else 4; H = top + rh * len(rows) + 4
        for t, words in marks: o += f'<path d="M{X(t):.1f} {top - 4}V{H}" stroke="{FAINT}" stroke-width="1"/>' + text(X(t) + 5, 15, words, 13.5 if tall else 15)
        for i, (name, kind, ev) in enumerate(rows):
            y0 = top + i * rh + rh * .2; h = rh * .6; names += text(0, y0 + h / 2 + 5, name, 14 if tall else 16); hot = kind == 'hot'; col = BLUE if hot else (SOFT if kind == 'clk' else INK)
            if kind == 'clk': ev = [q for c in range(int(end)) for q in ((c, 1), (c + .5, 0))]
            if kind == 'bus':
                for j, (t, v) in enumerate(ev):
                    a, b = X(t), X(ev[j + 1][0] if j + 1 < len(ev) else end); k = min(5, (b - a) / 2)
                    if v is None: o += f'<path d="M{a:.1f} {y0 + h / 2:.1f}H{b:.1f}" stroke="{LINE}" stroke-width="1.4"/>'; continue
                    o += f'<path d="M{a:.1f} {y0 + h / 2:.1f}L{a + k:.1f} {y0:.1f}H{b - k:.1f}L{b:.1f} {y0 + h / 2:.1f}L{b - k:.1f} {y0 + h:.1f}H{a + k:.1f}Z" fill="#0f141d" stroke="{LINE}" stroke-width="1.4"/>' + (text((a + b) / 2, y0 + h / 2 + 5, v, 13 if tall else 15, INK, 'middle') if len(str(v)) * (7 if tall else 8.4) < b - a - 6 else '')
                continue
            y = lambda v: y0 if v else y0 + h; d = f'M{X(ev[0][0]):.1f} {y(ev[0][1]):.1f}'
            for t, v in ev[1:]: d += f'H{X(t):.1f}V{y(v):.1f}'
            o += f'<path d="{d}H{X(end):.1f}" fill="none" stroke="{col}" stroke-width="{1.4 if kind == "clk" else 2}" stroke-linejoin="round"/>'
        return W, H, names + window(left - 3, W, H, o)
    return pair(make, label, cap, 'waves')

# ---- charts: one pair of axes, at most two lines, named where they end ----
def chart(series, xr, yr, xt, yt, xname, yname, label, cap, band=None, lines=(), dots=(), unit=('', ''), fmt=('{:.0f}', '{:.0f}')):
    """series: (name, colour, points, (label x, label y, anchor))"""
    import json
    def make(tall):
        W, H, l, r, t, b = (350, 300, 40, 10, 34, 48) if tall else (1160, 460, 62, 20, 40, 58); fs = 14 if tall else 16; X = lambda v: l + (v - xr[0]) / (xr[1] - xr[0]) * (W - l - r); Y = lambda v: H - b - (v - yr[0]) / (yr[1] - yr[0]) * (H - t - b); o = ''
        for v in yt: o += f'<path d="M{l} {Y(v):.1f}H{W - r}" stroke="{FAINT}"/>' + text(l - 8, Y(v) + 5, f'{v:g}', fs - 1, SOFT, 'end')
        for v in (xt[::2] if tall and len(xt) > 5 else xt): o += text(X(v), H - b + (20 if tall else 24), f'{v:,g}', fs - 1, SOFT, 'middle')
        o += text(0, 14, yname, fs) + text(W - r, H - 6, xname, fs, SOFT, 'end'); axes, o = o, ''
        if band: o += '<path d="M' + 'L'.join(f'{X(x):.1f} {Y(v):.1f}' for x, v in [(p[0], p[2]) for p in band] + [(p[0], p[1]) for p in band[::-1]]) + f'Z" fill="{BLUE}" fill-opacity=".22"/>'
        for v, words, col, *q in lines: o += f'<path d="M{l} {Y(v):.1f}H{W - r}" stroke="{col}" stroke-width="1.6" stroke-dasharray="5 5"/>' + text(q[0] if q and not tall else l + 6, Y(v) - 8, words, fs, INK)
        for name, col, pts, lab in series:
            o += '<path d="M' + 'L'.join(f'{X(x):.1f} {Y(v):.1f}' for x, v in pts) + f'" fill="none" stroke="{col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>'
        for name, col, pts, lab in series:
            if lab: p = lab[1] if tall and isinstance(lab[0], tuple) else (lab[0] if isinstance(lab[0], tuple) else lab); o += f'<circle cx="{X(p[0]) + (-10 if p[2] == "start" else 10):.1f}" cy="{Y(p[1]) - 5:.1f}" r="4" fill="{col}"/>' + text(X(p[0]), Y(p[1]), name, fs, INK, p[2])
        for x, v, words, anchor, dy in dots: o += f'<circle cx="{X(x):.1f}" cy="{Y(v):.1f}" r="5.5" fill="{INK}" stroke="#040506" stroke-width="2"/>' + (text(X(x) + (10 if anchor == 'start' else -10 if anchor == 'end' else 0), Y(v) + dy, words, fs, INK, anchor) if words else '')
        o = axes + window(l - 6, W + 30, H, o) + f'<g class="hair" opacity="0"><path d="M0 {t}V{H - b}" stroke="{SOFT}"/></g>'
        return W, H, o
    data = json.dumps(dict(x=xr, u=unit, w=[62, 1140, 1160], t=[40, 340, 350], s=[[n, [[round(x, 3), round(v, 3)] for x, v in p[::max(1, len(p) // 90)]]] for n, _, p, _ in series]), separators=(',', ':'), ensure_ascii=False)
    out = ''.join(svg(*make(t), label, 'tl' if t else 'wd') for t in (0, 1))
    return f'<figure class="fig chart" data-plot="{E(data, quote=True)}">{out}<output class="tip" aria-hidden="true"></output><figcaption>{cap}</figcaption></figure>'
