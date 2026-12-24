/* Construit un plateau en 3D à partir de ses données (boards.js), avec les modèles du kart (G, bake, SCENERY, imageTex). */
'use strict';

// Une couleur ET un dessin par sorte de case, pour les reconnaître sans bien voir les couleurs.
const CASES = {
  depart: { c: '#ffffff', name: 'Départ', txt: 'tout le monde part d\'ici' },
  bleue: { c: '#2f7df0', name: 'Bleue', txt: '+3 pièces' },
  rouge: { c: '#e8262c', name: 'Rouge', txt: '-3 pièces' },
  surprise: { c: '#2fa84a', name: 'Surprise', txt: 'un événement' },
  boutique: { c: '#ffc21f', name: 'Boutique', txt: 'acheter un objet' },
  duel: { c: '#7b4fd6', name: 'Duel', txt: 'défier un joueur' },
  tremplin: { c: '#ff8a1f', name: 'Tremplin', txt: 'saute plus loin' },
};
// Dessins des cases : une image de 3 × 2, prête avant le menu. Sans elle, on garde les symboles simples dessinés ici.
const CASE_ART = new Image(), CASE_CELL = ['bleue', 'rouge', 'surprise', 'boutique', 'duel', 'tremplin']; CASE_ART.ready = new Promise((ok) => { CASE_ART.onload = CASE_ART.onerror = ok; }); CASE_ART.src = new URL('../img/cases.webp', document.currentScript.src).href;
function drawCase(c, S, type) { // dessin vu de dessus, dans un carré de côté S
  const cell = CASE_CELL.indexOf(type); if (cell >= 0 && CASE_ART.naturalWidth) return c.drawImage(CASE_ART, cell % 3 * 256, Math.floor(cell / 3) * 256, 256, 256, 0, 0, S, S);
  const u = S / 100, P = (pts, close = true) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * u, y * u) : c.moveTo(x * u, y * u))); if (close) c.closePath(); }, disc = (x, y, r) => { c.beginPath(); c.arc(x * u, y * u, r * u, 0, 7); };
  const ink = '#2a1a2e'; c.fillStyle = CASES[type].c; c.fillRect(0, 0, S, S); c.lineJoin = c.lineCap = 'round'; c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 9 * u;
  if (type === 'bleue') { P([[50, 24], [50, 76]], false); c.lineWidth = 17 * u; c.stroke(); P([[24, 50], [76, 50]], false); c.stroke(); }
  if (type === 'rouge') { P([[24, 50], [76, 50]], false); c.lineWidth = 17 * u; c.stroke(); }
  if (type === 'surprise') { c.fillRect(27 * u, 46 * u, 46 * u, 32 * u); c.fillRect(22 * u, 34 * u, 56 * u, 13 * u); c.fillStyle = CASES[type].c; c.fillRect(46 * u, 34 * u, 8 * u, 44 * u); c.lineWidth = 6 * u; for (const d of [-1, 1]) { c.beginPath(); c.ellipse((50 + d * 10) * u, 26 * u, 10 * u, 6 * u, d * .5, 0, 7); c.stroke(); } }
  if (type === 'boutique') { c.fillStyle = c.strokeStyle = ink; P([[27, 40], [73, 40], [78, 79], [22, 79]]); c.fill(); c.lineWidth = 7 * u; c.beginPath(); c.arc(50 * u, 40 * u, 14 * u, Math.PI, 0); c.stroke(); c.fillStyle = CASES[type].c; disc(50, 59, 8); c.fill(); }
  if (type === 'duel') for (const d of [-1, 1]) { const X = (x) => 50 + d * x; P([[X(-27), 24], [X(20), 71]], false); c.lineWidth = 9 * u; c.stroke(); P([[X(4), 74], [X(24), 54]], false); c.lineWidth = 8 * u; c.stroke(); disc(X(27), 78, 5); c.fill(); }
  if (type === 'tremplin') for (const y of [30, 50, 70]) { P([[28, y + 9], [50, y - 9], [72, y + 9]], false); c.lineWidth = 10 * u; c.stroke(); }
  if (type === 'depart') { c.fillStyle = ink; c.fillRect(29 * u, 22 * u, 6 * u, 58 * u); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : ink; c.fillRect((35 + i * 10) * u, (24 + j * 10) * u, 10 * u, 10 * u); } c.strokeStyle = ink; c.lineWidth = 2 * u; c.strokeRect(35 * u, 24 * u, 40 * u, 30 * u); }
}

