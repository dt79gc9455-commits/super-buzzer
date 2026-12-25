/* Décors de la Coupe Perle : manoir hanté, désert et fond marin. DECOR[theme] est appelé par buildWorld avec ses outils. */
'use strict';
const ring = (n, f) => [...Array(n)].map((_, i) => f(i / n * 6.2832, i)), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
/* Bande de surface posée sur un corps rond : cols = [angle, bas, haut], R(y) = rayon à cette hauteur. */
const bande = (R, cols, x = 0, z = 0) => { const pos = [], idx = [], k = 3; cols.forEach(([u, lo, hi]) => { for (let j = 0; j <= k; j++) { const y = lo + (hi - lo) * j / k; pos.push(x + Math.sin(u) * R(y), y, z + Math.cos(u) * R(y)); } }); for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
/* Citrouille : côtes, queue en vrille ; face = grand sourire lumineux tourné vers +z. */
function potiron(r, face, y = 0, x = 0, z = 0, c = ['#f58a1f', '#e87518']) {
  const big = r > 1.3, col = (n, u0, u1, f, e) => [...Array(n + 1)].map((_, i) => { const u = u0 + (u1 - u0) * i / n, [lo, hi] = f(u); return [u, y + r * (lo - e), y + r * (hi + e)]; }), R = e => h => r * (.5 + .62 * Math.sqrt(Math.max(0, 1 - (((h - y) / r - .72) / .775) ** 2)) + e);
  const traits = e => [col(big ? 40 : 14, -.8 - e, .8 + e, u => { const t = Math.min(1, u * u / .64), a = Math.abs(u); return [.24 + .66 * t + (a < .17 ? .13 : 0), .6 + .31 * t - (a > .22 && a < .42 ? .13 : 0)]; }, e), ...two(d => [col(big ? 12 : 6, d * .42 - .21 - e, d * .42 + .21 + e, u => { const q = Math.min(1, Math.abs(u - d * .42) / .21); return [1, 1 + .32 * Math.sqrt(1 - q * q)]; }, e)]), col(4, -.1 - e, .1 + e, u => [.84, .84 + .17 * Math.max(0, 1 - Math.abs(u) / .1)], e)];
  return [...ring(9, (a, i) => [G.sph(r * .62, ...(big ? [12, 10] : [8, 6])), c[i % 2], [x + Math.sin(a) * r * .5, y + r * .72, z + Math.cos(a) * r * .5], [0, 0, 0], [1, 1.25, 1]]), [G.cyl(r * .13, r * .24, r * .4, 7), '#5f9a34', [x, y + r * 1.55, z]], big ? [G.tube([[0, 1.6, 0], [.05, 1.95, 0], [.3, 2.15, 0], [.58, 2.05, 0], [.55, 1.82, 0], [.38, 1.88, 0]].map(q => [x + q[0] * r, y + q[1] * r, z]), r * .085, 14), '#6fae3c'] : [G.cyl(r * .07, r * .12, r * .4, 6), '#6fae3c', [x + r * .08, y + r * 1.85, z], [0, 0, -.5]],
    ...(face ? [...(big ? traits(.035).map(q => [bande(R(.015), q, x, z), '#a8480f']) : []), ...traits(0).map(q => [bande(R(.035), q, x, z), '#fff0a0'])] : [])];
}
/* Œil rond : blanc, pupille, reflet ; tourne = angle vers le côté. */
const yeuxRond = (x, y, z, r, c, tourne = 0) => { const s = Math.sin(tourne), k = Math.cos(tourne); return [[G.sph(r, 12, 9), '#ffffff', [x, y, z], [0, tourne, 0], [1, 1.15, .5]], [G.sph(r * .68, 10, 8), c, [x + s * r * .28, y, z + k * r * .28], [0, tourne, 0], [1, 1.15, .5]], [G.sph(r * .24, 6, 5), '#ffffff', [x + s * r * .55 + k * r * .2, y + r * .32, z + k * r * .55 - s * r * .2]]]; };
/* Fenêtre allumée en ogive. */
const fen = (x, y, z, w, h) => { const c = '#5b3a6e', j = '#ffd25a'; return [[G.round(w + .4, h - w / 2 + .3, .3, .06), c, [x, y - w / 4, z]], [G.cyl(w / 2 + .2, w / 2 + .2, .3, 16), c, [x, y + h / 2 - w / 2, z], [1.571, 0, 0]], [G.box(w, h - w / 2, .3), j, [x, y - w / 4, z + .1]], [G.cyl(w / 2, w / 2, .3, 16), j, [x, y + h / 2 - w / 2, z + .1], [1.571, 0, 0]], [G.box(.12, h, .3), c, [x, y, z + .16]], [G.box(w, .12, .3), c, [x, y, z + .16]], [G.round(w + .8, .3, .7, .06), '#8b8f97', [x, y - h / 2 - .1, z + .1]]]; };
/* Bloc de pierre taillé : boîte adoucie et cabossée, facettes nettes. */
function roc(w, h, d, s = 0) { const g = new THREE.BoxGeometry(2, 2, 2, 2, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1, k = .62 + .38 * 1.35 / l, j = 1 + .13 * Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + s * 5.1); p.setXYZ(i, x * k * j * w / 2, y * k * j * h / 2, z * k * j * d / 2); } const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
/* Contour ondulé d'un cylindre, puis falaise à strates. */
function onde(g, s, f = 1) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + f * (.07 * Math.sin(a * 5 + s) + .045 * Math.sin(a * 9 + s * 2)); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); return g; }
const strate = (r0, r1, h, n, s, x = 0, y = 0, z = 0) => [...Array(n)].map((_, i) => { const a = r0 + (r1 - r0) * i / n, b = r0 + (r1 - r0) * (i + 1) / n; return [onde(G.cyl(b * (i % 2 ? .985 : 1.02), a * (i % 2 ? .985 : 1.02), h / n + .02, 26), s, 1.3), i === n - 1 ? '#eaa264' : ['#c65a32', '#e08c52', '#b84e2b', '#d9774a'][(i + s | 0) % 4], [x, y + (i + .5) * h / n - .3, z]]; });
const touffe = (x, y, z, s, c = '#a8a044') => ring(7, (a, i) => [G.cone(.12 * s, (i % 2 ? 1.1 : .8) * s, 4), c, [x + Math.cos(a) * .25 * s, y + .35 * s, z + Math.sin(a) * .25 * s], [Math.sin(a) * .5, 0, -Math.cos(a) * .5]]);
/* Palme courbée, visible des deux côtés. */
function palme(L) { const pos = [], idx = [], n = 6; for (let i = 0; i <= n; i++) { const t = i / n, w = L * .17 * Math.sin(Math.PI * Math.min(1, t * .92 + .08)) , y = L * (.42 * t - .85 * t * t); pos.push(t * L, y - w * .35, -w, t * L, y, 0, t * L, y - w * .35, w); } for (let i = 0; i < n; i++) for (const j of [0, 1]) { const a = i * 3 + j, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b, a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
const branche = (pts, r0, r1, c) => pts.slice(0, -1).map((p, i) => { const a = V3(...p), b = V3(...pts[i + 1]), d = b.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize())), t = i / (pts.length - 1), u = (i + 1) / (pts.length - 1); return [G.cyl(r0 + (r1 - r0) * u, r0 + (r1 - r0) * t, d.length() * 1.12, 7), c, a.add(b).multiplyScalar(.5).toArray(), [e.x, e.y, e.z]]; });

