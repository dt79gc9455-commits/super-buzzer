/* Décor des plateaux Banquise Givrée, Gâteau Géant et Manoir Minuit. Même principe que decor.js :
   des modèles ajoutés à SCENERY, et pour chaque genre de plateau une fonction que board.js appelle avec ses outils. */
'use strict';
{
const tour = (n, f) => [...Array(n)].map((_, i) => f(i, i / n * 6.2832)), O = new THREE.Object3D();
Object.assign(SCENERY, {
  /* ---------- Banquise ---------- */
  igloo: () => bake([[G.sph(2.1, 22, 12), '#f7fcff', [0, .1, 0]], ...[.55, 1.2, 1.75].map((y) => [G.tor(Math.sqrt(2.14 ** 2 - (y - .1) ** 2), .05, 30), '#a9d6ea', [0, y, 0], [1.5708, 0, 0]]), ...tour(9, (i, a) => [G.box(.07, .6, .07), '#a9d6ea', [Math.cos(a) * 2.08, .3, Math.sin(a) * 2.08]]), [G.cyl(1, 1, 1.5, 18), '#e6f5fc', [0, .35, 2.2], [1.5708, 0, 0]], [G.tor(.98, .16, 22), '#b9e2f2', [0, .35, 2.95]], [G.cyl(.78, .78, .06, 18), '#2b5f86', [0, .35, 2.95], [1.5708, 0, 0]]]),
  cabane: () => SCENERY.lodge(),
  /* ---------- Manoir ---------- */
  cypres: () => bake([[G.cyl(.22, .3, .9, 7), '#7a5236', [0, .4, 0]], [G.sph(1, 12, 10), '#2f7d4a', [0, 2.6, 0], [0, 0, 0], [.8, 2.1, .8]], [G.sph(.8, 10, 8), '#3b9257', [.1, 3.2, .1], [0, 0, 0], [.75, 1.8, .75]]]),
  muret: () => bake([[G.round(4.6, 1.05, .9, .2), '#357f4b', [0, .5, 0]], [G.round(4.7, .3, 1, .14), '#4a9c5c', [0, 1.05, 0]], ...[-1.7, -.6, .5, 1.6].flatMap((x, i) => [-1, 1].map((s) => [G.sph(.13, 6, 5), i % 2 ? '#ff9ac0' : '#fff', [x, .75 + i % 2 * .15, s * .48]]))]),
});

const label = (text, sub) => { // petite pancarte de taille fixe à l'écran
  const draw = (c) => { c.clearRect(0, 0, 256, 128); c.beginPath(); c.roundRect(8, 8, 240, 112, 30); c.fillStyle = sub; c.strokeStyle = '#fff'; c.lineWidth = 10; c.stroke(); c.fill(); c.font = '62px "Titan One", Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(text, 96, 68); c.beginPath(); c.arc(186, 64, 34, 0, 7); c.fillStyle = '#ffc21f'; c.strokeStyle = '#2a1a2e'; c.lineWidth = 6; c.fill(); c.stroke(); c.beginPath(); c.ellipse(184, 66, 19, 14, -.5, 0, 7); c.fillStyle = '#f28a00'; c.fill(); };
  const map = canvasTex(256, 128, draw), s = new THREE.Sprite(new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthTest: false, transparent: true, fog: false })); if (document.fonts) document.fonts.load('40px "Titan One"').then(() => { draw(map.image.getContext('2d')); map.needsUpdate = true; }).catch(() => {}); s.scale.set(.088, .044, 1); s.center.set(.5, 0); s.renderOrder = 5; return s;
};
const light = canvas => { const g = canvas.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,225,150,.9)'); g.addColorStop(.35, 'rgba(255,200,110,.35)'); g.addColorStop(1, 'rgba(255,180,90,0)'); canvas.fillStyle = g; canvas.fillRect(0, 0, 64, 64); };

/* Le manoir est habillé par un dessin : la façade de jour et celle de nuit, une moitié chacune, l'autre moitié en miroir.
   Le volume suit le dessin, et chaque point va chercher sa couleur là où le dessin le montre (110 points par unité, vu un peu d'en haut). */