/* Objets d'après les dessins : Couronne, pièce à la mangue et boutique */
const CROWN = () => {
  const N = 90, top = (a) => { const t = Math.abs(((a / 6.2832 * 5) % 1 + 1) % 1 - .5) * 2; return .06 + .62 * t ** 1.6; }, wall = (r, dr, flip) => { // paroi évasée, découpée en cinq pointes
    const pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, h = top(a); for (const y of [-.2, h * .5, h]) { const R = r + (y + .2) * dr; pos.push(Math.sin(a) * R, y, Math.cos(a) * R); } }
    for (let i = 0; i < N; i++) for (const k of [0, 1]) { const p = i * 3 + k, q = p + 3; idx.push(...(flip ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }, gold = '#ffc62a', light = '#ffdc62', at = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  return bake([[wall(.6, .2), gold], [wall(.55, .2, true), '#e09a10'], [G.cyl(.6, .57, .2, 36), gold, [0, -.28, 0]], [G.sph(.54, 20, 8), '#c4123c', [0, -.2, 0], [0, 0, 0], [1, .28, 1]],
    [G.tor(.59, .075, 40), light, [0, -.38, 0], [Math.PI / 2, 0, 0]], [G.tor(.62, .05, 40), light, [0, -.14, 0], [Math.PI / 2, 0, 0]], ...[...Array(10)].map((_, i) => [G.sph(.045, 8, 6), light, at(i / 10 * 6.2832 + .314, .61, -.26)]),
    ...[0, 1, 2, 3, 4].flatMap((i) => { const a = i / 5 * 6.2832; return [[G.sph(.125, 14, 10), light, at(a, .77, .76)], [G.cyl(.14, .15, .05, 20), light, at(a, .69, .12), [Math.PI / 2, 0, -a], [.9, 1, 1.15]], [G.sph(.115, 7, 6), ['#e3143c', '#1e8f3e', '#1f6fe0', '#e3143c', '#1f6fe0'][i], at(a, .71, .12), [0, a, 0], [.86, 1.15, .55]]]; })]);
};
const MANGO_COIN = (r = .26) => bake([[G.cyl(r, r, .07, 24), '#ffc21f', [0, 0, 0]], ...[-1, 1].flatMap((d) => [[G.tor(r * .86, r * .12, 24), '#ffdc62', [0, d * .035, 0], [Math.PI / 2, 0, 0]], [G.sph(r * .42, 12, 8), '#f79a12', [0, d * .036, r * .06], [0, .6, 0], [1.15, .22, .86]], [G.sph(r * .2, 8, 6), '#3fa845', [r * .2, d * .038, -r * .42], [0, .5, 0], [1.2, .25, .55]]])]);
const SHOP = () => { // auvent rayé à festons, comptoir en planches, caisse de mangues
  const wood = '#a8683a', dark = '#8a4f28', pale = '#c98a50', stripe = (i) => (i % 2 ? '#ffcf3a' : '#e03038'), W = 4.2, n = 7, w = W / n;
  return bake([[G.box(3.7, .2, 1.7), dark, [0, .1, 0]], ...[...Array(9)].map((_, i) => [G.round(.41, 1.2, .16, .04), i % 2 ? wood : '#b57445', [-1.64 + i * .41, .68, .74]]), [G.box(.16, 1.2, 1.5), wood, [-1.78, .68, 0]], [G.box(.16, 1.2, 1.5), wood, [1.78, .68, 0]], [G.round(4.1, .22, 2, .07), pale, [0, 1.38, 0]],
    ...[-1.75, 1.75].flatMap((x) => [[G.box(.24, 2.1, .24), dark, [x, 2.4, .72]], [G.box(.24, 2.4, .24), dark, [x, 2.55, -.72]]]), [G.round(4.4, .3, .5, .08), pale, [0, 4.16, -.35]],
    ...[...Array(n)].flatMap((_, i) => { const x = -W / 2 + w * (i + .5); return [[G.box(w, .1, 1.75), stripe(i), [x, 3.72, .5], [.5, 0, 0]], [G.box(w, .1, .95), stripe(i), [x, 3.86, -.88], [-.55, 0, 0]], [G.box(w, .34, .1), stripe(i), [x, 3.16, 1.3]], [G.cyl(w / 2, w / 2, .1, 16), stripe(i), [x, 3, 1.3], [Math.PI / 2, 0, 0]]]; }),
    [G.round(1.15, .75, .8, .05), pale, [-1.05, .4, 1.35]], [G.box(1, .1, .66), dark, [-1.05, .76, 1.35]], ...[[-1.35, 1.2], [-1, 1.45], [-.72, 1.2], [-1.05, 1.15]].map(([x, z], i) => [G.sph(.23, 10, 8), i % 2 ? '#ffb01f' : '#ff8a2a', [x, .88 + i % 2 * .08, z], [0, i, 0], [1.2, .9, .9]]),
    ...[['#e8262c', .2], ['#2f7df0', .85], ['#2fa84a', 1.45]].map(([c, x], i) => [G.sph(.24, 10, 8), c, [x, 1.72, .15 - i % 2 * .25]])]);
};

function buildBoard(board) {
  const def = board.def, group = new THREE.Group(), anim = [], N = board.cases.length, { smoothstep, lerp } = THREE.MathUtils;
  const shade = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; }, o = new THREE.Object3D();
  const many = (geo, mat, list, cast) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, r = 0, s = 1], i) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; return shade(m, cast); };

  /* Relief : bosses douces, chemins aplanis, rivière creusée, bord de l'île sous l'eau (mer à y = 0) */
  const line = board.traces.flat(), [LX, LZ] = def.ile, bridge = new Set(); for (let i = def.pont[0]; i <= def.pont[1]; i++) bridge.add(i);
  const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
  const river = (x, z) => Math.min(...def.riviere.slice(1).map((b, i) => seg(x, z, def.riviere[i], b))), noise = (x, z) => Math.sin(x * .31 + 1) * Math.cos(z * .27) + .5 * Math.sin(x * .7 + z * .6);
  const edge = (x, z) => Math.hypot(x / LX, z / LZ) + Math.sin(Math.atan2(z, x) * 5 + 1) * .025 + Math.sin(Math.atan2(z, x) * 9) * .015, beach = (x) => smoothstep(x, def.plage - 2, def.plage + 3);
  const ground = (x, z) => {
    let d = 1e9, y = 0; for (const q of line) { const k = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (k < d) { d = k; y = q[2]; } } d = Math.sqrt(d);
    const e = edge(x, z), [fx, fz] = def.cascade, hill = 3.4 * Math.exp(-((x - fx) ** 2 / 26 + (z - fz + 2.6) ** 2 / 7));
    let h = lerp(1.35 + noise(x, z) * .32 + hill, .95, beach(x)); h = lerp(y - .16, h, smoothstep(d, 1.5, 3.6));
    h = lerp(h, -2.2, smoothstep(e, .93, 1.13)); return lerp(-.95, h, smoothstep(river(x, z), .9, 2.3));
  };
  {
    const W = LX * 2 + 14, H = LZ * 2 + 14, g = new THREE.PlaneGeometry(W, H, Math.round(W * 2), Math.round(H * 2)); g.rotateX(-Math.PI / 2); const a = g.attributes.position, uv = g.attributes.uv, col = [];
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), y = ground(x, z); a.setY(i, y); uv.setXY(i, x / 11, z / 11); col.push(.5 + noise(x * 1.3, z * 1.3) * .2, smoothstep(y + noise(x * 2, z * 2) * .12, .55, 1) * (1 - beach(x + noise(z, x) * .8)), 0); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const plain = (k) => (c, w, h) => { c.fillStyle = k; c.fillRect(0, 0, w, h); }, sand = imageTex(def.images.sable, 1024, 1024, plain('#f3d592'), null, true), grass = imageTex(def.images.herbe, 1024, 1024, plain('#8bbd42'), null, true);
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: sand }); // couleur de sommet : r = nuance, g = part d'herbe
    m.onBeforeCompile = (s) => { s.uniforms.grassMap = { value: grass }; s.fragmentShader = 'uniform sampler2D grassMap;\n' + s.fragmentShader.replace('#include <map_fragment>', '').replace('#include <color_fragment>', 'diffuseColor.rgb = mix(texture2D(map, vMapUv).rgb, texture2D(grassMap, vMapUv).rgb, smoothstep(.25, .75, vColor.g)) * (.86 + .28 * vColor.r);'); };
    shade(new THREE.Mesh(g, m), false);
  }

  /* Mer, écume et ciel */
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const waves = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#19b4ca'; c.fillRect(0, 0, w, h); c.strokeStyle = '#9af3ee'; c.lineWidth = 3; for (let i = 0; i < 30; i++) { c.globalAlpha = .2 + rnd() * .35; const x = rnd() * (w - 30), y = 8 + rnd() * (h - 16); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 8, x + 28, y); c.stroke(); } c.globalAlpha = 1; }, true); waves.repeat.set(36, 36);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshLambertMaterial({ map: waves, transparent: true, opacity: .88 })); sea.rotation.x = -Math.PI / 2; group.add(sea);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ color: '#0f93b0' })); deep.rotation.x = -Math.PI / 2; deep.position.y = -2.1; group.add(deep);
  anim.push((dt, T) => { waves.offset.set(Math.sin(T * .2) * .1, T * .012); sea.position.y = Math.sin(T * .8) * .06; });
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(200, 200, 170, 40, 1, true), new THREE.MeshBasicMaterial({ map: imageTex(def.images.ciel, 1536, 1280, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1583d8'); g.addColorStop(1, '#ffe9b8'); c.fillStyle = g; c.fillRect(0, 0, w, h); }, null, true), side: THREE.BackSide, fog: false })); sky.material.map.repeat.set(3, 1); sky.position.y = 62; group.add(sky);

  /* Cascade : rochers du kart, nappe d'eau et écume animées */
  {
    const [x, z, s] = def.cascade, y = -.3, f = shade(new THREE.Mesh(SCENERY.falls('#9b8f86', '#7f756f', '#67a83c', '#4fc4e8', '#a5ecfa', '#ffffff'), MATTE())); f.position.set(x, y, z); f.scale.setScalar(s);
    const flow = canvasTex(64, 128, (c, w, h) => { c.fillStyle = '#6fd6f2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = i % 3 ? '#ffffff' : '#3fb4dc'; c.globalAlpha = .3 + rnd() * .5; const a = rnd() * w, b = rnd() * h, l = 20 + rnd() * 50; for (const k of [0, -h]) c.fillRect(a, b + k, 2 + rnd() * 3, l); } c.globalAlpha = 1; }, true); flow.repeat.set(2, 1);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 5.1), new THREE.MeshLambertMaterial({ map: flow, transparent: true, opacity: .93 })); w.position.set(x, 2.3, z + 1.75); w.rotation.x = -.05; group.add(w);
    const foam = [...Array(9)].map((_, i) => { const m = new THREE.Mesh(G.sph(.42, 10, 8), new THREE.MeshLambertMaterial({ color: '#fff', transparent: true, opacity: .85 })); m.position.set(x - 1.7 + i * .43, .05, z + 2.1 + (i % 2) * .4); group.add(m); return m; });
    anim.push((dt, T) => { flow.offset.y = T * .9; foam.forEach((m, i) => m.scale.setScalar(.75 + .3 * Math.sin(T * 5 + i * 1.7))); });
  }

  /* Pont, entre deux cases, d'après la ligne du premier chemin */
  {
    const [a, b] = def.pont.map((i) => board.cases[i]), path = board.traces[0], near = (c) => path.reduce((m, q, i) => (Math.hypot(q[0] - c.x, q[1] - c.z) < Math.hypot(path[m][0] - c.x, path[m][1] - c.z) ? i : m), 0), pts = path.slice(near(a), near(b) + 1), parts = [];
    let run = 0; pts.slice(1).forEach((q, i) => { const p = pts[i], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), r = Math.atan2(dx, dz); run += L; while (run > .46) { run -= .46; parts.push([G.box(3.1, .16, .4), parts.length % 2 ? '#b9783f' : '#a86a35', [q[0], q[2] - .13, q[1]], [0, r, 0]]); }
      for (const d of [-1, 1]) if (i % 6 === 0) { const nx = Math.cos(r) * d * 1.5, nz = -Math.sin(r) * d * 1.5; parts.push([G.cyl(.1, .12, 2.2, 7), '#7d4a24', [q[0] + nx, q[2] - .35, q[1] + nz]], [G.sph(.15, 8, 6), '#ffd23f', [q[0] + nx, q[2] + .8, q[1] + nz]]); } });
    for (const d of [-1, 1]) parts.push([G.tube(pts.filter((_, i) => i % 6 === 0).map((q, i, l) => { const n = l[Math.min(i + 1, l.length - 1)], m = l[Math.max(0, i - 1)], r = Math.atan2(n[0] - m[0], n[1] - m[1]); return [q[0] + Math.cos(r) * d * 1.5, q[2] + .55, q[1] - Math.sin(r) * d * 1.5]; }), .07, 40), '#8f5a2e']);
    shade(new THREE.Mesh(bake(parts), MATTE()));
  }

  /* Dalles entre les cases, puis flèches aux carrefours */
  const stones = []; board.cases.forEach((c, i) => c.next.forEach((n) => { const e = board.cases[n], L = Math.hypot(e.x - c.x, e.z - c.z), k = Math.round((L - 2.2) / .62); if (bridge.has(i) && bridge.has(n)) return; for (let j = 1; j <= k; j++) { const t = (1.1 + (L - 2.2) * j / (k + 1)) / L, x = lerp(c.x, e.x, t), z = lerp(c.z, e.z, t); stones.push([x, ground(x, z) + .05, z, j * 1.3 + i, .85 + (i + j) % 3 * .12]); } }));
  many(bake([[G.cyl(.27, .31, .14, 8), '#fff4dc', [0, 0, 0]]]), MATTE(), stones, false);

  /* Cases : socle blanc commun, disque coloré avec son dessin */
  const R = 1.12, top = .16, spots = board.cases.map((c) => [c.x, c.y, c.z]);
  many(bake([[G.cyl(R, R + .1, .34, 36), '#fff', [0, -.02, 0]], [G.tor(R - .07, .075, 36), '#fff', [0, .15, 0], [Math.PI / 2, 0, 0]]]), PAINT(), spots);
  for (const type in CASES) {
    const list = spots.filter((_, i) => board.cases[i].type === type); if (!list.length) continue; const g = new THREE.CircleGeometry(R - .1, 36); g.rotateX(-Math.PI / 2);
    const art = canvasTex(256, 256, (c, S) => drawCase(c, S, type)); CASE_ART.ready.then(() => { drawCase(art.image.getContext('2d'), 256, type); art.needsUpdate = true; });
    many(g, new THREE.MeshStandardMaterial({ roughness: .5, map: art }), list.map(([x, y, z]) => [x, y + top, z]), false);
  }
  board.couronnes.forEach((n) => { const c = board.cases[n], m = shade(new THREE.Mesh(G.tor(R + .2, .1, 40), new THREE.MeshStandardMaterial({ color: '#ffc21f', roughness: .35, metalness: .2 })), false); m.rotation.x = Math.PI / 2; m.position.set(c.x, c.y + .02, c.z); }); // anneau doré : places possibles de la Couronne

  /* Décor posé au sol, plus un comptoir près de chaque boutique */
  const props = {}; for (const [k, x, z, s, r] of def.decor) (props[k] = props[k] || []).push([x, ground(x, z) - .05, z, r, s]);
  props.stall = def.comptoirs.map(([x, z, r]) => [x, ground(x, z), z, r, .62]);
  for (const k in props) many(k === 'stall' ? SHOP() : SCENERY[k](), MATTE(), props[k]);

  /* Couronne */
  const crown = new THREE.Group(), cm = new THREE.Mesh(CROWN(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .25, emissive: '#5a3a00', emissiveIntensity: .5 })); cm.castShadow = true;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.75, .95, 7, 24, 1, true), new THREE.MeshBasicMaterial({ map: canvasTex(4, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,225,90,0)'); g.addColorStop(1, 'rgba(255,225,90,.55)'); c.clearRect(0, 0, w, h); c.fillStyle = g; c.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); beam.position.y = 5.4; crown.add(cm, beam); group.add(crown); let at = -1;
  anim.push((dt, T) => { cm.position.y = (crown.userData.high || 1.35) + Math.sin(T * 2) * .14; cm.rotation.y = T * 1.1; });

  const api = {
    group, board,
    top: (n) => board.cases[n].y + top,
    // Place d'un pilote sur une case : seul au milieu, sinon en cercle.
    spot(n, i = 0, total = 1) { const c = board.cases[n], a = i / total * 6.2832 + Math.PI / 4 * (total > 2 ? 1 : 0), r = total > 1 ? Math.min(.95, .42 + total * .09) : 0; return new THREE.Vector3(c.x + Math.cos(a) * r, c.y + top, c.z + Math.sin(a) * r); },
    get crown() { return at; },
    setCrown(n, occupied) { at = n; const c = board.cases[n]; crown.position.set(c.x, c.y + top, c.z); crown.userData.high = occupied ? 3.5 : 1.35; }, // plus haut si quelqu'un est dessous
    showCrown(v) { crown.visible = v; },
    update(dt, T) { for (const f of anim) f(dt, T); },
  };
  return api;
}
