/* Décors de la Coupe Perle : manoir hanté, désert et fond marin. DECOR[theme] est appelé par buildWorld avec ses outils. */
'use strict';
const ring = (n, f) => [...Array(n)].map((_, i) => f(i / n * 6.2832, i)), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/* Bande de surface posée sur un corps rond : cols = [angle, bas, haut], R(y) = rayon à cette hauteur. */
const bande = (R, cols, x = 0, z = 0) => { const pos = [], idx = [], k = 3; cols.forEach(([u, lo, hi]) => { for (let j = 0; j <= k; j++) { const y = lo + (hi - lo) * j / k; pos.push(x + Math.sin(u) * R(y), y, z + Math.cos(u) * R(y)); } }); for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
/* Citrouille : côtes, queue en vrille ; face = grand sourire lumineux tourné vers +z. */
function potiron(r, face, y = 0, x = 0, z = 0, c = ['#f58a1f', '#e87518']) {
  const big = r > 1.3, col = (n, u0, u1, f, e) => [...Array(n + 1)].map((_, i) => { const u = u0 + (u1 - u0) * i / n, [lo, hi] = f(u); return [u, y + r * (lo - e), y + r * (hi + e)]; }), R = e => h => r * (.5 + .62 * Math.sqrt(Math.max(0, 1 - (((h - y) / r - .72) / .775) ** 2)) + e);
  const traits = e => [col(big ? 40 : 14, -.8 - e, .8 + e, u => { const t = Math.min(1, u * u / .64), a = Math.abs(u); return [.24 + .66 * t + (a < .17 ? .13 : 0), .6 + .31 * t - (a > .22 && a < .42 ? .13 : 0)]; }, e), ...two(d => [col(big ? 12 : 6, d * .42 - .21 - e, d * .42 + .21 + e, u => { const q = Math.min(1, Math.abs(u - d * .42) / .21); return [1, 1 + .32 * Math.sqrt(1 - q * q)]; }, e)]), col(4, -.1 - e, .1 + e, u => [.84, .84 + .17 * Math.max(0, 1 - Math.abs(u) / .1)], e)];
  return [...ring(9, (a, i) => [G.sph(r * .62, ...(big ? [12, 10] : [8, 6])), c[i % 2], [x + Math.sin(a) * r * .5, y + r * .72, z + Math.cos(a) * r * .5], [0, 0, 0], [1, 1.25, 1]]), [G.cyl(r * .13, r * .24, r * .4, 7), '#5f9a34', [x, y + r * 1.55, z]], big ? [G.tube([[0, 1.6, 0], [.05, 1.95, 0], [.3, 2.15, 0], [.58, 2.05, 0], [.55, 1.82, 0], [.38, 1.88, 0]].map(q => [x + q[0] * r, y + q[1] * r, z]), r * .085, 14), '#6fae3c'] : [G.cyl(r * .07, r * .12, r * .4, 6), '#6fae3c', [x + r * .08, y + r * 1.85, z], [0, 0, -.5]],
    ...(face ? [...(big ? traits(.035).map(q => [bande(R(.015), q, x, z), '#a8480f']) : []), ...traits(0).map(q => [bande(R(.035), q, x, z), '#fff0a0'])] : [])];
}
/* Bloc de pierre taillé : boîte adoucie et cabossée, facettes nettes. */
function roc(w, h, d, s = 0) { const g = new THREE.BoxGeometry(2, 2, 2, 2, 2, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1, k = .62 + .38 * 1.35 / l, j = 1 + .13 * Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + s * 5.1); p.setXYZ(i, x * k * j * w / 2, y * k * j * h / 2, z * k * j * d / 2); } const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
const touffe = (x, y, z, s, c = '#a8a044') => ring(7, (a, i) => [G.cone(.12 * s, (i % 2 ? 1.1 : .8) * s, 4), c, [x + Math.cos(a) * .25 * s, y + .35 * s, z + Math.sin(a) * .25 * s], [Math.sin(a) * .5, 0, -Math.cos(a) * .5]]);
const branche = (pts, r0, r1, c) => pts.slice(0, -1).map((p, i) => { const a = V3(...p), b = V3(...pts[i + 1]), d = b.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize())), t = i / (pts.length - 1), u = (i + 1) / (pts.length - 1); return [G.cyl(r0 + (r1 - r0) * u, r0 + (r1 - r0) * t, d.length() * 1.12, 7), c, a.add(b).multiplyScalar(.5).toArray(), [e.x, e.y, e.z]]; });