Object.assign(SCENERY, {
  /* --- Manoir Potiron, d'après la planche dessinée --- */
  fence: () => bake([[G.box(5.2, .12, .12), '#4a4a5e', [0, .55, 0]], [G.box(5.2, .12, .12), '#4a4a5e', [0, 1.5, 0]], ...[...Array(9)].flatMap((_, i) => [[G.cyl(.06, .06, 1.9, 5), '#4a4a5e', [-2.4 + i * .6, .95, 0]], [G.cone(.13, .4, 4), '#5c5c74', [-2.4 + i * .6, 2.05, 0]]]), ...two(d => [[G.box(.4, 2.4, .4), '#6c6c84', [d * 2.7, 1.1, 0]], [G.cone(.36, .5, 4), '#7c7c96', [d * 2.7, 2.5, 0], [0, .785, 0]]])]),
  shroom: () => bake([[0, 0, 1], [.9, .4, .6], [-.75, .5, .45]].flatMap(([x, z, s], k) => [[G.cyl(.2 * s, .28 * s, 1.1 * s, 8), '#fff0d8', [x, .5 * s, z]], [G.sph(.75 * s, 12, 8), k % 2 ? '#ff9a3a' : '#f27a2a', [x, 1.05 * s, z], [0, 0, 0], [1, .62, 1]], ...ring(5, a => [G.sph(.12 * s, 6, 5), '#fff3c0', [x + Math.cos(a) * .5 * s, 1.32 * s, z + Math.sin(a) * .5 * s], [0, 0, 0], [1, .6, 1]])])),
  archhaunt: (r, i) => bake([...two(d => [...branche([[d * (r + .5), -.5, 0], [d * r, 4, .4], [d * (r - .6), 8, -.3], [d * (r - 4), 12.4, .3], [d * (r - 9), 15, 0], [0, 16.2, .2]], 1.7, .55, i ? '#7b4a98' : '#693d86'), ...branche([[d * (r - .6), 8, -.3], [d * (r + 2.4), 10, 0], [d * (r + 3), 13, .4]], .7, .15, '#693d86'), ...branche([[d * (r - 6), 13.4, 0], [d * (r - 5), 16.5, .3], [d * (r - 2.6), 18.4, 0]], .55, .12, '#693d86'), ...potiron(1.7, true, .2, d * (r - .2), 2.4), ...[[r + 3, 13.6, .4], [r - 2.4, 18.8, 0]].map(([x, y, z], k) => [G.ico(1.9, 1), k ? '#f59a2e' : '#e0701f', [d * x, y, z], [k, k, 0], [1.2, .75, 1]])]), ...[-9, -4.5, 0, 4.5, 9].flatMap((x, k) => { const y = 15.6 - Math.abs(x) * .13, l = 2.2 + k % 2 * 1.1; return [[G.cyl(.05, .05, l, 4), '#2a1c3c', [x, y - l / 2, 0]], ...potiron(.95, true, y - l - 1.6, x, 0)]; })]),
  /* --- Désert Cactus, d'après la planche dessinée --- */
  barrel: () => bake([[G.sph(1, 16, 12), '#4f9a34', [0, .8, 0], [0, 0, 0], [1, .95, 1]], ...ring(10, a => [new THREE.TorusGeometry(.97, .07, 4, 10, Math.PI), '#86c454', [0, .8, 0], [0, a, Math.PI / 2]]), ...ring(6, a => [G.sph(.26, 6, 5), '#ff86b0', [Math.cos(a) * .28, 1.82, Math.sin(a) * .28], [Math.sin(a) * .5, 0, -Math.cos(a) * .5], [.6, 1.2, .6]]), [G.sph(.18, 8, 6), '#ffd84a', [0, 1.95, 0]]]),
  prickly: () => bake([[0, 1, 0, 1, 0], [-.8, 2.3, .1, .8, .5], [.9, 2.4, 0, .85, -.5], [0, 3, -.1, .75, 0], [-1.4, 3.4, .1, .55, .6], [1.5, 3.5, .1, .55, -.5]].flatMap(([x, y, z, s, r], i) => [[G.sph(s, 12, 10), i % 2 ? '#6db544' : '#58a438', [x, y, z], [0, 0, r], [.85, 1.15, .32]], ...[-.4, 0, .4].map(k => [G.sph(.05, 5, 4), '#fff3c0', [x + k * s, y + k * s * .6, z + s * .3]]), [G.sph(.22, 8, 6), i % 2 ? '#f2608f' : '#ff86b0', [x - Math.sin(r) * s * 1.1, y + Math.cos(r) * s * 1.15, z]]])),
  redrock: () => bake([[roc(3.2, 2.2, 2.6, 1), '#cf6a3c', [0, .7, 0]], [roc(1.7, 1.2, 1.5, 3), '#e59058', [1.9, .3, .8], [0, 1, 0]], [roc(1.2, .9, 1.1, 4), '#b9532e', [-1.7, .2, 1]], ...touffe(-1.4, 0, 1.8, .8)]),
  archdesert: (r, i) => { const c = ['#cf6a3c', '#d9794a', '#c25d33', '#e59058']; return bake([...two(d => [[7.4, 3.6, 0, 1], [6.2, 3.4, 3, .4], [5.4, 3.6, 5.8, 0], [6, 3.4, 8.6, -.3]].map(([w, h, y, o], k) => [roc(w, h, w * .95, k + i * 4 + (d > 0 ? 9 : 0)), c[(k + i) % 4], [d * (r + 1.3 + o), y + h / 2 - .5, 0], [0, k * .5, 0]])), ...[-1, -.68, -.36, 0, .36, .68, 1].map((t, k) => [roc(8, 4.6 + (k < 3 ? .9 : 0), 6, k + 20 + i), c[(k * 3 + i) % 4], [t * r * .97, 13.2 + (1 - t * t) * 3 + (k < 3 ? .5 : 0), 0], [0, k * .3, -t * .3]]), [roc(11, 2, 5, 40 + i), '#eaa264', [-5, 19, 0], [0, 0, .05]], ...two(d => [[roc(3, 2, 2.6, 50 + d), '#d9794a', [d * (r + 1), .4, 4.4]], ...touffe(d * (r + 3), 0, 4.6, 1.4), ...touffe(d * (r - .6), 0, 4.8, 1)])]); },
  weed: () => bake([...[...Array(16)].map((_, i) => [new THREE.TorusGeometry(1.25, .075, 5, 16), ['#b8803f', '#d9a35a', '#9a6a34'][i % 3], [0, 0, 0], [i * 1.3, i * 2.1, i * .7], [1, .92 + i % 3 * .06, 1]]), [G.ico(.75, 1), '#a8743a']]),
  /* --- Océan Perle, d'après la planche dessinée (les coraux blancs prennent la couleur de chaque exemplaire) --- */
  weedsea: () => bake([[-.6, 0, 4.6], [.3, .4, 5.8], [.9, -.3, 3.8], [0, -.6, 3.2]].flatMap(([x, z, h], k) => [...Array(6)].map((_, i) => [G.sph(.5, 8, 6), ['#2fae7a', '#48c78a', '#1f9470'][(i + k) % 3], [x + Math.sin(i * 1.2 + k) * .35, (i + .5) * h / 6, z], [0, 0, Math.cos(i * 1.2 + k) * .4], [.8, h / 6 * 1.55, .3]]))),
  fish: () => bake([[G.sph(.6, 12, 8), '#ffffff', [0, 0, 0], [0, 0, 0], [.42, .75, 1.2]], [G.cone(.45, .7, 4), '#ffffff', [0, 0, -.95], [1.571, 0, 0], [.25, 1, 1]], [G.cone(.3, .5, 4), '#fff0a0', [0, .55, -.1], [-.5, 0, 0], [.2, 1, 1]], ...two(d => [[G.sph(.1, 6, 5), '#1c2440', [d * .22, .12, .42]]])]),
  archocean: r => bake([[G.tor(r + .4, .6, 36, Math.PI), '#ffffff'], [G.tor(r + .4, .2, 36, Math.PI), '#ffd98a', [0, 0, .5]], ...[.35, .8, 1.25, 1.571, 1.89, 2.34, 2.79].map(a => [G.cyl(.24, .24, 6.2, 6), '#c4f0f8', [Math.cos(a) * (r + .4), Math.sin(a) * (r + .4), 3.1], [1.571, 0, 0]]), ...two(d => [[G.round(2, 2.4, 2, .2), '#ffd98a', [d * (r + .4), .4, 0]], [G.sph(.7, 14, 10), '#fffdf4', [d * (r + .4), 2.2, 0]]])])
});

