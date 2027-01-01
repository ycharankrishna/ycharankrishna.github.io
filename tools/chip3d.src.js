/* The chip a visitor can turn. Shapes come from film/scene.py (js/data/chip.js). Bundled with:
     npx esbuild tools/chip3d.src.js --bundle --minify --format=iife --outfile=js/chip3d.js   (needs: npm i three) */
import { WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, Mesh, InstancedMesh, InstancedBufferAttribute, BoxGeometry, PlaneGeometry, BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, MeshBasicMaterial, Group, Object3D, Color, CanvasTexture, SRGBColorSpace, AgXToneMapping, Raycaster, Vector2, Quaternion, Vector3, BackSide, RepeatWrapping, DoubleSide } from 'three';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, smooth = t => t * t * (3 - 2 * t);

/* Built in short steps, with rest() between them, so that the page never stops while the chip is being made */
window.Chip3D = async function (root, rest = async () => {}) {
  const cv = root.querySelector('canvas'), lift = root.querySelector('[data-do=lift]'), links = [...root.querySelectorAll('[data-block]')];
  let gl; try { gl = new WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { root.classList.add('flat'); return null; }
  gl.toneMapping = AgXToneMapping; gl.toneMappingExposure = 1.5; gl.setClearColor(0, 0);
  const scene = new Scene(), cam = new PerspectiveCamera(24, 1, .1, 100); cam.position.set(0, 0, 14.6);

  await rest();
  /* a small photo studio: soft panels around a black room */
  const room = new Scene(); room.add(new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: 0x050608, side: BackSide })));
  const panel = (x, y, z, w, h, k, c = 0xdfe9ff) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  for (let i = 0; i < 9; i++) panel(-9 + i * 2.2, 12.5 - Math.abs(i - 5) * .35, -8 + i * .5, 2.3, 3.2 + i * .25, .35 + 9 * Math.exp(-((i - 5.6) ** 2) / 3.2));     /* a key light that fades to one side */
  panel(-14, 4, 3, 1.6, 12, 7, 0x9fbaff); panel(14, 2, 5, 1.2, 10, 6, 0xc9c2ff); panel(3, 7, 14, 10, .7, 5); panel(0, -13, 5, 14, 2.4, 4.5, 0x9db4ff); panel(-7, -9, 10, 5, 1.2, 4, 0xbfd0ff); panel(2, 1, 17, 16, 12, .22, 0xa9bbe6);
  const pm = new PMREMGenerator(gl); scene.environment = pm.fromScene(room, .015).texture; pm.dispose(); await rest();

  const chip = new Group(), body = new Group(); body.rotation.x = -Math.PI / 2; chip.add(body); scene.add(chip);
  const MAT = { sub: [.010, .017, .030, 0, .52], pin: [.36, .40, .50, 1, .3], graph: [.09, .095, .11, .9, .38], silicon: [.03, .035, .05, .9, .2] }, U = [], pickable = [], spot = [];
  const raw = Uint8Array.from(atob(CHIP.data), c => c.charCodeAt(0)), dv = new DataView(raw.buffer), cube = new BoxGeometry(1, 1, 1), o = new Object3D(), col = new Color(); let off = 0;
  for (const [name, mat, n] of CHIP.groups) {
    const b = /^blk(\d)/.exec(mat), k = b ? null : MAT[mat], m = new MeshStandardMaterial(b ? { metalness: .9, roughness: .3, envMapIntensity: 1.7 } : { color: new Color(k[0], k[1], k[2]), metalness: k[3], roughness: k[4] }), I = new InstancedMesh(b ? cube.clone() : cube, m, n), glow = new Float32Array(n);
    for (let i = 0; i < n; i++, off += 16) {
      const s = j => dv.getInt16(off + j * 2, true) / 7000; o.position.set(s(0), s(1), s(2) / 4); o.scale.set(Math.max(s(3), .001), Math.max(s(4), .001), Math.max(s(5) / 4, .001)); o.updateMatrix(); I.setMatrixAt(i, o.matrix);
      if (b) { I.setColorAt(i, col.setRGB(raw[off + 12] / 255, raw[off + 13] / 255, raw[off + 14] / 255, SRGBColorSpace)); glow[i] = raw[off + 15] / 100; }
    }
    if (b) {
      const u = { value: .1 }; U.push(u); I.geometry.setAttribute('aGlow', new InstancedBufferAttribute(glow, 1)); I.userData.block = +b[1]; pickable.push(I);
      m.onBeforeCompile = s => { s.uniforms.uGlow = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow; uniform float uGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(.36, .56, 1.) * vGlow * uGlow * 3.4 + diffuseColor.rgb * uGlow * .9;'); };
    }
    I.computeBoundingSphere(); if (b) spot[+b[1]] = I.boundingSphere.center.clone(); body.add(I);
  }

  await rest();
  /* the lid: the same stepped profile as in the film */
  const lid = new Group(); body.add(lid);
  const L = [[1.93, .112], [1.93, .215], [1.90, .235], [1.74, .235], [1.715, .345], [1.70, .363], [1.68, .373], [1.655, .375]], cor = .14, ring = ([h, z]) => [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].flatMap(([sx, sy, a]) => [...Array(6)].map((_, t) => { const q = (a + t * 18) * Math.PI / 180; return [sx * (h - cor) + cor * Math.cos(q), sy * (h - cor) + cor * Math.sin(q), z]; }));
  const R = L.map(ring), pos = []; for (let k = 0; k < R.length - 1; k++) for (let i = 0; i < 24; i++) { const j = (i + 1) % 24, [a, b, c, d] = [R[k][i], R[k][j], R[k + 1][j], R[k + 1][i]]; pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const top = R[R.length - 1], low = R[0]; for (let i = 1; i < 23; i++) { pos.push(...top[0], ...top[i], ...top[i + 1]); pos.push(...low[0], ...low[i + 1], ...low[i]); }
  const lg = new BufferGeometry(); lg.setAttribute('position', new Float32BufferAttribute(pos, 3)); lg.setAttribute('uv', new Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [pos[i] * 1.6, pos[i + 1] * 1.6]), 2)); lg.computeVertexNormals();
  const grain = document.createElement('canvas'); grain.width = grain.height = 256; { const g = grain.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const v = 110 + Math.random() * 60; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); }
  const gt = new CanvasTexture(grain); gt.wrapS = gt.wrapT = RepeatWrapping;
  const metal = new MeshStandardMaterial({ color: new Color(.062, .068, .084), metalness: 1, roughness: .27, bumpMap: gt, bumpScale: .28 }); lid.add(new Mesh(lg, metal));
  const ink = document.createElement('canvas'); ink.width = ink.height = 2048; const it = new CanvasTexture(ink); it.colorSpace = SRGBColorSpace; it.anisotropy = gl.capabilities.getMaxAnisotropy();
  const print = () => {
    const g = ink.getContext('2d'), P = v => 1024 + v / 1.655 * 1024, line = (s, size, x, y, al, sp) => { const px = size / 1.655 * 1024; g.font = `600 expanded ${px}px "Mona Sans", Arial, sans-serif`; if ('fontStretch' in g) g.fontStretch = 'expanded'; if ('letterSpacing' in g) g.letterSpacing = sp * px + 'px'; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, P(x), P(-y)); };
    g.clearRect(0, 0, 2048, 2048); g.fillStyle = '#e9efff'; line('CHARAN KRISHNA', .315, 0, .18, 'center', .015); line('VLSI AND FPGA ENGINEER', .122, 0, -.20, 'center', .06); line('ANDHRA PRADESH, INDIA', .088, -1.42, -1.36, 'left', .05); line('YCK 2026', .088, 1.42, -1.36, 'right', .05);
    g.beginPath(); g.moveTo(P(-1.45), P(-1.45)); g.lineTo(P(-1.45), P(-1.27)); g.lineTo(P(-1.27), P(-1.45)); g.fill(); it.needsUpdate = true; wake();
  };
  const label = new Mesh(new PlaneGeometry(3.31, 3.31), new MeshStandardMaterial({ map: it, transparent: true, metalness: .1, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2, emissive: 0xffffff, emissiveMap: it, emissiveIntensity: .16 })); label.position.z = .378; lid.add(label); lid.traverse(m => { if (m.material) m.material.transparent = true; }); await rest();

  /* turning: a push gives it spin, and it slows down gently */
  const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), home = new Quaternion().setFromAxisAngle(X, .72).multiply(new Quaternion().setFromAxisAngle(Y, -.46)), q = new Quaternion(); chip.quaternion.copy(home);
  let vx = 0, vy = 0, drag = null, open = 0, want = 0, hot = -1, seen = false, raf = 0, was = 0, touched = calm, back = 0, W = 0, H = 0; const g7 = new Float32Array(7);
  const turn = (dx, dy) => { chip.quaternion.premultiply(q.setFromAxisAngle(Y, dx)).premultiply(q.setFromAxisAngle(X, dy)); };
  /* opening a project from here: the lid comes off and the camera goes down to its block */
  let trip = null; const facing = new Quaternion().setFromAxisAngle(X, .98).multiply(new Quaternion().setFromAxisAngle(Y, -.16));
  function into(i, href) { if (trip) return; trip = { t: 0, href, q0: chip.quaternion.clone(), to: spot[i].clone().applyQuaternion(body.quaternion).applyQuaternion(facing), z: cam.position.z }; hot = i; want = 1; vx = vy = 0; back = 0; touched = true; root.classList.add('into'); wake(); }
  addEventListener('pageshow', e => { if (e.persisted && trip) { trip = null; root.classList.remove('into'); hot = -1; cam.position.set(0, 0, cam.position.z); back = 1.4; fit(); } });
  let fine = Math.min(devicePixelRatio || 1, 2), slow = 0;
  function wake() { raf = raf || requestAnimationFrame(tick); }
  function tick(now) {
    raf = 0; const dt = Math.min(.05, (now - was) / 1000); was = now; let busy = false; if (!W) return;
    if (trip) {
      const t = trip.t = Math.min(1, trip.t + dt / 1.15), e = t * t * t * (t * (6 * t - 15) + 10), { to } = trip; busy = t < 1;
      chip.quaternion.slerpQuaternions(trip.q0, facing, smooth(Math.min(1, t * 1.25))); cam.position.set(to.x * e, to.y * e, trip.z + (to.z + 3.3 - trip.z) * e); if (t === 1 && trip.href) { location.href = trip.href; trip.href = ''; }
    } else if (!drag) { if (Math.abs(vx) + Math.abs(vy) > .02) { turn(vx * dt, vy * dt); const k = Math.exp(-dt * 2.1); vx *= k; vy *= k; busy = true; } else if (!touched) { turn(Math.sin(now / 2600) * .10 * dt, 0); busy = true; } if (back > 0) { chip.quaternion.slerp(home, 1 - Math.exp(-dt * 5)); back -= dt; busy = true; } }
    if (open !== want) { open += Math.sign(want - open) * Math.min(Math.abs(want - open), calm ? 1 : dt / (trip ? .6 : 1.15)); busy = true; }
    const e = smooth(open); lid.position.set(e * 1.3, e * 2.6, e * 3.1); lid.rotation.set(-e * .7, e * .45, e * .3); lid.visible = e < .985; lid.traverse(m => { if (m.material) m.material.opacity = Math.max(0, 1 - Math.max(0, e - .45) / .5); });
    for (let i = 0; i < 7; i++) { const t = open > .5 ? (i === hot ? 1.25 : hot < 0 ? .34 : .07) : .1, d = t - g7[i]; if (Math.abs(d) > .004) { g7[i] += calm ? d : d * (1 - Math.exp(-dt * 9)); busy = true; } U[i].value = g7[i]; }
    /* a slower machine gets a slightly softer picture, so that turning stays smooth */
    slow = slow * .92 + (dt > .027 ? .08 : 0); if (slow > .75 && fine > .75) { slow = 0; fine = Math.max(.75, fine * .8); gl.setPixelRatio(fine); gl.setSize(W, H, false); }
    gl.render(scene, cam); if (busy && seen && !document.hidden) wake();
  }
  const fit = () => { const r = cv.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; gl.setPixelRatio(fine); gl.setSize(W, H, false); cam.aspect = W / H; cam.position.z = 12.2 * Math.max(1, 1.16 / cam.aspect); cam.updateProjectionMatrix(); wake(); };
  print(); if (document.fonts) await document.fonts.load('600 40px "Mona Sans"').then(print, () => {}); await rest(); gl.initTexture(it); gl.initTexture(gt); await rest(); await gl.compileAsync(scene, cam); await rest();
  /* the first drawing of each material is the slow one: do them one by one, very small, before anyone looks */
  { const all = [...body.children.filter(c => c !== lid), ...lid.children], tries = [all.find(c => c.userData.block >= 0), all.find(c => c.isInstancedMesh && !(c.userData.block >= 0)), ...lid.children]; gl.setSize(32, 32, false); for (const c of all) c.visible = false;
    for (const c of tries) { c.visible = true; gl.render(scene, cam); gl.getContext().finish(); c.visible = false; await rest(); } for (const c of all) { c.visible = true; c.frustumCulled = false; } }
  new ResizeObserver(fit).observe(cv); new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }).observe(cv); document.addEventListener('visibilitychange', wake);
  const ray = new Raycaster(), at = e => { const r = cv.getBoundingClientRect(); ray.setFromCamera(new Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam); const facing = Y.clone().applyQuaternion(chip.quaternion).dot(ray.ray.direction) < 0, h = open > .6 && facing ? ray.intersectObjects(pickable)[0] : null; return h ? h.object.userData.block : -1; };
  const light = i => { if (i === hot) return; hot = i; links.forEach(a => a.classList.toggle('on', +a.dataset.block === i)); cv.style.cursor = i >= 0 ? 'pointer' : ''; wake(); };
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; touched = true; back = 0; vx = vy = 0; try { cv.setPointerCapture(e.pointerId); } catch {} root.classList.add('held'); });
  cv.addEventListener('pointermove', e => { if (!drag) { if (e.pointerType === 'mouse') light(at(e)); return; } const n = performance.now(), dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = 5.4 / Math.min(W, H), dt = Math.max(.008, (n - drag.t) / 1000); drag.far += Math.abs(dx) + Math.abs(dy); if (drag.far > 6) light(-1); turn(dx * k, dy * k); vx = .6 * vx + .4 * dx * k / dt; vy = .6 * vy + .4 * dy * k / dt; drag.x = e.clientX; drag.y = e.clientY; drag.t = n; wake(); });
  const drop = e => { if (!drag) return; if (performance.now() - drag.t > 90 || calm) vx = vy = 0; const tap = drag.far < 6 && e.type === 'pointerup'; drag = null; root.classList.remove('held'); if (tap) { const i = at(e); if (i >= 0) { if (hot === i) { const a = links.find(a => +a.dataset.block === i); if (a && e.pointerType === 'mouse') a.click(); } light(i); } } wake(); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop); cv.addEventListener('pointerleave', () => { if (!drag) light(-1); });
  cv.addEventListener('keydown', e => { const d = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, -.2], ArrowDown: [0, .2] }[e.key]; if (!d) return; e.preventDefault(); touched = true; if (calm) turn(...d); else { vx += d[0] * 4; vy += d[1] * 4; } wake(); });
  links.forEach(a => { for (const n of ['pointerenter', 'focus']) a.addEventListener(n, () => light(+a.dataset.block)); for (const n of ['pointerleave', 'blur']) a.addEventListener(n, () => light(-1)); });
  links.forEach(a => a.addEventListener('click', e => { const r = cv.getBoundingClientRect(); if (calm || e.metaKey || e.ctrlKey || e.shiftKey || r.bottom < r.height * .45 || r.top > innerHeight - r.height * .45) return; e.preventDefault(); into(+a.dataset.block, a.href); }));
  const set = v => { want = v ? 1 : 0; lift.textContent = v ? 'Put the lid back' : 'Lift the lid'; lift.setAttribute('aria-pressed', v); root.classList.toggle('open', v); touched = true; vx = vy = 0; if (v) back = 1.4; if (window.Sound) Sound.tick(v ? 4 : 1); wake(); };
  lift.addEventListener('click', () => set(!want)); fit(); root.classList.add('ready');
  return { set, turn: (a, b) => { touched = true; turn(a, b); wake(); }, state: () => ({ open, hot, vx, q: chip.quaternion.toArray() }) };
};
