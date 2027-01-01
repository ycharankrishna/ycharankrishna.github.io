# Portfolio of Yellapragada Charan Krishna

Live at https://ycharankrishna.github.io. The earlier address, `/Website/`, sends visitors on to it: that is the small script at the top of each page.

Plain HTML, CSS and JavaScript. The site runs as it is, with nothing to install.

| File | What it holds |
| --- | --- |
| `index.html` | The home page, written by hand |
| `projects/`, `articles/`, `articles.html`, `lab.html`, `summary.html`, `sitemap.xml` | Written by `tools/build.py`. Please edit the text in `tools/projects.py`, `tools/articles.py` or `tools/build.py`, not here |
| `404.html` | Shown when an address does not exist |
| `css/style.css`, `css/pages.css` | Shared layout and the home page; all other pages |
| `js/main.js` | Plays the film as the home page scrolls: the opening, the way down into a project, the light under the pointer, and the quiet signals when it rests |
| `js/site.js`, `js/sound.js` | On every page: menu, page changes, headings that arrive line by line, diagrams that draw themselves, the next project at the end of a page, copy buttons, charts, sound |
| `js/skills.js` | The skills panel. Each skill in `index.html` lists the jobs and projects it was used in (`data-in`) |
| `js/demo-*.js`, `js/kit.js`, `js/gates.js`, `js/spikes.js` | The five demos, their drawing helpers, the gate simulator and the spiking network |
| `js/chip3d.js` | The chip to turn, made from `tools/chip3d.src.js` with three.js (MIT licence) |
| `lab/mul8/` | The Verilog multiplier, its testbench, and the script that turns it into gates |
| `assets/film/` | The film's pictures in packs, `l` for wide and `p` for upright screens; `d*` packs hold the way down into each project, `paths.js` the wires for the signals, `track.js` how the view moves between two pictures |
| `assets/shine/` | The same views in one low light, for the glow under the pointer |
| `assets/Charan-Krishna-Resume.pdf` | The résumé behind the download buttons; replace the file to update it |
| `film/` | The 3D scene the pictures were rendered from (Python with `bpy` 5.2 and Pillow) |

## Changing something

After editing text in `tools/`, run `python3 tools/build.py`. To use another multiplier in the demo, replace `lab/mul8/mul8.v` (same ports) and run `python3 lab/mul8/build.py`; `node lab/mul8/check.js 0/1` then compares every product with the right answer, and `node lab/mul8/faults.js` measures every possible fault for "Catch the bug".

Each part of the home page that has `data-f="112"` rests on that picture of the film while it is read. To render the film again, run these in `film/`, then pack it: `python film.py held l 0 1`, `python film.py motion l 0 1`, the same two with `p`, then `python pack.py`. For the way into the projects and the pointer light, run `python more.py` with `in l`, `in p`, `shine x`, `dive l` and `dive p` (each followed by `0 1`), then `python track.py` and `python pack_more.py`. Together it takes about three hours on four cores.

Preview locally with `python3 -m http.server`, then open http://localhost:8000.

## Search engines

The site is live and search engines may list it. To hide it while testing something, set `LIVE = False` in `tools/build.py`, run it, and add `<meta name="robots" content="noindex">` to the head of `index.html`. If the site moves, change `BASE` in `tools/build.py` and the same address in `index.html`.

To publish on GitHub Pages: repository Settings, Pages, Deploy from a branch, choose the branch and `/ (root)`. Every push to that branch then updates the site within a few minutes.
