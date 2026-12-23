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
  const flatOnly = () => { root.classList.add('no3d'); measure(); $('steps').querySelectorAll('span').forEach(s => s.classList.add('on')); };
  try { if (!window.THREE || !window.COOKIES) throw 0; R = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
  catch { return flatOnly(); }
  if (!R.capabilities.isWebGL2) return flatOnly();
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 60), D = 5 / Math.tan(14 * Math.PI / 180);
  cam.position.z = D;
  scene.add(new T.HemisphereLight(0xfff8ee, 0xe0a86a, 1.75));
  const key = new T.DirectionalLight(0xfff1dc, 2.45); key.position.set(-6, 7.5, 7); scene.add(key);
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

  // ---------- cookies: outline and chips measured from the product photos, surface worked out on the graphics card ----------
  const SK = window.COOKIE_SKIN, small = Math.min(screen.width, screen.height) < 700;
  const DICE = { value: (() => { const d = new Uint8Array(32 ** 3 * 4); for (let i = 0; i < d.length; i++) d[i] = rnd(0, 256); const x = new T.Data3DTexture(d, 32, 32, 32); x.needsUpdate = true; return x; })() };   // a block of fixed random numbers the shaders look up
  const env = (() => { const s = new T.Scene(); s.background = new T.Color(.2, .16, .12); // a little photo studio for the reflections
    for (const [c, k, x, y, z, w, h] of [[0xfff6e8, 9, -5, 6, 5, 5, 3.4], [0xffffff, 5, 6, 3, 4, 1.2, 5], [0xffc48a, 2, 0, -6, 3, 9, 3], [0xffe2c0, 3, 0, 5, -5, 8, 2]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    const g = new T.PMREMGenerator(R), e = g.fromScene(s, .015).texture; g.dispose(); return e; })();
  // broken edges, undersides and crumbs: porous crumb drawn per pixel
  const crumbly = (m, f, bump, choc) => { m.onBeforeCompile = s => { s.uniforms.DICE = DICE;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP;varying mat3 vCM;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvCP=position*${f.toFixed(2)};vCM=mat3(modelViewMatrix);\n#ifdef USE_INSTANCING\nvCP+=vec3(float(gl_InstanceID)*1.73);vCM=vCM*mat3(instanceMatrix);\n#endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCP;varying mat3 vCM;float cCh;${SK.noise}
vec3 crumb(vec3 p){vec3 a=vor(p),b=vor(p*2.3+5.);float o=smoothstep(.38,.14,a.x)*step(.56,a.z),c=${choc ? 'smoothstep(.76,.785,ns(p*.33+9.)+.05*ns(p*1.7))' : '0.'};return vec3((.6-a.x+.45*(.6-b.x)-1.1*o)*(1.-.85*c),o,c);}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 cb=crumb(vCP);cCh=cb.z;diffuseColor.rgb*=(.74+.5*ns(vCP*.45+2.))*(1.-.6*cb.y)*(.86+.42*cb.x)*(.86+.28*ns(vCP*3.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.018,.009),cb.z);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.42,cCh);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{const float e=.09;vec3 g=vec3(crumb(vCP+vec3(e,0,0)).x,crumb(vCP+vec3(0,e,0)).x,crumb(vCP+vec3(0,0,e)).x)-cb.x;g=vCM*(g/e);g/=length(vCM[0]);normal=normalize(normal-${bump.toFixed(2)}*(g-dot(g,normal)*normal));}`); };
    m.customProgramCacheKey = () => ['crumb', f, bump, choc].join(); return m; };
  const kinds = COOKIES.map(c => ({ chips: c.chips, edge: a => { const n = c.o.length, u = ((-a / (Math.PI * 2)) % 1 + 1) % 1 * n, i = u | 0, f = u - i, [p, q, r, s] = [-1, 0, 1, 2].map(d => c.o[(i + d + n) % n]); return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))); } }));
  const crust = crumbly(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMap: env, envMapIntensity: .35 }), 24, .5);
  const inside = crumbly(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide, envMap: env, envMapIntensity: .35 }), 19, .62, true);
  const choco = new T.MeshStandardMaterial({ color: 0x3a1c11, roughness: .4, envMap: env, envMapIntensity: .95 });
  choco.onBeforeCompile = s => { s.uniforms.DICE = DICE; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP;' + SK.noise).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{float a=fbm(vCP*9.),b=fbm(vCP*34.);roughnessFactor=clamp(.2+.3*a+.08*b,.2,.9);diffuseColor.rgb*=.78+.3*a+.16*b;}'); };
  choco.customProgramCacheKey = () => 'choco';

  const THICK = .2, NT = small ? 38 : 50, NR = NT + 7, NS = small ? 128 : 160, id = (i, j) => i * NS + (j % NS), F = [];
  for (let i = 0; i < NR; i++) for (let j = 0; j < NS; j++) { const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1); if (i) F.push([a, b, d]); F.push([b, c, d]); }
  const near = new Map(); F.forEach((f, n) => { for (let e = 0; e < 3; e++) near.set(f[e] * 1e5 + f[(e + 1) % 3], n); });
  const NVX = (NR + 1) * NS, shells = [];
  // the skin of one cookie. Side view, centre to rim: over the dome, round the edge, tucked under; the base closes it
  const dome = t => .29 * Math.sqrt(Math.max(0, 1 - t ** 3.4)), under = t => -THICK * Math.sqrt(Math.max(0, 1 - t ** 9));
  const lump = (k, x, y, t) => ((noise(x * 3.1 + k * 7.3, y * 3.1) - .5) * .085 + (noise(x * 7 + k * 7.3, y * 7) - .5) * .04) * (1 - Math.min(1, t) ** 6);
  const side = Array.from({ length: NR + 1 }, (_, i) => { if (i <= NT) { const t = Math.sin(i / NT * Math.PI / 2); return [t, dome(t)]; } const t = 1 - .1 * ((i - NT) / (NR - NT)) ** 2; return [t, under(t)]; });
  const arc = side.map(() => 0); for (let i = 1; i <= NR; i++) arc[i] = arc[i - 1] + Math.hypot(side[i][0] - side[i - 1][0], side[i][1] - side[i - 1][1]);
  function shell(kind) {
    if (shells[kind]) return shells[kind];
    const K = kinds[kind], P = new Float32Array(NVX * 3), Q = new Float32Array(NVX * 3), UV = new Float32Array(NVX * 2), CB = new Float32Array(NVX * 3), o = kind * 7.3;
    for (let j = 0; j < NS; j++) { const a = j / NS * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), ed = K.edge(a) * .985;
      for (let i = 0; i <= NR; i++) { const n = id(i, j), [t, z] = side[i], x = ca * t * ed, y = sa * t * ed, k = 1 + (i > NT * .8 ? (noise(x * 6 + o, y * 6, z * 6) - .5) * .022 : 0), b = Math.min(t, 1) * .9;
        P.set([x * k, y * k, z + lump(kind, x, y, t)], n * 3);
        if (i <= NT) Q.set([ca * b * ed, sa * b * ed, under(b)], n * 3); else { Q[n * 3] = Q[id(NT, j) * 3]; Q[n * 3 + 1] = Q[id(NT, j) * 3 + 1]; Q[n * 3 + 2] = under(.9); }
        const u = arc[i] / arc[NR] * .492; UV.set([.5 + ca * u, .5 + sa * u], n * 2); const g = .8 + noise(x * 6, y * 6, 3) * .4; CB.set([.42 * g, .165 * g, .042 * g], n * 3); } }
    const norm = (S, flip) => { const N = new Float32Array(S.length);
      for (const [a, b, c] of F) { const ax = S[a * 3], ay = S[a * 3 + 1], az = S[a * 3 + 2], ux = S[b * 3] - ax, uy = S[b * 3 + 1] - ay, uz = S[b * 3 + 2] - az, vx = S[c * 3] - ax, vy = S[c * 3 + 1] - ay, vz = S[c * 3 + 2] - az, k = flip ? -1 : 1, nx = (uy * vz - uz * vy) * k, ny = (uz * vx - ux * vz) * k, nz = (ux * vy - uy * vx) * k; for (const v of [a, b, c]) { N[v * 3] += nx; N[v * 3 + 1] += ny; N[v * 3 + 2] += nz; } }
      for (let k = 0; k < 3; k++) { let s = 0; for (let j = 0; j < NS; j++) s += N[j * 3 + k]; for (let j = 0; j < NS; j++) N[j * 3 + k] = s; }
      for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]); if (l < 1e-9) { N[i + 2] = flip ? -1 : 1; continue; } N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
      return N; };
    return shells[kind] = { P, Q, UV, CB, NF: norm(P), NB: norm(Q, true) };
  }
  // paint a cookie's skin: heights first, then colour and facing from them
  const flatCam = new T.Camera(), pass = src => new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, depthTest: false, depthWrite: false, uniforms: { grow: { value: 1 }, seed: { value: 0 }, H: { value: null }, DICE, chip: { value: Array.from({ length: 14 }, () => new T.Vector4()) }, turn: { value: new Float32Array(14) } },
    vertexShader: 'uniform float grow;out vec3 P;out vec3 N;void main(){P=position;N=normal;gl_Position=vec4((uv*2.-1.)*grow,0.,1.);}', fragmentShader: SK.noise + src });
  const passes = [SK.height, SK.colour, SK.facing].map(pass);
  const ready = async (s, lit = null) => { try { await R.compileAsync(s, cam, lit); } catch {} };   // shaders build in the background, so the page never freezes
  const paint = async () => { const flat = new T.Scene(), sheet = new T.Mesh(new T.BufferGeometry()), warm = new T.Scene(), dot = new T.WebGLRenderTarget(1, 1); sheet.frustumCulled = false; flat.add(sheet);
    { const mats = new T.Scene(); for (const m of [crust, inside, choco]) mats.add(new T.Mesh(sheet.geometry, m)); ready(mats, scene); }
    passes.forEach(m => warm.add(new T.Mesh(sheet.geometry, m))); R.setRenderTarget(dot); const built = ready(warm); R.setRenderTarget(null); await built; dot.dispose();
    kinds.forEach((K, k) => { const { P, NF, UV } = shell(k), px = (small ? [1024, 768, 1024, 768] : [2048, 1536, 1536, 1536])[k], g = sheet.geometry = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(NF, 3)); g.setAttribute('uv', new T.BufferAttribute(UV, 2)); g.setIndex(F.flat());
      const target = (mip, colorSpace) => new T.WebGLRenderTarget(px, px, { depthBuffer: false, generateMipmaps: mip, minFilter: mip ? T.LinearMipmapLinearFilter : T.NearestFilter, magFilter: mip ? T.LinearFilter : T.NearestFilter, colorSpace, anisotropy: 8 });
      const H = target(false, T.NoColorSpace); K.skin ||= [target(true, T.SRGBColorSpace), target(true, T.NoColorSpace)];
      passes.forEach((m, i) => { const u = m.uniforms; u.seed.value = 11 + k * 17; u.H.value = i ? H.texture : null; u.chip.value.forEach((v, n) => { const c = K.chips[n]; v.set(...(c ? c.slice(0, 4) : [0, 0, 0, 0])); u.turn.value[n] = c ? c[4] : 0; });
        sheet.material = m; R.setRenderTarget(i ? K.skin[i - 1] : H); R.clear(); for (const grow of [1.014, 1]) { u.grow.value = grow; R.autoClear = false; R.render(flat, flatCam); } R.autoClear = true; });
      R.setRenderTarget(null); H.dispose(); g.dispose(); }); };
  await paint(); canvas.addEventListener('webglcontextrestored', paint);
  { const dot = new Uint8Array(4), k = kinds[0].skin[0]; R.readRenderTargetPixels(k, k.width / 2, k.height / 2, 1, 1, dot); if (!dot[0]) return flatOnly(); }   // the surface did not draw: keep the still pictures
  kinds.forEach(K => { K.mats = [new T.MeshStandardMaterial({ map: K.skin[0].texture, normalMap: K.skin[1].texture, normalMapType: T.ObjectSpaceNormalMap, roughness: .92, envMap: env, envMapIntensity: .4 }), crust, inside, choco]; });
  // one chocolate chip, pressed into the dough at x, y
  function chip([x, y, a, b, turn], k) {
    const U = 26, W = 10, q = Math.hypot(x, y) / (kinds[k].edge(Math.atan2(y, x)) * .985), z = dome(q) + lump(k, x, y, q), d = (dome(Math.max(0, q - .02)) - dome(Math.min(.995, q + .02))) / .04, l = Math.hypot(x, y) || 1;
    const N = V(x / l * d, y / l * d, 1).normalize(), X = V(Math.cos(turn), Math.sin(turn), 0); X.addScaledVector(N, -X.dot(N)).normalize(); const Y = V().crossVectors(N, X), H = Math.min(a, b), s = x * 31 + y * 17, pos = [], ix = [];
    for (let v = 0; v <= W; v++) for (let u = 0; u < U; u++) { const w = v / W * Math.PI / 2, g = u / U * Math.PI * 2, c = Math.cos(w) ** .85, bump = 1 + (noise(Math.cos(g) * 1.2 + s, Math.sin(g) * 1.2, v * .2) - .5) * .3, h = H * (.56 * Math.sin(w) ** .9 + .09 * (1 - c) ** 2) - H * .1 + (noise(Math.cos(g) * c * 1.7 + s, Math.sin(g) * c * 1.7, 7) - .5) * H * .3 * Math.sin(w);
      const p = V(x, y, z).addScaledVector(X, Math.cos(g) * a * c * bump + H * .1 * Math.sin(w)).addScaledVector(Y, Math.sin(g) * b * c * bump).addScaledVector(N, h); pos.push(p.x, p.y, p.z);
      if (v < W) { const A = v * U + u, B = v * U + (u + 1) % U; ix.push(A, B, A + U, B, B + U, A + U); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const nor = g.attributes.normal.array; for (let u = 0; u < U; u++) nor.set([N.x, N.y, N.z], (W * U + u) * 3); return { pos, nor, ix };
  }
  // cellOf(x,y) gives a piece number; each piece becomes its own mesh with a crumbly wall
  function bake(kind, cellOf, centred) {
    const S = shell(kind), { CB, NF, NB } = S;
    const { P, Q, UV } = cellOf ? { P: S.P.slice(), Q: S.Q.slice(), UV: S.UV.slice() } : S;
    const cell = F.map(([a, b, c]) => cellOf ? cellOf((P[a * 3] + P[b * 3] + P[c * 3]) / 3, (P[a * 3 + 1] + P[b * 3 + 1] + P[c * 3 + 1]) / 3) : 0);
    if (cellOf) { const rim = new Map(), link = (a, b) => { rim.has(a) || rim.set(a, new Set()); rim.get(a).add(b); };
      F.forEach((f, q) => { for (let e = 0; e < 3; e++) { const a = f[e], b = f[(e + 1) % 3], o = near.get(b * 1e5 + a); if (o !== undefined && cell[o] !== cell[q]) { link(a, b); link(b, a); } } });
      for (let r = 0; r < 4; r++) { const to = []; for (const [v, ns] of rim) { if (v < NS || v >= NT * NS || ns.size !== 2) continue; let x = 0, y = 0; for (const u of ns) { x += P[u * 3] / 2; y += P[u * 3 + 1] / 2; } to.push([v, (x + P[v * 3]) / 2, (y + P[v * 3 + 1]) / 2]); }
        for (const [v, x, y] of to) { const k = Math.hypot(x, y) / (Math.hypot(P[v * 3], P[v * 3 + 1]) || 1), i = v / NS | 0, dt = side[i][0] * (k - 1), s = dt > 0 ? (arc[i + 1] - arc[i]) / (side[i + 1][0] - side[i][0] || 1) : (arc[i] - arc[i - 1]) / (side[i][0] - side[i - 1][0] || 1), u = Math.hypot(UV[v * 2] - .5, UV[v * 2 + 1] - .5) + dt * s / arc[NR] * .492, l = Math.hypot(x, y) || 1;
          Q[v * 3] += (x - P[v * 3]) * .9; Q[v * 3 + 1] += (y - P[v * 3 + 1]) * .9; P[v * 3 + 2] += dome(clamp(side[i][0] + dt)) - side[i][1]; P[v * 3] = x; P[v * 3 + 1] = y; UV[v * 2] = .5 + x / l * u; UV[v * 2 + 1] = .5 + y / l * u; } } }
    return [...new Set(cell)].sort((a, b) => a - b).map(c => {
      const pos = [], nor = [], uv = [], col = [], ix = [[], [], [], []], mapF = new Map(), mapB = new Map(); let n = 0;
      const skin = (v, m, S, N, C) => { let k = m.get(v); if (k === undefined) { k = n++; m.set(v, k); for (let i = 0; i < 3; i++) { pos.push(S[v * 3 + i]); nor.push(N[v * 3 + i]); col.push(C ? C[v * 3 + i] : 1); } uv.push(UV[v * 2], UV[v * 2 + 1]); } return k; };
      F.forEach((f, q) => { if (cell[q] !== c) return; for (const v of f) ix[0].push(skin(v, mapF, P, NF)); for (const v of [f[0], f[2], f[1]]) ix[1].push(skin(v, mapB, Q, NB, CB)); });
      if (cellOf) { let mx = 0, my = 0; for (const v of mapF.keys()) { mx += P[v * 3] / mapF.size; my += P[v * 3 + 1] / mapF.size; }
        F.forEach((f, q) => { if (cell[q] !== c) return; for (let e = 0; e < 3; e++) { const a = f[e], b = f[(e + 1) % 3], o = near.get(b * 1e5 + a); if (o === undefined || cell[o] === c) continue;
          const LV = 7, dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], l = Math.hypot(dx, dy) || 1, n0 = n;
          for (const v of [a, b]) for (let k = 0; k <= LV; k++) { const t = k / LV, x = P[v * 3], y = P[v * 3 + 1], z = lerp(P[v * 3 + 2], Q[v * 3 + 2], t), w = k && k < LV ? (v >= NT * .72 * NS ? .02 : k === 1 || k === LV - 1 ? .04 : .1) : 0, ox = x - mx, oy = y - my, ol = Math.hypot(ox, oy) || 1;
            const nx = dy / l * .45 + ox / ol * .7, ny = -dx / l * .45 + oy / ol * .7, nz = (noise(x * 9, y * 9, z * 9 + 5) - .5) * .8, nl = Math.hypot(nx, ny, nz) || 1;
            pos.push(x + (noise(x * 12, y * 12, z * 12 + 3) - .5) * w, y + (noise(x * 12 + 7, y * 12, z * 12) - .5) * w, z); nor.push(nx / nl, ny / nl, nz / nl); uv.push(0, 0);
            const g = .9 + noise(x * 5, y * 5, z * 5) * .25, e = lerp(.5, 1, ease(span(Math.min(t * 1.6, (1 - t) * 1.6), 0, .3))); col.push(.88 * g * e, .55 * g * e ** 1.35, .235 * g * e ** 1.8); n++; }
          for (let k = 0; k < LV; k++) { const A = n0 + k, B = A + LV + 1; ix[2].push(A, A + 1, B, B, A + 1, B + 1); } } }); }
      for (const q of kinds[kind].chips) if (!cellOf || cellOf(q[0], q[1]) === c) { const h = chip(q, kind); for (const v of h.ix) ix[3].push(v + n); for (let i = 0; i < h.pos.length; i += 3) { pos.push(h.pos[i], h.pos[i + 1], h.pos[i + 2]); nor.push(h.nor[i], h.nor[i + 1], h.nor[i + 2]); uv.push(0, 0); col.push(1, 1, 1); n++; } }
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
  const crumbGeo = new T.SphereGeometry(1, 14, 10); { const p = crumbGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .55 + noise(x * 1.5 + 5, y * 1.5, z * 1.5) * .6 + noise(x * 4 + 5, y * 4, z * 4) * .3; p.setXYZ(i, x * k, y * k * .8, z * k); } crumbGeo.computeVertexNormals(); }
  const chipGeo = new T.LatheGeometry([[0, 1.25], [.12, 1.02], [.3, .72], [.62, .4], [.92, .08], [1, -.2], [.9, -.42], [0, -.5]].map(p => new T.Vector2(...p)).reverse(), 24);
  const crumbMat = crumbly(new T.MeshStandardMaterial({ roughness: 1, envMap: env, envMapIntensity: .35 }), 1.7, .5), chipMat = choco;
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
  const wetMats = kinds[0].mats.map(m => { const c = m.clone(); c.customProgramCacheKey = () => 'milk' + (m === choco) + m.customProgramCacheKey(); c.onBeforeCompile = s => { m.onBeforeCompile(s); Object.assign(s.uniforms, milk);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLP;uniform vec3 uDown;uniform float uLevel,uMilk;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat ml=dot(vLP,uDown),ed=uLevel+.045*sin(vLP.x*8.+vLP.y*5.)+.02*sin(vLP.y*21.+vLP.x*13.);float mk=smoothstep(ed-.015,ed+.03,ml)*uMilk;float wt=smoothstep(ed-.22,ed,ml)*uMilk;diffuseColor.rgb*=mix(1.,.66,wt*(1.-mk));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.9,.82),mk*.93);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vNormal)*faceDirection,mk*.82));').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.38,max(mk,wt*.6));'); }; return c; });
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
  await ready(scene);
  root.classList.add('ready'); performance.mark('cokiss-ready');
  requestAnimationFrame(frame);
})();
