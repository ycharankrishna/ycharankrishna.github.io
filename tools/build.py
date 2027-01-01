#!/usr/bin/env python3
"""Writes the project pages, the articles, lab.html, summary.html and sitemap.xml.   Run: python3 tools/build.py
   The home page (index.html) is written by hand. BASE is the address of the live site.
   LIVE = True lets search engines list the site. To hide it again, set it to False here and add the same robots line to index.html."""
import os, re, json, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from html import escape as E
from projects import PROJECTS
from articles import ARTICLES
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); BASE = 'https://ycharankrishna.github.io/'; LIVE = True
MAIL = 'yellapragadacharankrishna1234@gmail.com'; MOVE = '''<script>if (location.host === 'ycharankrishna.github.io' && /^\\/website(\\/|$)/i.test(location.pathname)) location.replace(location.href.replace(/\\/website\\/?/i, '/'));</script>'''     # the old address sends visitors on to this one
ME = {'@type': 'Person', 'name': 'Yellapragada Charan Krishna', 'url': BASE}
JS = {'multiplier': ['data/mul8', 'gates', 'demo-multiplier'], 'bug': ['data/mul8', 'gates', 'data/faults', 'demo-bug'], 'noc': ['demo-noc'], 'digits': ['data/digits', 'spikes', 'demo-digits'], 'buses': ['demo-buses']}