/* Dessins découpés (img/decor7 à 9.webp) : plaques toujours tournées vers la caméra. LIEU[nom] = [case, largeur, hauteur du dessin dans la case]. */
const PLANCHE = {
  haunt: { img: 'decor7.webp', cols: 3, ton: '#e4e2ff', cases: { manoir: [0, .881, .977], potiron: [1, .953, .977], arbre: [2, .977, .973], tombe: [3, .762, .977], lampe: [4, .58, .977], fantome: [5, .932, .977] } },
  desert: { img: 'decor8.webp', cols: 3, ton: '#ffffff', cases: { cactus: [0, .73, .977], mesa: [1, .977, .758], arche: [2, .977, .742], oasis: [3, .977, .709], wagon: [4, .977, .84], tour: [5, .6, .977] } },
  ocean: { img: 'decor9.webp', cols: 4, ton: '#eefcff', cases: { corail: [0, .977, .887], corail2: [1, .977, .887], eventail: [2, .977, .834], eventail2: [3, .977, .834], coquillage: [4, .977, .971], meduse: [5, .791, .977], temple: [6, .977, .867], baleine: [7, .977, .77] } }
};
function planche(theme, group) {
  const d = PLANCHE[theme], map = new THREE.Texture(); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map, color: d.ton, alphaTest: .35, alphaToCoverage: true, side: THREE.DoubleSide }), all = []; let pret = false;
  mat.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 dessin;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (dessin.xy + vec2(.5 + (uv.x - .5) * dessin.z, uv.y)) / vec2(${d.cols}., 2.);`).replace('#include <project_vertex>', `
    mat4 pose = modelMatrix;
    #ifdef USE_INSTANCING
      pose = modelMatrix * instanceMatrix;
    #endif
    vec4 pied = pose * vec4(0., 0., 0., 1.); vec2 vers = normalize(cameraPosition.xz - pied.xz); float large = length(pose[0].xyz) * position.x, haut = length(pose[1].xyz) * position.y;
    vec4 mvPosition = viewMatrix * vec4(pied.xyz + vec3(vers.y, 0., -vers.x) * large + vec3(0., haut, 0.), 1.); gl_Position = projectionMatrix * mvPosition;`); };
  loadImage(d.img).then(i => { map.image = i; map.needsUpdate = true; pret = true; for (const m of all) m.visible = true; }, () => { });
  const plan = (n, k) => { const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), c = d.cases[n], v = [c[0] % d.cols, 1 - Math.floor(c[0] / d.cols)]; g.setAttribute('dessin', k ? new THREE.InstancedBufferAttribute(new Float32Array([...Array(k)].flatMap((_, i) => [...v, i % 2 ? -1 : 1, 0])), 4) : new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => [...v, 1, 0])), 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), .9); return g; };
  const o = new THREE.Object3D(), ombre = new THREE.MeshBasicMaterial({ color: '#1a1030', transparent: true, opacity: .26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, alphaMap: canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#999'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }), rond = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  return {
    /* Pose des dessins : haut = hauteur en mètres pour une taille de 1 ; miroir une fois sur deux. */
    pose(n, liste, haut, plat = .7) {
      const c = d.cases[n], zones = {}; for (const s of liste) { const k = Math.floor(s.x / 110) + '/' + Math.floor(s.z / 110); (zones[k] = zones[k] || []).push(s); }
      for (const k in zones) { const L = zones[k], m = new THREE.InstancedMesh(plan(n, L.length), mat, L.length), q = plat && new THREE.InstancedMesh(rond, ombre, L.length);
        L.forEach((s, i) => { const h = haut * s.s / c[2]; o.rotation.set(0, 0, 0); o.position.set(s.x, s.y - h * .035, s.z); o.scale.set(h, h, h); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q) { o.position.y = s.y + .22; o.scale.set(h * c[1] * plat, 1, h * c[1] * plat * .7); o.updateMatrix(); q.setMatrixAt(i, o.matrix); } });
        m.visible = pret; all.push(m); group.add(m); if (q) { q.renderOrder = -1; group.add(q); } }
    },
    seul(n, haut) { const m = new THREE.Mesh(plan(n), mat), h = haut / d.cases[n][2]; m.scale.setScalar(h); m.userData.h = h; m.visible = pret; all.push(m); return m; }
  };
}

const DECOR = {
  haunt({ S, spots, scatter, line, big, group, anim, glow, dessins: D }) {
    const lit = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#4a3858' }), L = line(20, 2.9, 1);
    D.pose('manoir', [big(1.3)], 34, .8); D.pose('lampe', L, 6.6, .5); group.add(glow(L.map(p => [p.x, p.y + 4, p.z, '#ff9a3a']), 7));
    D.pose('manoir', spots(4, 40, 60, 14, .5, .7), 34); D.pose('potiron', spots(26, 21.5, 42, 4, .8, 1.7), 4.4); D.pose('potiron', spots(60, 20, 38, 2, .3, .7), 4.4); D.pose('arbre', spots(95, 23, 90, 4.5, .8, 1.5), 11, .5); D.pose('tombe', spots(56, 20, 40, 2, .8, 1.3), 3.2);
    scatter(S.fence(), spots(34, 20, 26, 3.4, 1, 1.25, true), { shadow: false }); scatter(S.shroom(), spots(50, 20, 40, 1.6, .7, 1.5), { mat: lit, shadow: false });
    const moon = new THREE.Mesh(new THREE.SphereGeometry(74, 40, 28), new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#fff3cf'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? '#f0dfae' : '#e6d29c'; c.beginPath(); c.ellipse(i * 97 % w, 30 + i * 61 % (h - 60), 8 + i * 7 % 24, 7 + i * 7 % 20, 0, 0, 7); c.fill(); } }) })); moon.position.set(-330, 235, 560); group.add(moon, glow([[-330, 235, 545, '#ffe9a8']], 520));
    const bat = [G.cone(.9, 2.6, 3), G.sph(.5, 8, 6)], bg = bake([[bat[1], '#2a1c3c'], ...two(d => [[bat[0], '#3a2850', [d * 1.3, .1, 0], [0, 0, d * 1.571], [1, 1, .15]], [G.cone(.16, .5, 4), '#2a1c3c', [d * .22, .5, 0]]])]), bm = MATTE();
    for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(bg, bm), R = 40 + i * 9; group.add(b); anim.push((dt, T) => { const a = T * (.22 + i % 3 * .05) * (i % 2 ? 1 : -1) + i * 2.4; b.position.set(Math.cos(a) * R, 34 + i % 4 * 5 + Math.sin(T * 1.4 + i) * 2, Math.sin(a) * R); b.rotation.y = -a + (i % 2 ? Math.PI : 0); b.scale.set(1.5, 1.5 + Math.sin(T * 13 + i) * .9, 1.5); }); }
  },
  desert({ S, spots, scatter, group, dessins: D }) {
    D.pose('mesa', ring(15, (a, i) => ({ x: Math.cos(a + .2) * (290 + i % 3 * 45), y: 2, z: Math.sin(a + .2) * (290 + i % 3 * 45), s: 2.6 + i % 3 * .9 })), 24, 0);
    D.pose('oasis', spots(6, 36, 50, 13, .9, 1.2), 14, 0); D.pose('mesa', spots(9, 40, 62, 13, .8, 1.3), 21); D.pose('arche', spots(7, 38, 60, 12, .8, 1.3), 16, 0); D.pose('tour', spots(7, 27, 42, 6, .9, 1.2), 12); D.pose('wagon', spots(12, 24, 40, 5, .9, 1.2), 5.6);
    D.pose('cactus', spots(110, 21, 85, 3, .6, 1.5), 8, .5); scatter(S.redrock(), spots(60, 21, 85, 2.4, .6, 1.7)); scatter(S.barrel(), spots(50, 20.5, 50, 1.8, .6, 1.2)); scatter(S.prickly(), spots(40, 20.5, 50, 2.2, .7, 1.2, true));
  },
  ocean({ S, spots, land, scatter, group, anim, tint, rnd, dessins: D }) {
    D.pose('temple', spots(6, 36, 56, 12, .8, 1.3), 17); land(S.wreck(), 4, 1.7, 2.3, 32, 46); D.pose('coquillage', spots(16, 23, 42, 5, .7, 1.4), 6.5);
    for (const n of ['corail', 'corail2']) D.pose(n, spots(52, 20.5, 65, 2.6, .6, 1.5), 5.4); for (const n of ['eventail', 'eventail2']) D.pose(n, spots(44, 20.5, 65, 2.8, .6, 1.5), 5.4);
    scatter(S.weedsea(), spots(80, 20, 60, 1.6, .9, 2)); scatter(S.rock(), tint(spots(26, 22, 80, 2.4, .8, 2), ['#8fd0e0', '#a8c8f0']));
    // bancs de poissons, méduses au loin et baleine
    const fm = MATTE(), fg = S.fish(), o = new THREE.Object3D();
    for (let k = 0; k < 7; k++) { const n = 14, m = new THREE.InstancedMesh(fg, fm, n), R = 14 + k % 3 * 8, a = k * 2.4, q = 30 + k * 20, cx = Math.cos(a) * q, cz = Math.sin(a) * q, off = [...Array(n)].map(() => [rnd() * .9, rnd() * 5, rnd() * 5]); for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(['#ffb02e', '#ff6f7a', '#ffe05a', '#6fd8ff'][k % 4])); m.frustumCulled = false; group.add(m);
      anim.push((dt, T) => { off.forEach(([d, y, r], i) => { const b = T * .3 * (k % 2 ? 1 : -1) + d; o.position.set(cx + Math.cos(b) * (R + r), 24 + k % 3 * 4 + y, cz + Math.sin(b) * (R + r)); o.rotation.set(0, -b + (k % 2 ? 0 : Math.PI) + Math.sin(T * 9 + i) * .15, 0); o.scale.setScalar(1.5); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; }); }
    const w = D.seul('baleine', 22); group.add(w); anim.push((dt, T) => { const a = T * .07 + 1; w.position.set(Math.cos(a) * 105, 40 + Math.sin(T * .5) * 3, Math.sin(a) * 105); });
    for (let i = 0; i < 16; i++) { const j = D.seul('meduse', 6 + i % 3 * 2), a = i * 2.4, R = 45 + i * 8, y = 20 + i % 4 * 6; group.add(j); anim.push((dt, T) => { const s = j.userData.h, b = Math.sin(T * 1.8 + i); j.position.set(Math.cos(a) * R, y + Math.sin(T * .5 + i) * 4, Math.sin(a) * R); j.scale.set(s * (1 + b * .06), s * (1 - b * .08), s); }); }
  }
};
/* Obstacles mobiles : modèle, rayon, façon de bouger (m = maillage, T = temps, v = vitesse latérale). */
const GENS = {
  haunt: { dessin: ['fantome', 4.2], s: 1, move: (m, T, i) => { m.position.y += .5 + Math.sin(T * 3 + i) * .3; } },
  desert: { geo: 'weed', glow: '#000', s: 1.2, move: (m, T, i, x) => { m.position.y += 1.45 + Math.abs(Math.sin(x * .7)) * .5; m.rotation.z -= x / 1.45; } },
  ocean: { dessin: ['meduse', 4.2], s: 1, move: (m, T, i) => { m.position.y += .5 + Math.sin(T * 2 + i) * .35; const b = Math.sin(T * 4 + i) * .06, h = m.userData.h; m.scale.set(h * (1 + b), h * (1 - b), h); } }
};
/* Voile du deltaplane, déployée après les grands tremplins bleus. */
const voile = c => bake([...two(d => [[new THREE.SphereGeometry(2.5, 12, 6, 0, Math.PI * 2, 0, .75), c, [d * 1.5, .9, -.2], [0, 0, -d * .22], [1, .55, .8]], [G.cyl(.05, .05, 2.5, 5), '#fff', [d * 1.1, .75, -.1], [0, 0, -d * .45]]]), [new THREE.SphereGeometry(2.5, 12, 6, 0, Math.PI * 2, 0, .72), '#fff6e0', [0, 1.12, -.2], [0, 0, 0], [.62, .6, .84]]]);
