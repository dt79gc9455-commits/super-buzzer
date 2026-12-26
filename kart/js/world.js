/* Construit la scène d'un circuit : route, barrières, relief, décor, bonus au sol. */
'use strict';
function buildWorld(def) {
  const path = buildPath(def), { P, N, at } = path, group = new THREE.Group(), theme = def.theme, night = theme === 'night', isle = theme === 'beach' || theme === 'volcano'; // isle : entouré d'eau ou de lave
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const anim = [];
  /* Chemins en plus : inWay dit si un point est dans leur couloir (à m mètres près), onMain où il est par rapport à la piste. */
  const ways = buildWays(def, path), inWay = (x, z, m = 0) => ways.map(w => onWay(w, x, z)).find(o => !o.end && Math.abs(o.lat) < o.w.wall + m);
  const onMain = (x, z) => { let b = 1e9, k = 0; for (let i = 0; i < N; i++) { const p = P[i], e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < b) { b = e; k = i; } } const p = P[k]; return { y: p.y, lat: Math.abs((x - p.x) * p.rx + (z - p.z) * p.rz) }; };
  const wayY = o => { const i = Math.max(0, Math.min(o.w.n - 1, Math.floor(o.u))), t = Math.max(0, Math.min(1, o.u - i)); return o.w.Q[i].y * (1 - t) + o.w.Q[i + 1].y * t; };

  /* Ruban le long du tracé : rows = [[écart latéral, dy], …] */
  function ribbon(rows, mat, vRep = 1 / 8, metric, { fix, skip, Q } = {}) { // fix : corrige la hauteur d'un point ; skip : trou dans le ruban ; Q : chemin au lieu de la piste
    const P0 = Q || P, M = Q ? Q.length - 1 : N; // metric : texture à l'échelle réelle en largeur aussi
    const pos = [], uv = [], idx = [], n = rows.length;
    for (let i = 0; i <= M; i++) { const p = P0[i % P0.length]; rows.forEach(([l, dy], j) => { const x = p.x + p.rx * l, z = p.z + p.rz * l; pos.push(x, fix ? fix(x, z, p.y + dy) : p.y + dy, z); uv.push(metric ? l * vRep : j / (n - 1), i * STEP * (metric ? Math.round(N * STEP * vRep) / (N * STEP) : vRep)); }); }
    for (let i = 0; i < M; i++) if (!skip || !skip(P0[i], P0[(i + 1) % P0.length])) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); return m;
  }
  const speck = (c, w, h, cols, n, s) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[i % cols.length]; c.globalAlpha = .12 + rnd() * .2; const r = s * (0.4 + rnd()); c.fillRect(rnd() * w, rnd() * h, r, r); } c.globalAlpha = 1; };
  const num = TRACKS.indexOf(def) + 1, tile = { beach: 11, snow: 15, night: 11, volcano: 16, jungle: 13, candy: 13, haunt: 16, desert: 17, ocean: 18, sky: 22 }[theme]; // taille en mètres d'un carreau de sol
  const roadTex = imageTex('route' + num, 1024, 1024, (c, w, h) => { c.fillStyle = def.road; c.fillRect(0, 0, w, h); speck(c, w, h, ['#fff', '#000', '#000'], 2600, 4); }, (c, w, h) => {
    c.fillStyle = def.line; c.globalAlpha = .9; for (const y of [0, h / 2]) c.fillRect(w * .486, y, w * .028, h * .26); c.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { c.fillStyle = def.wall[i % 2]; c.fillRect(0, i * h / 6, w * .045, h / 6 + 1); c.fillRect(w * .955, i * h / 6, w * .045, h / 6 + 1); }
  }, true);
  const sideTex = imageTex('sol' + num, 1024, 1024, (c, w, h) => { c.fillStyle = def.side; c.fillRect(0, 0, w, h); speck(c, w, h, night ? ['#fff', '#2b1145', '#ff7ad0'] : theme === 'snow' ? ['#9cc3e6', '#fff', '#c6def2'] : theme === 'beach' ? ['#fff', '#c98f42', '#e0b060'] : ['#fff', '#000', def.wall[0]], 900, 14); }, null, true);
  ribbon([[ROAD, 0], [0, 0], [-ROAD, 0]].reverse().map(a => a), new THREE.MeshLambertMaterial({ map: roadTex, side: THREE.DoubleSide }), 1 / 17);
  const sideMat = new THREE.MeshLambertMaterial({ map: sideTex, side: THREE.DoubleSide });
  for (const d of [-1, 1]) {
    ribbon([[d * (ROAD - .05), -.02], [d * (WALL + 1.2), -.02], [d * (WALL + 5), -1.2], [d * (WALL + 9), -5]], sideMat, 1 / tile, true, { fix: (x, z, y) => { const o = inWay(x, z, 1); return o ? Math.min(y, wayY(o) - .25) : y; } });
    const wallTex = canvasTex(64, 128, (c, w, h) => { c.fillStyle = def.wall[0]; c.fillRect(0, 0, w, h / 2); c.fillStyle = def.wall[1]; c.fillRect(0, h / 2, w, h / 2); }, true);
    const W = WALL + .9, wm = night ? new THREE.MeshBasicMaterial({ map: wallTex, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: wallTex, side: THREE.DoubleSide });
    ribbon([[d * W, -.1], [d * (W - .22), .3], [d * (W - .1), .8], [d * (W + .2), .98], [d * (W + .5), .8], [d * (W + .6), -.1]], wm, 1 / 8, false, { skip: (a, b) => [a, b].some(p => inWay(p.x + p.rx * d * W, p.z + p.rz * d * W, .9)) });
    // les mêmes bords pour chaque chemin, ouverts là où il touche la piste
    for (const w of ways) {
      const V = w.wall + .9; ribbon([[d * (w.road - .05), -.02], [d * (w.wall + 1.2), -.02], [d * (w.wall + 4), -1.2], [d * (w.wall + 7), -5]], sideMat, 1 / tile, true, { Q: w.Q, fix: (x, z, y) => { const m = onMain(x, z); return m.lat < WALL + 1.2 ? Math.min(y, m.y - .3 * (1 - THREE.MathUtils.smoothstep(m.lat, ROAD - 1, ROAD + .5))) : y; } });
      ribbon([[d * V, -.1], [d * (V - .22), .3], [d * (V - .1), .8], [d * (V + .2), .98], [d * (V + .5), .8], [d * (V + .6), -.1]], wm, 1 / 8, false, { Q: w.Q, skip: (a, b) => [a, b].some(p => onMain(p.x + p.rx * d * V, p.z + p.rz * d * V).lat < WALL + .9) });
    }
  }
  for (const w of ways) {
    const dirt = w.cut && canvasTex(256, 256, (c, W, H) => { c.fillStyle = { beach: '#c98f4e', snow: '#7fb6dc', night: '#5b3f9a', volcano: '#8a3b2a', jungle: '#8a5a30', candy: '#ff9cc6', haunt: '#5a4048', desert: '#c98a4a', ocean: '#d9c08a' }[theme] || def.dirt; c.fillRect(0, 0, W, H); for (let i = 0; i < 150; i++) { c.fillStyle = i % 2 ? '#fff' : '#000'; c.globalAlpha = .05 + rnd() * .1; c.beginPath(); c.ellipse(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 9, 0, 0, 7); c.fill(); } c.globalAlpha = 1; c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(W * .2, 0, W * .14, H); c.fillRect(W * .66, 0, W * .14, H); c.fillStyle = 'rgba(255,255,255,.75)'; for (const x of [0, W * .96]) for (let i = 0; i < 4; i++) c.fillRect(x, i * 64, W * .04, 34); }, true);
    ribbon([[-w.road, 0], [0, 0], [w.road, 0]], new THREE.MeshLambertMaterial({ map: dirt || roadTex, side: THREE.DoubleSide }), 1 / (w.cut ? 9 : 17), false, { Q: w.Q, fix: (x, z, y) => y + .02 - .32 * (1 - THREE.MathUtils.smoothstep(onMain(x, z).lat, ROAD - 2, ROAD - .4)) });
    // portique à l'entrée
    const q = w.Q[w.s + 2], txt = w.cut ? 'RACCOURCI' : 'ROUTE BIS', R = w.wall + 1.4, t = canvasTex(1024, 160, (c, W, H) => { c.fillStyle = w.cut ? '#ffd23f' : '#2f7df0'; c.fillRect(0, 0, W, H); c.strokeStyle = '#2a1a2e'; c.lineWidth = 14; c.strokeRect(7, 7, W - 14, H - 14); c.fillStyle = w.cut ? '#2a1a2e' : '#fff'; c.font = '900 104px "Titan One", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, H / 2 + 6); });
    const gate = new THREE.Group(), side = new THREE.MeshLambertMaterial({ color: '#2a1a2e' }), face = new THREE.MeshBasicMaterial({ map: t }), poles = new THREE.Mesh(bake([-1, 1].flatMap(d => [[G.cyl(.45, .55, 8), w.cut ? '#e8262c' : '#fff1d6', [d * R, 3.4, 0]], [G.sph(.8), '#ffd23f', [d * R, 7.7, 0]]])), MATTE()), sign = new THREE.Mesh(new THREE.BoxGeometry(R * 2, R * .32, .4), [side, side, side, side, face, face]); sign.position.y = 6.6; poles.castShadow = true;
    gate.add(poles, sign); gate.position.set(q.x, q.y, q.z); gate.rotation.y = q.h; group.add(gate);
  }

  /* Relief autour de la piste */
  const near = (x, z) => { let b = 1e9, w = 0, y = 0; for (let i = 0; i < N; i += 4) { const q = P[i], d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < b) b = d; const k = 1 / (d * d + 1); w += k; y += k * q.y; } for (const o of ways) for (let i = 0; i <= o.n; i += 4) { const q = o.Q[i], e = Math.hypot(q.x - x, q.z - z) + WALL - o.wall, d = e * e; if (d < b) b = d; const k = 1 / (d * d + 1); w += k; y += k * q.y; } return [Math.sqrt(b), y / w]; };
  const noise = (x, z) => Math.sin(x * .021 + 1) * Math.cos(z * .018) + .5 * Math.sin(x * .05 + z * .043);
  const high = theme === 'sky'; // route au-dessus du vide : des îles, puis plus rien
  const far = (x, z, d, y) => high ? THREE.MathUtils.lerp(-34, y - 2.5 + noise(x * 2, z * 2), THREE.MathUtils.smoothstep(noise(x * 1.95 + 60, z * 1.95) - Math.max(0, d - 34) * .03, .05, .3)) : isle ? Math.max(-9, 5 + noise(x, z) * 4 - Math.max(0, Math.hypot(x, z) - 190) * .16)
    : theme === 'jungle' ? 5 + noise(x, z) * 5 + Math.max(0, d - 60) * .2 : theme === 'candy' ? 5 + noise(x * 1.6, z * 1.6) * 5
    : theme === 'haunt' ? 6 + noise(x, z) * 5 + Math.max(0, d - 60) * .12 : theme === 'desert' ? 6 + noise(x * 1.3, z * 1.3) * 5 : theme === 'ocean' ? 6 + noise(x, z) * 5 + Math.max(0, d - 50) * .25
    : theme === 'snow' ? 6 + noise(x, z) * 6 + Math.max(0, d - 45) * .42 * (1 + .5 * noise(x * 2, z * 2)) : 1 + noise(x, z) * 1.5;
  const height = (x, z) => { const [d, y] = near(x, z), t = THREE.MathUtils.smoothstep(d, WALL + 6, WALL + 42); return [(y - 1.6 - (d < WALL + 6 ? 1.5 : 0)) * (1 - t) + far(x, z, d, y) * t, d, y]; };
  {
    const g = new THREE.PlaneGeometry(900, 900, 110, 110); g.rotateX(-Math.PI / 2); const a = g.attributes.position, uvs = g.attributes.uv, col = [];
    // couleur de sommet : r = nuance, g = part d'herbe ; le reste vient de l'image du sol
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i), z = a.getZ(i), [y, d, y0] = height(x, z); a.setY(i, y); uvs.setXY(i, x / (tile * 1.6), z / (tile * 1.6));
      const grass = theme === 'beach' ? THREE.MathUtils.smoothstep(y + noise(x * 3, z * 3) * .6, 1.6, 3.4) * THREE.MathUtils.smoothstep(d, 22, 34) : high ? THREE.MathUtils.smoothstep(y0 - y, 7, 12) : 0;
      col.push(.5 + noise(x * 2, z * 2) * .33, grass, 0);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const gg = g.toNonIndexed(); gg.computeVertexNormals();
    const gm = new THREE.MeshLambertMaterial({ vertexColors: true, map: sideTex }); const grassTex = theme === 'beach' ? imageTex('herbe', 1024, 1024, (c, w, h) => { c.fillStyle = '#8bbd42'; c.fillRect(0, 0, w, h); }, null, true) : high ? canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#a87c5a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? '#8f6648' : '#bd9270'; c.globalAlpha = .35; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 22, 3 + rnd() * 9, rnd() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; }, true) : sideTex; if (grassTex !== sideTex) gm.addEventListener('dispose', () => grassTex.dispose());
    gm.onBeforeCompile = s => { s.uniforms.grassMap = { value: grassTex }; s.fragmentShader = 'uniform sampler2D grassMap;\n' + s.fragmentShader; s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(texture2D(map, vMapUv).rgb, texture2D(grassMap, vMapUv * .8).rgb, smoothstep(.25, .75, vColor.g)) * (.86 + .28 * vColor.r);'); };
    const m = new THREE.Mesh(gg, gm); m.receiveShadow = true; group.add(m);
  }
  if (theme === 'beach') {
    const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#16b3c8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8df0ea'; c.lineWidth = 3; for (let i = 0; i < 34; i++) { c.globalAlpha = .25 + rnd() * .4; const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 8, x + 28, y); c.stroke(); } c.globalAlpha = 1; }, true); t.repeat.set(70, 70);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshLambertMaterial({ map: t })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.4; group.add(sea);
    anim.push((dt, T) => { t.offset.set(Math.sin(T * .2) * .3, T * .02); sea.position.y = -1.4 + Math.sin(T * .8) * .18; });
    const boat = bake([[G.profile([[-3, 1], [-2.4, -.6], [2.4, -.6], [4, 1.2]], 2.4, .2), '#fff'], [G.cyl(.09, .09, 8), '#8a5a37', [0, 4.6, 0]], [G.cone(2.6, 6.5, 3), '#ff4b3e', [0, 4.8, -.6], [0, 0, 0], [.06, 1, 1]]]), bm = MATTE();
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(boat, bm), a = i / 9 * 6.28 + .3, r = 300 + rnd() * 60; b.position.set(Math.cos(a) * r, -.8, Math.sin(a) * r); b.rotation.y = a; b.scale.setScalar(2.2); group.add(b); anim.push((dt, T) => { b.rotation.z = Math.sin(T + i) * .06; b.position.y = -.8 + Math.sin(T * .9 + i) * .3; }); }
  }

  if (theme === 'volcano') {
    // mer de lave
    const t = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#ff5a14'; c.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { c.globalAlpha = .35 + rnd() * .5; c.fillStyle = i % 3 ? '#ffb02e' : '#a8260e'; const x = rnd() * w, y = rnd() * h, a = 8 + rnd() * 24; for (const dx of [0, -w, w]) for (const dy of [0, -h, h]) { c.beginPath(); c.ellipse(x + dx, y + dy, a, a * .4, rnd() * .5, 0, 7); c.fill(); } } c.globalAlpha = 1; }, true); t.repeat.set(44, 44);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshBasicMaterial({ map: t })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.4; group.add(sea);
    anim.push((dt, T) => { t.offset.set(Math.sin(T * .1) * .2, T * .012); sea.position.y = -1.4 + Math.sin(T * .6) * .2; });
    // le volcan et sa fumée, visibles de tout le circuit
    const V = pts => pts.map(p => new THREE.Vector2(p[0], p[1])), lathe = (pts, n = 26, a = 0, l = 6.2832) => new THREE.LatheGeometry(V(pts), n, a, l), hill = new THREE.Group();
    hill.add(new THREE.Mesh(bake([[lathe([[175, -8], [128, 28]]), '#5b2f45'], [lathe([[128, 28], [84, 68]]), '#6d3548'], [lathe([[84, 68], [52, 112], [40, 146]]), '#85404a'], [lathe([[40, 146], [31, 141], [0, 138]]), '#ffb02e'], ...[.5, 1.5, 2.6, 3.9, 5.2].map((a, i) => [lathe([[176, -6], [129.5, 30], [85.5, 70], [53.5, 114], [41, 147]].slice(i % 2), 2, a, .2 + i % 3 * .05), i % 2 ? '#ff8a1f' : '#ff6414'])]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, emissive: '#3a1010' })));
    hill.position.set(-190, 0, 450); group.add(hill);
    const sm = [...Array(9)].map((_, i) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: ['#7d5a86', '#94689a', '#6a4c74'][i % 3], fog: false, emissive: '#3a1a30' })); hill.add(m); return m; });
    anim.push((dt, T) => sm.forEach((m, i) => { const k = (T * .035 + i / 9) % 1; m.position.set(Math.sin(i * 2.4) * 16 + k * 60, 140 + k * 130, Math.cos(i * 2.4) * 14); m.scale.setScalar((12 + k * 34) * Math.min(1, k * 8, (1 - k) * 5) + .01); }));
  }

  const dessins = DECOR[theme] && planche(theme, group);
  /* Décor instancié */
  const o = new THREE.Object3D();
  function scatter(geo, spots, opt = {}) {
    if (!opt.whole) spots = spots.filter(s => !inWay(s.x, s.z, 2.2)); if (!spots.length) return; opt.mat = opt.mat || MATTE();
    if (spots.length > 8 && !opt.whole) { // découpé en zones : celles qui sont hors de l'écran ne coûtent rien
      const zones = {}; for (const s of spots) { const k = Math.floor(s.x / 95) + '/' + Math.floor(s.z / 95); (zones[k] = zones[k] || []).push(s); }
      for (const k in zones) scatter(geo, zones[k], { ...opt, whole: true }); return;
    }
    const m = new THREE.InstancedMesh(geo, opt.mat, spots.length);
    spots.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(0, s.r || 0, 0); o.scale.setScalar(s.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (s.c) m.setColorAt(i, new THREE.Color(s.c)); });
    m.castShadow = opt.shadow !== false; group.add(m); return m;
  }
  const taken = [];
  let glass; const verre = new THREE.MeshLambertMaterial({ color: '#a8f4ff', transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false, emissive: '#2a7a90' }); // tunnel de verre
  if (def.arches) { const R = WALL + 3.6, g = [0, 1].map(i => SCENERY['arch' + theme](R, i)), m = night ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true, emissive: { snow: '#1c5a66', haunt: '#3a2a4a', ocean: '#2a5a6a' }[theme] || '#000' }); // [position, nombre] : arches à la file, comme un tunnel
    def.arches.flatMap((f, n) => Array.isArray(f) ? [...Array(f[1])].map((_, i) => [Math.round(f[0] * N) + i * (night ? 4 : 3), i]) : [[Math.round(f * N), n]]).forEach(([u, i]) => { const p = at(u), a = new THREE.Mesh(g[i % 2], m); a.position.set(p.x, p.y - 1.6, p.z); a.rotation.y = p.h; a.castShadow = !night; group.add(a); if (theme === 'ocean') { glass = glass || new THREE.CylinderGeometry(R + .3, R + .3, 6.2, 28, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, 0, 3.1); a.add(new THREE.Mesh(glass, verre)); } for (const d of [-1, 1]) taken.push({ x: p.x + p.rx * R * d, z: p.z + p.rz * R * d, g: 5 }); }); }

  /* Panneaux publicitaires, tournés vers les karts qui arrivent */
  { const faces = [['affiche', '#ffc21f', 'MIEL TURBO'], ['affiche2', '#f2662b', 'PIMENT FUSÉE'], ['affiche3', '#7cc8ee', 'GLACE ÉCLAIR']].map(([n, bg, txt]) => new THREE.MeshBasicMaterial({ map: imageTex(n, 1024, 576, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = '#4a1f12'; c.font = '900 125px "Titan One", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, h / 2); }) }));
    const edge = new THREE.MeshLambertMaterial({ color: '#7a3b12' }), geo = new THREE.BoxGeometry(12, 6.75, .4), legs = bake([-4, 4].map(x => [G.cyl(.25, .3, 6), '#7a3b12', [x, -5.6, -.2]])), lm = MATTE();
    def.ads.forEach(([f, side], n) => { const face = faces[(n + num) % 3], p = at(f * N), l = side * (WALL + 9), b = new THREE.Mesh(geo, [edge, edge, edge, edge, face, edge]); b.position.set(p.x + p.rx * l, p.y + 6.4, p.z + p.rz * l); b.rotation.y = p.h + Math.PI + side * .45; if (inWay(b.position.x, b.position.z, 7)) return; b.castShadow = true; b.add(new THREE.Mesh(legs, lm)); group.add(b); taken.push({ x: b.position.x, z: b.position.z, g: 9 }); }); }

  function spots(n, d0, d1, gap, s0 = .8, s1 = 1.3, face) {
    const out = []; for (let k = 0; k < n * 12 && out.length < n; k++) {
      const p = P[Math.floor(rnd() * N)], l = (rnd() < .5 ? -1 : 1) * (d0 + rnd() * (d1 - d0)), x = p.x + p.rx * l, z = p.z + p.rz * l, [y, d, y0] = height(x, z);
      if (d < d0 - 1 || (isle && y < .2) || (high && y < y0 - 6) || taken.some(t => (t.x - x) ** 2 + (t.z - z) ** 2 < (gap + t.g) ** 2)) continue;
      const s = { x, y: y - .15, z, r: face ? Math.atan2(p.x - x, p.z - z) : rnd() * 6.28, s: s0 + rnd() * (s1 - s0), g: gap }; out.push(s); taken.push(s);
    } return out;
  }
  const third = (list, geos) => geos.forEach((g, i) => scatter(g, list.filter((_, j) => j % geos.length === i))), S = SCENERY, tint = (a, cs) => a.map((s, i) => Object.assign(s, { c: cs[i % cs.length] }));
  // piles de pneus derrière les barrières, à l'extérieur des virages
  { const cs = { beach: ['#33303a'], snow: ['#4a4656'], night: ['#e8304a', '#fff', '#33303a'], volcano: ['#2c2630'], jungle: ['#d8362c', '#f2c02c'], candy: ['#ff6f9f', '#ffd84a', '#7fe0f5', '#b79bff', '#9be88a'], haunt: ['#4a3a66', '#ff8a1f'], desert: ['#3a2f2c', '#1fa39a'], ocean: ['#ff7f9f', '#fff4ea', '#ffd84a'], sky: ['#ff9ab8', '#fff', '#8fc8f0'] }[theme], L = [];
    for (let i = 0; i < N; i++) { const q = P[i]; if (Math.abs(q.k) < .017) continue; const l = (q.k > 0 ? -1 : 1) * (WALL + 2.6); L.push({ x: q.x + q.rx * l, y: q.y - .2, z: q.z + q.rz * l, r: q.h, s: 1, c: cs[i % cs.length] }); } scatter(S.tyres(), L, { shadow: false }); }
  // un grand modèle posé au loin, là où le circuit ne passe pas
  const land = (geo, n, s0, s1, d0, d1, mat) => scatter(geo, spots(n, d0, d1, s1 * 5.5, s0, s1, true), mat ? { mat } : {});
  if (theme === 'beach') {
    land(S.lighthouse(), 2, 1.9, 2.1, 34, 50); land(S.wreck(), 3, 1.7, 2.1, 30, 40); land(S.falls('#b09a80', '#9a8670', '#6fbf4a', '#4fc4dc', '#c8f4fa', '#ffffff'), 4, 1.7, 2.3, 36, 60);
    third(spots(15, 26, 36, 5, 1.15, 1.45, true), [S.cabin(), S.cabin('#ef86a6', '#e65f5f', '#fff3da'), S.cabin('#f2cf6a', '#5fb8c8', '#e2382e')]);
    scatter(S.mango(), spots(46, 22, 60, 2.6, 1, 1.7)); scatter(S.palm(), spots(105, 21, 75, 2.2, .9, 1.6)); scatter(S.parasol(), spots(34, 21, 34, 3, 1, 1.3)); scatter(S.rock(), spots(26, 24, 90, 2, .6, 1.8));
  }
  if (theme === 'snow') {
    land(S.falls('#a3a8b8', '#8b93a8', '#ffffff', '#7be0e6', '#d6fbfa', '#ffffff'), 4, 1.8, 2.4, 38, 60); scatter(S.lodge(), spots(12, 28, 38, 7, 1.15, 1.5, true)); scatter(S.pine(), spots(210, 22, 100, 2.2, .9, 1.9)); scatter(S.snowman(), spots(14, 21, 25, 2, .9, 1.2, true)); scatter(S.ice(), spots(44, 21, 60, 2, .9, 2.2));
  }
  if (theme === 'volcano') {
    const glow = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a1c08' }), L = []; for (let i = 6; i < N; i += 16) for (const d of [-1, 1]) { const q = P[i], l = d * (WALL + 2.6); L.push({ x: q.x + q.rx * l, y: q.y - .3, z: q.z + q.rz * l, r: q.h, s: 1 }); }
    scatter(S.torch(), L, { mat: glow, shadow: false }); land(S.falls('#4b3a48', '#3f3040', '#5a3a30', '#ff7a1a', '#ffd23a', '#ffb02e'), 9, 1.7, 2.8, 34, 60, glow);
    scatter(S.geyser(), spots(22, 24, 60, 4, .9, 1.8)); scatter(S.spire(), spots(70, 23, 80, 3, .8, 2)); scatter(S.ember(), spots(44, 21, 50, 2, .8, 1.7), { mat: glow }); scatter(S.redfern(), spots(110, 20, 55, 1.4, .8, 1.7), { shadow: false }); scatter(S.burnt(), spots(34, 21, 60, 2.2, .9, 1.6));
  }
  if (theme === 'jungle') {
    const L = []; for (let i = 6; i < N; i += 22) for (const d of [-1, 1]) { const q = P[i], l = d * (WALL + 2.8); L.push({ x: q.x + q.rx * l, y: q.y - .3, z: q.z + q.rz * l, r: q.h + (d > 0 ? Math.PI : 0) + Math.PI, s: 1.15 }); } scatter(S.lantern(), L, { shadow: false });
    land(S.pyramid(), 5, 1.5, 2.1, 40, 52); land(S.falls('#a8937a', '#8f7c66', '#5fae44', '#5cc0d8', '#d2f6fa', '#ffffff'), 5, 1.8, 2.5, 34, 56);
    scatter(S.tiki(), spots(30, 21, 28, 2.4, .9, 1.5, true)); scatter(S.drum(), spots(34, 20.5, 26, 2, .9, 1.5)); scatter(S.jungleTree(), spots(120, 25, 95, 3.4, 1, 1.9)); scatter(S.palm(), spots(34, 24, 60, 2.4, .8, 1.3)); scatter(S.fern(), spots(150, 20, 60, 1.6, .9, 1.9));
  }
  if (theme === 'candy') {
    const cs = ['#ff8fbf', '#ffd84a', '#7fe0f5', '#b79bff', '#9be88a', '#ff7a6a'], L = []; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + .2, r = 300 + i % 3 * 30; L.push({ x: Math.cos(a) * r, y: 0, z: Math.sin(a) * r, r: i, s: 4 + i % 3 }); } scatter(S.whip(), L, { shadow: false });
    land(S.sundae(), 11, 1.4, 2.2, 32, 52); land(S.falls('#8a5a40', '#7a4a34', '#ff9cc0', '#ff6f9c', '#ffc2d6', '#fff0f5'), 4, 1.7, 2.2, 34, 56);
    scatter(S.cane(), spots(46, 20.5, 45, 2, 1, 1.8, true)); scatter(S.floss(), tint(spots(50, 22, 65, 2.6, 1, 1.9), ['#ffa8cf', '#8fd2f2', '#cda6ee'])); scatter(S.bear(), tint(spots(40, 20.5, 40, 2, .9, 1.7, true), ['#ff9a3a', '#5fd86a', '#ff5f7f', '#5ab4f2', '#ffd23f'])); scatter(S.marsh(), spots(40, 20.5, 45, 1.8, .9, 1.7));
    scatter(S.cupcake(), spots(12, 26, 45, 4.5, 1.1, 1.9)); scatter(S.lolly(), tint(spots(60, 21, 75, 2.6, .9, 1.9, true), cs)); scatter(S.gum(), tint(spots(90, 20, 60, 1.6, .5, 1.3), cs));
    const dg = SCENERY.donut(), dm = MATTE(); for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(dg, dm), a = i * 2.4, R = 50 + i * 22, y = 34 + (i % 3) * 11; b.position.set(Math.cos(a) * R, y, Math.sin(a) * R); b.scale.setScalar(1.8 + i % 3 * .7); group.add(b); anim.push((dt, T) => { b.rotation.set(T * .3 + i, T * .4, 0); b.position.y = y + Math.sin(T * .5 + i) * 3; }); }
  }
  const halo = () => canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const lights = (pts, size) => { const g = new THREE.BufferGeometry(), c = new THREE.Color(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => p.slice(0, 3)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(pts.flatMap(p => { c.set(p[3]); return [c.r, c.g, c.b]; }), 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size, map: halo(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); m.frustumCulled = false; return m; };
  if (high) decorNuages({ def, group, anim, rnd, P, N, near, scatter, spots, land, third });
  if (DECOR[theme]) {
    const line = (step, out, s) => { const L = []; for (let i = 6; i < N; i += step) for (const d of [-1, 1]) { const q = P[i], l = d * (WALL + out); if (inWay(q.x + q.rx * l, q.z + q.rz * l, 1.5)) continue; L.push({ x: q.x + q.rx * l, y: q.y - .3, z: q.z + q.rz * l, r: q.h + (d > 0 ? 0 : Math.PI), s }); } return L; }; // des deux côtés de la piste
    const big = k => { let b = [0, 0, 0]; for (let x = -150; x <= 150; x += 10) for (let z = -150; z <= 150; z += 10) { const d = near(x, z)[0]; if (d > b[2]) b = [x, z, d]; } taken.push({ x: b[0], z: b[1], g: 15 * k }); return { x: b[0], y: height(b[0], b[1])[0], z: b[1], s: k }; }; // au plus loin de la route
    DECOR[theme]({ S, N, P, spots, land, scatter, line, big, group, anim, tint, rnd, glow: lights, dessins });
  }
  if (night) {
    const lit = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#4a3428' }); land(S.carousel(), 4, 1.5, 1.8, 30, 42, lit); third(spots(22, 27, 48, 6, 1.1, 1.7, true), [S.marquee(), S.marquee('#e0304a', '#fff0d2'), S.marquee('#2a9a94', '#fff0d2')]); scatter(S.stall(), spots(16, 21.5, 27, 3, 1.2, 1.5, true), { mat: lit }); scatter(S.stall('#2f8fc4'), spots(16, 21.5, 27, 3, 1.2, 1.5, true), { mat: lit }); scatter(SCENERY.candy(), spots(24, 21, 30, 2.5, 1, 1.5, true), { mat: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#552244' }) });
    const L = []; for (let i = 0; i < N; i += 14) for (const d of [-1, 1]) { const p = P[i], l = d * (WALL + 2.6); L.push({ x: p.x + p.rx * l, y: p.y - .4, z: p.z + p.rz * l }); }
    scatter(SCENERY.lamp(), L, { mat: new THREE.MeshBasicMaterial({ vertexColors: true }), shadow: false });
    group.add(lights(L.map(p => [p.x, p.y + 5.7, p.z, '#ffdf8a']), 9));
    const bulbs = [], cs = ['#ff5fa0', '#ffd84a', '#22e0d0', '#8f7bff']; // guirlandes entre les lampadaires
    for (let i = 0; i + 2 < L.length; i++) { const a = L[i], b = L[i + 2]; for (let k = 1; k < 8; k++) { const t = k / 8; bulbs.push([a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + 5.4 - Math.sin(t * Math.PI) * 1.4, a.z + (b.z - a.z) * t, cs[k % 4]]); } }
    group.add(lights(bulbs, 1.7));
    // gratte-ciel au loin
    const winTex = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#251650'; c.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 10) for (let x = 4; x < w; x += 10) { c.fillStyle = rnd() < .45 ? ['#ffd84a', '#ff9ecf', '#7fe9ff'][Math.floor(rnd() * 3)] : '#37226b'; c.fillRect(x, y, 6, 6); } });
    const B = []; for (let i = 0; i < 90; i++) { const a = rnd() * 6.28, r = 290 + rnd() * 110; B.push([Math.cos(a) * r, Math.sin(a) * r]); }
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: winTex }), B.length); B.forEach(([x, z], i) => { const h = 25 + rnd() * 70; o.position.set(x, h / 2 - 2, z); o.rotation.set(0, rnd(), 0); o.scale.set(14 + rnd() * 12, h, 14 + rnd() * 12); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); }); group.add(bm);
    // grande roue
    const wheel = new THREE.Group(), R = 26, rim = new THREE.Mesh(bake([[G.tor(R, .5, 48), '#ff3f8e'], [G.tor(R * .62, .3, 40), '#22e0d0'], ...[...Array(8)].map((_, i) => [G.box(R * 2, .35, .35), '#ffd84a', [0, 0, 0], [0, 0, i * Math.PI / 8]])]), new THREE.MeshBasicMaterial({ vertexColors: true })); wheel.add(rim);
    const cab = bake([[G.round(3.4, 3, 3, .6), '#fff']]); const cabs = [...Array(16)].map((_, i) => { const c = new THREE.Mesh(cab, new THREE.MeshLambertMaterial({ color: cs[i % 4], emissive: cs[i % 4], emissiveIntensity: .45 })); wheel.add(c); return c; });
    wheel.add(lights([...Array(48)].map((_, i) => [Math.cos(i / 48 * 6.283) * R, Math.sin(i / 48 * 6.283) * R, .7, '#fff2a8']), 5));
    let best = [0, 0, 0]; for (let x = -160; x <= 160; x += 10) for (let z = -160; z <= 160; z += 10) { const d = near(x, z)[0]; if (d > best[2]) best = [x, z, d]; }
    wheel.position.set(best[0], R + 6, best[1]); const legs = new THREE.Mesh(bake([[G.cyl(.7, .9, R + 10), '#8f7bff', [9, (R + 6) / 2, 2.5], [0, 0, .33]], [G.cyl(.7, .9, R + 10), '#8f7bff', [-9, (R + 6) / 2, 2.5], [0, 0, -.33]]]), new THREE.MeshBasicMaterial({ vertexColors: true })); legs.position.set(best[0], 0, best[1]); group.add(wheel, legs);
    anim.push((dt, T) => { wheel.rotation.z = T * .12; cabs.forEach((c, i) => { const a = i / 16 * 6.283; c.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); c.rotation.z = -wheel.rotation.z; }); });
    // montagnes russes, au bord du circuit
    for (const [z0, side] of [[-196, -1], [232, 1]]) {
      const hill = t => 7 + 21 * Math.pow(Math.sin(t * Math.PI * 3.5 + .5), 2) * (1 - t * .45), V3 = (x, y, z) => new THREE.Vector3(x, y, z), pts = [...Array(61)].map((_, i) => V3(-130 + i / 60 * 260, hill(i / 60), z0 + Math.sin(i / 60 * 6.28) * 8)), c = new THREE.CatmullRomCurve3(pts), parts = [[new THREE.TubeGeometry(c, 160, .5, 5), '#ff5fd0'], [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(p.x, p.y, p.z + 3))), 160, .5, 5), '#8f7bff']];
      pts.forEach((p, i) => { if (i % 2) return; const h = p.y + 3; for (const dz of [0, 3]) parts.push([G.box(.6, h, .6), '#7a4630', [p.x, h / 2 - 3, p.z + dz]]); parts.push([G.box(.4, .4, 3.4), '#a8643c', [p.x, p.y - .6, p.z + 1.5]]); if (i < 59) { const n = pts[i + 2], w = Math.hypot(n.x - p.x, h * .8); parts.push([G.box(w, .4, .4), '#653826', [(p.x + n.x) / 2, h * .4 - 3, p.z], [0, 0, Math.atan2(h * .8, n.x - p.x)]]); } });
      group.add(new THREE.Mesh(bake(parts), new THREE.MeshBasicMaterial({ vertexColors: true })), lights(pts.flatMap((p, i) => { const q = pts[i + 1] || p; return [0, .5].map(t => [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t + 1, p.z, ['#ffe9a0', '#ff9ae0'][i % 2]]); }), 4));
      const car = bake([0, 1, 2, 3].map(i => [G.round(3.4, 2.4, 3.4, .5), ['#ffd23f', '#22e0d0'][i % 2], [i * 3.8 - 5.7, 1.8, 1.5]])), cm = new THREE.Mesh(car, new THREE.MeshBasicMaterial({ vertexColors: true })), a = new THREE.Vector3(), b = new THREE.Vector3(); group.add(cm);
      anim.push((dt, T) => { const t = (Math.sin(T * .22 * side) + 1) / 2 * .9 + .05; c.getPoint(t, a); c.getPoint(t + .01, b); cm.position.copy(a); cm.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); });
    }
    // feux d'artifice
    for (let n = 0; n < 5; n++) { const k = 70, f = lights([...Array(k)].map((_, i) => { const y = 1 - 2 * (i + .5) / k, r = Math.sqrt(1 - y * y), a = i * 2.4; return [Math.cos(a) * r, y, Math.sin(a) * r, [cs[n % 4], '#fff2c0'][i % 3 ? 0 : 1]]; }), 7), m = f.material; let was = 2; group.add(f);
      anim.push((dt, T) => { const t = (T * .42 + n * .37) % 1; if (t < was) { const a = rnd() * 6.28, r = 210 + rnd() * 60; f.position.set(Math.cos(a) * r, 95 + rnd() * 45, Math.sin(a) * r); } was = t; f.scale.setScalar(34 * (1 - Math.pow(1 - t, 3)) + .01); m.opacity = Math.max(0, 1 - t * 1.25); }); }
  } else if (!['volcano', 'candy', 'haunt', 'ocean', 'sky'].includes(theme)) {
    // montgolfières
    const bal = [['#ff4b3e', '#fff1d6'], ['#ffc21f', '#12a594'], ['#ff5fa0', '#fff']].map(cs => bake([...[...Array(12)].map((_, i) => [new THREE.SphereGeometry(6, 2, 14, i / 12 * 6.283, .5236), cs[i % 2], [0, 0, 0], [0, 0, 0], [1, 1.15, 1]]), [G.cyl(1, .8, 1.4), '#a8743f', [0, -9, 0]], ...[-1, 1].map(d => [G.cyl(.05, .05, 3), '#5a3018', [d * .8, -7.2, 0]])]));
    for (let i = 0; i < 7; i++) { const b = new THREE.Mesh(bal[i % 3], MATTE()), a = i * 2.4, r = 60 + i * 28; b.position.set(Math.cos(a) * r, 48 + (i % 3) * 12, Math.sin(a) * r); group.add(b); const y = b.position.y; anim.push((dt, T) => { b.position.y = y + Math.sin(T * .4 + i) * 2.5; }); }
  }

  /* Tribune et public au départ : les huit animaux, toujours tournés vers la caméra, animés par la carte graphique */
  { const F = [], G3 = [], cols = ['#ff4b3e', '#ffc21f', '#1fb5ff', '#58b947', '#ff5fa0', '#8f7bd6'], time = { value: 0 }; let last = 0;
    for (let i = 2; i < 34; i++) for (const d of [-1, 1]) { const p = P[i], g = WALL + 3.9; G3.push({ x: p.x + p.rx * g * d, y: p.y - .15, z: p.z + p.rz * g * d, r: p.h + (d < 0 ? Math.PI : 0) });
      for (let row = 0; row < 3; row++) { const l = d * (WALL + 2.4 + row * 1.5), c = (last + 1 + Math.floor(rnd() * 6)) % 8; last = c; F.push({ x: p.x + p.rx * l + rnd() * .4, y: p.y - .15 + row * .9, z: p.z + p.rz * l + rnd() * .4, r: rnd() * 6, c: cols[c % 6], cell: c, s: 2.35 + rnd() * .45 }); } }
    const w = STEP + .5, dark = night ? '#3a2f66' : '#8a5a37', top = night ? '#54458c' : '#b67c4b';
    scatter(bake([0, 1].flatMap(k => { const h = .9 * (k + 1), x = .1 + k * 1.5; return [[G.box(1.5, h + 1.2, w), dark, [x, h / 2 - .7, 0]], [G.box(1.6, .12, w), top, [x, h - .05, 0]]]; })), G3, { shadow: false });
    const pions = scatter(SCENERY.fan(), F.map(f => ({ ...f, s: .95 })), { shadow: false, whole: true }); pions.frustumCulled = false; // en attendant l'image
    loadImage('foule.webp').then(img => {
      const map = new THREE.Texture(img); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true;
      const mat = new THREE.MeshBasicMaterial({ map, alphaTest: .45, color: { night: '#c9bdf0', volcano: '#ffdcc8', haunt: '#c4c8ee', ocean: '#d4f0ff' }[theme] || '#fff' }), geo = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
      geo.setAttribute('foule', new THREE.InstancedBufferAttribute(new Float32Array(F.flatMap(f => [f.cell % 4, 1 - Math.floor(f.cell / 4), f.r])), 3));
      mat.onBeforeCompile = s => { s.uniforms.temps = time; s.vertexShader = 'attribute vec3 foule; uniform float temps;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv + foule.xy) / vec2(4., 2.);').replace('#include <project_vertex>', `
        vec4 pied = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.); float taille = length(instanceMatrix[1].xyz), saut = abs(sin(temps * 4.6 + foule.z)), pench = sin(temps * 2.3 + foule.z * 2.) * .1;
        vec2 vers = normalize(cameraPosition.xz - pied.xz), q = position.xy * vec2(1.04 - saut * .06, .95 + saut * .08) * taille; q.x += q.y * pench; q.y += saut * .42;
        vec4 mvPosition = viewMatrix * vec4(pied.xyz + vec3(vers.y, 0., -vers.x) * q.x + vec3(0., q.y, 0.), 1.); gl_Position = projectionMatrix * mvPosition;`); };
      const m = scatter(geo, F.map(f => ({ ...f, c: null, r: 0 })), { mat, shadow: false, whole: true }); m.frustumCulled = false; group.remove(pions); pions.geometry.dispose();
    }, () => { });
    anim.push((dt, T) => { time.value = T % 1000; }); }

  /* Arche et damier de départ */
  const place = (m, p, l = 0, y = 0) => { m.position.set(p.x + p.rx * l, p.y + y, p.z + p.rz * l); m.rotation.y = p.h; group.add(m); return m; };
  const chk = canvasTex(256, 64, (c, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { c.fillStyle = (x + y) % 2 ? '#1d1820' : '#fff'; c.fillRect(x * 16, y * 16, 16, 16); } });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD * 2, 4).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: chk, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); place(line, P[0], 0, .04);
  const banner = canvasTex(1024, 160, (c, w, h) => { c.fillStyle = '#e8262c'; c.fillRect(0, 0, w, h); for (let x = 0; x < 64; x++) for (const y of [0, h - 16]) { c.fillStyle = (x + (y ? 1 : 0)) % 2 ? '#1d1820' : '#fff'; c.fillRect(x * 16, y, 16, 16); } c.fillStyle = '#ffd23f'; c.font = '900 96px "Titan One", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ZINZIN KART', w / 2, h / 2 + 4); });
  const arch = new THREE.Group(), post = new THREE.Mesh(bake([-1, 1].flatMap(d => [[G.cyl(.75, .9, 10), '#fff1d6', [d * (WALL + 1.6), 4.6, 0]], [G.cyl(.8, .8, 1), '#e8262c', [d * (WALL + 1.6), 3, 0]], [G.cyl(.8, .8, 1), '#e8262c', [d * (WALL + 1.6), 6, 0]], [G.sph(1.2), '#ffd23f', [d * (WALL + 1.6), 10.2, 0]]])), MATTE()); post.castShadow = true;
  const bn = new THREE.Mesh(new THREE.BoxGeometry(WALL * 2 + 3, 4, .5), [0, 0, 0, 0, 1, 1].map(i => i ? new THREE.MeshBasicMaterial({ map: banner }) : new THREE.MeshLambertMaterial({ color: '#b51a20' }))); bn.position.y = 8.6; arch.add(post, bn); place(arch, P[0]);

  /* Panneaux de virage */
  { const mk = f => canvasTex(256, 96, (c, w, h) => { c.fillStyle = def.wall[0]; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 16; c.lineJoin = 'round'; for (let i = 0; i < 3; i++) { const x = 60 + i * 68; c.beginPath(); c.moveTo(x - 14 * f, 20); c.lineTo(x + 14 * f, 48); c.lineTo(x - 14 * f, 76); c.stroke(); } });
    const ms = { 1: new THREE.MeshBasicMaterial({ map: mk(1) }), '-1': new THREE.MeshBasicMaterial({ map: mk(-1) }) }, geo = new THREE.BoxGeometry(6, 2.2, .25);
    for (let i = 0; i < N; i += 7) { const q = at(i); if (Math.abs(q.k) < .024) continue; const side = q.k > 0 ? -1 : 1; if (inWay(q.x + q.rx * side * (WALL + 2.4), q.z + q.rz * side * (WALL + 2.4), 4)) continue; const s = new THREE.Mesh(geo, ms[q.k > 0 ? 1 : -1]); place(s, q, side * (WALL + 2.4), 1.9); s.rotation.y = q.h + Math.PI + side * .75 * -1; } }

  /* Tremplins et accélérateurs */
  const ramps = [...def.ramps.map(([f, l, wing]) => ({ i: Math.round(f * N), l, wing, ...(wing ? { len: 8, w: ROAD, h: 3.4 } : { len: 5, w: 5.5, h: 2.1 }) })), ...ways.filter(w => w.ramp).map(w => ({ ...w.ramp, l: 0, w: w.road, way: w }))].map(r => { // wing : grand tremplin bleu, toute la largeur, qui ouvre le deltaplane
    const { l, wing } = r, at = i => (r.way ? r.way.Q[i] : path.at(i)), a = at(r.i), pos = [], uv = [], idx = [];
    for (let k = 0; k <= r.len; k++) { const p = at(r.i + k), y = p.y + r.h * k / r.len; for (const s of [-1, 1]) { pos.push(p.x + p.rx * (l + s * r.w), y + .05, p.z + p.rz * (l + s * r.w), p.x + p.rx * (l + s * r.w), p.y - .1, p.z + p.rz * (l + s * r.w)); uv.push(s > 0 ? 1 : 0, k / r.len * 2, s > 0 ? 1 : 0, k / r.len * 2); } if (k < r.len) { const b = k * 4; idx.push(b, b + 2, b + 4, b + 2, b + 6, b + 4, b, b + 4, b + 1, b + 1, b + 4, b + 5, b + 2, b + 3, b + 6, b + 3, b + 7, b + 6); } else { const b = k * 4; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const t = canvasTex(256, 128, (c, w, h) => { c.fillStyle = wing ? '#1f8fe8' : '#ffc21f'; c.fillRect(0, 0, w, h); c.strokeStyle = wing ? '#8ff6ff' : '#e8262c'; c.lineWidth = 26; c.beginPath(); c.moveTo(20, h - 15); c.lineTo(w / 2, 25); c.lineTo(w - 20, h - 15); c.stroke(); }, true);
    group.add(new THREE.Mesh(g, wing ? new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }) : new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }))); if (wing) anim.push((dt, T) => { t.offset.y = -(T * 1.2 % 1); }); return r;
  });
  const padTex = canvasTex(128, 256, (c, w, h) => { c.fillStyle = '#ff5a1f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffe84a'; c.lineWidth = 20; for (let i = 0; i < 4; i++) { const y = i * 64 + 48; c.beginPath(); c.moveTo(14, y); c.lineTo(w / 2, y - 34); c.lineTo(w - 14, y); c.stroke(); } }, true);
  const padMat = new THREE.MeshBasicMaterial({ map: padTex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); anim.push((dt, T) => { padTex.offset.y = -(T * 1.6 % 1); });
  const spot = w => f => Math.round(w.s + (w.e - w.s) * f), pads = [...def.pads.map(([f, l]) => ({ i: Math.round(f * N), l })), ...ways.filter(w => !w.cut).flatMap(w => [[.12, -2.5], [.8, 2.5]].map(([f, l]) => ({ i: spot(w)(f), l, way: w })))].map(({ i, l, way }) => { const at = j => (way ? way.Q[j] : path.at(j)), p = at(i); const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 7).rotateX(-Math.PI / 2).rotateY(Math.PI), padMat); place(m, p, l, .06); m.rotation.order = 'YXZ'; m.rotation.x = -Math.atan2(at(i + 1).y - at(i - 1).y, 2 * STEP); return { i, l, way }; });

  /* Obstacles qui traversent la piste ; leur place ne dépend que du temps de course, donc identique pour tous en ligne */
  const gens = (def.gens || []).map(([f, amp, w, q = 0], n) => ({ i: Math.round(f * N), amp, w, n, k: GENS[theme][q], at: t => Math.sin(t * w + n * 1.9) * amp }));
  const rond = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ombre = new THREE.MeshBasicMaterial({ color: '#1a1030', transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, alphaMap: canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) });
  for (const g of gens) {
    const { k } = g, p = at(g.i), b = new THREE.Group(), m = k.objet ? danger(k.objet, k.move) : dessins.seul(...k.dessin); b.add(m); b.rotation.y = p.h + Math.PI; group.add(b);
    if (k.objet) { const q = new THREE.Mesh(rond, ombre), l = Math.min(4.6, k.objet[1]); q.scale.set(l, 1, l * .6); q.position.y = .1; q.renderOrder = -1; b.add(q); }
    anim.push((dt, T) => { const x = g.at(W.clock); b.position.set(p.x + p.rx * x, p.y, p.z + p.rz * x); m.position.set(0, 0, 0); k.move(m, T, g.n, x); });
  }

  /* Boîtes à objets et pièces */
  const boxes = def.boxes.flatMap(f => [-6, -3, 0, 3, 6].map(l => { const i = Math.round(f * N), p = at(i); return { i, x: p.x + p.rx * l, y: p.y + 1.15, z: p.z + p.rz * l, l, t: 0 }; })).concat(ways.filter(w => !w.cut).flatMap(w => [-4.2, -1.4, 1.4, 4.2].map(l => { const p = w.Q[spot(w)(.45)]; return { i: Math.round(p.at), x: p.x + p.rx * l, y: p.y + 1.15, z: p.z + p.rz * l, l, t: 0, way: w }; })));
  const boxTex = canvasTex(128, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffd23f'); g.addColorStop(.5, '#ff5fa0'); g.addColorStop(1, '#27a7e0'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#fff'; c.font = '900 92px "Titan One", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', w / 2, h / 2 + 6); });
  const boxMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1.5, 1.5), new THREE.MeshBasicMaterial({ map: boxTex, transparent: true, opacity: .9 }), boxes.length);
  const coins = def.coins.flatMap((f, n) => [0, 1, 2, 3, 4].map(j => { const i = Math.round(f * N) + j * 3, p = at(i), l = (n % 2 ? 1 : -1) * (4.5 - j * 1.6); return { i, x: p.x + p.rx * l, y: p.y + .9, z: p.z + p.rz * l, l, t: 0 }; })).concat(ways.flatMap(w => [0, 1, 2, 3, 4].map(j => { const p = w.Q[spot(w)(w.cut ? .72 : .6) + j * 3], l = w.cut ? 0 : 3.4 - j * 1.7; return { i: Math.round(p.at), x: p.x + p.rx * l, y: p.y + .9, z: p.z + p.rz * l, l, t: 0, way: w }; })));
  const coinMesh = new THREE.InstancedMesh(bake([[G.cyl(.62, .62, .16, 20), '#ffc21f', [0, 0, 0], [Math.PI / 2, 0, 0]], [G.cyl(.42, .42, .2, 20), '#ffe574', [0, 0, 0], [Math.PI / 2, 0, 0]]]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, emissive: '#7a4a00', emissiveIntensity: .5 }), coins.length);
  for (const m of [boxMesh, coinMesh]) { m.frustumCulled = false; group.add(m); }
  anim.push((dt, T) => {
    boxes.forEach((b, i) => { b.t = Math.max(0, b.t - dt); o.position.set(b.x, b.y + Math.sin(T * 2 + i) * .15, b.z); o.rotation.set(.5, T * 1.4 + i, .3); o.scale.setScalar(b.t > .3 ? 0.0001 : 1 - b.t / .3 + .0001); o.updateMatrix(); boxMesh.setMatrixAt(i, o.matrix); });
    coins.forEach((b, i) => { b.t = Math.max(0, b.t - dt); o.position.set(b.x, b.y, b.z); o.rotation.set(0, T * 3 + i * .4, 0); o.scale.setScalar(b.t > .3 ? 0.0001 : 1); o.updateMatrix(); coinMesh.setMatrixAt(i, o.matrix); });
    boxMesh.instanceMatrix.needsUpdate = coinMesh.instanceMatrix.needsUpdate = true;
  });

  /* Ciel et lumières */
  const skyT = imageTex('ciel' + num, 1536, 1280, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h * .9); def.sky.forEach((k, i) => g.addColorStop(i / 2, k)); c.fillStyle = g; c.fillRect(0, 0, w, h); }, null, true); skyT.wrapT = THREE.ClampToEdgeWrapping; skyT.repeat.x = 3;
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24, 0, Math.PI * 2, 0, Math.PI * 100 / 180), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -10; group.add(sky);
  const sun = new THREE.DirectionalLight(def.sun[0], def.sun[1]); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; const sc = sun.shadow.camera; sc.left = sc.bottom = -48; sc.right = sc.top = 48; sc.near = 10; sc.far = 260;
  group.add(sun, sun.target, new THREE.HemisphereLight(def.hemi[0], def.hemi[1], def.hemi[2]));
  // particules d'ambiance : [couleur, nombre, taille, vitesse verticale]
  const air = { snow: ['#fff', 700, .22, -5], volcano: ['#ffb84a', 320, .2, 3.5], jungle: ['#ff9ec4', 200, .2, -1.6], candy: ['#fff6b8', 300, .24, -1.2], haunt: ['#b8ffd0', 220, .22, .8], desert: ['#ffe9bf', 180, .16, -.4], ocean: ['#e8fdff', 420, .26, 3], sky: ['#fff', 160, .24, -.7] }[theme];
  if (air) { const n = air[1], a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = rnd() * 60; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: air[0], size: air[2] * (DECOR[theme] ? 2 : 1), map: DECOR[theme] ? halo() : null, depthWrite: !DECOR[theme], transparent: true, opacity: .9 })); m.frustumCulled = false; group.add(m);
    anim.push((dt, T, cam) => { for (let i = 0; i < n; i++) { a[i * 3 + 1] += dt * air[3]; a[i * 3] += Math.sin(T + i) * dt; for (let k = 0; k < 3; k++) { const c = cam.position.getComponent(k) - 30; a[i * 3 + k] = c + ((a[i * 3 + k] - c) % 60 + 60) % 60; } } g.attributes.position.needsUpdate = true; }); }

  const W = { def, clock: 0, group, ...path, ways, ramps, gens, pads, boxes, coins, sun, sky,
    fog: new THREE.Fog(def.fog, ...def.fogD),
    update(dt, T, cam, focus) { for (const f of anim) f(dt, T, cam); sky.position.copy(cam.position); sun.target.position.copy(focus); sun.position.copy(focus).add(o.position.set(...def.sun[2])); },
    /* Hauteur du sol à une position (échantillon fractionnaire u, écart latéral l). */
    ground(u, l) { const i = Math.floor(u), t = u - i, y = at0(i).y * (1 - t) + at0(i + 1).y * t; for (const r of ramps) { if (r.way) continue; let d = u - r.i; if (d < -N / 2) d += N; if (d > N / 2) d -= N; if (d >= 0 && d <= r.len && Math.abs(l - r.l) < r.w) return y + r.h * d / r.len; } return y; },
    /* La même chose sur un chemin en plus. */
    groundWay(w, u, l) { const y = wayY({ w, u }), r = w.ramp, d = r ? u - r.i : -1; return d >= 0 && d <= r.len && Math.abs(l) < w.road ? y + r.h * d / r.len : y; },
    dispose() { group.traverse(m => { if (m.geometry) m.geometry.dispose(); for (const x of m.material ? [].concat(m.material) : []) { if (x.map) x.map.dispose(); x.dispose(); } }); }
  };
  return W;
  function at0(i) { return P[((i % N) + N) % N]; }
}