def page(path, title, desc, body, image='assets/social.jpg', ld=None, cls='', demos=(), here='', head='', after=''):
    up = '../' * path.count('/'); url = BASE + path; nav = [('index.html#experience', 'Experience'), ('index.html#projects', 'Projects'), ('lab.html', 'Try it'), ('articles.html', 'Articles'), ('index.html#publications', 'Publications'), ('index.html#skills', 'Skills')]
    links = ''.join(f'<a href="{up}{h}"{" aria-current=page" if t == here else ""}>{t}</a>' for h, t in nav); scripts = list(dict.fromkeys(['sound', 'site'] + (['kit'] if demos else []) + [f for d in demos for f in JS[d]]))
    html = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
{MOVE}
<title>{E(title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
{"" if LIVE else '<meta name="robots" content="noindex">'}
<meta name="description" content="{E(desc, quote=True)}">
<meta name="theme-color" content="#050506">
<link rel="canonical" href="{url}">
<meta property="og:type" content="{'article' if cls == 'post' else 'website'}">
<meta property="og:title" content="{E(title, quote=True)}">
<meta property="og:description" content="{E(desc, quote=True)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{BASE}{image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{up}assets/icon.svg" type="image/svg+xml">
<link rel="preload" href="{up}assets/fonts/mona-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>@view-transition {{ navigation: auto; }}</style>
<script>{{ const h = document.documentElement, same = () => {{ let s = ''; try {{ s = sessionStorage.same || ''; sessionStorage.removeItem('same'); }} catch {{}} const [x, y, on] = s.split(','); h.classList.toggle('same', !!s); h.classList.toggle('onward', !!on); if (s) {{ h.style.setProperty('--px', x); h.style.setProperty('--py', y); }} }}; let first = true; same(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) h.classList.add('rise');
addEventListener('pagereveal', e => {{ const v = e.viewTransition; if (v) for (const p of [v.ready, v.finished, v.updateCallbackDone]) p.catch(() => {{}}); if (!first) same(); first = false; }}); }}</script>
{head}<link rel="stylesheet" href="{up}css/style.css">
<link rel="stylesheet" href="{up}css/pages.css">
{f'<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False)}</script>' if ld else ''}
</head>
<body class="inner {cls}">
<a class="skip" href="#main">Skip to content</a>
<header id="bar" class="on">
  <a class="me" href="{up}index.html">Yellapragada Charan Krishna</a>
  <nav id="menu" aria-label="Main">{links}<button id="sound" type="button" aria-pressed="false">Sound off</button><a class="btn" href="{up}index.html#contact">Say hello</a></nav>
  <button id="burger" type="button" aria-expanded="false" aria-controls="menu">Menu</button>
</header>
{body}
<footer><span>© 2026 Yellapragada Charan Krishna. Thank you for visiting.</span><a href="{up}index.html">Back to the home page</a></footer>
{after}
<div id="toast" role="status" aria-live="polite"></div>
{''.join(f'<script src="{up}js/{s}.js"></script>' for s in scripts)}
</body>
</html>
'''
    out = os.path.join(ROOT, path); os.makedirs(os.path.dirname(out) or '.', exist_ok=True); open(out, 'w').write(re.sub(r'\n\n+', '\n', html)); return path

made = []
crumbs = lambda path, name, kind, kp: {'@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': BASE}, {'@type': 'ListItem', 'position': 2, 'name': kind, 'item': BASE + kp}, {'@type': 'ListItem', 'position': 3, 'name': name, 'item': BASE + path}]}
demo = lambda d: f'<div data-demo="{d}" id="demo"><noscript>This demo needs JavaScript.</noscript></div>'

# The end of a project page is the beginning of the next one: the same picture and the same words in the same place.
onward = lambda n, k: f'''<nav class="ahead" aria-label="Next project"><a href="{n["id"]}.html">
<span class="view" aria-hidden="true"><picture><source media="(max-aspect-ratio: 4/5)" srcset="../assets/blocks/{n["id"]}-in-tall.webp"><img src="../assets/blocks/{n["id"]}-in.webp" alt="" loading="lazy" decoding="async"></picture></span>
<span class="say"><small>{"Next project" if k > 1 else "Back to the first project"}, {k} of 7</small><b>{E(n["title"])}</b><span class="meta" aria-hidden="true">{n["meta"]}</span><span class="who" aria-hidden="true">{re.sub("<[^>]+>", "", n["stand"])}</span><span class="push" aria-hidden="true"><i></i><span>Open the project</span></span></span></a></nav>'''

for i, p in enumerate(PROJECTS):
    n = PROJECTS[(i + 1) % len(PROJECTS)]; path = f'projects/{p["id"]}.html'; part = []
    if p['look']: part.append(f'<section class="wide"><h2>{p["look"][0]}</h2><p class="intro">{p["look"][1]}</p>{p["look"][2]}</section>')
    if p['demo']: part.append(f'<section class="wide"><h2>{p["demo"][1]}</h2><p class="intro">{p["demo"][2]}</p>{demo(p["demo"][0])}</section>')
    made.append(page(path, p['title'] + ' | Charan Krishna', p['stand'], f'''<div class="scene" aria-hidden="true"><picture><source media="(max-aspect-ratio: 4/5)" srcset="../assets/blocks/{p["id"]}-in-tall.webp"><img src="../assets/blocks/{p["id"]}-in.webp" alt="" fetchpriority="high" decoding="sync"></picture></div>
<main id="main">
<section class="open"><div class="say">
  <h1>{E(p["title"])}</h1>
  <p class="meta">{p["meta"]}</p>
  <p class="who">{p["stand"]}</p>
  <p class="back"><a href="../index.html#{p["id"]}">Back to the chip</a>{f'<a href="{p["link"][0]}">{p["link"][1]}</a>' if p.get("link") else ''}</p>
</div></section>
<div class="sheet">
<section class="two"><h2>The problem</h2><div><p class="lead">{p["problem"][0]}</p><p>{p["problem"][1]}</p></div></section>
<section class="wide"><h2>How it fits together</h2>{p["plan"]}</section>
{''.join(part)}
<section class="two"><h2>Results</h2><dl class="facts">{''.join(f'<div><dt>{b}</dt><dd>{a}</dd></div>' for a, b in p["results"])}</dl></section>
<section class="two"><h2>What I learned</h2><ul class="notes">{''.join(f'<li><h3>{a}</h3><p>{b}</p></li>' for a, b in p["learned"])}</ul></section>
</div>
</main>''', f'assets/blocks/{p["id"]}.jpg', {'@context': 'https://schema.org', '@graph': [{'@type': 'CreativeWork', 'name': p['title'], 'description': p['stand'], 'url': BASE + path, 'author': ME}, crumbs(path, p['name'], 'Projects', '#projects')]}, 'project', [p['demo'][0]] if p['demo'] else (), 'Projects', f'<link rel="preload" as="image" href="../assets/blocks/{p["id"]}-in.webp" media="(min-aspect-ratio: 4/5)">\n', onward(n, (i + 1) % 7 + 1)))

words = lambda a: len(re.sub('<svg.*?</svg>|<pre.*?</pre>|<[^>]+>', ' ', ' '.join(a['body']), flags=re.S).split())
day = lambda d: f"{int(d[8:])} {['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][int(d[5:7]) - 1]} {d[:4]}"
for i, a in enumerate(ARTICLES):
    n = ARTICLES[(i + 1) % len(ARTICLES)]; path = f'articles/{a["id"]}.html'; mins = max(2, round(words(a) / 200)); a['mins'] = mins; used = re.findall('data-demo="(\\w+)"', ' '.join(a['body']))
    made.append(page(path, a['title'] + ' | Charan Krishna', a['stand'], f'''<main id="main"><article class="essay">
<div class="top"><h1>{a["title"]}</h1><p class="who">{a["stand"]}</p><p class="meta"><time datetime="{a["date"]}">{day(a["date"])}</time>, {mins} minute read</p></div>
<img class="cover" src="../assets/articles/{a["pic"]}.webp" alt="{a["alt"]}" width="1600" height="900" fetchpriority="high">
<div class="prose">{''.join(a["body"])}
<p class="end">Thank you for reading. If something is unclear, or if you see a mistake, please <a href="mailto:{MAIL}">write to me</a>.</p></div>
</article>
<nav class="next" aria-label="Next article"><a href="{n["id"]}.html"><img src="../assets/articles/{n["pic"]}-small.webp" alt="" loading="lazy" width="800" height="450"><span><small>Next article</small><b>{n["title"]}</b></span></a></nav></main>''', f'assets/articles/{a["pic"]}.jpg', {'@context': 'https://schema.org', '@graph': [{'@type': 'BlogPosting', 'headline': a['title'], 'description': a['stand'], 'image': f'{BASE}assets/articles/{a["pic"]}.jpg', 'datePublished': a['date'], 'author': ME, 'mainEntityOfPage': BASE + path, 'wordCount': words(a)}, crumbs(path, a['title'], 'Articles', 'articles.html')]}, 'post', used, 'Articles'))

card = lambda a, up='', big=False: f'<a class="card" href="{up}articles/{a["id"]}.html"><img src="{up}assets/articles/{a["pic"]}{"" if big else "-small"}.webp" alt="" loading="{"eager" if big else "lazy"}" width="1600" height="900"><h3>{a["title"]}</h3><p>{a["stand"]}</p></a>'
made.append(page('articles.html', 'Articles | Charan Krishna', 'Short, clear articles about digital hardware: serial protocols, multipliers, spiking neurons, networks-on-chip and verification.', f'''<main id="main"><div class="top"><h1>Articles</h1><p class="who">Short notes on digital hardware, written as simply as I can. Most have something to try.</p></div><div class="cards">{''.join(card(a, '', i == 0) for i, a in enumerate(ARTICLES))}</div></main>''', 'assets/articles/noc.jpg', {'@context': 'https://schema.org', '@type': 'Blog', 'name': 'Articles by Charan Krishna', 'url': BASE + 'articles.html', 'author': ME}, 'list', (), 'Articles'))

LAB = [('multiplier', 'Run Verilog in your browser', 'Type two numbers. A small multiplier, written in Verilog and turned into real gates, works out the answer while you watch.', 'articles/multiplier.html', 'How it multiplies'), ('bug', 'Catch the bug', 'Break any gate of that same multiplier. Random tests then look for the fault, while a map shows which numbers they have tried.', 'articles/coverage.html', 'What coverage can tell you'), ('buses', 'Send a letter from chip to chip', 'Pick a letter and a protocol, and follow every bit along the wire.', 'articles/buses.html', 'How the three protocols differ'),
 ('noc', 'Block a path', 'Packets cross a network of routers. Close a few paths and see them find another way.', 'articles/noc.html', 'How routers choose'), ('digits', 'Draw a digit', 'A spiking neural network reads your handwriting. Each flash is one neuron firing.', 'articles/events.html', 'Why it needs no time steps')]
made.append(page('lab.html', 'Try it | Charan Krishna', 'Five small hardware demos in the browser: a Verilog multiplier, a hunt for a hidden fault, UART, SPI and I2C, a network-on-chip, and a spiking neural network.', f'''<main id="main"><div class="top"><h1>Please, try it yourself.</h1><p class="who">Five small demos, made for this website. Everything runs in your browser, and nothing you type or draw is sent anywhere.</p></div>
{''.join(f'<section class="wide" id="{d}"><h2>{t}</h2><p class="intro">{s} <a href="{h}">{w}</a></p><div data-demo="{d}" id="demo-{d}"><noscript>This demo needs JavaScript.</noscript></div></section>' for d, t, s, h, w in LAB)}</main>''', 'assets/articles/multiplier.jpg', None, 'lab', [d for d, *_ in LAB], 'Try it'))

made.append(page('summary.html', 'Charan Krishna in one minute', 'A one-minute summary: VLSI and FPGA engineer in Chennai, with experience in RTL design, UVM verification and ATE test development.', f'''<main id="main" class="minute"><div class="top"><h1>Charan Krishna, in one minute.</h1><p class="who">VLSI and FPGA engineer in Chennai, India. I work on designing, verifying and testing digital hardware.</p>
<div class="acts"><a class="btn" href="mailto:{MAIL}">Write to me</a><a class="btn line" href="assets/Charan-Krishna-Resume.pdf" download>Download résumé</a><button class="btn line" type="button" data-print>Print this page</button></div></div>
<section class="two"><h2>Experience</h2><ul class="lines"><li><b>R&amp;D Hardware Engineer, QMax Test</b><span>May 2026 to present</span><p>ATE test solutions and FPGA modules for test instruments.</p></li><li><b>Jr. VLSI Engineer, PRS Semicon</b><span>April 2025 to April 2026</span><p>UVM verification of APB and AHB blocks. SPI, UART and I2C controllers.</p></li><li><b>VLSI Research Intern, NIT Tiruchirappalli</b><span>Dec 2023 to June 2024</span><p>A Network-on-Chip in Verilog, with 20% better communication efficiency.</p></li></ul></section>
<section class="two"><h2>Work with</h2><ul class="tags">{''.join(f'<li>{t}</li>' for t in ('Verilog', 'SystemVerilog', 'VHDL', 'UVM', 'Vivado', 'Vitis HLS', 'QuestaSim', 'AHB, APB', 'SPI, UART, I2C', 'Python', 'C', 'TCL'))}</ul></section>
<section class="two"><h2>Three things to see</h2><ul class="lines"><li><a href="projects/zeromac.html">A neural engine with no multipliers</a><p>Sixteen spiking neurons on an FPGA, with 3.85 ns latency at 0.044 W.</p></li><li><a href="projects/riscv-noc.html">Adaptive routing for a RISC-V network-on-chip</a><p>Published at IEEE CONECCT 2024.</p></li><li><a href="lab.html#multiplier">Verilog running in your browser</a><p>Type two numbers and watch 464 gates work.</p></li></ul></section>
<section class="two"><h2>Research and study</h2><ul class="lines"><li><a href="index.html#publications">Six co-authored papers</a><p>In IEEE Transactions on Consumer Electronics, Information Fusion, and two conferences.</p></li><li><b>B.Tech, Electronics and Communication Engineering</b><span>2020 to 2024</span><p>Amrita Vishwa Vidyapeetham.</p></li></ul></section></main>''', 'assets/social.jpg', {'@context': 'https://schema.org', '@type': 'ProfilePage', 'mainEntity': ME}, 'brief'))
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'<url><loc>{BASE}{p}</loc></url>\n' for p in [''] + made) + '</urlset>\n')
print(len(made), 'pages', [(a['id'], words(a), a['mins']) for a in ARTICLES], 'summary words', len(re.sub('<[^>]+>', ' ', re.search('<main.*</main>', open(os.path.join(ROOT, 'summary.html')).read(), re.S)[0]).split()))