const DESSIN = new URL('../img/manoir.webp', document.currentScript.src).href;
function CHATEAU(night, x, y, z, shade, anim) {
  const P = [], N = [], U = [], uv = (X, v) => [(730 - Math.min(6.6, Math.abs(X)) * 110) / 1460 + (night ? .5 : 0), 1 - (855 - v * 110) / 930], eye = (Y, Z) => .89 * Y - .45 * Z;
  const add = (g, k = eye) => { g = g.index ? g.toNonIndexed() : g; const a = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < a.count; i++) { const [X, Y, Z] = [a.getX(i), a.getY(i), a.getZ(i)]; P.push(X, Y, Z); N.push(n.getX(i), n.getY(i), n.getZ(i)); U.push(...uv(X, k(Y, Z))); } };
  const quad = (l, k) => { for (const s of [1, -1]) { const q = l.map(([a, b, c]) => [a * s, b, c]), t = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap((i) => q[i]), 3)); g.computeVertexNormals(); add(g, k); } }; // une face et son reflet
  const box = (x0, x1, y0, y1, z0, z1, k) => { for (const s of x0 ? [1, -1] : [1]) add(new THREE.BoxGeometry(x0 ? x1 - x0 : x1 * 2, y1 - y0, z1 - z0, 2, 1, 1).translate(x0 ? s * (x0 + x1) / 2 : 0, (y0 + y1) / 2, (z0 + z1) / 2), k); };
  quad([[0, 0, 0], [4, 0, 0], [4, 4.7, 0], [0, 4.7, 0]]);                                          // mur
  quad([[0, 4.5, .25], [3.1, 4.5, .25], [3.05, 7, -1.1], [0, 7, -1.1]]);                           // grand toit
  quad([[0, 0, .3], [1.45, 0, .3], [1.45, 4.5, .3], [0, 6.05, .3]]); quad([[1.45, 0, .3], [1.45, 0, 0], [1.45, 4.6, 0], [1.45, 4.5, .3]]);  // avancée de la porte
  quad([[0, 6.4, .62], [1.66, 4.45, .62], [1.66, 4.75, .1], [0, 6.4, -.78]]); quad([[0, 6.12, .6], [1.6, 4.25, .6], [1.66, 4.45, .62], [0, 6.4, .62]]); // son toit
  quad([[4.7, 0, -.5], [6.25, 0, -.5], [6.25, 2.25, -.5], [4.7, 3.2, -.5]]); quad([[4.7, 3.3, -.3], [6.5, 2.15, -.3], [6.5, 2.2, -2.2], [4.7, 3.35, -2.2]].map((q, i, l) => l[[1, 2, 3, 0][i]])); // ailes
  const low = (Y, Z) => .89 * Y - (.45 - Math.min(5, Y) * .068) * Z, lathe = (l) => { for (const s of [1, -1]) add(new THREE.LatheGeometry(l.map(([r, h]) => new THREE.Vector2(r, h)), 36).translate(s * 3.97, 0, 0), low); };
  lathe([[1.05, 0], [1.04, .5], [.94, .62], [.92, 2.9], [1.02, 2.98], [1.02, 3.32], [.9, 3.4], [.9, 5.15]]); lathe([[.9, 5], [1.23, 5.02], [1.2, 5.12], [.98, 5.5], [.72, 6.08], [.42, 6.8], [.17, 7.42]]); // tours
  const flat = (Y) => .89 * Y + .22; box(1.87, 2.55, 5.4, 7.75, -1.2, -.5, flat); box(1.78, 2.63, 7.72, 8.08, -1.28, -.42, flat); for (const s of [1, -1]) for (const c of [2.05, 2.37]) add(G.cyl(.1, .12, .34, 10).translate(s * c, 8.24, -.85), flat); // cheminées
  for (let i = 0; i < 3; i++) box(0, .93, 0, .6 - i * .2, .3, .62 + i * .3); box(.93, 1.22, 0, .55, .3, 1.15);                                      // perron
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  const map = canvasTex(1460, 930, (c) => { for (const [i, wall, roof] of [[0, '#e8d7b4', '#2f97a4'], [730, '#34386a', '#1f5f80']]) { c.fillStyle = wall; c.fillRect(i, 0, 730, 930); c.fillStyle = roof; c.fillRect(i, 0, 730, 380); } }), im = new Image(); im.onload = () => { map.image.getContext('2d').drawImage(im, 0, 0); map.needsUpdate = true; }; im.src = DESSIN;
  const all = new THREE.Group(), own = (m) => { shade(m); all.add(m); return m; }; own(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: map, emissiveIntensity: night ? .5 : .32 })));
  // Ce que le dessin ne montre pas : l'arrière, les côtés des ailes avec leur porte, les pointes dorées, l'horloge de minuit
  const wall = night ? '#34386a' : '#e3d0aa', roof = night ? '#1b5672' : '#2b8b99', gold = night ? '#b08a3a' : '#e0ad3c', side = (s) => { const g = new THREE.BufferGeometry(), X = s * 6.27; g.setAttribute('position', new THREE.Float32BufferAttribute([[-.95], [-1.85], [-1.85], [-.95]].flatMap(([c], i) => [X, i < 2 ? .02 : 1.62, c]), 3)); const o = night ? 730 : 0, [l, r, t, b] = [84, 192, 658, 832]; g.setAttribute('uv', new THREE.Float32BufferAttribute([l, b, r, b, r, t, l, t].map((v, i) => (i % 2 ? 1 - v / 930 : (v + o) / 1460)), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide })); };
  own(new THREE.Mesh(bake([[G.box(7.8, 4.6, 2.4), wall, [0, 2.3, -1.25]], [G.box(12.4, 2.1, 1.6), wall, [0, 1.05, -1.4]], [G.box(6.1, .12, 2.9), roof, [0, 5.72, -2.2], [1.08, 0, 0]], ...[-1, 1].flatMap((s) => [[G.cyl(.05, .2, .42, 12), gold, [s * 3.97, 7.6, 0]], [G.sph(.13, 12, 9), gold, [s * 3.97, 7.88, 0]], [G.cone(.06, .7, 10), gold, [s * 3.97, 8.3, 0]]])]), MATTE())); all.add(side(1), side(-1));
  if (night) all.add(new THREE.Mesh(bake([[G.cyl(.53, .53, .08, 32), '#a87f35', [0, 4.58, .34], [1.5708, 0, 0]], [G.cyl(.44, .44, .1, 32), '#fff3c4', [0, 4.58, .35], [1.5708, 0, 0]], [G.box(.07, .27, .03), '#2a2438', [0, 4.7, .42]], [G.box(.045, .37, .03), '#c8102e', [0, 4.75, .44]], [G.sph(.05, 8, 6), '#2a2438', [0, 4.58, .43]]]), new THREE.MeshBasicMaterial({ vertexColors: true })));
  const puffs = [...Array(6)].map(() => { const m = new THREE.Mesh(G.sph(.22, 9, 7), new THREE.MeshBasicMaterial({ color: night ? '#8fa0c8' : '#fff', transparent: true, depthWrite: false })); all.add(m); return m; }); anim.push((dt, T) => puffs.forEach((m, i) => { const k = (T * .22 + i / 3) % 1; m.position.set((i % 2 ? 1 : -1) * 2.2 + k * .5, 8.5 + k * 1.7, -.85); m.scale.setScalar(.5 + k * 1.3); m.material.opacity = (1 - k) * .55; }));
  all.position.set(x, y, z); all.scale.setScalar(.97); return all;
}