Object.assign(SCENERY, {
  /* --- Manoir Potiron, d'après la planche dessinée --- */
  archhaunt: (r, i) => bake([...two(d => [...branche([[d * (r + .5), -.5, 0], [d * r, 4, .4], [d * (r - .6), 8, -.3], [d * (r - 4), 12.4, .3], [d * (r - 9), 15, 0], [0, 16.2, .2]], 1.7, .55, i ? '#7b4a98' : '#693d86'), ...branche([[d * (r - .6), 8, -.3], [d * (r + 2.4), 10, 0], [d * (r + 3), 13, .4]], .7, .15, '#693d86'), ...branche([[d * (r - 6), 13.4, 0], [d * (r - 5), 16.5, .3], [d * (r - 2.6), 18.4, 0]], .55, .12, '#693d86'), ...potiron(1.7, true, .2, d * (r - .2), 2.4), ...[[r + 3, 13.6, .4], [r - 2.4, 18.8, 0]].map(([x, y, z], k) => [G.ico(1.9, 1), k ? '#f59a2e' : '#e0701f', [d * x, y, z], [k, k, 0], [1.2, .75, 1]])]), ...[-9, -4.5, 0, 4.5, 9].flatMap((x, k) => { const y = 15.6 - Math.abs(x) * .13, l = 2.2 + k % 2 * 1.1; return [[G.cyl(.05, .05, l, 4), '#2a1c3c', [x, y - l / 2, 0]], ...potiron(.95, true, y - l - 1.6, x, 0)]; })]),
  /* --- Désert Cactus, d'après la planche dessinée --- */
  archdesert: (r, i) => { const c = ['#cf6a3c', '#d9794a', '#c25d33', '#e59058']; return bake([...two(d => [[7.4, 3.6, 0, 1], [6.2, 3.4, 3, .4], [5.4, 3.6, 5.8, 0], [6, 3.4, 8.6, -.3]].map(([w, h, y, o], k) => [roc(w, h, w * .95, k + i * 4 + (d > 0 ? 9 : 0)), c[(k + i) % 4], [d * (r + 1.3 + o), y + h / 2 - .5, 0], [0, k * .5, 0]])), ...[-1, -.68, -.36, 0, .36, .68, 1].map((t, k) => [roc(8, 4.6 + (k < 3 ? .9 : 0), 6, k + 20 + i), c[(k * 3 + i) % 4], [t * r * .97, 13.2 + (1 - t * t) * 3 + (k < 3 ? .5 : 0), 0], [0, k * .3, -t * .3]]), [roc(11, 2, 5, 40 + i), '#eaa264', [-5, 19, 0], [0, 0, .05]], ...two(d => [[roc(3, 2, 2.6, 50 + d), '#d9794a', [d * (r + 1), .4, 4.4]], ...touffe(d * (r + 3), 0, 4.6, 1.4), ...touffe(d * (r - .6), 0, 4.8, 1)])]); },
  weed: () => bake([...[...Array(16)].map((_, i) => [new THREE.TorusGeometry(1.25, .075, 5, 16), ['#b8803f', '#d9a35a', '#9a6a34'][i % 3], [0, 0, 0], [i * 1.3, i * 2.1, i * .7], [1, .92 + i % 3 * .06, 1]]), [G.ico(.75, 1), '#a8743a']]),
  /* --- Océan Perle, d'après la planche dessinée --- */
  archocean: r => bake([[G.tor(r + .4, .6, 36, Math.PI), '#ffffff'], [G.tor(r + .4, .2, 36, Math.PI), '#ffd98a', [0, 0, .5]], ...[.35, .8, 1.25, 1.571, 1.89, 2.34, 2.79].map(a => [G.cyl(.24, .24, 6.2, 6), '#c4f0f8', [Math.cos(a) * (r + .4), Math.sin(a) * (r + .4), 3.1], [1.571, 0, 0]]), ...two(d => [[G.round(2, 2.4, 2, .2), '#ffd98a', [d * (r + .4), .4, 0]], [G.sph(.7, 14, 10), '#fffdf4', [d * (r + .4), 2.2, 0]]])])
});

