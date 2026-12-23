// COKISS scroll motion. Every pose is a function of scroll position, so it all plays backwards too.
// Screen units: the window is always 10 units tall, (0,0) is its centre.
(async () => {
  const root = document.documentElement, $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  if (calm) root.classList.add('calm');

  // ---------- page furniture that works without 3D ----------
  const scenes = {};
  document.querySelectorAll('.scene').forEach((el, i, all) => {
    scenes[el.dataset.scene] = { el, top: 0, len: 0 };
    if (i === 0 || i === all.length - 1) return;           // white has no drip; milk covers the last one
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 1440 130'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', 'edge');
    s.innerHTML = '<path d="M0 0h1440v38c-40 0-46 58-84 58s-40-44-82-44-50 22-88 22-38-34-76-34-34 84-74 84-36-76-78-76-46 34-86 34-44-40-84-40-34 66-74 66-38-60-80-60-46 28-86 28-40-36-80-36-34 88-76 88-38-82-78-82-46 36-86 36-42-32-80-32-36 50-76 50S38 40 0 40Z"/>';
    if (i % 2) s.style.scale = '-1 1';
    el.append(s); scenes[el.dataset.scene].edge = s;
  });
  const nav = $('nav'), tones = [...document.querySelectorAll('.scene')], page = document.querySelector('.page'), flow = document.querySelector('.flow');
  let vh = 1, vw = 1;
  function measure() {
    vw = innerWidth; vh = document.querySelector('.front').offsetHeight || innerHeight;
    for (const k in scenes) { const s = scenes[k]; s.top = s.el.offsetTop; s.len = s.el.offsetHeight / vh - 1; }
  }
  function furniture(y) {
    let tone = 'dark';
    for (const t of tones) if (t.offsetTop <= y + 40) tone = t.dataset.tone;
    const inPage = page.offsetTop <= y + 50;
    if (scenes.dip && (y - scenes.dip.top) / vh > 3.08) tone = 'dark';
    nav.dataset.scene = inPage ? '' : [...tones].reverse().find(t => t.offsetTop <= y + 40)?.dataset.scene || ''; nav.dataset.tone = inPage ? 'dark' : tone; nav.classList.toggle('solid', inPage);
    if (!calm && flow) flow.style.setProperty('--roll', ((flow.getBoundingClientRect().top - vh * .4) * -.12).toFixed(1));
  }
  measure(); addEventListener('resize', measure); addEventListener('load', measure);
  furniture(scrollY); addEventListener('scroll', () => furniture(scrollY), { passive: true });

  // ---------- 3D set-up ----------
  let R;
  const canvas = $('stage'); performance.mark('cokiss-start');
  try { if (!window.THREE || !window.COOKIES) throw 0; R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
  catch { root.classList.add('no3d'); measure(); $('steps').querySelectorAll('span').forEach(s => s.classList.add('on')); return; }
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 60), D = 5 / Math.tan(14 * Math.PI / 180);
  cam.position.z = D;
  scene.add(new T.HemisphereLight(0xffffff, 0xffdcb0, 2.1));
  const key = new T.DirectionalLight(0xfff4e2, 2.3); key.position.set(-5, 7, 9); scene.add(key);
  const rim = new T.DirectionalLight(0xffc98a, 1.1); rim.position.set(6, -3, -4); scene.add(rim);

  // ---------- small maths ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const span = (x, a, b) => clamp((x - a) / (b - a)), ease = t => t * t * (3 - 2 * t), out = t => 1 - (1 - t) ** 3;
  const back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y, z = 0) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k);
    const f = (a, b, c) => hash(i + a, j + b, k + c); return lerp(lerp(lerp(f(0,0,0), f(1,0,0), u), lerp(f(0,1,0), f(1,1,0), u), v), lerp(lerp(f(0,0,1), f(1,0,1), u), lerp(f(0,1,1), f(1,1,1), u), v), w); };
  // height after t seconds, bouncing on a floor
  const G = 15, drop = (y, vy, t, floor, e = .36) => { for (let i = 0; i < 5; i++) { const h = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * G * (y - floor)))) / G; if (t < h) return y + vy * t - G * t * t / 2; t -= h; y = floor; vy = (G * h - vy) * e; if (vy < .35) return floor; } return floor; };

  // fine baked grain, tinted by vertex colours (undersides and broken edges)
  const grain = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const r = rnd(.6, 4.2), v = rnd() < .5 ? rnd(236, 255) : rnd(120, 190); g.fillStyle = `rgba(${v},${v},${v},${rnd(.25, .7)})`; const x = rnd(0, 256), y = rnd(0, 256); for (const [a, b] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { g.beginPath(); g.ellipse(x + a, y + b, r, r * rnd(.5, 1), rnd(0, 3), 0, 7); g.fill(); } }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t; })();

  // ---------- cookies: geometry from the photo outline, texture from the photo ----------
  const pic = src => new Promise((r, x) => { const i = new Image(); i.onload = () => r(i); i.onerror = x; i.src = src; });
  const kinds = await Promise.all(COOKIES.map(async c => {
    const [m, h] = await Promise.all([pic(c.map), pic(c.h)]);
    const map = new T.Texture(m); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
    const cv = document.createElement('canvas'); cv.width = cv.height = h.width; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(h, 0, 0);
    const d = g.getImageData(0, 0, h.width, h.width).data, n = h.width;
    const chip = (x, y) => { const X = clamp(Math.round((.5 + x * .46) * n), 0, n - 1), Y = clamp(Math.round((.5 - y * .46) * n), 0, n - 1); return d[(Y * n + X) * 4] / 255; };
    const edge = a => { const u = ((-a / (Math.PI * 2)) % 1 + 1) % 1 * c.o.length, i = u | 0; return lerp(c.o[i], c.o[(i + 1) % c.o.length], u - i); };
    return { chip, edge, mats: [
      new T.MeshStandardMaterial({ map, vertexColors: true, roughness: .82 }),
      new T.MeshStandardMaterial({ map: grain, vertexColors: true, roughness: .95 }),
      new T.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 3, vertexColors: true, roughness: 1, side: T.DoubleSide })] };
  }));

  const THICK = .2, NR = 44, NS = 128, id = (i, j) => i * NS + (j % NS), F = [];
  for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); if (i) F.push([a, b, d]); F.push([b, c, d]); }
  const near = new Map(); F.forEach((f, n) => { for (let e = 0; e < 3; e++) near.set(f[e] * 1e5 + f[(e + 1) % 3], n); });
  const NVX = (NR + 1) * NS, shells = [];
  // the full skin of one cookie: domed top wearing the photo, flat browned base
  function shell(kind) {
    if (shells[kind]) return shells[kind];
    const K = kinds[kind], P = new Float32Array(NVX * 3), Q = new Float32Array(NVX * 3), UV = new Float32Array(NVX * 2), UB = new Float32Array(NVX * 2), CF = new Float32Array(NVX * 3), CB = new Float32Array(NVX * 3);
    for (let j = 0; j < NS; j++) { const a = j / NS * Math.PI * 2, ed = K.edge(a) * .985, ca = Math.cos(a), sa = Math.sin(a); let arc = 0, pz = 0, pt = 0;
      for (let i = 0; i <= NR; i++) { const n = id(i, j), t = Math.sin(i / NR * Math.PI / 2), r = t * ed, x = ca * r, y = sa * r, dome = .29 * Math.sqrt(Math.max(0, 1 - t ** 3.4));
        if (t > .86) arc += Math.hypot(t - Math.max(pt, .86), dome - pz); pz = dome; pt = t;
        // down the side the photo folds back and forth, so the crust never smears
        const z = arc % .16, ur = (t <= .86 ? t : .86 + (z < .08 ? z : .16 - z)) * ed;
        P.set([x, y, dome + (noise(x * 5 + 9, y * 5) - .5) * .05 * (1 - t ** 6) + (t < .84 ? K.chip(x, y) * .045 : 0)], n * 3);
        Q.set([x, y, -THICK * Math.sqrt(Math.max(0, 1 - t ** 9)) + (noise(x * 7, y * 7 + 5) - .5) * .02 * (1 - t ** 8)], n * 3);
        UV.set([.5 + ca * ur * .46, .5 + sa * ur * .46], n * 2); UB.set([x * .9, y * .9], n * 2);
        const ao = lerp(1.06, .7, ease(span(t, .84, 1))), b = .7 + noise(x * 6, y * 6, 3) * .45; CF.set([ao, ao * .97, ao * .93], n * 3); CB.set([.5 * b, .235 * b, .075 * b], n * 3); } }
    const norm = (S, flip) => { const N = new Float32Array(S.length);
      for (const [a, b, c] of F) { const ax = S[a * 3], ay = S[a * 3 + 1], az = S[a * 3 + 2], ux = S[b * 3] - ax, uy = S[b * 3 + 1] - ay, uz = S[b * 3 + 2] - az, vx = S[c * 3] - ax, vy = S[c * 3 + 1] - ay, vz = S[c * 3 + 2] - az, k = flip ? -1 : 1, nx = (uy * vz - uz * vy) * k, ny = (uz * vx - ux * vz) * k, nz = (ux * vy - uy * vx) * k; for (const v of [a, b, c]) { N[v * 3] += nx; N[v * 3 + 1] += ny; N[v * 3 + 2] += nz; } }
      for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < NS; j++) s += N[j * 3 + k]; for (let j = 0; j < NS; j++) N[j * 3 + k] = s; }
      for (let j = 0; j < NS; j++) { const o = id(NR, j) * 3, l = Math.hypot(S[o], S[o + 1]), q = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o] = N[o] / q + S[o] / l; N[o + 1] = N[o + 1] / q + S[o + 1] / l; N[o + 2] /= q; }
      for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
      return N; };
    return shells[kind] = { P, Q, UV, UB, CF, CB, NF: norm(P), NB: norm(Q, true) };
  }
  // cellOf(x,y) gives a piece number; each piece becomes its own mesh with a crumbly wall
  function bake(kind, cellOf, centred) {
    const { P, Q, UV, UB, CF, CB, NF, NB } = shell(kind);
    const cell = F.map(([a, b, c]) => cellOf ? cellOf((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3) : 0);
    return [...new Set(cell)].sort((a, b) => a - b).map(c => {
      const pos = [], nor = [], uv = [], col = [], ix = [[], [], []], mapF = new Map(), mapB = new Map(); let n = 0;
      const skin = (v, m, S, N, U, C) => { let k = m.get(v); if (k === undefined) { k = n++; m.set(v, k); for (let i = 0; i < 3; i++) { pos.push(S[v * 3 + i]); nor.push(N[v * 3 + i]); col.push(C[v * 3 + i]); } uv.push(U[v * 2], U[v * 2 + 1]); } return k; };
      F.forEach((f, q) => { if (cell[q] !== c) return; for (const v of f) ix[0].push(skin(v, mapF, P, NF, UV, CF)); for (const v of [f[0], f[2], f[1]]) ix[1].push(skin(v, mapB, Q, NB, UB, CB)); });
      if (cellOf) { let mx = 0, my = 0; for (const v of mapF.keys()) { mx += P[v * 3] / mapF.size; my += P[v * 3 + 1] / mapF.size; }
        F.forEach((f, q) => { if (cell[q] !== c) return; for (let e = 0; e < 3; e++) { const a = f[e], b = f[(e + 1) % 3], o = near.get(b * 1e5 + a); if (o === undefined || cell[o] === c) continue;
          const LV = 7, dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], l = Math.hypot(dx, dy) || 1, flat = Math.abs(dx) > Math.abs(dy), n0 = n;
          for (const v of [a, b]) for (let k = 0; k <= LV; k++) { const t = k / LV, x = P[v * 3], y = P[v * 3 + 1], z = lerp(P[v * 3 + 2], Q[v * 3 + 2], t), w = k && k < LV ? .1 : 0, ox = x - mx, oy = y - my, ol = Math.hypot(ox, oy) || 1;
            const nx = dy / l * .45 + ox / ol * .7, ny = -dx / l * .45 + oy / ol * .7, nz = (noise(x * 16, y * 16, z * 16 + 5) - .5) * 1.1, nl = Math.hypot(nx, ny, nz) || 1;
            pos.push(x + (noise(x * 12, y * 12, z * 12 + 3) - .5) * w, y + (noise(x * 12 + 7, y * 12, z * 12) - .5) * w, z); nor.push(nx / nl, ny / nl, nz / nl); uv.push((flat ? x : y) * 1.1, z * 1.1 + (flat ? 0 : .5));
            const chip = noise(x * 3.6 + 40, y * 3.6, z * 3.6 + 8) > .71, g = .82 + noise(x * 9, y * 9, z * 9) * .4, rimd = lerp(.66, 1, ease(span(Math.min(t, 1 - t), 0, .22))); col.push(...(chip ? [.1 * g, .03 * g, .014 * g] : [.86 * g * rimd, .56 * g * rimd ** 1.3, .25 * g * rimd ** 1.6])); n++; }
          for (let k = 0; k < LV; k++) { const A = n0 + k, B = A + LV + 1; ix[2].push(A, A + 1, B, B, A + 1, B + 1); } } }); }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      geo.setIndex(ix.flat()); let s = 0; ix.forEach((x, i) => { if (x.length) geo.addGroup(s, x.length, i); s += x.length; });
      geo.computeBoundingBox(); const mid = geo.boundingBox.getCenter(V()); if (centred) geo.translate(-mid.x, -mid.y, -mid.z);
      return { geo, mid, c };
    });
  }
  const whole = kinds.map((_, i) => bake(i)[0].geo);
  const cookie = (k, parent) => { const m = new T.Mesh(whole[k], kinds[k].mats); parent.add(m); return m; };

  // toothy bites, top right of the cookie
  const BITES = [[1.02, .5, .5], [.42, 1.0, .5], [.72, .62, .72]];
  const bitten = (x, y) => { for (let i = 0; i < 3; i++) { const [cx, cy, r] = BITES[i], a = Math.atan2(y - cy, x - cx); if (Math.hypot(x - cx, y - cy) < r * (.93 + .13 * Math.abs(Math.cos(a * 5)))) return i + 1; } return 0; };
  function biteable(k, parent, mats = kinds[k].mats) {
    const g = new T.Group(); parent.add(g);
    const parts = bake(k, bitten).map(p => { const m = new T.Mesh(p.geo, mats); g.add(m); return { m, ...p }; });
    g.eat = n => parts.forEach(p => { if (!p.c) return; const t = clamp(n - p.c + 1), s = 1 - t; p.m.visible = s > .01; p.m.scale.setScalar(Math.max(s, .01)); p.m.position.copy(p.mid).multiplyScalar(t * 1.15); });
    return g;
  }

  // crumbs and chocolate chips
  const M = new T.Matrix4(), Qn = new T.Quaternion(), E = new T.Euler(), S3 = V(), P3 = V(), Cq = new T.Color();
  const crumbGeo = new T.IcosahedronGeometry(1, 1); { const p = crumbGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = .7 + noise(p.getX(i) * 2.3 + 5, p.getY(i) * 2.3, p.getZ(i) * 2.3) * .6; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .8, p.getZ(i) * k); } crumbGeo.computeVertexNormals(); }
  const chipGeo = new T.LatheGeometry([[0, 1.25], [.12, 1.02], [.3, .72], [.62, .4], [.92, .08], [1, -.2], [.9, -.42], [0, -.5]].map(p => new T.Vector2(...p)).reverse(), 16);
  const crumbMat = new T.MeshStandardMaterial({ roughness: 1 }), chipMat = new T.MeshStandardMaterial({ color: 0x4a200f, roughness: .34 });
  function burst(parent, n, chips, make) {
    const list = [crumbGeo, chipGeo].map((g, k) => { const c = k ? chips : n, m = new T.InstancedMesh(g, k ? chipMat : crumbMat, c); m.frustumCulled = false; parent.add(m);
      const ps = Array.from({ length: c }, (_, i) => { if (!k) m.setColorAt(i, Cq.setRGB(...[[.72, .4, .13], [.8, .52, .22], [.5, .23, .06], [.62, .32, .09]][i % 4])); return { ...make(k), w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)), size: k ? rnd(.09, .14) : rnd(.025, .085) * (i % 7 ? 1 : 1.7) }; });
      return { m, ps }; });
    return (t, o, unit = 1, floor = null) => { for (const { m, ps } of list) { m.visible = t > 0; if (t > 0) { ps.forEach((p, i) => {
      const y0 = o.y + p.p.y * unit, y = floor === null ? y0 + p.v.y * t - G * t * t / 2 : drop(y0, p.v.y, t, floor + p.size * .5 * unit, .3), slow = floor === null ? t : (1 - Math.exp(-2.1 * t)) / 2.1;
      P3.set(o.x + p.p.x * unit + p.v.x * slow, y, o.z + p.p.z * unit + p.v.z * slow); E.set(p.w.x * slow, p.w.y * slow, p.w.z * slow);
      m.setMatrixAt(i, M.compose(P3, Qn.setFromEuler(E), S3.setScalar(p.size * unit * clamp(t * 14)))); }); m.instanceMatrix.needsUpdate = true; } } };
  }
  // soft shadows on the counter
  const shadowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createRadialGradient(64, 64, 4, 64, 64, 64); d.addColorStop(0, 'rgba(70,22,0,.62)'); d.addColorStop(.55, 'rgba(70,22,0,.36)'); d.addColorStop(1, 'rgba(70,22,0,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const shade = parent => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.renderOrder = -1; parent.add(m); return (x, z, h, sx, sz = sx) => { const k = clamp(1 - h / 5); m.visible = k > .02; m.position.set(x, .012, z); m.scale.set(sx * (1.25 + h * .12), sz * (1.25 + h * .12), 1); m.material.opacity = k; }; };

  // ---------- the cast ----------
  const gA = new T.Group(), gB = new T.Group(), gC = new T.Group(), gD = new T.Group(); scene.add(gA, gB, gC, gD);
  // hero + bite
  const h0 = cookie(1, gA), h1 = biteable(0, gA), h2 = cookie(3, gA);
  const spray = (dx, dy) => k => ({ p: V(dx + rnd(-.25, .25), dy + rnd(-.25, .25), rnd(0, .3)), v: V(rnd(-1.2, 4.4), rnd(-.5, 6), rnd(0, 5)) });
  const chomps = [burst(gA, 30, 3, spray(.75, .4)), burst(gA, 30, 3, spray(.35, .8)), burst(gA, 34, 4, spray(.5, .45))];
  // break
  const seeds = [[.05, -.74], [-.44, -.6], [.5, -.56], [-.76, -.1], [.74, -.04], [-.14, -.16], [.3, .2], [-.42, .42], [.12, .74], [.66, .56]];
  const shard = (x, y) => { let b = 9, c = 0; const X = x + (noise(x * 6, y * 6) - .5) * .2, Y = y + (noise(x * 6 + 9, y * 6) - .5) * .2; seeds.forEach(([a, d], i) => { const q = Math.hypot(X - a, Y - d); if (q < b) { b = q; c = i; } }); return c; };
  const shards = bake(2, shard, true).map((p, i) => {
    const m = new T.Mesh(p.geo, kinds[2].mats); gB.add(m); const size = p.geo.boundingBox.max.x - p.geo.boundingBox.min.x;
    return { m, mid: p.mid, sh: shade(gB), size, up: 3.2 + (p.mid.y + 1) * rnd(1.6, 3.2), to: V(p.mid.x * 1.62 + rnd(-.06, .06), 0, -p.mid.y * 1.5 + .16 + rnd(-.05, .05)), rest: new T.Quaternion().setFromEuler(new T.Euler(-Math.PI / 2 + rnd(-.1, .1), rnd(-.1, .1), rnd(-.5, .5))), axis: V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), spin: (i % 2 ? 1 : -1) * Math.PI * 2 };
  });
  const smash = burst(gB, 110, 16, k => { const a = rnd(0, Math.PI), s = rnd(1, k ? 6 : 7.5); return { p: V(rnd(-.5, .5), rnd(-.9, .1), rnd(-.1, .2)), v: V(Math.cos(a) * s, Math.sin(a) * s * .95 + 1, rnd(-3, 4)) }; });
  const k1 = cookie(1, gB), k2 = cookie(3, gB), s0 = shade(gB), s1 = shade(gB), s2 = shade(gB);
  // share
  const five = [0, 1, 2, 3, 1].map(k => cookie(k, gC));
  // dip: cookie materials with a milk line
  const milk = { uDown: { value: V(0, -1, 0) }, uLevel: { value: .1 }, uMilk: { value: 0 } };
  const wetMats = kinds[0].mats.map(m => { const c = m.clone(); c.onBeforeCompile = s => { Object.assign(s.uniforms, milk);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;uniform vec3 uDown;uniform float uLevel,uMilk;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ml=dot(vLP,uDown),ed=uLevel+.045*sin(vLP.x*8.+vLP.y*5.)+.02*sin(vLP.y*21.+vLP.x*13.);float mk=smoothstep(ed-.015,ed+.03,ml)*uMilk;float wt=smoothstep(ed-.22,ed,ml)*uMilk;diffuseColor.rgb*=mix(1.,.66,wt*(1.-mk));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.97,.93,.86),mk*.86);'); }; return c; });
  const dunk = biteable(0, gD, wetMats);
  const dunkCrumbs = burst(gD, 26, 3, spray(.5, -.2));
  // glass of milk
  const GH = 4.7, GR = 1.74, LEVEL = 3.35, rad = y => GR * lerp(.8, 1, y / GH);
  const glassMat = side => new T.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: { k: { value: side === T.BackSide ? .5 : 1 } },
    vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 n,v;uniform float k;void main(){vec3 N=normalize(n);float f=pow(1.-abs(dot(N,normalize(v))),2.6);float s=smoothstep(-.8,-.74,N.x)*smoothstep(-.56,-.62,N.x)*.55+smoothstep(.62,.66,N.x)*smoothstep(.75,.71,N.x)*.3;gl_FragColor=vec4(vec3(1.,.985,.96),(.06+f*.72+s)*k);}' });
  const glassGeo = new T.LatheGeometry([[0, 0], [rad(0) - .1, 0], [rad(0), .1], ...Array.from({ length: 12 }, (_, i) => { const y = .1 + (GH - .1) * (i + 1) / 12; return [rad(y), y]; })].map(p => new T.Vector2(...p)), 72);
  const glassB = new T.Mesh(glassGeo, glassMat(T.BackSide)), glassF = new T.Mesh(glassGeo, glassMat(T.FrontSide)); glassB.renderOrder = 1; glassF.renderOrder = 5;
  const lip = new T.Mesh(new T.TorusGeometry(GR, .035, 10, 80), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .62 })); lip.rotation.x = Math.PI / 2; lip.position.y = GH; lip.renderOrder = 6;
  const milkMat = new T.MeshStandardMaterial({ color: 0xfffdf8, roughness: .34, emissive: 0xfff4e4, emissiveIntensity: .2, side: T.DoubleSide });
  const body = new T.Mesh(new T.LatheGeometry([[0, .2], [rad(.2) - .16, .2], [rad(.3) - .08, .34], ...Array.from({ length: 8 }, (_, i) => { const y = .34 + (LEVEL - .34) * (i + 1) / 8; return [rad(y) - .07, y]; })].map(p => new T.Vector2(...p)), 72), milkMat);
  const top = (() => { const g = new T.BufferGeometry(), pos = [], idx = [], r0 = rad(LEVEL) - .07; for (let i = 0; i <= 20; i++) for (let j = 0; j < 64; j++) { const a = j / 64 * Math.PI * 2, r = r0 * i / 20; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } for (let i = 0; i < 20; i++) for (let j = 0; j < 64; j++) { const a = i * 64 + j, b = a + 64, c = (i + 1) * 64 + (j + 1) % 64, d = i * 64 + (j + 1) % 64; idx.push(a, c, b, a, d, c); } g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return new T.Mesh(g, milkMat); })(); top.position.y = LEVEL;
  // splash crown
  const CU = 132, CVn = 9, spikes = Array.from({ length: CU }, (_, i) => { const a = i / CU * Math.PI * 2; return .56 + (.5 + .5 * Math.cos(a * 11 + 1.6 * Math.sin(a * 2))) ** 1.7 * (.12 + .5 * noise(Math.cos(a) * 2.4 + 5, Math.sin(a) * 2.4 + 5)); });
  const tips = spikes.map((s, i) => [s, i]).filter(([s, i]) => s >= spikes[(i + CU - 1) % CU] && s > spikes[(i + 1) % CU] && s > .66).map(q => q[1]);
  const crown = (() => { const g = new T.BufferGeometry(), idx = []; g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((CU) * CVn * 3), 3)); for (let v = 0; v < CVn - 1; v++) for (let u = 0; u < CU; u++) { const a = v * CU + u, b = v * CU + (u + 1) % CU; idx.push(a, a + CU, b, b, a + CU, b + CU); } g.setIndex(idx); const m = new T.Mesh(g, milkMat); m.frustumCulled = false; return m; })();
  const dropN = 58, drops = new T.InstancedMesh(new T.SphereGeometry(1, 12, 10), milkMat, dropN); drops.frustumCulled = false;
  const dropP = Array.from({ length: dropN }, (_, i) => { const a = rnd(0, 6.283), s = rnd(.7, 2.9); return { a, r: rnd(.7, 1.15), v: V(Math.cos(a) * s, rnd(4.5, 11.5), Math.sin(a) * s), size: rnd(.04, .15), d: rnd(0, .1) }; });
  const beads = new T.InstancedMesh(new T.SphereGeometry(1, 12, 10), milkMat, tips.length); beads.frustumCulled = false;
  const dripM = new T.InstancedMesh(new T.SphereGeometry(1, 12, 10), milkMat, 3); dripM.frustumCulled = false;
  gD.add(glassB, body, top, crown, beads, drops, dripM, glassF, lip);

  // ---------- layout ----------
  let W = 16, slim = false, L = {};
  function size() {
    measure(); const w = canvas.clientWidth, h = canvas.clientHeight; R.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); R.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix(); W = 10 * w / h; slim = w <= 860 || w / h <= .9;
    const r = Math.min(1.72, W * .125);
    // on narrow screens, fit the cookies into the room the text leaves
    const box = q => { const e = document.querySelector(q); return [5 - e.offsetTop / vh * 10, 5 - (e.offsetTop + e.offsetHeight) / vh * 10]; };
    const room = box('.bite .copy')[1] + 5, rb = Math.min(2.05, W * .4, room * .4), r2 = Math.min(.95, W * .2, room * .2), hi = box('.back #wShare')[1] + .3, lo = box('.share .copy')[0] + .1;
    L = slim ? { r: Math.min(1.6, W * .33), hero: [[0, -2.35], [0, -5.75], [0, -9]], bite: [W * .05, -5 + room * .45, rb], bite2: [-W * .3, room - 5 - r2 * .95, r2] }
      : { r, hero: [[W * .11, 3.42 * r / 1.72], [W * .11, 0], [W * .11, -3.42 * r / 1.72]], bite: [W * .235, -.25, Math.min(3, W * .19)], bite2: [W * .4, 2.5, Math.min(1.55, W * .1)] };
    L.hi = hi; L.lo = lo;
  }
  const share = () => ({ hi: L.hi, lo: L.lo, r: Math.min(1.35, W * .235, (L.hi - L.lo) * .205) });
  size(); addEventListener('resize', size);

  // words that act
  const wB = [...$('wBite').querySelectorAll('i')], wK = [...$('wBreak').querySelectorAll('s')], wS = [...$('wShare').querySelectorAll('s')], steps = [...$('steps').children], tideS = $('tide').querySelector('svg'), tideD = $('tide').querySelector('div');

  const pose = (o, x, y, z, rx, ry, rz, s) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); };
  const kick = (s, at, k = 9) => s > at ? Math.exp(-(s - at) * k) * Math.sin((s - at) * 46) : 0;
  const HOLD = { hero: 0, bite: 1.75, break: 1.85, share: 1.45, dip: 1.2 };
  let sm = scrollY, t0 = 0;
  // the still cookies drop in while this file loads; the 3D ones take over once they have landed, or as soon as someone scrolls
  const stills = [...document.querySelectorAll('.stills img')], fell = stills.length > 0 && stills.every(i => i.classList.contains('in'));
  let held = fell && scrollY < 4;
  if (held) Promise.allSettled(stills.flatMap(i => i.getAnimations()).map(a => a.finished)).then(() => { held = false; });

  function frame(ms) {
    requestAnimationFrame(frame);
    const y = scrollY; sm += (y - sm) * (calm ? 1 : .14); if (Math.abs(y - sm) < .3) sm = y;
    const end = scenes.dip.top + scenes.dip.el.offsetHeight; const live = y < end - 4;
    canvas.style.visibility = live ? '' : 'hidden'; if (!live) return;
    if (y >= 4) held = false;
    if (!held && !root.classList.contains('live')) { root.classList.add('live'); t0 = 0; }
    if (!t0) t0 = ms; const time = calm ? 9 : (ms - t0) / 1000;
    // s: screens scrolled since a scene reached the top. off: how far its panel is from its pinned spot
    const at = k => calm ? (Math.abs(y - scenes[k].top) < vh * .5 ? HOLD[k] : 99) : (sm - scenes[k].top) / vh;
    const off = k => { const s = (y - scenes[k].top) / vh; return s < 0 ? s * 10 : s > scenes[k].len ? (s - scenes[k].len) * 10 : 0; };
    const len = k => calm ? 9 : scenes[k].len;             // reduced motion: one still pose per scene
    let shake = 0;

    // hero into bite
    { const s = calm ? (y < scenes.bite.top - vh * .5 ? 0 : 1) : clamp(sm / Math.max(1, scenes.bite.top)), b = calm ? HOLD.bite : at('bite'); gA.visible = !held && (calm ? y < scenes.break.top - vh * .5 : b < len('bite') + 1.3);
      if (gA.visible) {
        const intro = i => { const t = clamp((time - .12 * i) / 1.05); return calm || fell ? 0 : (1 - (t < .62 ? (t / .62) ** 2 : 1 - .11 * Math.sin((t - .62) / .38 * Math.PI) * (1 - (t - .62) / .38))) * 10; };
        const hy = y / vh * 10, bob = i => Math.sin(time * 1.1 + i * 2) * .07 * clamp(time / 1.5), [H0, H1, H2] = L.hero, m = ease(span(s, .12, .92)), q = Math.max(0, b - len('bite'));
        const f0 = span(s, .1, .85); // the first one lets go and falls past the headline
        pose(h0, H0[0] - f0 * W * .3, H0[1] + bob(0) + intro(2) + (slim ? hy * (1 - f0) : 0) - f0 * f0 * 13, f0 * 4, -.62 + f0 * 5, .42 + f0 * 2, .3 - f0 * 4, L.r); h0.visible = f0 < 1;
        const eat = calm ? 2 * s : span(b, .42, .5) + span(b, .95, 1.03) + span(b, 1.5, 1.58), jolt = kick(b, .44) + kick(b, .97) + kick(b, 1.52);
        const fall = q * q * 11, [bx, by, br] = L.bite, [cx, cy, cr] = L.bite2;
        pose(h1, lerp(H1[0], bx, m) + jolt * .12, lerp(H1[1] + (slim ? hy : 0), by, m) + bob(1) + intro(1) - fall - Math.sin(m * Math.PI) * .5, 0, lerp(-.5, -.2, m) + q * 3, lerp(.4, -.3, m) + Math.sin(time * .7) * .05 + jolt * .1, lerp(.1, 6.2, m) + jolt * .12 - q * 1.5, lerp(L.r, br, m));
        h1.eat(eat);
        pose(h2, lerp(H2[0], cx, m), lerp(H2[1] + (slim ? hy : 0), cy, m) + bob(2) + intro(0) - fall * 1.25, lerp(0, -1.5, m), lerp(-.55, -.35, m) - q * 4, lerp(-.45, .5, m), lerp(.6, 5, m) + b * .12, lerp(L.r, cr, m));
        [.45, .98, 1.53].forEach((c, i) => { chomps[i](calm ? 0 : (b - c) * 1.5, h1.position, br); wB[i].style.transform = `scale(${out(clamp(eat - i))})`; });
      } }

    // break: fall, crash, two more land
    { const s = at('break'); gB.visible = s > -.75 && s < len('break') + 1.1;
      if (gB.visible) {
        const r = slim ? Math.min(1.35, W * .27) : Math.min(1.75, W * .115), hit = .3; gB.position.set(slim ? 0 : W * .19, (slim ? -2.75 : -2.6) + off('break'), 0); gB.rotation.x = .74;
        const u = span(s, -.55, hit), cy = lerp(11, r, u * u), t = (s - hit) * 1.55, broke = t > 0;
        const q0 = Qn.clone().setFromEuler(E.set(-.62 - (1 - u) * 3.6, (1 - u) * 1.4, .25 + (1 - u) * 5));
        s0(0, 0, broke ? 9 : cy - r, r);
        for (const p of shards) { const o = P3.copy(p.mid).multiplyScalar(r).applyQuaternion(q0);
          if (!broke) { p.m.position.set(o.x, cy + o.y, o.z); p.m.quaternion.copy(q0); p.sh(0, 0, 9, 1); }
          else { const k = 1 - Math.exp(-2.6 * t), e = out(clamp(t / 1.15)), fl = THICK * r * 1.05, py = drop(cy + o.y, p.up, t, fl, .3); p.m.position.set(lerp(o.x, p.to.x * r * (slim ? .82 : 1), k), py, lerp(o.z, p.to.z * r, k));
            p.m.quaternion.copy(q0).slerp(p.rest, e).multiply(Cq0.setFromAxisAngle(p.axis, p.spin * (1 - e) * clamp(t * 3))); p.sh(p.m.position.x, p.m.position.z, py - fl, p.size * r * .52); }
          p.m.scale.setScalar(r); }
        smash(t, S0.set(0, r, 0), r * .9, 0);
        // the other two drop in and rock to a rest
        [[k1, s1, .62, slim ? -W * .27 : -1.9 * r, slim ? -2 : -1.75, 1], [k2, s2, .95, slim ? W * .28 : 1.8 * r, slim ? -1.8 : -1.95, -1]].forEach(([c, sh, land, x, z, side]) => { const v = span(s, land - .45, land), tt = (s - land) * 1.7, fl = THICK * r, yy = tt < 0 ? lerp(11, fl, v * v) : drop(fl, 4.2, tt, fl, .4), w = Math.exp(-Math.max(0, tt) * 3.4), wob = tt < 0 ? 0 : Math.sin(tt * 15) * w * .4;
          pose(c, x - (slim ? (1 - v) * side * W * .45 : 0), yy, z, -Math.PI / 2 + (1 - v) * 4 * side + wob, wob * .7, (1 - v) * 3 + side + (tt > 0 ? out(clamp(tt)) * side * .5 : 0), r * .94); sh(x, z, yy - fl, r); });
        shake += kick(s, hit, 8) * .16 + kick(s, .62, 14) * .05 + kick(s, .95, 14) * .05;
        wK.forEach((l, i) => { const d = Math.abs(i - 2.6), a = s - hit - d * .012, hop = a > 0 ? Math.exp(-a * 5.5) * Math.abs(Math.sin(a * 13)) : 0; l.style.transform = `translateY(${(-hop * 26 / (1 + d * .25)).toFixed(2)}%) rotate(${(a > 0 ? (i % 2 ? 1 : -1) * 5.5 * out(clamp(a * 3)) * (1 - .35 * clamp(a)) : 0).toFixed(2)}deg)`; });
      } }

    // share: a stack that deals itself out
    { const s = at('share'); gC.visible = s > -.7 && s < len('share') + 1.1;
      if (gC.visible) {
        gC.position.set(0, off('share'), 0); const q = share(), rs = slim ? q.r : Math.min(1.5, W * .092), sr = slim ? Math.min(1.35, W * .3, (q.hi - q.lo) * .29) : 1.75;
        five.forEach((c, i) => { const land = -.12 + i * .13, v = span(s, land - .4, land), k = s - land, sq = k > 0 ? kick(s, land, 12) * .05 : 0, base = (slim ? q.lo + sr * .5 : -1.5) + i * sr * .37;
          const g = back(span(s, .78 + Math.abs(i - 2) * .05, 1.32 + Math.abs(i - 2) * .05)), n = clamp(g), sway = Math.sin(time * .9 + i * 1.3) * .06 * n;
          const X = slim ? [-1, 1, 0, -1, 1][i] * W * .255 : (i - 2) * Math.min(W * .182, 3.6), Y = slim ? [q.hi - rs, q.hi - rs, (q.hi + q.lo) / 2, q.lo + rs, q.lo + rs][i] : [.05, -.85, -.35, -.85, .05][i];
          pose(c, X * g + (1 - n) * [.06, -.05, .04, -.07, .03][i], lerp(lerp(11, base, v * v) + sq * 3, Y, g) + sway + Math.sin(n * Math.PI) * 1.1, n * [.2, .6, 1.2, .6, .2][i], lerp(-Math.PI / 2 + .3, -.28, n) + (1 - v) * 2.5, lerp(0, (i - 2) * -.16, n) + sway, lerp(i * 1.9, i * 1.9 + (i - 2) * -1.4, n), lerp(sr, rs, n)); });
        const g = back(span(s, .78, 1.35)); wS.forEach((l, i) => { l.style.transform = `translateX(${((i - 2) * g * (slim ? 2 : 9)).toFixed(2)}%) translateY(${(Math.abs(i - 2) * g * -3).toFixed(2)}%) rotate(${((i - 2) * g * 3).toFixed(2)}deg)`; });
      } }

    // dip: hover, plunge, soak, lift, bite, then the milk takes the screen
    { const s = at('dip'); gD.visible = s > -1.05 && s < 3.4;
      if (gD.visible) {
        const z = slim ? Math.min(.74, W * .165) : Math.min(1, W * .066); gD.position.set(slim ? 0 : W * .255, (slim ? -4.7 : -4.55) + off('dip'), 0); gD.rotation.x = .24; gD.scale.setScalar(z);
        const cr = 1.36, hover = GH + 2.1, low = LEVEL + .02, inn = back(span(s, -.35, .3)), down = span(s, .55, .8), up = ease(span(s, 1.55, 1.95)), hit = .72;
        let cy = lerp(hover + 9, hover, inn); cy = lerp(cy, low, down * down * (3 - 2 * down)); cy = lerp(cy, hover + .1, up);
        const held = down * (1 - up), rz = -1.32 + (1 - inn) * 4 + Math.sin(time * 1.3) * .03 * (1 - held), nib = calm ? 0 : span(s, 2.12, 2.2) + span(s, 2.36, 2.44);
        cy += Math.sin(time * 1.2) * .05 * (1 - held) + kick(s, 2.14) * .12 + kick(s, 2.38) * .12 + Math.sin(time * 2) * .025 * held;
        pose(dunk, kick(s, 2.14) * .1, cy, 0, -.22 + down * .1, Math.sin(time * .8) * .08 * (1 - held), rz, cr); dunk.eat(nib);
        const lv = low + .1; milk.uMilk.value = clamp((s - .72) * 12); milk.uLevel.value = (low - LEVEL) / cr + .02; const dz = -1.32; milk.uDown.value.set(-Math.sin(dz), -Math.cos(dz), 0);
        dunkCrumbs(calm ? 0 : (s - 2.15) * 1.5, dunk.position, cr);
        // surface
        const ts = (s - hit) * 1.7, amp = (ts > 0 ? Math.exp(-ts * 1.5) * .2 : 0) + (up > .1 ? .035 * Math.exp(-Math.max(0, s - 1.95) * 2) : 0) + .008, rise = held * .1; top.position.y = LEVEL + rise; body.scale.y = 1 + rise / LEVEL;
        { const p = top.geometry.attributes.position; for (let i = 0; i <= 20; i++) for (let j = 0; j < 64; j++) { const n = i * 64 + j, r = i / 20; p.setY(n, amp * Math.sin(r * 15 - time * 5 - Math.max(0, ts) * 6) * (1 - r * .35) + (r > .93 ? .03 : 0) + amp * .5 * Math.sin(j / 64 * 6.283 * 3 + time * 2) * r); } p.needsUpdate = true; top.geometry.computeVertexNormals(); }
        // crown and droplets
        const tc = ts / .85; crown.visible = tc > 0 && tc < 1;
        if (crown.visible) { const h = Math.sin(Math.PI * tc ** .72) * 1.95, fl = .2 + tc * .95, p = crown.geometry.attributes.position; for (let v = 0; v < CVn; v++) for (let u = 0; u < CU; u++) { const k = v / (CVn - 1), a = u / CU * 6.283, r = .95 + tc * .35 + fl * k ** 1.6 * .8, hh = h * k * lerp(1, spikes[u], k); p.setXYZ(v * CU + u, Math.cos(a) * r, LEVEL - .04 + hh, Math.sin(a) * r * .9); } p.needsUpdate = true; crown.geometry.computeVertexNormals();
          tips.forEach((u, i) => { const n = (CVn - 1) * CU + u, k = .07 + .07 * hash(u, 1, 2); beads.setMatrixAt(i, M.compose(P3.set(p.getX(n), p.getY(n) + .02, p.getZ(n)), Qn.identity(), S3.setScalar(k * clamp(tc * 8)))); }); beads.instanceMatrix.needsUpdate = true; }
        beads.visible = crown.visible;
        drops.visible = ts > 0 && ts < 2.4;
        if (drops.visible) { dropP.forEach((d, i) => { const t = Math.max(0, ts - d.d), yy = LEVEL + d.v.y * t - G * t * t / 2, vy = d.v.y - G * t, X = Math.cos(d.a) * d.r + d.v.x * t, Z = Math.sin(d.a) * d.r + d.v.z * t, inside = Math.hypot(X, Z) < GR, gone = t <= 0 || yy < (inside ? LEVEL - .1 : -1.5); P3.set(X, yy, Z); E.set(0, 0, Math.atan2(-d.v.x, Math.abs(vy) + .01) * Math.sign(vy || 1)); const st = 1 + Math.min(.9, Math.abs(vy) * .08); drops.setMatrixAt(i, M.compose(P3, Qn.setFromEuler(E), S3.set(d.size / Math.sqrt(st), d.size * st, d.size / Math.sqrt(st)).multiplyScalar(gone ? 0 : 1))); }); drops.instanceMatrix.needsUpdate = true; }
        dripM.visible = up > .5 && !calm && s < 2.9;
        if (dripM.visible) { for (let i = 0; i < 3; i++) { const t = (time * .8 + i * .37) % 1, a = [-.45, .1, .5][i], y0 = cy - cr * Math.cos(a) + .02, yy = y0 - Math.max(0, t - .35) ** 2 * 14, k = yy < LEVEL ? 0 : .085 * clamp(t * 4); dripM.setMatrixAt(i, M.compose(P3.set(Math.sin(a) * cr, yy, .1), Qn.identity(), S3.set(k, k * (1 + Math.min(1, t * 1.2)), k))); } dripM.instanceMatrix.needsUpdate = true; }
        if (!calm) shake += kick(s, hit, 9) * .05;
        const n = calm ? -1 : s < .78 ? 0 : s < 1.75 ? 1 : 2; steps.forEach((e, i) => e.classList.toggle('on', n < 0 || n === i));
        const td = ease(span(s, 2.6, 3.28)); tideS.style.transform = `translate(${(-(time * 4) % 50).toFixed(2)}%,${((1 - td) * 118 - 15.5).toFixed(2)}vh)`; tideD.style.transform = `translateY(${((1 - td) * 118).toFixed(2)}vh)`;
      } }

    // drips stretch as each colour leaves
    for (const k in scenes) { const e = scenes[k].edge; if (e) { const b = (scenes[k].top + scenes[k].el.offsetHeight - y) / vh; if (b > -.4 && b < 1.4) e.style.scale = `${k === 'bite' || k === 'share' ? -1 : 1} ${(.25 + 1.15 * clamp(1.15 - b)).toFixed(3)}`; } }
    cam.position.set(shake * .7, shake, D);
    R.render(scene, cam);
  }
  const Cq0 = new T.Quaternion(), S0 = V();
  new ResizeObserver(size).observe(document.body);
  root.classList.add('ready'); performance.mark('cokiss-ready');
  requestAnimationFrame(frame);
})();