window.DECORS = {
  /* Le pingouin se promène avec son sac de pièces ; il se tient au bord de sa case pour laisser voir les pilotes. */
  glace({ board, group, anim, shade }) {
    const bird = new THREE.Group(), body = shade(new THREE.Mesh(bake([[G.sph(.46, 18, 14), '#27344f', [0, .48, 0], [0, 0, 0], [1, 1.05, 1.1]], [G.sph(.36, 16, 12), '#fff', [0, .46, .2], [0, 0, 0], [.95, 1.05, .95]], [G.sph(.3, 16, 12), '#27344f', [0, 1.02, .08]], ...[-1, 1].flatMap((s) => [[G.sph(.075, 8, 6), '#fff', [s * .12, 1.1, .32]], [G.sph(.04, 6, 5), '#111827', [s * .12, 1.1, .39]], [G.sph(.2, 8, 6), '#27344f', [s * .46, .55, .05], [0, 0, s * .5], [.35, 1.3, .8]], [G.sph(.16, 8, 5), '#ffb01f', [s * .2, .04, .3], [0, 0, 0], [1, .4, 1.4]]]), [G.cone(.09, .24, 8), '#ffb01f', [0, 1, .42], [1.5708, 0, 0]], [G.tor(.3, .1, 20), '#e8262c', [0, .8, .08], [1.5708, 0, 0]], [G.sph(.34, 12, 9), '#c98a50', [0, .62, -.52], [0, 0, 0], [1, 1.1, .8]], [G.tor(.13, .06, 12), '#ffc21f', [0, .98, -.5], [1.5708, 0, 0]]]), MATTE())); group.remove(body); bird.add(body); bird.scale.setScalar(1.25); group.add(bird);
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.24, 1.6, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb01f', transparent: true, depthWrite: false })), tag = label('+' + ZPEngine.CFG.fish, '#1f5fc4'); group.add(halo, tag);
    const place = (n) => { const c = board.cases[n]; return new THREE.Vector3(c.x + .62, c.y + .16, c.z - .72); }, ami = { obj: bird, place, at: 0, set(n) { ami.at = n; bird.position.copy(place(n)); bird.rotation.set(0, .2, 0); } };
    anim.push((dt, T) => { body.rotation.z = Math.sin(T * 3.2) * .09; const c = board.cases[ami.at]; halo.position.set(c.x, c.y + .1, c.z); halo.scale.setScalar(1.02 + Math.sin(T * 4) * .06); tag.position.copy(bird.position); const up = c.z < -9; tag.center.y = up ? 1 : 0; tag.position.y += up ? 0 : 2 + Math.sin(T * 3) * .12; if (up) tag.position.z += 2.2; }); ami.set(0);
    // Neige qui tombe, et aurore dans le ciel de l'image
    const n = 260, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(), r = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < n; i++) pos.set([r(i, 1) * 60 - 30, r(i, 2) * 16, r(i, 3) * 44 - 22], i * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const snow = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: .22, transparent: true, opacity: .9, depthWrite: false })); snow.frustumCulled = false; group.add(snow);
    anim.push((dt, T) => { for (let i = 0; i < n; i++) { pos[i * 3 + 1] = 16 - (T * (1.2 + r(i, 4)) + r(i, 2) * 16) % 16; } g.attributes.position.needsUpdate = true; snow.position.x = Math.sin(T * .3) * 1.4; });
    return { ami };
  },

  /* Le gâteau : un dernier étage avec sa cerise et ses bougies, de la crème au bord des étages, et une barrière en sucre devant chaque raccourci payant. */
  gateau({ board, group, anim, ground, shade }) {
    const [x, z] = board.def.cone, y = ground(x, z) - .1, base = shade(new THREE.Mesh(bake([
      [G.cyl(1, 1, 2.2, 44), '#fff3e2', [0, 1.1, 0], [0, 0, 0], [6.4, 1, 3.5]], [G.cyl(1.01, 1.01, .32, 44), '#ff7fb5', [0, .9, 0], [0, 0, 0], [6.4, 1, 3.5]], [G.cyl(1.03, 1.03, .3, 44), '#ff9cc8', [0, 2.2, 0], [0, 0, 0], [6.4, 1, 3.5]],
      ...tour(22, (i, a) => [G.sph(.42, 10, 8), i % 2 ? '#fff' : '#ffd3e6', [Math.cos(a) * 6.3, .2, Math.sin(a) * 3.45], [0, 0, 0], [1, .9, 1]]), ...tour(22, (i, a) => [G.cap(.26, .3 + (i * 7 % 4) * .14), '#ff9cc8', [Math.cos(a) * 6.45, 1.95 - (i * 7 % 4) * .08, Math.sin(a) * 3.55]]),
      ...tour(14, (i, a) => [G.sph(.34, 10, 8), '#fff', [Math.cos(a) * 5.5, 2.45, Math.sin(a) * 2.8]]), [G.sph(1.15, 20, 14), '#e3143c', [0, 3.3, 0]], [G.sph(.3, 8, 6), '#ff8fa0', [-.4, 3.8, .75]], [G.tube([[0, 4.3, 0], [.3, 5, 0], [.9, 5.5, -.1]], .07, 12), '#3f8a3a'],
      ...[-4, -2.4, 2.4, 4].flatMap((k, i) => tour(5, (j) => [G.cyl(.2, .2, .3, 10), j % 2 ? '#fff' : ['#2f7df0', '#ffc21f', '#7b4fd6', '#2fa84a'][i], [k, 2.5 + j * .3, 0]])),
    ]), MATTE())); base.position.set(x, y, z);
    const flames = [-4, -2.4, 2.4, 4].map((k) => { const m = new THREE.Mesh(G.sph(.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffb52e', fog: false })); m.position.set(x + k, y + 4.25, z); group.add(m); return m; }); anim.push((dt, T) => flames.forEach((m, i) => m.scale.set(1 + Math.sin(T * 11 + i) * .1, 1.6 + Math.sin(T * 9 + i * 2) * .25, 1)));
    // Prix des raccourcis
    for (const k in board.peage) { const c = board.cases[k], from = board.cases.find((q) => q.next.includes(+k)), a = Math.atan2(c.x - from.x, c.z - from.z), mx = from.x + (c.x - from.x) * .5, mz = from.z + (c.z - from.z) * .5, my = ground(mx, mz), gate = shade(new THREE.Mesh(bake([-1, 1].flatMap((s) => [...Array(5)].map((_, i) => [G.cyl(.2, .2, .42, 10), i % 2 ? '#fff' : '#e8304a', [s * 1.35, .2 + i * .42, 0]])).concat([-1, 1].map((s) => [G.sph(.3, 12, 8), '#ffd84a', [s * 1.35, 2.35, 0]]))), MATTE())); gate.position.set(mx, my, mz); gate.rotation.y = a; const t = label(board.peage[k], '#c2185b'); t.position.set(mx, my + 2.5, mz); group.add(t); }
    return {};
  },

  /* Le manoir : au grand jour, une fontaine et des fleurs ; après minuit, fenêtres allumées, lune, fantômes et lampes. */
  manoir({ board, def, group, anim, ground, shade, many }) {
    const night = !!def.noir, [x, z] = def.manoir, y = ground(x, z) - .05; group.add(CHATEAU(night, x, y, z, shade, anim));
    // Fontaine
    const [fx, fz] = def.fontaine, fy = ground(fx, fz), stone = night ? '#8f94c4' : '#efe6d6', basin = shade(new THREE.Mesh(bake([[G.cyl(2.3, 2.45, .7, 28), stone, [0, .3, 0]], [G.cyl(2, 2, .1, 28), night ? '#5affc8' : '#6fd6f2', [0, .64, 0]], [G.cyl(.3, .45, 1.6, 12), stone, [0, 1.1, 0]], [G.cyl(1.1, .5, .35, 20), stone, [0, 1.9, 0]], [G.cyl(.95, .95, .08, 20), night ? '#5affc8' : '#6fd6f2', [0, 2.08, 0]], [G.sph(.26, 10, 8), '#ffc21f', [0, 2.3, 0]]]), MATTE())); basin.position.set(fx, fy, fz); basin.scale.setScalar(.85);
    const drops = new THREE.InstancedMesh(G.sph(.12, 6, 5), new THREE.MeshBasicMaterial({ color: night ? '#a8ffe6' : '#e8fbff' }), 24); drops.frustumCulled = false; group.add(drops); anim.push((dt, T) => { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, k = (T * .9 + i * .37) % 1; O.position.set(fx + Math.cos(a) * k * 1.5, fy + 2 + Math.sin(k * 2.6) * .8 - k * k * 1.7, fz + Math.sin(a) * k * 1.5); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); drops.setMatrixAt(i, O.matrix); } drops.instanceMatrix.needsUpdate = true; });
    if (!night) return {};

    // La nuit : lampes, citrouilles, fantômes et lune
    const soft = canvasTex(64, 64, light), at = def.decor.filter(([k]) => k === 'lampadaire').map(([, a, b, , s]) => [a, ground(a, b), b]), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([a, h, b]) => [a, h + 2.85, b]), 3)); const halos = new THREE.Points(pg, new THREE.PointsMaterial({ map: soft, size: 4.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halos.frustumCulled = false; group.add(halos);
    const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(3.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }), at.length); at.forEach(([a, h, b], i) => { O.position.set(a, h + .22, b); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); pools.setMatrixAt(i, O.matrix); }); pools.frustumCulled = false; group.add(pools);
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, color: '#4dff9a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(s * 7, ground(s * 7, -11.3) + .24, -11.3); group.add(m); }
    const pumpkins = [[-3.4, 7.6, .3], [3.6, 7.4, -.3], [12.6, 8.4, 0], [-18.2, -9, .5], [18.2, -9, -.5], [-12, .8, .2], [13, 1.8, -.2]].map(([a, b, r], i) => [a, ground(a, b), b, r, 1 + i % 3 * .15]); many(bake([...tour(8, (i, a) => [G.sph(.42, 10, 8), i % 2 ? '#ff8a1f' : '#f2720c', [Math.cos(a) * .32, .4, Math.sin(a) * .32], [0, 0, 0], [.8, 1, .8]]), [G.cyl(.07, .1, .3, 6), '#4f8a3a', [0, .88, 0]]]), MATTE(), pumpkins); many(bake([...[-1, 1].map((s) => [G.sph(.1, 6, 5), '#ffe45a', [s * .22, .62, .57], [0, 0, 0], [1, 1.2, .6]]), [G.box(.4, .1, .1), '#ffe45a', [0, .36, .64]]]), new THREE.MeshBasicMaterial({ vertexColors: true }), pumpkins, false);
    const list = [[-14, 1.6, 3], [13.6, 1.4, 3], [0, 6.6, 5], [-6, -15, 2], [7, -15, 2]], ghosts = new THREE.InstancedMesh(bake([[G.sph(.6, 16, 10), '#fff', [0, .9, 0]], [G.cyl(.6, .7, .9, 16), '#fff', [0, .5, 0]], ...tour(7, (i, a) => [G.sph(.2, 7, 5), '#fff', [Math.cos(a) * .52, .08, Math.sin(a) * .52]]), ...[-1, 1].flatMap((s) => [[G.sph(.1, 8, 6), '#1c2444', [s * .2, 1, .54], [0, 0, 0], [1, 1.4, .6]], [G.sph(.1, 7, 5), '#ffb0d0', [s * .36, .8, .5], [0, 0, 0], [1, .6, .5]]]), [G.sph(.09, 8, 6), '#1c2444', [0, .74, .6], [0, 0, 0], [1, 1.2, .5]]]), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .88, emissive: '#5f7fb8', emissiveIntensity: .7 }), list.length); ghosts.frustumCulled = false; group.add(ghosts);
    anim.push((dt, T) => { list.forEach(([a, b, r], i) => { const k = T * .35 * (i % 2 ? -1 : 1) + i * 2; O.position.set(a + Math.cos(k) * r, 2.1 + Math.sin(T * 1.6 + i) * .3, b + Math.sin(k) * r * .6); O.rotation.set(0, Math.sin(T * .6 + i) * .7, Math.sin(T * 1.3 + i) * .1); O.scale.setScalar(1); O.updateMatrix(); ghosts.setMatrixAt(i, O.matrix); }); ghosts.instanceMatrix.needsUpdate = true; });
    const moon = new THREE.Mesh(G.sph(9, 28, 18), new THREE.MeshBasicMaterial({ color: '#fff6cf', fog: false })); moon.position.set(-46, 40, -120); group.add(moon);
    return {};
  },
};
}