/* Dessins découpés (img/decor7 à 9.webp) : plaques toujours tournées vers la caméra. cases[nom] = [case, largeur, hauteur du dessin dans la case]. */
const PLANCHE = {
  haunt: { img: 'decor7.webp', rangs: 3, ton: '#e4e2ff', cases: { manoir: [0, .881, .977], potiron: [1, .953, .977], arbre: [2, .977, .973], tombe: [3, .762, .977], lampe: [4, .535, .977], fantome: [5, .932, .977], champi: [6, .977, .855], grille: [7, .977, .504], tas: [8, .977, .73], buisson: [9, .977, .727], charrette: [10, .977, .736], sapin: [11, .738, .977] } },
  desert: { img: 'decor8.webp', rangs: 3, ton: '#ffffff', cases: { cactus: [0, .73, .977], mesa: [1, .977, .758], arche: [2, .977, .742], oasis: [3, .977, .709], wagon: [4, .977, .824], tour: [5, .6, .977], boule: [6, .977, .924], raquette: [7, .977, .83], equilibre: [8, .977, .936], rochers: [9, .977, .623], herbe: [10, .977, .748], tonneaux: [11, .977, .816] } },
  ocean: { img: 'decor9.webp', rangs: 4, ton: '#eefcff', cases: { corail: [0, .977, .887], corail2: [1, .977, .887], eventail: [2, .977, .834], eventail2: [3, .977, .834], coquillage: [4, .977, .971], meduse: [5, .791, .977], temple: [6, .977, .867], baleine: [7, .977, .77], epave: [8, .977, .832], tubes: [9, .977, .963], anemone: [10, .977, .895], algue: [11, .811, .977], pieuvre: [12, .977, .863], poisson: [13, .977, .844] } }
};
function planche(theme, group) {
  const d = PLANCHE[theme], map = new THREE.Texture(); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map, color: d.ton, alphaTest: .35, alphaToCoverage: true, side: THREE.DoubleSide }), all = []; let pret = false;
  mat.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 dessin;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (dessin.xy + vec2(.5 + (uv.x - .5) * dessin.z, uv.y)) / vec2(4., ${d.rangs}.);`).replace('#include <project_vertex>', `
    mat4 pose = modelMatrix;
    #ifdef USE_INSTANCING
      pose = modelMatrix * instanceMatrix;
    #endif
    vec4 pied = pose * vec4(0., 0., 0., 1.); vec2 vers = normalize(cameraPosition.xz - pied.xz); float large = length(pose[0].xyz) * position.x, haut = length(pose[1].xyz) * position.y;
    if (dessin.w > .5) { float cap = dot(normalize(pose[2].xz), vec2(vers.y, -vers.x)); large *= -sign(cap) * max(.4, min(1., abs(cap) * 1.6)); } // animaux qui nagent : le museau (à gauche du dessin) va vers l'avant
    vec4 mvPosition = viewMatrix * vec4(pied.xyz + vec3(vers.y, 0., -vers.x) * large + vec3(0., haut, 0.), 1.); gl_Position = projectionMatrix * mvPosition;`); };
  loadImage(d.img).then(i => { map.image = i; map.needsUpdate = true; pret = true; for (const m of all) m.visible = true; }, () => { });
  const plan = (n, k, nage = 0) => { const g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), c = d.cases[n], v = [c[0] % 4, d.rangs - 1 - Math.floor(c[0] / 4)]; g.setAttribute('dessin', k ? new THREE.InstancedBufferAttribute(new Float32Array([...Array(k)].flatMap((_, i) => [...v, i % 2 ? -1 : 1, 0])), 4) : new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap(() => [...v, 1, nage])), 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .5, 0), .9); return g; };
  const o = new THREE.Object3D(), ombre = new THREE.MeshBasicMaterial({ color: '#1a1030', transparent: true, opacity: .26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, alphaMap: canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(.6, '#999'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) }), rond = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  return {
    /* Pose des dessins : haut = hauteur en mètres pour une taille de 1 ; miroir une fois sur deux. */
    pose(n, liste, haut, plat = .7) {
      const c = d.cases[n], zones = {}; for (const s of liste) { const k = Math.floor(s.x / 110) + '/' + Math.floor(s.z / 110); (zones[k] = zones[k] || []).push(s); }
      for (const k in zones) { const L = zones[k], m = new THREE.InstancedMesh(plan(n, L.length), mat, L.length), q = plat && new THREE.InstancedMesh(rond, ombre, L.length);
        L.forEach((s, i) => { const h = haut * s.s / c[2]; o.rotation.set(0, 0, 0); o.position.set(s.x, s.y - h * .035, s.z); o.scale.set(h, h, h); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (q) { o.position.y = s.y + .22; o.scale.set(h * c[1] * plat, 1, h * c[1] * plat * .7); o.updateMatrix(); q.setMatrixAt(i, o.matrix); } });
        m.visible = pret; all.push(m); group.add(m); if (q) { q.renderOrder = -1; group.add(q); } }
    },
    /* nage : le dessin se retourne selon le sens où pointe l'axe z du modèle. */
    seul(n, haut, nage) { const m = new THREE.Mesh(plan(n, 0, nage ? 1 : 0), mat), h = haut / d.cases[n][2]; m.scale.setScalar(h); m.userData.h = h; m.visible = pret; all.push(m); return m; }
  };
}

const DECOR = {
  haunt({ spots, line, big, group, anim, glow, dessins: D }) {
    const L = line(20, 2.9, 1);
    D.pose('manoir', [big(1.3)], 34, .8); D.pose('lampe', L, 6.6, .5); group.add(glow(L.map(p => [p.x, p.y + 4, p.z, '#ff9a3a']), 7));
    D.pose('manoir', spots(4, 40, 60, 14, .5, .7), 34); D.pose('potiron', spots(26, 21.5, 42, 4, .8, 1.7), 4.4); D.pose('potiron', spots(40, 20, 38, 2, .3, .7), 4.4); D.pose('arbre', spots(70, 23, 90, 4.5, .8, 1.5), 11, .5); D.pose('tombe', spots(56, 20, 40, 2, .8, 1.3), 3.2);
    D.pose('grille', spots(20, 21, 34, 5, .9, 1.2), 4.6, 0); D.pose('charrette', spots(9, 22, 36, 5, .9, 1.2), 5); D.pose('tas', spots(18, 21, 36, 4, .8, 1.2), 4.4);
    D.pose('sapin', spots(60, 24, 95, 4, .8, 1.6), 11, .5); D.pose('buisson', spots(60, 20.5, 60, 2.6, .7, 1.4), 3.2); D.pose('champi', spots(46, 20, 40, 2, .6, 1.3), 3);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(74, 40, 28), new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#fff3cf'; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? '#f0dfae' : '#e6d29c'; c.beginPath(); c.ellipse(i * 97 % w, 30 + i * 61 % (h - 60), 8 + i * 7 % 24, 7 + i * 7 % 20, 0, 0, 7); c.fill(); } }) })); moon.position.set(-330, 235, 560); group.add(moon, glow([[-330, 235, 545, '#ffe9a8']], 520));
    const bat = [G.cone(.9, 2.6, 3), G.sph(.5, 8, 6)], bg = bake([[bat[1], '#2a1c3c'], ...two(d => [[bat[0], '#3a2850', [d * 1.3, .1, 0], [0, 0, d * 1.571], [1, 1, .15]], [G.cone(.16, .5, 4), '#2a1c3c', [d * .22, .5, 0]]])]), bm = MATTE();
    for (let i = 0; i < 14; i++) { const b = new THREE.Mesh(bg, bm), R = 40 + i * 9; group.add(b); anim.push((dt, T) => { const a = T * (.22 + i % 3 * .05) * (i % 2 ? 1 : -1) + i * 2.4; b.position.set(Math.cos(a) * R, 34 + i % 4 * 5 + Math.sin(T * 1.4 + i) * 2, Math.sin(a) * R); b.rotation.y = -a + (i % 2 ? Math.PI : 0); b.scale.set(1.5, 1.5 + Math.sin(T * 13 + i) * .9, 1.5); }); }
  },
  desert({ spots, dessins: D }) {
    D.pose('mesa', ring(15, (a, i) => ({ x: Math.cos(a + .2) * (290 + i % 3 * 45), y: 2, z: Math.sin(a + .2) * (290 + i % 3 * 45), s: 2.6 + i % 3 * .9 })), 24, 0);
    D.pose('oasis', spots(6, 36, 50, 13, .9, 1.2), 14, 0); D.pose('mesa', spots(9, 40, 62, 13, .8, 1.3), 21); D.pose('arche', spots(7, 38, 60, 12, .8, 1.3), 16, 0); D.pose('tour', spots(7, 27, 42, 6, .9, 1.2), 12); D.pose('wagon', spots(12, 24, 40, 5, .9, 1.2), 5.6);
    D.pose('cactus', spots(110, 21, 85, 3, .6, 1.5), 8, .5);
    D.pose('equilibre', spots(14, 25, 60, 5, .8, 1.4), 9); D.pose('rochers', spots(46, 21, 85, 3, .6, 1.6), 4); D.pose('tonneaux', spots(12, 21.5, 34, 4, .9, 1.2), 4.6);
    D.pose('boule', spots(44, 20.5, 50, 2, .6, 1.3), 2.9); D.pose('raquette', spots(44, 20.5, 55, 2.4, .7, 1.4), 4.2, .5); D.pose('herbe', spots(80, 19.5, 50, 1.4, .6, 1.3), 2, 0);
  },
  ocean({ spots, group, anim, rnd, dessins: D }) {
    D.pose('temple', spots(6, 36, 56, 12, .8, 1.3), 17); D.pose('epave', spots(6, 32, 50, 10, .9, 1.3), 17); D.pose('coquillage', spots(16, 23, 42, 5, .7, 1.4), 6.5);
    for (const n of ['corail', 'corail2']) D.pose(n, spots(52, 20.5, 65, 2.6, .6, 1.5), 5.4); for (const n of ['eventail', 'eventail2']) D.pose(n, spots(44, 20.5, 65, 2.8, .6, 1.5), 5.4);
    D.pose('tubes', spots(40, 20.5, 60, 2.6, .6, 1.5), 5); D.pose('anemone', spots(44, 20.5, 50, 2.2, .6, 1.4), 3.8); D.pose('algue', spots(80, 20, 65, 2, .7, 1.7), 6, .4); D.pose('pieuvre', spots(9, 21.5, 34, 4, .9, 1.3), 5);
    // bancs de poissons, méduses au loin et baleine
    for (let k = 0; k < 9; k++) { const sens = k % 2 ? 1 : -1, R = 14 + k % 3 * 8, a = k * 2.4, q = 25 + k * 16, cx = Math.cos(a) * q, cz = Math.sin(a) * q; for (let i = 0; i < 5; i++) { const f = D.seul('poisson', 2 + rnd() * 1.6, true), d = i * .24 + rnd() * .1, y = 13 + k % 4 * 5 + rnd() * 4, e = rnd() * 5; group.add(f); anim.push((dt, T) => { const b = T * .22 * sens + d; f.position.set(cx + Math.cos(b) * (R + e), y + Math.sin(T * 1.6 + i * 2) * .5, cz + Math.sin(b) * (R + e)); f.rotation.y = -b + (sens > 0 ? 0 : Math.PI); }); } }
    const w = D.seul('baleine', 22, true); group.add(w); anim.push((dt, T) => { const a = T * .07 + 1; w.position.set(Math.cos(a) * 105, 40 + Math.sin(T * .5) * 3, Math.sin(a) * 105); w.rotation.y = -a; });
    for (let i = 0; i < 16; i++) { const j = D.seul('meduse', 6 + i % 3 * 2), a = i * 2.4, R = 45 + i * 8, y = 20 + i % 4 * 6; group.add(j); anim.push((dt, T) => { const s = j.userData.h, b = Math.sin(T * 1.8 + i); j.position.set(Math.cos(a) * R, y + Math.sin(T * .5 + i) * 4, Math.sin(a) * R); j.scale.set(s * (1 + b * .06), s * (1 - b * .08), s); }); }
  }
};
/* Obstacles mobiles : modèle, rayon, façon de bouger (m = maillage, T = temps, v = vitesse latérale). */
/* Dangers qui traversent la piste. Par décor, une liste ; le 4e nombre de `gens` dans tracks.js choisit lequel (0 par défaut).
   choc : mot affiché ; r : demi-largeur qui touche ; vol : élan vers le haut ; faire : fabrique l'objet ; move : l'anime. */
const roule = r => (m, T, i, x) => { m.position.y += r; m.rotation.z -= x / r; };
const SPECIAUX = {
  crabe: () => bake([[G.sph(1.1, 20, 14), '#f0452f', [0, 1.05, 0], [0, 0, 0], [1.35, .72, 1]], [G.sph(1, 16, 10), '#ffd9a8', [0, .85, .2], [0, 0, 0], [1.2, .55, .95]], ...two(d => [
    [G.cyl(.07, .09, .7, 8), '#f0452f', [d * .4, 1.95, .5]], [G.sph(.27, 12, 10), '#fff', [d * .4, 2.35, .52]], [G.sph(.13, 10, 8), '#221a26', [d * .4, 2.38, .75]],
    ...branche([[d * 1.2, 1.1, .4], [d * 1.9, 1.3, .7], [d * 2, 2, .8]], .2, .17, '#d93a28'), [G.sph(.55, 14, 10), '#ff5a3e', [d * 2, 2.4, .8], [0, 0, d * -.3], [.8, 1, .6]], [G.cone(.24, .8, 8), '#ff5a3e', [d * 1.72, 3, .8], [0, 0, d * -.25]], [G.cone(.2, .7, 8), '#ff5a3e', [d * 2.3, 2.95, .8], [0, 0, d * -.1]],
    ...[-.7, -.1, .5].flatMap(z => branche([[d * 1, .8, z], [d * 1.8, .95, z * 1.3], [d * 2.1, .05, z * 1.5]], .13, .07, '#d93a28'))])]),
  neige: () => bake([[G.ico(1.7, 3), '#ffffff'], ...[...Array(14)].map((_, i) => { const y = 1 - (i + .5) / 7, a = i * 2.4, r = Math.sqrt(1 - y * y); return [G.sph(.5, 8, 6), i % 3 ? '#dcecfa' : '#b8d6ee', [Math.cos(a) * r * 1.38, y * 1.38, Math.sin(a) * r * 1.38]]; }), [G.cyl(.09, .13, 1.5, 6), '#7a4e2c', [1.5, .9, .3], [0, 0, -1]], [G.cone(.3, .9, 6), '#2f8f4a', [-1.1, 1.5, .4], [0, 0, .7]]]),
  toupie: () => bake([[G.cone(.75, 1.3, 20), '#ffd23f', [0, .65, 0], [Math.PI, 0, 0]], [G.cyl(1.75, .8, 1, 28), '#ff3f8e', [0, 1.6, 0]], [G.cyl(1.8, 1.8, .35, 28), '#22e0d0', [0, 2.2, 0]], [G.cyl(.7, 1.75, .8, 28), '#7a4dff', [0, 2.75, 0]], [G.cyl(.16, .16, 1, 10), '#fff6e2', [0, 3.5, 0]], [G.sph(.32, 12, 10), '#ff3f8e', [0, 4.05, 0]], ...ring(8, a => [G.sph(.17, 8, 6), '#fff3b0', [Math.cos(a) * 1.8, 2.2, Math.sin(a) * 1.8]])]),
  lave: () => bake([[G.ico(1.65, 1), '#3a2430'], ...ring(5, (a, i) => [G.tor(1.5, .1, 18), i % 2 ? '#ff7a1f' : '#ffc21f', [0, 0, 0], [a, a * 1.7, 0]]), ...[...Array(9)].map((_, i) => { const y = 1 - (i + .5) / 4.5, a = i * 2.4, r = Math.sqrt(1 - y * y); return [G.ico(.5), '#54323a', [Math.cos(a) * r * 1.3, y * 1.3, Math.sin(a) * r * 1.3]]; })]),
  tronc: () => bake([[G.cyl(1.05, 1.1, 4.4, 14), '#8a5a30', [0, 0, 0], [Math.PI / 2, 0, 0]], ...two(d => [[G.cyl(.92, .92, .1, 16), '#e8bd7c', [0, 0, d * 2.22], [Math.PI / 2, 0, 0]], [G.tor(.55, .05, 18), '#b8803f', [0, 0, d * 2.28]], [G.sph(.14, 8, 6), '#b8803f', [0, 0, d * 2.26]]]), ...ring(5, (a, i) => [G.sph(.45, 8, 6), '#4fae3a', [Math.cos(a) * .95, Math.sin(a) * .95, i * .75 - 1.5], [0, 0, a], [.35, 1, 1.2]]), [G.cyl(.2, .28, .7, 8), '#7a4c28', [.8, 1, .6], [0, 0, -.7]]]),
  gomme: () => bake([[G.sph(1.6, 28, 20), '#ff5fa0'], ...[0, 1, 2].map(i => [G.tor(1.56, .13, 32), i ? '#ffffff' : '#ffd84a', [0, 0, 0], [i * 1.05, i * .6, 0]]), [G.sph(.3, 10, 8), '#ffffff', [.75, 1.15, .75], [0, 0, 0], [1, .7, 1]]])
};
/* Tornade : deux entonnoirs de sable qui tournent, et des débris emportés. */
function tornade() {
  const tex = f => { const t = canvasTex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const y = (i * 53) % h, l = 60 + (i * 37) % 150, x = (i * 91) % w; c.strokeStyle = ['#fff0cf', '#a8622f', '#7d4526'][i % 3]; c.globalAlpha = f * (.45 + (i % 4) * .15); c.lineWidth = 5 + i % 4 * 4; c.lineCap = 'round'; for (const o of [0, -w]) { c.beginPath(); c.moveTo(x + o, y); c.lineTo(x + l + o, y - 16); c.stroke(); } } c.globalCompositeOperation = 'destination-over'; c.globalAlpha = f * .72; c.fillStyle = '#c07a42'; c.fillRect(0, 0, w, h); c.globalAlpha = 1; }, true); return t; };
  const cone = (k, n) => new THREE.LatheGeometry([...Array(15)].map((_, i) => { const y = i / 14; return new THREE.Vector2(k * (.55 + 2.9 * y * y + .5 * y + Math.sin(i * 1.9) * .13), y * 9); }), n), g = new THREE.Group(), v = [];
  for (const [k, f] of [[.62, 1], [1, .8]]) { const t = tex(f), m = new THREE.Mesh(cone(k, 26), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide })); v.push([m, t]); g.add(m); }
  const deb = new THREE.Mesh(bake([...ring(9, (a, i) => { const y = .5 + i * .85, r = 1.5 + y * .33; return [i % 3 ? roc(.4, .35, .4, i) : G.box(.14, .14, 1.1), ['#b0602f', '#9a6a34', '#7a4e2c'][i % 3], [Math.cos(a * 2) * r, y, Math.sin(a * 2) * r], [i, i * 2, 0]]; }), ...ring(10, a => [G.sph(.75, 8, 6), '#ecc188', [Math.cos(a) * 1.5, .15, Math.sin(a) * 1.5], [0, 0, 0], [1, .55, 1]])]), MATTE()); g.add(deb);
  g.userData.tourne = T => { v.forEach(([m, t], i) => { t.offset.x = -(T * (i ? .9 : 1.5)) % 1; m.rotation.z = Math.sin(T * 1.7 + i) * .06; }); deb.rotation.y = -T * 5; }; return g;
}
const GENS = {
  beach: [{ faire: 'crabe', s: .95, choc: 'Pincé !', move: (m, T, i) => { m.position.y += Math.abs(Math.sin(T * 9 + i)) * .16; m.rotation.z = Math.sin(T * 9 + i) * .07; } }],
  snow: [{ faire: 'neige', s: 1, choc: 'Boule de neige !', move: roule(1.65) }],
  night: [{ faire: 'toupie', s: .9, choc: 'Toupie !', move: (m, T, i) => { m.rotation.set(Math.sin(T * 2.6 + i) * .14, T * 9, Math.cos(T * 2.6 + i) * .14); } }],
  volcano: [{ faire: 'lave', s: 1, choc: 'Ça brûle !', move: roule(1.6) }],
  jungle: [{ faire: 'tronc', s: 1.05, choc: 'Tronc !', move: roule(1.05) }],
  candy: [{ faire: 'gomme', s: 1, choc: 'Boule de gomme !', move: (m, T, i, x) => { m.position.y += 1.6 + Math.abs(Math.sin(T * 4 + i)) * .9; m.rotation.z -= x / 1.6; } }],
  haunt: [{ dessin: ['fantome', 4.2], s: 1, choc: 'Bouh !', move: (m, T, i) => { m.position.y += .5 + Math.sin(T * 3 + i) * .3; } }],
  desert: [{ geo: 'weed', s: 1.2, choc: 'Broussaille !', move: (m, T, i, x) => { m.position.y += 1.45 + Math.abs(Math.sin(x * .7)) * .5; m.rotation.z -= x / 1.45; } }, { faire: 'tornade', s: 1, r: 2.7, vol: 13, choc: 'Tornade !', move: (m, T, i) => m.userData.tourne(T + i) }],
  ocean: [{ dessin: ['meduse', 4.2], s: 1, choc: 'Méduse !', move: (m, T, i) => { m.position.y += .5 + Math.sin(T * 2 + i) * .35; const b = Math.sin(T * 4 + i) * .06, h = m.userData.h; m.scale.set(h * (1 + b), h * (1 - b), h); } }]
};
/* Voile du deltaplane, déployée après les grands tremplins bleus. */
const voile = c => bake([...two(d => [[new THREE.SphereGeometry(2.5, 12, 6, 0, Math.PI * 2, 0, .75), c, [d * 1.5, .9, -.2], [0, 0, -d * .22], [1, .55, .8]], [G.cyl(.05, .05, 2.5, 5), '#fff', [d * 1.1, .75, -.1], [0, 0, -d * .45]]]), [new THREE.SphereGeometry(2.5, 12, 6, 0, Math.PI * 2, 0, .72), '#fff6e0', [0, 1.12, -.2], [0, 0, 0], [.62, .6, .84]]]);
