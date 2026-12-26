/* Modèles 3D fabriqués par le code : karts, pilotes, objets, décors. */
'use strict';
const G = {
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  sph: (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b),
  cyl: (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n),
  cone: (r, h, n = 12) => new THREE.ConeGeometry(r, h, n),
  cap: (r, h) => new THREE.CapsuleGeometry(r, h, r < .1 ? 2 : 5, r < .1 ? 6 : 12),
  loft(secs, e = 3.2, n = 22) { // coque lisse : sections [z, demi-largeur, bas, haut] reliées en douceur
    const pos = [], idx = [], R = [], at = (i, k) => secs[Math.max(0, Math.min(secs.length - 1, i))][k], pw = v => Math.sign(v) * Math.pow(Math.abs(v), 2 / e);
    for (let i = 0; i < secs.length - 1; i++) for (let q = 0; q < 4; q++) { const t = q / 4; R.push([0, 1, 2, 3].map(k => { const a = at(i - 1, k), b = at(i, k), c = at(i + 1, k), d = at(i + 2, k); return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); })); } R.push(secs[secs.length - 1]);
    const ring = ([z, w, lo, hi]) => { for (let j = 0; j < n; j++) { const a = j / n * 6.28318; pos.push(pw(Math.cos(a)) * w, (lo + hi) / 2 + pw(Math.sin(a)) * (hi - lo) / 2, z); } };
    R.forEach(ring); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
    for (const [q, f] of [[R[0], 0], [R[R.length - 1], 1]]) { const o = pos.length / 3; ring(q); pos.push(0, (q[2] + q[3]) / 2, q[0]); for (let j = 0; j < n; j++) { const a = o + j, b = o + (j + 1) % n; idx.push(o + n, ...(f ? [a, b] : [b, a])); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  },
  tube: (pts, r = .05, n = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 8),
  tor: (r, t, a = 22, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 9, a, arc),
  ico: (r, d = 0) => new THREE.IcosahedronGeometry(r, d),
  round(x, y, z, r = .12) { // boîte aux arêtes arrondies
    const s = new THREE.Shape(), a = x / 2 - r, b = y / 2 - r;
    s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: z - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 3, steps: 1 });
    g.translate(0, 0, -z / 2 + r); return g;
  },
  profile(pts, w, r = .1) { // profil latéral [z, y] extrudé sur la largeur
    const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * r, bevelSize: r, bevelThickness: r, bevelSegments: 3 });
    g.translate(0, 0, -w / 2 + r); g.rotateY(-Math.PI / 2); return g;
  }
};

/* Fusionne des pièces [géométrie, couleur, position, rotation, échelle] en une seule géométrie colorée. */
function bake(parts) {
  const pos = [], nor = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (const [g0, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
    g.applyMatrix4(m); c.set(color);
    const a = g.attributes.position.array, n = g.attributes.normal.array, src = g.attributes.color;
    for (let i = 0; i < a.length; i++) { pos.push(a[i]); nor.push(n[i]); }
    for (let i = 0; i < a.length / 3; i++) src ? col.push(src.getX(i), src.getY(i), src.getZ(i)) : col.push(c.r, c.g, c.b);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const PAINT = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .05 });
const MATTE = () => new THREE.MeshLambertMaterial({ vertexColors: true });

/* Images du dossier img/. Le jeu démarre avec un motif dessiné par le code, remplacé dès que l'image arrive ;
   sans réseau ou en ouvrant le fichier directement, ce motif reste en place. */
const IMG = (() => { const s = document.currentScript && document.currentScript.src; return s ? new URL('../img/', s).href : 'img/'; })(); // à côté de ce fichier, même quand une autre page (Zinzin Party) le charge
const loadImage = (() => { const cache = {}; return n => cache[n] = cache[n] || fetch(`${IMG}${n.includes('.') ? n : n + '.jpg'}`).then(r => { if (!r.ok) throw new Error(n); return r.blob(); }).then(b => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(b); })); })();

/* Les pilotes ne changent que l'apparence : les qualités viennent de la voiture (AUTOS) et des roues (ROUES). */
const RACERS = [
  { id: 'rouki', name: 'Rouki', kind: 'renard', fur: '#f07a24', belly: '#fff3e0', kart: '#e8262c', trim: '#ffd23f', suit: ['#d42a30', '#ffc928', '#d42a30'] },
  { id: 'bulo', name: 'Bulo', kind: 'grenouille', fur: '#7cc231', belly: '#e9f7b9', kart: '#1f8f4d', trim: '#ffef5a', suit: ['#6cc52f', '#0f8a56', '#7a4a2c'] },
  { id: 'momo', name: 'Momo', kind: 'panda', fur: '#ffffff', belly: '#ffffff', kart: '#2b2d3a', trim: '#ff5a5f', suit: ['#30313f', '#e0262c', '#e0262c'] },
  { id: 'pipa', name: 'Pipa', kind: 'lapin', fur: '#f7a8b8', belly: '#ffffff', kart: '#ff5fa0', trim: '#ffffff', suit: ['#ff8fbd', '#d9307f', '#ffffff'] },
  { id: 'grizou', name: 'Grizou', kind: 'ours', fur: '#9a5f35', belly: '#e2bd8f', kart: '#f39a1d', trim: '#3a2418', suit: ['#ee7420', '#fff0d2', '#9a5f35'] },
  { id: 'kiki', name: 'Kiki', kind: 'poussin', fur: '#f6d860', belly: '#fff3a8', kart: '#27a7e0', trim: '#ffffff', suit: ['#2b93e0', '#2450b0', '#f0a030'] },
  { id: 'lulu', name: 'Lulu', kind: 'chat', fur: '#8560b8', belly: '#efe8ff', kart: '#6533b8', trim: '#4fe3c8', suit: ['#7a3fc0', '#2fb6cc', '#2fb6cc'] },
  { id: 'zed', name: 'Zed', kind: 'robot', fur: '#b9c6cf', belly: '#26343f', kart: '#0fa3a3', trim: '#ff8a1f', suit: ['#8f979f', '#19a5b5', '#ff8a1f'] }
];

/* Têtes sculptées d'après les dessins : relief dans heads.js, couleurs dans img/tete-*.jpg (avant à gauche, arrière à droite).
   Tant que les images ne sont pas là, on garde la tête simple de skull(). */
function headParts(r) { const up = { grenouille: [.12, -.14], robot: [.12, 0] }[r.kind] || [0, 0]; // le chapeau évite les yeux ou les angles
  return skull(r).concat(HATS[r.hat || 0][1]().map(([g, c, q, ...z]) => [g, c, [q[0], q[1] + up[0], q[2] + up[1]], ...z])); }
function skull(r) {
  const F = r.fur, B = r.belly, K = '#20161c', P = [], S = G.sph;
  const eyes = (x, y, z, s = 1) => { for (const d of [-1, 1]) P.push([S(.15 * s), '#fff', [d * x, y, z], [0, 0, 0], [.85, 1.15, .6]], [S(.085 * s), K, [d * x * .93, y, z + .075 * s], [0, 0, 0], [.9, 1.2, .6]], [S(.03 * s, 8, 6), '#fff', [d * x * .93 + .03, y + .05, z + .125 * s]]); };
  const pair = f => { f(-1); f(1); };
  if (r.kind === 'robot') {
    P.push([G.round(1.05, .86, .9, .16), F], [G.round(.86, .46, .2, .08), B, [0, .04, .42]], [G.cyl(.03, .03, .3), '#6b7780', [0, .56, 0]], [S(.1), r.trim, [0, .74, 0]]);
    pair(d => P.push([S(.12), '#5ff5ff', [d * .21, .07, .52], [0, 0, 0], [1, 1.2, .5]], [G.cyl(.15, .15, .14), r.trim, [d * .57, 0, 0], [0, 0, Math.PI / 2]]));
    P.push([G.box(.34, .05, .06), '#5ff5ff', [0, -.12, .52]]);
    return P;
  }
  P.push([S(.56, 26, 18), F, [0, 0, 0], [0, 0, 0], [1.04, .94, .96]]);
  if (r.kind === 'renard') {
    pair(d => P.push([G.cone(.2, .46, 4), F, [d * .33, .55, -.02], [0, .78, -d * .28]], [G.cone(.11, .3, 4), K, [d * .335, .53, .07], [.1, .78, -d * .28]], [S(.3), B, [d * .27, -.17, .28], [0, 0, 0], [1, .8, .85]]));
    P.push([G.cone(.2, .42, 14), B, [0, -.13, .62], [Math.PI / 2, 0, 0], [1.1, 1, .8]], [S(.085), K, [0, -.09, .82]]); eyes(.21, .1, .47);
  } else if (r.kind === 'grenouille') {
    pair(d => P.push([S(.22), F, [d * .27, .44, .2]], [S(.175), '#fff', [d * .27, .47, .3]], [S(.09), K, [d * .265, .48, .45]], [S(.07), '#ff9d8a', [d * .42, -.1, .38], [0, 0, 0], [1, .6, .5]]));
    P.push([S(.5), B, [0, -.18, .12], [0, 0, 0], [.95, .62, .9]], [G.tor(.3, .028, 20, Math.PI), '#2c6b2b', [0, .02, .46], [.35, 0, Math.PI]]);
  } else if (r.kind === 'panda' || r.kind === 'ours') {
    const e = r.kind === 'panda' ? K : F;
    pair(d => P.push([S(.2), e, [d * .42, .42, -.02], [0, 0, 0], [1, 1, .6]], [S(.11), r.kind === 'panda' ? '#4b4152' : B, [d * .42, .42, .09], [0, 0, 0], [1, 1, .5]]));
    if (r.kind === 'panda') pair(d => P.push([S(.2), K, [d * .24, .07, .4], [0, 0, d * .5], [.85, 1.2, .5]]));
    P.push([S(.24), B, [0, -.15, .43], [0, 0, 0], [1.1, .8, .8]], [S(.09), K, [0, -.05, .62], [0, 0, 0], [1.25, .85, .8]]); eyes(.21, .1, .47, .9);
  } else if (r.kind === 'lapin') {
    pair(d => P.push([G.cap(.13, .52), F, [d * .2, .8, -.05], [-.12, 0, -d * .16], [1, 1, .6]], [G.cap(.07, .42), '#ff8fb3', [d * .2, .8, .03], [-.12, 0, -d * .16], [1, 1, .4]], [S(.16), B, [d * .11, -.15, .47]]));
    P.push([S(.065), '#ff5f8f', [0, -.04, .59]], [G.round(.15, .14, .06, .02), '#fff', [0, -.28, .53]]); eyes(.23, .13, .45);
  } else if (r.kind === 'poussin') {
    P.push([G.cone(.17, .32, 4), '#ff8a1f', [0, -.05, .62], [Math.PI / 2, .78, 0], [1.2, 1, .8]]);
    [-.35, 0, .35].forEach((a, i) => P.push([G.cone(.08, .34, 8), i === 1 ? '#ffb51f' : F, [Math.sin(a) * .16, .66, 0], [0, 0, -a]])); eyes(.23, .12, .45);
    pair(d => P.push([S(.08), '#ff9d5c', [d * .38, -.08, .38], [0, 0, 0], [1, .65, .5]]));
  } else { // chat
    pair(d => { P.push([G.cone(.2, .36, 4), F, [d * .32, .52, 0], [0, .78, -d * .22]], [G.cone(.11, .23, 4), '#ffb3d1', [d * .32, .5, .08], [.1, .78, -d * .22]], [S(.15), B, [d * .1, -.16, .46]]);
      for (const a of [-.12, .12]) P.push([G.box(.34, .018, .018), '#fff', [d * .42, -.14 + a * .5, .42], [0, -d * .4, d * a * 1.5]]); });
    P.push([S(.055), '#ff6f9f', [0, -.07, .59]]); eyes(.22, .1, .46);
    [-.13, 0, .13].forEach(x => P.push([G.box(.05, .04, .2), '#6550ab', [x, .5, .16], [.5, 0, 0]]));
  }
  return P;
}

const HAT_FIT = { rouki: [-.06, 0], bulo: [.16, -.1], momo: [.1, 0], pipa: [.04, 0], grizou: [.12, 0], kiki: [.14, 0], lulu: [-.05, 0], zed: [-.02, 0] }; // [hauteur, profondeur] du chapeau
const headArt = {}, headGeo = {}; let headsIn = false;
const headsReady = typeof HEADS === 'undefined' ? Promise.resolve(false) : Promise.all(RACERS.flatMap(({ id }) => ['', '-pelage'].map(x => loadImage(`tete-${id}${x}`).then(i => {
  const t = new THREE.Texture(i); if (!x) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; } t.needsUpdate = true; headArt[id + x] = t;
})))).then(() => headsIn = true, () => false);
function sculpt(id) {
  if (headGeo[id]) return headGeo[id];
  const { l, x, y, d } = HEADS[id], b = Uint8Array.from(atob(d), c => c.charCodeAt(0)), n = Math.sqrt(b.length / 4), pos = [], uv = [], idx = [], at = (j, i) => j * n + i;
  for (const back of [0, 1]) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const o = at(j, i) * 4, u = (i / (n - 1) * 249 + (b[o] - 128) / 10 + .5) / 250, v = (j / (n - 1) * 249 + (b[o + 1] - 128) / 10 + .5) / 250;
    pos.push(x + u * l, y - v * l, (back ? -b[o + 3] : b[o + 2]) / 250); uv.push(u / 2 + back / 2, 1 - v);
  }
  const full = (j, i) => b[at(j, i) * 4 + 2] > 0, N2 = n * n;
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) if (full(j, i) || full(j, i + 1) || full(j + 1, i) || full(j + 1, i + 1)) {
    const a = at(j, i), c = a + 1, e = a + n, f = e + 1, k = full(j, i) === full(j + 1, i + 1) ? [a, e, f, a, f, c] : [a, e, c, c, e, f];
    idx.push(...k, ...k.map(q => q + N2).reverse());
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const q = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(); // pas de couture entre l'avant et l'arrière
  for (let i = 0; i < N2; i++) if (!b[i * 4 + 2]) { v.fromBufferAttribute(q, i).add(w.fromBufferAttribute(q, i + N2)); if (v.length() < .3) v.set(pos[i * 3], pos[i * 3 + 1], 0); v.normalize(); q.setXYZ(i, v.x, v.y, v.z); q.setXYZ(i + N2, v.x, v.y, v.z); }
  g.userData.keep = true; return headGeo[id] = g;
}
function headMat(r) { // le pelage peut changer de couleur sans toucher aux yeux ni à la bouche
  const m = new THREE.MeshStandardMaterial({ map: headArt[r.id], roughness: .78 }), own = RACERS.find(x => x.id === r.id).fur; m.color.setScalar(1.18);
  if (r.fur !== own) m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { furMask: { value: headArt[r.id + '-pelage'] }, furTint: { value: new THREE.Color(r.fur) }, furLum: { value: HEADS[r.id].m } });
    s.fragmentShader = 'uniform sampler2D furMask; uniform vec3 furTint; uniform float furLum;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot(texture2D(map, vMapUv).rgb, vec3(.2126, .7152, .0722)) / furLum; diffuseColor.rgb = mix(diffuseColor.rgb, furTint * min(l, 1.6), texture2D(furMask, vMapUv).r); }');
  }; return m;
}
function makeHead(r) {
  const head = new THREE.Group(), add = (g, m) => { const x = new THREE.Mesh(g, m); x.castShadow = true; head.add(x); return x; };
  const fill = () => {
    if (!headsIn) return add(bake(headParts(r)), PAINT());
    add(sculpt(r.id), headMat(r)); const [y, z] = HAT_FIT[r.id], extra = [];
    if (r.hat) extra.push(...HATS[r.hat][1]().map(([g, c, q, a, s = [1, 1, 1]]) => [g, c, [q[0] * 1.12, q[1] * 1.02 + y, q[2] * 1.12 + z], a, s.map(k => k * 1.12)]));
    else if (r.id === 'zed') extra.push(...[0, 1, 2, 3, 4].map(i => [G.tor(.075, .022, 12), '#ff7a1f', [0, .56 + i * .055, 0], [1.4, i * 1.3, 0]]), [G.sph(.1), '#ff9a2a', [0, .9, 0]]);
    if (extra.length) add(bake(extra), PAINT());
  };
  fill(); if (!headsIn) headsReady.then(ok => { if (ok && head.parent) { head.clear(); fill(); } }); return head;
}

/* Personnalisation : un look = [carrosserie, détails, pelage, roues, chapeau, modèle, motif], 0 = d'origine. */
const PAINTS = [null, '#e8262c', '#ff8a1f', '#ffd23f', '#3fb950', '#22c7bd', '#2f7df0', '#7b4fd6', '#ff5fa0', '#ffffff', '#2b2d3a'];
const HATS = [
  ['Aucun', () => []],
  ['Casquette', () => [[new THREE.SphereGeometry(.5, 20, 10, 0, 6.283, 0, 1.5), '#2f7df0', [0, .24, -.03], [0, 0, 0], [1, .86, 1]], [G.cyl(.36, .36, .05, 20), '#1d56b8', [0, .28, .45], [.12, 0, 0], [1, 1, .95]], [G.sph(.06, 8, 6), '#ffd23f', [0, .67, -.03]]]],
  ['Couronne', () => [[G.cyl(.36, .32, .2, 20), '#ffc21f', [0, .58, 0]], ...[0, 1, 2, 3, 4, 5].flatMap(i => { const a = i * 1.047, x = Math.sin(a) * .31, z = Math.cos(a) * .31; return [[G.cone(.12, .28, 8), '#ffc21f', [x, .78, z]], [G.sph(.055, 8, 6), i % 2 ? '#27a7e0' : '#e8262c', [x, .94, z]]]; })]],
  ['Haut-de-forme', () => [[G.cyl(.5, .5, .05, 24), '#2a2433', [0, .5, 0]], [G.cyl(.35, .31, .55, 24), '#2a2433', [0, .78, 0]], [G.cyl(.335, .325, .12, 24), '#e8262c', [0, .59, 0]]]],
  ['Fête', () => [[G.cone(.33, .75, 18), '#ff5fa0', [0, .84, 0]], [G.tor(.25, .045), '#ffd23f', [0, .66, 0], [1.57, 0, 0]], [G.tor(.14, .04), '#5ad1f0', [0, .92, 0], [1.57, 0, 0]], [G.sph(.11, 10, 8), '#fff', [0, 1.24, 0]]]],
  ['Sorcier', () => [[G.cyl(.58, .58, .05, 22), '#4a2c8f', [0, .5, 0]], [G.cone(.36, .62, 16), '#5b38ad', [0, .8, 0]], [G.cone(.17, .5, 12), '#5b38ad', [.07, 1.12, -.05], [-.25, 0, -.4]], [G.tor(.32, .05), '#ffd23f', [0, .56, 0], [1.57, 0, 0]]]],
  ['Cow-boy', () => [[G.cyl(.62, .62, .06, 22), '#a8683a', [0, .5, 0], [0, 0, 0], [1.1, 1, .85]], [G.sph(.36, 16, 10), '#b9763f', [0, .6, 0], [0, 0, 0], [1, .95, .9]], [G.cyl(.35, .37, .09, 20), '#4a2716', [0, .56, 0], [0, 0, 0], [1, 1, .92]]]],
  ['Fleur', () => [...[0, 1, 2, 3, 4].map(i => [G.sph(.14, 10, 8), '#ff7fb5', [Math.cos(i * 1.257) * .17, .72 + Math.sin(i * 1.257) * .17, .14], [0, 0, 0], [1, 1, .5]]), [G.sph(.11, 10, 8), '#ffd23f', [0, .72, .2], [0, 0, 0], [1, 1, .6]], [G.cyl(.03, .03, .3, 6), '#3fae4b', [0, .52, .1]]]],
  ['Auréole', () => [[G.tor(.34, .055, 26), '#ffe45a', [0, .98, 0], [1.4, 0, 0]]]],
  ['Viking', () => [[new THREE.SphereGeometry(.47, 20, 10, 0, 6.283, 0, 1.5), '#9aa4ad', [0, .26, 0], [0, 0, 0], [1, .9, 1]], [G.cyl(.48, .48, .1, 20), '#c98f42', [0, .32, 0]], ...[-1, 1].flatMap(d => [[G.cone(.12, .34, 10), '#fff3da', [d * .58, .5, 0], [0, 0, -d * 1.1]], [G.cone(.085, .32, 10), '#fff3da', [d * .76, .72, 0], [0, 0, -d * .15]]])]]
];
const D = '#2c2933', CHROME = '#dfe3ea', two = f => [-1, 1].flatMap(f);
const lampe = (x, y, z, r = .13) => [[G.sph(r * 1.15, 14, 10), CHROME, [x, y, z - .03], [0, 0, 0], [1, 1, .6]], [G.sph(r, 14, 10), '#fff6c9', [x, y, z + .03], [0, 0, 0], [1, 1, .6]]];
const pot = (x, y, z, r = .13) => [[G.cyl(r, r * .8, .55), CHROME, [x, y, z], [1.4, 0, 0]], [G.cyl(r * .72, r * .72, .02), '#1a1620', [x, y + .05, z - .28], [1.4, 0, 0]]];
const siege = [[G.round(.84, .9, .2, .1), D, [0, .84, -.74], [-.18, 0, 0]], [G.round(.6, .62, .1, .05), '#4a4552', [0, .86, -.62], [-.18, 0, 0]]];
/* Modèles de kart (les six karts dessinés sont ajoutés par karts.js) : coque peinte (reçoit le motif), puis pièces [géométrie, couleur…]. T = couleur des détails. roues = taille avant, arrière. */
const BODIES = [
  { name: 'Baignoire', roues: [.95, 1], coque: () => [[G.loft([[-1.55, .3, .4, .72], [-1.4, .62, .24, .74], [-.9, .72, .2, .74], [.6, .72, .2, .74], [1.3, .62, .24, .74], [1.6, .3, .4, .72]], 3)]],
    reste: T => [[G.box(1.24, .1, 2.5), '#8fdcf5', [0, .72, -.05]], ...siege, [G.tube([[0, .8, -1.6], [-.6, .8, -1.45], [-.75, .8, -.8], [-.76, .8, .6], [-.62, .8, 1.35], [0, .8, 1.66], [.62, .8, 1.35], [.76, .8, .6], [.75, .8, -.8], [.6, .8, -1.45], [0, .8, -1.6]], .1, 60), T], ...[...Array(22)].map((_, i) => [G.sph(.13 + i % 4 * .045, 10, 7), i % 5 ? '#ffffff' : '#d8f4ff', [Math.sin(i * 2.4) * .56, .8 + i % 3 * .05, .62 + i % 7 * .12]]),
      [G.tube([[0, .7, 1.62], [0, 1.25, 1.6], [0, 1.36, 1.42], [0, 1.2, 1.26]], .07, 16), CHROME], [G.cyl(.09, .09, .1, 12), CHROME, [0, 1.18, 1.26]], [G.sph(.17, 12, 8), '#ffd23f', [.42, .98, .95]], [G.sph(.11, 10, 8), '#ffd23f', [.42, 1.16, 1.02]], [G.cone(.05, .1, 6), '#ff8a1f', [.42, 1.15, 1.15], [1.57, 0, 0]],
      ...two(d => [[G.cyl(.05, .05, .3, 8), CHROME, [d * .22, .98, 1.62]], [G.box(.24, .06, .06), d < 0 ? '#e8262c' : '#2f7df0', [d * .22, 1.14, 1.62]], ...lampe(d * .42, .5, 1.54, .12), ...pot(d * .32, .56, -1.7)])] }
];
/* Qualités : [vitesse, reprise, maniabilité, vitesse gardée hors-piste, poids], dans l'ordre de BODIES puis des roues. Tout est multiplié, sauf le hors-piste, qui s'ajoute. */
const AUTOS = [
  { q: [1.014, .94, 1.01, .54, .95], note: 'rapide et précise' }, { q: [.988, 1.04, 1, .72, 1.25], note: 'passe partout' }, { q: [1, 1.04, 1.02, .57, 1], note: 'équilibrée' }, { q: [1.026, .8, .95, .5, 1.05], note: 'la plus rapide, démarre doucement' },
  { q: [1.012, .92, .96, .58, 1.45], note: 'lourde, pousse les autres' }, { q: [.992, 1.08, 1.09, .56, .9], note: 'tourne très court' }, { q: [.982, 1.3, 1.04, .56, .75], note: 'repart en un éclair, mais légère' }
];
const ROUES = [
  { name: 'Classiques', note: 'bonnes partout', q: [1, 1, 1, 0, 1], t: 1 }, { name: 'Lisses', note: 'plus de vitesse, mauvaises dans l\'herbe', q: [1.012, .93, .98, -.1, 1], t: 1 }, { name: 'Crampons', note: 'ne craignent pas l\'herbe', q: [.992, 1.03, 1, .16, 1.05], t: 1.04 },
  { name: 'Mini', note: 'reprise et virages', q: [.988, 1.16, 1.07, -.04, .9], t: .8 }, { name: 'Géantes', note: 'lourdes et solides', q: [1.006, .88, .95, .1, 1.25], t: 1.2 }
];
/* Motifs peints sur la coque : c est une toile de 256 × 512, le nez du kart est en haut. */
const MOTIFS = [
  ['Uni', () => {}],
  ['Bandes', c => { c.fillRect(92, 0, 26, 512); c.fillRect(138, 0, 26, 512); }],
  ['Flammes', c => { for (const [k, col] of [[1, c.fillStyle], [.62, '#fff2b0']]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.lineTo(256, 0); for (let i = 8; i >= 0; i--) { const x = i * 32; c.quadraticCurveTo(x + 26, 130 * k, x + 16, (i % 2 ? 330 : 240) * k); c.quadraticCurveTo(x + 8, 150 * k, x, 110 * k); } c.closePath(); c.fill(); } }],
  ['Éclairs', c => { for (const [x, y] of [[20, 30], [140, 150], [20, 280], [140, 400]]) { c.beginPath(); [[50, 0], [0, 66], [36, 66], [18, 124], [86, 46], [48, 46], [76, 0]].forEach(([a, b]) => c.lineTo(x + a, y + b)); c.fill(); } }],
  ['Étoiles', c => { for (let n = 0; n < 15; n++) { const x = 40 + n % 3 * 86 + (Math.floor(n / 3) % 2) * 30, y = 45 + Math.floor(n / 3) * 104, r = 26 + n % 2 * 10; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * .6283 - 1.571, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); } }],
  ['Damier', c => { for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) c.fillRect(x * 32, y * 32, 32, 32); }],
  ['Pois', c => { for (let y = 0; y < 9; y++) for (let x = -1; x < 5; x++) { c.beginPath(); c.arc(x * 64 + (y % 2) * 32 + 16, y * 60 + 16, 17, 0, 7); c.fill(); } }],
  ['Zèbre', c => { for (let y = -1; y < 11; y++) { const Y = y * 50, h = 20 + (y & 1) * 8; c.beginPath(); c.moveTo(0, Y + 30); c.bezierCurveTo(70, Y - 20, 110, Y + 60, 128, Y + 34); c.bezierCurveTo(146, Y + 60, 186, Y - 20, 256, Y + 30); c.lineTo(256, Y + 30 + h); c.bezierCurveTo(186, Y + 4, 146, Y + 74, 128, Y + 44); c.bezierCurveTo(110, Y + 74, 70, Y + 4, 0, Y + 30 + h); c.fill(); } }]
];
const LOOKS = [PAINTS, PAINTS, PAINTS, PAINTS, HATS, BODIES, MOTIFS, ROUES];
const cleanLook = l => LOOKS.map((a, i) => { const v = l && Number.isInteger(l[i]) ? l[i] : 0; return v >= 0 && v < a.length ? v : 0; });
function dress(r, l) { l = cleanLook(l); return { ...r, kart: PAINTS[l[0]] || r.kart, trim: PAINTS[l[1]] || r.trim, fur: PAINTS[l[2]] || r.fur, rim: PAINTS[l[3]], hat: l[4], body: l[5], motif: l[6], roue: l[7], ...qualites(l[5], l[7]) }; }
function qualites(auto, roue) { const a = AUTOS[auto].q, b = ROUES[roue].q; return { vmax: a[0] * b[0], acc: a[1] * b[1], turn: a[2] * b[2], off: a[3] + b[3], w: a[4] * b[4] }; }

const shine = { env: null }; // reflets de la peinture, préparés par game.js
const skins = new Map(); // peintures déjà faites, par couleurs et motif
function skin(r) {
  const b = BODIES[r.body || 0], key = [r.kart, r.trim, r.motif || 0, b.art].join(); let m = skins.get(key); if (m) return m;
  if (skins.size > 30) { for (const x of skins.values()) { if (x.map.image.width === 256) x.map.dispose(); x.dispose(); } skins.clear(); }
  if (b.art) { m = drawnSkin(r, b); skins.set(key, m); return m; }
  m = new THREE.MeshStandardMaterial({ map: canvasTex(256, 512, (c, w, h) => { c.fillStyle = r.kart; c.fillRect(0, 0, w, h); c.fillStyle = r.trim === r.kart ? '#ffffff' : r.trim; MOTIFS[r.motif || 0][1](c); }), roughness: .22, metalness: .08, envMap: shine.env, envMapIntensity: .75 }); skins.set(key, m); return m;
}
/* Projette le motif : vu de dessus sur le capot, de profil sur les flancs. */
function wrapSkin(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) { const top = Math.abs(n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) > 1.6; for (let k = i; k < i + 3; k++) { uv[k * 2] = top ? p.getX(k) / 2.2 + .5 : (p.getY(k) - .5) / 2.2 + .5; uv[k * 2 + 1] = (p.getZ(k) + 2.1) / 4.2; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
/* Roues : flancs dessinés (img/roues.jpg, cinq cases de 256 dans l'ordre de ROUES), bande de roulement en volume.
   LARGE = demi-largeur ; JANTE = part du rayon occupée par la jante, repeinte si le joueur choisit une couleur. */
const LARGE = [.15, .21, .19, .13, .24], JANTE = [.66, .62, .63, .67, .47], GOMME = '#2c2a31';
const paves = (n, l, h, x, k = 0) => [...Array(n)].map((_, i) => { const a = (i + k) * 6.2832 / n; return [G.box(l, h, .1), '#3a3741', [x, Math.cos(a) * .36, Math.sin(a) * .36], [a, 0, 0]]; });
function flanc(x, d, j) { // disque bombé : creux à la jante, rond au bord
  const g = new THREE.LatheGeometry([[1, -.05], [.93, .008], [(1 + j) / 2, .024], [j, .012], [j * .92, -.012], [j * .5, .008], [0, .012]].map(([r, h]) => new THREE.Vector2(r * .375 + .0001, h)), 28); g.rotateZ(-d * Math.PI / 2); g.translate(d * x, 0, 0); return g;
}
function WHEEL(type) {
  const x = LARGE[type], cotes = bake(two(d => [[flanc(x, d, JANTE[type]), '#fff']])), n = cotes.attributes.position.count;
  const g = bake([...two(d => [[flanc(x, d, JANTE[type]), '#fff']]), [G.cyl(.366, .366, x * 2 - .08, 28), GOMME, [0, 0, 0], [0, 0, Math.PI / 2]], ...(type === 2 ? two(d => paves(16, .13, .07, d * .1, d > 0 ? .5 : 0)) : type === 4 ? paves(12, x * 1.9, .06, 0) : type === 0 ? paves(14, x * 1.7, .045, 0) : [])]);
  const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = i < n ? .5 + p.getZ(i) / .76 : 0; uv[i * 2 + 1] = i < n ? .5 + p.getY(i) / .76 : 0; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.keep = true; return g;
}
const wheelGeo = {}, wheelMats = {}, rouesReady = loadImage('roues').catch(() => null);
/* Une matière par sorte de roue et couleur de jante. Le coin (0, 0) de l'image reste blanc : il sert à la bande de roulement. */
function wheelMat(type, rim) {
  const id = type + (rim || ''); if (wheelMats[id]) return wheelMats[id];
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 256;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const peindre = im => {
    if (im) x.drawImage(im, type * 256, 0, 256, 256, 0, 0, 256, 256); else { x.fillStyle = GOMME; x.fillRect(0, 0, 256, 256); x.fillStyle = rim || '#e9e4d8'; x.beginPath(); x.arc(128, 128, 128 * JANTE[type], 0, 7); x.fill(); }
    if (im && rim) { const k = new THREE.Color(rim).getRGB({}, THREE.SRGBColorSpace), d = x.getImageData(0, 0, 256, 256), q = d.data, R = (128 * JANTE[type]) ** 2; for (let i = 0; i < q.length; i += 4) { const X = i / 4 % 256 - 128, Y = (i / 1024 | 0) - 128; if (X * X + Y * Y > R) continue; const l = Math.max(q[i], q[i + 1], q[i + 2]) / 205; [k.r, k.g, k.b].forEach((v, n) => { q[i + n] = Math.min(255, v * 255 * Math.min(l, 1) + Math.max(0, l - 1) * 420); }); } x.putImageData(d, 0, 0); }
    x.fillStyle = '#fff'; x.fillRect(0, 248, 8, 8); t.needsUpdate = true;
  };
  const m = wheelMats[id] = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: .5, metalness: .05 }); m.userData.keep = true; peindre(null); rouesReady.then(i => i && peindre(i)); return m;
}
function chassis(r) { // le kart sans son pilote
  const g = new THREE.Group(), b = BODIES[r.body || 0], add = (geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; g.add(x); return x; };
  const coque = bake(b.coque().map(([q, ...z]) => [q, '#fff', ...z])); add(b.art ? drawnUV(coque, b) : wrapSkin(coque), skin(r));
  const type = r.roue || 0, wg = wheelGeo[type] = wheelGeo[type] || WHEEL(type), wm = wheelMat(type, r.rim);
  const [f0, a0, zf = 1.02, za = -1] = b.roues, f = f0 * ROUES[type].t, a = a0 * ROUES[type].t, axles = [[zf, f], [za, a]].map(([z, s]) => [G.cyl(.05, .05, 1.6), '#4a4654', [0, .36 * s, z], [0, 0, Math.PI / 2]]);
  add(bake([...b.reste(r.trim, r.kart), ...axles]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .36, metalness: .15, envMap: shine.env, envMapIntensity: .55 }));
  if (b.verre) { const [q, pos, rot] = b.verre(), x = add(q, new THREE.MeshStandardMaterial({ color: '#cfeaf5', transparent: true, opacity: .38, roughness: .08, envMap: shine.env, depthWrite: false })); x.position.set(...pos); x.rotation.set(...rot); x.castShadow = false; }
  g.wheels = [[-.9, zf], [.9, zf], [-.94, za], [.94, za]].map(([x, z], i) => { const h = new THREE.Group(), w = new THREE.Mesh(wg, wm), s = i > 1 ? a : f; h.position.set(x, .36 * s, z); w.scale.set(b.art ? s * 1.22 : s, s, s); w.castShadow = true; h.add(w); g.add(h); return { g: h, w }; });
  return g;
}

/* Un kart complet. L'avant regarde vers +z. */
function buste(r) { // buste et queue, habillés comme sur les dessins (sans les bras)
  const parts = [];
  const [S1, S2, S3] = r.suit, bear = r.id === 'grizou', fur = r.fur;
  parts.push([G.cap(.34, .3), bear ? S2 : S1, [0, .86, -.34]], [G.box(.05, .5, .05), S2, [0, .92, .0], [-.12, 0, 0]], [G.tor(.25, .08), r.id === 'rouki' ? '#ffc928' : S2, [0, 1.15, -.33], [Math.PI / 2, 0, 0]]);
  if (bear) parts.push([G.cap(.355, .1), S1, [0, .72, -.33]], [G.round(.44, .36, .1, .04), S1, [0, .96, -.02], [-.1, 0, 0]], ...[-1, 1].map(d => [G.box(.1, .5, .74), '#3b3440', [d * .2, 1.0, -.34]]));
  if (r.id === 'bulo') parts.push([G.sph(.25), '#ecdf9c', [0, .84, -.12], [0, 0, 0], [1, 1.15, .7]]);
  if (r.id === 'zed') parts.push([G.sph(.1), '#7ff4ff', [0, .98, .02]]);
  const tail = { rouki: [[.16, .2, .25, .27, .24, .15], '#fff0dc', 3.4], lulu: [[.1, .1, .1, .1, .1, .1], '#d9c2dc', 4.4] }[r.id];
  if (tail) for (let i = 0; i < 30; i++) { const t = i / 29 * 5, j = Math.min(4, Math.floor(t)), k = t - j, w = tail[0][j] * (1 - k) + tail[0][j + 1] * k; parts.push([G.sph(w, 10, 7), t > tail[2] ? tail[1] : fur, [.18 + Math.sin(t * .62) * .42, .62 + t * .24, -.98 - Math.sin(t * .9) * .16]]); }
  if (r.id === 'rouki') parts.push([G.cone(.13, .5, 6), '#ffc928', [-.16, 1.2, -.86], [-1.9, 0, .3], [1.3, 1, .4]], [G.cone(.12, .42, 6), '#ffc928', [.1, 1.2, -.84], [-1.75, 0, -.3], [1.3, 1, .4]]);
  if (r.id === 'pipa' || r.id === 'kiki') parts.push([G.ico(.2, 1), r.id === 'pipa' ? '#fff3f0' : fur, [0, .86, -.96]]);
  for (const d of [-1, 1]) parts.push([G.sph(.155), S2, [d * .31, 1.06, -.22]]);
  return parts;
}
function makeKart(r) {
  const root = new THREE.Group(), tilt = new THREE.Group(), mat = PAINT(), T = r.trim, car = chassis(r), { lift = 0, feu = [.32, .6, -2.05] } = BODIES[r.body || 0], pil = new THREE.Group(), parts = [[G.cyl(.03, .03, .62), D, [0, .72, .5], [-.95, 0, 0]]];
  root.add(tilt); tilt.add(car, pil); pil.position.y = lift; // le pilote, assis plus ou moins haut selon le kart
  const [S1, S2, S3] = r.suit, fur = r.fur, bear = r.id === 'grizou'; parts.push(...buste(r));
  for (const d of [-1, 1]) parts.push([G.cap(.1, .42), bear ? fur : S1, [d * .33, .98, .05], [1.25, 0, d * .22]], [G.cyl(.115, .115, .09), S2, [d * .27, .95, .24], [1.25, 0, d * .22]], [G.sph(.13), S3, [d * .24, .96, .35]]);
  const body = new THREE.Mesh(bake(parts), mat); body.castShadow = true; pil.add(body);
  const steer = new THREE.Group(); steer.position.set(0, .95, .36); steer.rotation.x = -.95; // volant
  const sw = new THREE.Mesh(bake([[G.tor(.25, .045), D], [G.box(.44, .06, .04), T]]), mat); steer.add(sw); pil.add(steer);
  const head = makeHead(r); head.position.set(0, 1.62, -.3); pil.add(head);
  const bubble = new THREE.Mesh(G.sph(1.95, 24, 16), new THREE.MeshPhongMaterial({ color: '#8fe9ff', transparent: true, opacity: .32, shininess: 120, depthWrite: false })); bubble.position.y = .9; bubble.visible = false; root.add(bubble);
  const flames = new THREE.Group(); for (const x of feu[0] ? [-feu[0], feu[0]] : [0]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.17, 1, 10), new THREE.MeshBasicMaterial({ color: '#ffb52e' })); f.rotation.x = -Math.PI / 2 - .1; f.position.set(x, feu[1], feu[2] - .45); const w = feu[3] || 1; f.geometry.scale(w, 1, w); flames.add(f); } flames.visible = false; tilt.add(flames);
  return { root, tilt, head, sw, wheels: car.wheels, bubble, flames };
}

const ITEMS = {
  piment: { name: 'Piment', geo: () => bake([[G.cone(.34, 1.25, 14), '#ff2f1f', [0, -.12, 0], [Math.PI, 0, .25]], [G.sph(.35), '#ff2f1f', [.14, .48, 0], [0, 0, 0], [1, .7, 1]], [G.cyl(.05, .08, .42), '#3f9d2f', [.2, .82, 0], [0, 0, -.4]], [G.sph(.2), '#3f9d2f', [.15, .68, 0], [0, 0, 0], [1.1, .4, 1.1]]]) },
  trio: { name: 'Trio de piments', geo: () => bake([-1, 0, 1].map(i => [ITEMS.piment.geo(), '#fff', [i * .52, i ? -.12 : .18, i ? 0 : .2], [0, 0, -i * .35], .78])) },
  miel: { name: 'Flaque de miel', geo: () => bake([[G.cyl(1, 1.1, .12, 22), '#f6a40f', [0, 0, 0]], [G.sph(.45), '#ffbf2e', [.5, .04, .55], [0, 0, 0], [1.2, .25, 1]], [G.sph(.4), '#ffbf2e', [-.7, .04, -.4], [0, 0, 0], [1.2, .25, 1]], [G.sph(.5), '#ffd35c', [0, .08, 0], [0, 0, 0], [1.2, .3, 1]]]) },
  balle: { name: 'Balle rebond', geo: () => bake([[G.sph(.7, 24, 16), '#1fb5ff'], [G.tor(.62, .14, 26), '#fff', [0, 0, 0], [1.2, .3, 0]], [G.sph(.25), '#ffd23f', [0, .55, .32]]]) },
  abeille: { name: 'Abeille', geo: () => bake([[G.sph(.55), '#ffc81f', [0, 0, 0], [0, 0, 0], [.95, .9, 1.25]], [G.tor(.47, .1), '#2a1d1a', [0, 0, -.12], [0, 0, 0], [1, .96, 1]], [G.tor(.37, .1), '#2a1d1a', [0, 0, -.42]], [G.cone(.1, .3), '#2a1d1a', [0, 0, -.8], [-Math.PI / 2, 0, 0]], [G.sph(.38), '#eafaff', [.42, .5, -.05], [0, 0, -.7], [.55, 1.1, .2]], [G.sph(.38), '#eafaff', [-.42, .5, -.05], [0, 0, .7], [.55, 1.1, .2]], [G.sph(.13), '#fff', [.2, .16, .56]], [G.sph(.13), '#fff', [-.2, .16, .56]], [G.sph(.07), '#1a1216', [.2, .16, .67]], [G.sph(.07), '#1a1216', [-.2, .16, .67]]]) },
  bulle: { name: 'Bulle bouclier', geo: () => bake([[G.sph(.72, 26, 18), '#7fe3ff'], [G.sph(.2), '#ffffff', [-.28, .34, .5], [0, 0, .6], [1.4, .8, .5]], [G.sph(.08), '#ffffff', [-.42, .08, .57]]]) },
  orage: { name: 'Orage', geo: () => bake([[G.sph(.42), '#8a7fd0', [-.38, .35, 0]], [G.sph(.52), '#a79df0', [.08, .48, 0]], [G.sph(.38), '#8a7fd0', [.52, .32, 0]], [G.profile([[.1, .25], [-.3, -.35], [-.02, -.35], [-.22, -.95], [.38, -.18], [.08, -.18], [.36, .25]], .2, .03), '#ffe02e', [0, 0, .15], [0, Math.PI / 2, 0]]]) },
  reine: { name: 'Super abeille', geo: () => bake([[ITEMS.abeille.geo(), '#fff'], ...two(d => [[G.box(.3, .08, .06), '#e8262c', [d * .2, .33, .6], [0, 0, d * .5]], [G.cyl(.15, .15, .7, 14), '#e8262c', [d * .62, -.12, -.15], [Math.PI / 2, 0, 0]], [G.cone(.15, .26, 14), '#fff6e2', [d * .62, -.12, .33], [Math.PI / 2, 0, 0]], [G.cone(.13, .4, 10), '#ff8a1f', [d * .62, -.12, -.7], [-Math.PI / 2, 0, 0]]]),
    [G.cyl(.3, .26, .16, 18), '#ffb400', [0, .56, .14]], ...[0, 1, 2, 3, 4].flatMap(n => { const a = n * 1.2566 + .3; return [[G.cone(.1, .28, 8), '#ffb400', [Math.sin(a) * .25, .74, .14 + Math.cos(a) * .25]], [G.sph(.055, 8, 6), '#ff3f8e', [Math.sin(a) * .25, .9, .14 + Math.cos(a) * .25]]]; })]) },
  fusee: { name: 'Super fusée', geo: () => { const b = G.sph(1, 26, 18), p = b.attributes.position; b.rotateX(Math.PI / 2); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), r = z > 0 ? 1 : 1 - .32 * z * z; p.setXYZ(i, p.getX(i) * .78 * (z < 0 ? r * Math.min(1.9, 1 / Math.sqrt(Math.max(.28, 1 - z * z))) : 1), p.getY(i) * .78 * (z < 0 ? r * Math.min(1.9, 1 / Math.sqrt(Math.max(.28, 1 - z * z))) : 1), z * (z > 0 ? 2 : 1.7)); } b.computeVertexNormals();
    return bake([[b, '#e8262c'], [G.sph(.5, 22, 14), '#fff6e2', [0, 0, 1.52], [0, 0, 0], [1, 1, 1.15]], [G.tor(.74, .07, 28), '#ffd23f', [0, 0, .62]], [G.tor(.72, .07, 28), '#ffd23f', [0, 0, -.85]], [G.cyl(.5, .66, .42, 22), '#4a4450', [0, 0, -1.72], [Math.PI / 2, 0, 0]], [G.cyl(.36, .36, .1, 20), '#ffb52e', [0, 0, -1.93], [Math.PI / 2, 0, 0]],
      ...[-1, 1].flatMap(d => [[G.sph(.2), '#fff', [d * .3, .3, 1.74], [0, 0, 0], [.85, 1.15, .7]], [G.sph(.105), '#1a1216', [d * .27, .31, 1.88]], [G.box(.34, .08, .1), '#2a1d1a', [d * .3, .56, 1.7], [0, 0, d * .45]]]),
      ...[0, 1, 2, 3].map(n => { const a = n * Math.PI / 2 + Math.PI / 4; return [G.profile([[-.7, .55], [-1.5, 1.35], [-2.05, 1.35], [-1.7, .5]], .14, .03), '#ffd23f', [0, 0, 0], [0, 0, a]]; })]); } }
};

const SCENERY = {
  palm: () => bake([...[0, 1, 2, 3].map(i => [G.cyl(.3 - i * .035, .38 - i * .035, 1.9, 8), i % 2 ? '#a8743f' : '#b9854c', [i * i * .11, .9 + i * 1.75, 0], [0, 0, -.06 - i * .06]]),
    ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i / 7 * 6.283; return [[G.cone(.55, 2.3, 4), i % 2 ? '#2f9e44' : '#46b84f', [1.1 + Math.cos(a) * 1.15, 7.35, Math.sin(a) * 1.15], [0, -a, -1.35], [.28, 1, 1]], [G.cone(.5, 1.9, 4), i % 2 ? '#2f9e44' : '#46b84f', [1.1 + Math.cos(a) * 2.7, 6.75, Math.sin(a) * 2.7], [0, -a, -2.1], [.25, 1, 1]]]; }),
    ...[0, 2, 4].map(a => [G.sph(.27, 10, 8), '#7a4a21', [1.1 + Math.cos(a) * .4, 6.95, Math.sin(a) * .4]])]),
  parasol: () => bake([[G.cyl(.07, .07, 3), '#fff', [0, 1.5, 0]], ...[...Array(8)].map((_, i) => { const g = new THREE.ConeGeometry(1.9, .8, 2, 1, true, i / 8 * 6.283, .785); return [g, i % 2 ? '#fff' : '#ff4b3e', [0, 3, 0]]; }), [G.box(.8, .12, 2.2), '#27a7e0', [1.7, .3, 0]], [G.box(.8, .12, .9), '#27a7e0', [1.7, .65, -1.35], [.9, 0, 0]]]),
  rock: () => bake([[G.ico(1.5, 1), '#8d8391', [0, .6, 0], [.3, .5, 0], [1.2, .8, 1]], [G.ico(.9, 1), '#a79cab', [1.4, .3, .5]]]),
  pine: () => bake([[G.cyl(.3, .4, 1.4, 8), '#7a5236', [0, .7, 0]], ...[0, 1, 2].flatMap(i => [[G.cone(2.2 - i * .55, 2.6, 10), ['#1d7f6b', '#24917a', '#2ba389'][i], [0, 2.4 + i * 1.55, 0]], [G.cone(1.45 - i * .38, 1.5, 10), '#fff', [0, 3.02 + i * 1.55, 0]]])]),
  snowman: () => bake([[G.sph(1.1), '#fff', [0, .9, 0]], [G.sph(.8), '#fff', [0, 2.3, 0]], [G.sph(.56), '#fff', [0, 3.35, 0]], [G.cone(.1, .6), '#ff8a1f', [0, 3.35, .75], [1.57, 0, 0]], [G.tor(.55, .15), '#e8262c', [0, 2.92, 0], [1.57, 0, 0]], [G.cyl(.42, .42, .55), '#2c2933', [0, 4.05, 0]], [G.cyl(.7, .7, .08), '#2c2933', [0, 3.78, 0]], [G.sph(.07), '#111', [.18, 3.5, .5]], [G.sph(.07), '#111', [-.18, 3.5, .5]]]),
  lamp: () => bake([[G.cyl(.1, .16, 5.5, 8), '#3a2a63', [0, 2.75, 0]], [G.sph(.42), '#fff3b0', [0, 5.7, 0]], [G.cyl(.3, .4, .3, 8), '#3a2a63', [0, .15, 0]]]),
  candy: () => bake([[G.cyl(.12, .12, 3.6, 8), '#fff', [0, 1.8, 0]], [G.cyl(1.1, 1.1, .35, 24), '#ff3f8e', [0, 4.3, 0], [1.57, 0, 0]], [G.tor(.7, .14), '#fff', [0, 4.3, 0], [0, 0, 0], [1, 1, 1.6]], [G.sph(.3), '#ffd84a', [0, 4.3, 0]]]),
  spire: () => bake([[0, 0, 5.2, 1.1], [1.5, .5, 3.6, .9], [-1.3, .7, 2.9, .85], [.4, -1.4, 2.2, .8], [-.8, -1, 4.1, .8]].flatMap(([x, z, h, r], i) => [[G.cyl(r, r * 1.08, h, 6), ['#4b3a48', '#5a4552', '#3f3040'][i % 3], [x, h / 2, z]], [G.cyl(r * .8, r * .8, .12, 6), i % 2 ? '#7b5f68' : '#ff8a2a', [x, h + .05, z]]])),
  geyser: () => bake([[G.cyl(1.1, 2.6, 2, 9), '#4a3038', [0, 1, 0]], [G.cyl(.95, .95, .2, 9), '#ffb02e', [0, 2, 0]], ...[0, 1, 2, 3].map(i => [G.cap(.22, .9), '#ff6a1f', [Math.cos(i * 1.7) * 1.45, 1.35 - i * .12, Math.sin(i * 1.7) * 1.45], [Math.sin(i * 1.7) * .65, 0, -Math.cos(i * 1.7) * .65]]), [G.sph(.45, 10, 8), '#ffd84a', [.2, 2.15, .1]]]),
  burnt: () => bake([[G.cyl(.2, .45, 4, 7), '#2e2028', [0, 2, 0], [0, 0, .08]], [G.cyl(.08, .17, 2.4, 6), '#3a2830', [.8, 3.6, 0], [0, 0, -.9]], [G.cyl(.07, .15, 2, 6), '#3a2830', [-.75, 3.1, .2], [.2, 0, .95]], [G.cyl(.05, .1, 1.4, 6), '#2e2028', [-.1, 4.4, -.4], [-.6, 0, .1]], [G.sph(.16, 8, 6), '#ff8a2a', [1.7, 4.3, 0]], [G.sph(.14, 8, 6), '#ff8a2a', [-1.55, 3.7, .4]]]),
  jungleTree: () => bake([[G.cyl(.45, .85, 7.5, 9), '#7a5232', [0, 3.75, 0]], ...[0, 1, 2, 3].map(i => [G.cone(.5, 2, 5), '#6b4629', [Math.cos(i * 1.57) * .9, .5, Math.sin(i * 1.57) * .9], [Math.sin(i * 1.57) * -.5, 0, Math.cos(i * 1.57) * .5]]), ...[[0, 8.6, 0, 3], [2.2, 7.7, .6, 2.1], [-2, 7.9, 1, 2.2], [.2, 7.6, -2.2, 2.1], [-.4, 10.2, .3, 2]].map(([x, y, z, r], i) => [G.ico(r, 1), ['#2f9440', '#3dab4a', '#27803a', '#46b551', '#5cc65a'][i], [x, y, z], [i, i, 0], [1, .68, 1]]), ...[0, 1, 2, 3, 4].map(i => [G.cyl(.05, .05, 2.6 + i % 3, 5), '#6fbf4a', [Math.cos(i * 1.3) * 2.3, 5.6 - i % 3 * .4, Math.sin(i * 1.3) * 2.3]])]),
  fern: () => bake([...Array(9)].map((_, i) => { const a = i / 9 * 6.283; return [G.cone(.42, 2.3, 4), i % 2 ? '#3fae4b' : '#2a8c43', [Math.cos(a) * .85, .8, Math.sin(a) * .85], [0, -a, -.95], [.3, 1, 1]]; }).concat([[G.sph(.3, 8, 6), '#ff6fa8', [0, 1, 0]], [G.sph(.13, 8, 6), '#ffd84a', [0, 1.27, 0]]])),
  drum: () => bake([[G.cyl(1.35, 1, 2.2, 18), '#b5562a', [0, 1.1, 0]], [G.cyl(1.28, 1.28, .12, 18), '#fff0cf', [0, 2.24, 0]], [G.tor(1.34, .13, 22), '#ffd23f', [0, 2.14, 0], [1.57, 0, 0]], [G.tor(1.04, .12, 22), '#ffd23f', [0, .16, 0], [1.57, 0, 0]], ...[...Array(8)].map((_, i) => { const a = i / 8 * 6.283; return [G.box(.13, 2, .13), i % 2 ? '#2f8f4a' : '#fff0cf', [Math.cos(a) * 1.22, 1.12, Math.sin(a) * 1.22], [0, -a, 0]]; })]),
  lolly: () => bake([[G.cyl(.14, .14, 4.2, 8), '#fff', [0, 2.1, 0]], [G.cyl(1.5, 1.5, .4, 26), '#ff6fa8', [0, 5.2, 0], [1.57, 0, 0]], [G.tor(1.08, .13), '#fff', [0, 5.2, 0], [0, 0, 0], [1, 1, 1.9]], [G.tor(.58, .13), '#fff', [0, 5.2, 0], [0, 0, 0], [1, 1, 1.9]], [G.sph(.24), '#fff', [0, 5.2, 0]]]),
  cupcake: () => bake([[G.cyl(1.9, 1.35, 1.9, 14), '#8fd3f0', [0, .95, 0]], ...[...Array(14)].map((_, i) => { const a = i / 14 * 6.283; return [G.box(.16, 1.9, .16), '#fff', [Math.cos(a) * 1.64, .95, Math.sin(a) * 1.64], [Math.sin(a) * .28, 0, -Math.cos(a) * .28]]; }), [G.sph(2.1, 12, 8), '#fff3e2', [0, 2.2, 0], [0, 0, 0], [1, .5, 1]], [G.sph(1.6, 12, 8), '#ffb3d1', [0, 3, 0], [0, 0, 0], [1, .5, 1]], [G.sph(1.05, 12, 8), '#fff3e2', [0, 3.7, 0], [0, 0, 0], [1, .55, 1]], [G.sph(.42, 12, 8), '#e8262c', [0, 4.45, 0]]]),
  gum: () => bake([[G.sph(1, 16, 10), '#fff', [0, .35, 0], [0, 0, 0], [1, 1.05, 1]]]),
  donut: () => bake([[G.tor(2.4, 1.05, 26), '#d99a55'], [G.tor(2.4, 1.0, 26), '#ff7fb5', [0, 0, .2], [0, 0, 0], [1, 1, 1]], ...[...Array(16)].map((_, i) => { const a = i / 16 * 6.283, r = 2.4 + (i % 3 - 1) * .45; return [G.cap(.09, .3), ['#fff', '#ffd84a', '#5ad1f0', '#8f7bff'][i % 4], [Math.cos(a) * r, Math.sin(a) * r, 1.17], [0, 0, i * 2]]; })]),
  /* Arches au-dessus de la route (rayon : du centre aux pieds) */
  archvolcano: r => bake([[G.tor(r, 1.5, 16, Math.PI), '#4b3a48', [0, 0, 0], [0, 0, 0], [1, .8, 1]]].concat([...Array(13)].map((_, i) => { const a = i / 12 * Math.PI; return [G.ico(2.5 - Math.sin(a) * .5, 0), ['#4b3a48', '#3f3040', '#5a4552'][i % 3], [Math.cos(a) * r, Math.sin(a) * r * .8, 0], [i, i * 2, 0]]; }), [...Array(6)].map((_, i) => { const a = (i + 1.5) / 8 * Math.PI; return [G.cone(.35, 1.8, 7), '#ff8a2a', [Math.cos(a) * (r - .6), Math.sin(a) * (r - .6) * .8 - 1.5, 0], [Math.PI, 0, 0]]; }))),
  archjungle: r => bake([-1, 1].flatMap(d => [...[0, 1, 2, 3, 4].map(i => [G.round(2.6 - i % 2 * .3, 2.5, 2.6 - i % 2 * .3, .2), i % 2 ? '#b9ad8c' : '#a89c7c', [d * r, 1.2 + i * 2.5, 0]]), [G.round(3, .5, 3, .15), '#5fa648', [d * r, 9, 0]]]).concat([[G.round(r * 2 + 5, 2, 3, .25), '#b9ad8c', [0, 14, 0]], [G.round(r * 2 + 5.4, .5, 3.3, .15), '#5fa648', [0, 15.1, 0]], [G.round(4, 3.6, 3.4, .4), '#cbbf9c', [0, 14.4, 0]], ...[-1, 1].map(d => [G.sph(.45, 10, 8), '#ffd23f', [d * .9, 15, 1.6]]), ...[-1, 1].map(d => [G.sph(.45, 10, 8), '#ffd23f', [d * .9, 15, -1.6]]), [G.box(2, .4, 3.7), '#4a3a28', [0, 13.6, 0]]], [...Array(10)].map((_, i) => [G.cyl(.09, .09, 1.6 + i % 3 * .9, 5), '#4fae4a', [(i - 4.5) * 3.1, 12.4 - i % 3 * .45, 1.2]]))),
  archcandy: (r, i) => i % 2 ? bake([[G.tor(r + .6, 3.4, 40), '#d99a55'], [G.tor(r + .6, 3.25, 40), '#ff7fb5', [0, 0, .7]], [G.tor(r + .6, 3.25, 40), '#ff7fb5', [0, 0, -.7]], ...[...Array(60)].map((_, k) => { const a = k * .1047, q = r + .6 + (k % 3 - 1) * 1.4, d = k % 2 ? 1 : -1; return [G.cap(.22, .8), ['#fff', '#ffd84a', '#5ad1f0', '#8f7bff'][k % 4], [Math.cos(a) * q, Math.sin(a) * q, d * (k % 3 === 1 ? 3.95 : 3.5)], [0, 0, k * 2]]; })]) : bake([...Array(20)].map((_, i) => [G.tor(r, 1.1, 3, Math.PI / 20 + .002), i % 2 ? '#fff' : '#ff3f7a', [0, 0, 0], [0, 0, i * Math.PI / 20]])),
  lighthouse: () => bake([...[0, 1, 2, 3, 4].map(i => [G.cyl(1.75 - i * .16, 1.91 - i * .16, 2.4, 18), i % 2 ? '#fff6ea' : '#e2382e', [0, 2.2 + i * 2.4, 0]]), [G.cyl(1.9, 1.7, .4, 18), '#c22a22', [0, 13.2, 0]], [G.tor(1.8, .07, 20), '#c22a22', [0, 14, 0], [1.57, 0, 0]], ...[...Array(8)].map((_, i) => [G.cyl(.05, .05, .8, 5), '#c22a22', [Math.cos(i * .785) * 1.8, 13.7, Math.sin(i * .785) * 1.8]]), [G.cyl(.85, .85, 1.7, 14), '#ffeb9a', [0, 14.2, 0]], [G.sph(1.15, 16, 8), '#e2382e', [0, 15, 0], [0, 0, 0], [1, .8, 1]], [G.sph(.2, 8, 6), '#ffd23f', [0, 16.05, 0]], [G.round(.9, 1.6, .3, .1), '#7a4a26', [0, 1.7, 1.85]], ...[0, 1, 2, 3, 4, 5, 6].map(i => [G.ico(1.5, 1), i % 2 ? '#a98f76' : '#8f7866', [Math.cos(i * .9) * 2.6, .3, Math.sin(i * .9) * 2.6], [i, i, 0], [1, .8, 1]]), [G.cyl(2.6, 3, .5, 14), '#7cc24a', [0, .95, 0]]]),
  wreck: () => bake([[G.profile([[-4.6, 3.4], [-4.2, .4], [-2.6, -.5], [2.6, -.5], [4.4, .8], [5.6, 3], [3, 2.3], [-1.6, 2.2], [-2, 3.4]], 3.4, .5), '#a8482c'], [G.profile([[-4.3, .9], [-4.1, .2], [-2.6, -.7], [2.6, -.7], [4.4, .6], [4.7, 1.2]], 3.55, .4), '#2f8078'], [G.box(3.7, .2, 3), '#e0a63c', [0, 3.4, -3.2]], [G.box(3.65, .18, 5), '#e0a63c', [0, 2.35, .7]], [G.box(2.6, .2, 5), '#c98d52', [0, 2.4, .6]], [G.round(2.3, 1.4, 1.6, .15), '#8a4a26', [0, 3.9, -3.2]], ...[-1, 1].flatMap(d => [-1.6, 0, 1.6].map(z => [G.tor(.3, .1, 12), '#e0a63c', [d * 1.86, 1.3, z], [0, 1.57, 0]])), [G.cyl(.14, .2, 7.5, 8), '#8a5a37', [0, 5.6, 1.6], [.08, 0, .1]], [G.cyl(.14, .2, 6, 8), '#8a5a37', [0, 5, -1.2], [-.06, 0, .06]], [G.cyl(.55, .4, .6, 10), '#a8683a', [-.4, 8.7, 1.8]], ...[[6.6, 1.6, 3.6], [4.8, 1.7, 4.2], [6, -1.3, 3.2]].flatMap(([y, z, w]) => [[G.cyl(.09, .09, w + .6, 6), '#8a5a37', [-.2, y + .8, z], [0, 0, 1.5]], [G.sph(1, 12, 8), '#fff3da', [-.2, y, z + .15], [0, 0, 0], [w / 2, .8, .28]]]), [G.cyl(.1, .16, 3.4, 7), '#8a5a37', [0, 3.6, 6.6], [1.15, 0, 0]]]),
  mango: () => bake([[G.cyl(.35, .55, 2.6, 8), '#8f5d34', [0, 1.3, 0]], ...[[0, 4.1, 0, 2], [1.5, 3.5, .4, 1.4], [-1.4, 3.5, .7, 1.45], [.2, 3.4, -1.5, 1.4], [.1, 3.3, 1.5, 1.3]].map(([x, y, z, r], i) => [G.ico(r, 1), ['#4fae3a', '#3f9a34', '#5cba42'][i % 3], [x, y, z], [i, i, 0], [1, .85, 1]]), ...[...Array(12)].map((_, i) => [G.sph(.32, 8, 7), i % 3 ? '#ffa51f' : '#f2602c', [Math.cos(i * 2.4) * (2 + i % 2 * .35), 2.7 + i % 4 * .55, Math.sin(i * 2.4) * (2 + i % 2 * .35)], [0, 0, .3], [1, 1.35, 1]])]),
  cabin: (w = '#5fc0b8', t = '#e8b352', d = '#e65f7d') => bake([...[-1.7, 1.7].flatMap(x => [-1.5, 1.5].map(z => [G.cyl(.16, .16, 1.6, 7), '#7a4a26', [x, .6, z]])), [G.box(4.6, .25, 4.6), '#a8683a', [0, 1.3, .3]], [G.box(3.6, 2.5, 3), w, [0, 2.6, -.2]], ...[-1.2, -.6, 0, .6, 1.2].map(x => [G.box(.06, 2.5, 3.05), '#fff3da', [x * 1.45, 2.6, -.2]]), [G.profile([[-2.4, 3.6], [0, 5.6], [2.4, 3.6], [2.2, 3.3], [0, 5.1], [-2.2, 3.3]], 4.7, .1), t, [0, 0, -.2], [0, 1.57, 0]], [G.profile([[-1.5, 3.7], [0, 5.1], [1.5, 3.7]], 3, .02), w, [0, 0, -.2], [0, 1.57, 0]], [G.box(1, 1.8, .12), '#8a4a26', [-.7, 2.3, 1.36]], [G.box(.9, .8, .12), '#ffe9a0', [.9, 2.8, 1.36]], [G.tor(.28, .09, 14), d, [0, 4.2, 1.42]], [G.box(1.3, .14, .5), '#a8683a', [0, .95, 2.8]], [G.box(1.3, .14, .5), '#a8683a', [0, .5, 3.2]], ...[-2.2, 2.2].map(x => [G.box(.1, .7, 1.4), '#c98d52', [x, 1.8, 1.8]])]),
  falls: (a, b, top, w1, w2, foam) => bake([...[...Array(16)].map((_, i) => { const s = i % 2 ? 1 : -1, k = Math.floor(i / 2); return [G.ico(1.9 + k % 3 * .35, 0), k % 2 ? a : b, [s * (3.9 + k % 4 * 1.4), 1 + Math.floor(k / 2) * 2.1 - (k % 4) * .35, -1 - k % 3 * .6], [i, i * 2, 0], [1, 1.25, 1]]; }), [G.round(11, 9, 2.4, .5), b, [0, 4.2, -2.4]], ...[-3.4, -1.2, 1.2, 3.4].map((x, i) => [G.sph(1.9, 12, 8), top, [x * 1.35, 8.6 - Math.abs(x) * .25, -2.2], [0, 0, 0], [1.1, .42, 1.1]]), [G.round(4.6, 8.8, .8, .35), w1, [0, 4.4, -.7]], [G.round(1.5, 8.4, .8, .3), w2, [-1, 4.3, -.5]], [G.round(.9, 8, .8, .3), w2, [1.2, 4.2, -.52]], [G.round(4.6, 1.1, 2, .5), w1, [0, 8.5, -1.3]], [G.cyl(4, 4.4, .5, 18), w1, [0, .1, 1.6], [0, 0, 0], [1, 1, .7]], ...[0, 1, 2, 3, 4].map(i => [G.sph(.7, 10, 7), foam, [-2 + i, .5, .1 + i % 2 * .5]])]),
  lodge: () => bake([[G.box(5.6, .7, 5), '#8b8791', [0, .2, 0]], ...[0, 1, 2, 3, 4].flatMap(i => [[G.cyl(.34, .34, 5.4, 8), i % 2 ? '#a3622f' : '#b8733a', [0, .85 + i * .6, 2.1], [0, 0, 1.57]], [G.cyl(.34, .34, 5.4, 8), i % 2 ? '#a3622f' : '#b8733a', [0, .85 + i * .6, -2.1], [0, 0, 1.57]], [G.cyl(.34, .34, 4.8, 8), i % 2 ? '#b8733a' : '#a3622f', [2.35, .85 + i * .6, 0], [1.57, 0, 0]], [G.cyl(.34, .34, 4.8, 8), i % 2 ? '#b8733a' : '#a3622f', [-2.35, .85 + i * .6, 0], [1.57, 0, 0]]]), [G.profile([[-2.5, 3.5], [0, 5.9], [2.5, 3.5]], 4.2, .05), '#94562a', [0, 0, 0], [0, 1.57, 0]], [G.profile([[-3.4, 3.1], [0, 6.2], [3.4, 3.1], [3.4, 3.9], [0, 7.1], [-3.4, 3.9]], 6, .3), '#fbfdff', [0, 0, 0], [0, 1.57, 0]], [G.box(1.1, 1.9, .2), '#6b3417', [0, 1.4, 2.5]], ...[-1.65, 1.65].flatMap(x => [[G.box(1.2, 1.1, .16), '#6b3417', [x, 2.1, 2.44]], [G.box(.95, .85, .2), '#ffd45a', [x, 2.1, 2.46]]]), [G.box(1, .9, .2), '#ffd45a', [0, 4.4, 2.14]], [G.box(2.4, .5, .12), '#c98d52', [0, 3.75, 2.75]], [G.box(1, 2.4, 1), '#7d6b70', [1.5, 6.4, -.8]], [G.box(1.2, .35, 1.2), '#fff', [1.5, 7.7, -.8]], ...[...Array(11)].map((_, i) => [G.sph(.13, 6, 5), i % 2 ? '#ffe98a' : '#ff9a4a', [-3 + i * .6, 6.05 - Math.abs(i - 5) * .56, 3.05]])]),
  ice: () => bake([[G.cyl(.55, .9, 3.6, 6), '#4fd3cf', [0, 1.7, 0], [.05, 0, .06]], [G.cone(.55, .8, 6), '#c4fbf4', [-.1, 3.9, .1]], [G.cyl(.35, .6, 2.2, 6), '#7be6df', [1, .9, .3], [0, .4, -.2]], [G.cone(.35, .6, 6), '#d8fffa', [1.24, 2.25, .3], [0, .4, -.2]], [G.cyl(.4, .6, 1.7, 6), '#38bcc2', [-.95, .7, -.2], [0, .2, .25]], [G.cone(.4, .55, 6), '#a8f2ec', [-1.2, 1.7, -.2], [0, .2, .25]], [G.sph(1.5, 12, 8), '#fff', [0, .1, 0], [0, 0, 0], [1.2, .3, 1.1]]]),
  marquee: (c1 = '#2b5fc4', c2 = '#ffd04a') => bake([...[...Array(16)].flatMap((_, i) => { const a = i / 16 * 6.2832, k = i % 2 ? c1 : c2; return [[new THREE.CylinderGeometry(4, 4, 3, 1, 1, true, a, .3928), k, [0, 1.5, 0]], [new THREE.CylinderGeometry(1.5, 4.6, 2, 1, 1, true, a, .3928), k, [0, 4, 0]], [new THREE.ConeGeometry(1.52, 2.5, 1, 1, true, a, .3928), k, [0, 6.2, 0]]]; }), ...[...Array(22)].map((_, i) => [G.sph(.17, 6, 5), '#fff0a0', [Math.cos(i * .2856) * 4.6, 2.95, Math.sin(i * .2856) * 4.6]]), [G.cyl(.06, .06, 1.6, 5), '#ffd84a', [0, 8, 0]], [G.box(1.1, .6, .06), '#e8262c', [.55, 8.5, 0]], [G.cone(1.1, 2.6, 4), '#2a1a3a', [0, 1.2, 3.75], [0, .785, 0], [1, 1, .4]]]),
  stall: (c = '#e8304a') => bake([[G.box(3.6, 1.3, 1.8), '#8f3a2a', [0, .65, 0]], ...[-1.5, -.5, .5, 1.5].map(x => [G.box(.5, 1.3, 1.86), '#fff0d2', [x, .65, 0]]), [G.box(3.9, .18, 2.2), '#c98d52', [0, 1.38, 0]], [G.box(3.4, 1.5, .12), '#ffdf8a', [0, 2.2, -.85]], ...[-1.7, 1.7].map(x => [G.cyl(.08, .08, 2.6, 6), '#7a4a26', [x, 2.2, .8]]), ...[...Array(8)].map((_, i) => [G.box(.52, .12, 2.7), i % 2 ? '#fff0d2' : c, [-1.82 + i * .52, 3.4, .25], [.32, 0, 0]]), [G.round(3, .9, .25, .12), c, [0, 4.1, .2]], ...[...Array(9)].map((_, i) => [G.sph(.12, 6, 5), '#fff6b0', [-1.4 + i * .35, 4.55 - Math.abs(i - 4) * .05, .3]]), ...[-1, -.3, .4, 1.1].map((x, i) => [G.sph(.24, 8, 6), ['#ff7fb5', '#ffd84a', '#5ad1f0', '#ff9a4a'][i], [x, 1.7, .3]])]),
  carousel: () => bake([[G.cyl(5, 5.3, .7, 24), '#b8325a', [0, .35, 0]], [G.cyl(1, 1, 4.6, 14), '#ffd98a', [0, 3, 0]], ...[...Array(16)].map((_, i) => [new THREE.ConeGeometry(5.6, 2.4, 1, 1, true, i / 16 * 6.2832, .3928), i % 2 ? '#fff0d2' : '#d42a4a', [0, 6.7, 0]]), [G.tor(5.4, .25, 28), '#ffd04a', [0, 5.5, 0], [1.57, 0, 0]], [G.sph(.4, 8, 6), '#ffd04a', [0, 8.1, 0]], ...[...Array(8)].flatMap((_, i) => { const a = i * .785, x = Math.cos(a) * 3.8, z = Math.sin(a) * 3.8, y = 2 + i % 2 * .5, h = ['#fff', '#ffb3d1', '#a8e6f0'][i % 3]; return [[G.cyl(.06, .06, 4.8, 5), '#ffd04a', [x, 3.1, z]], [G.cap(.38, .8), h, [x, y, z], [0, -a, 1.57], [1, 1, 1]], [G.cap(.2, .5), h, [x - Math.sin(a) * .75, y + .6, z + Math.cos(a) * .75], [0, -a, 0]]]; }), ...[...Array(24)].map((_, i) => [G.sph(.16, 6, 5), '#fff6b0', [Math.cos(i * .2618) * 5.6, 5.35, Math.sin(i * .2618) * 5.6]])]),
  torch: () => bake([[G.box(1.3, 1.6, 1.3), '#6d6470', [0, .8, 0]], [G.box(1.5, .3, 1.5), '#8d8391', [0, 1.7, 0]], [G.cyl(.6, .3, .7, 8), '#b8732a', [0, 2.2, 0]], [G.cone(.42, 1.5, 7), '#ff8a1f', [0, 3.1, 0]], [G.cone(.24, 1, 7), '#ffe45a', [.05, 2.95, .2]]]),
  ember: () => bake([[G.cone(.5, 2.8, 6), '#ffa83a', [0, 1.4, 0]], [G.cone(.36, 1.9, 6), '#ffd27a', [.7, .8, .2], [0, 0, -.4]], [G.cone(.34, 1.7, 6), '#ff7a2a', [-.65, .75, .1], [0, 0, .45]], [G.cone(.3, 1.4, 6), '#ffc05a', [.1, .6, .7], [.5, 0, 0]], [G.sph(.8, 8, 6), '#4a3038', [0, 0, 0], [0, 0, 0], [1.3, .4, 1.2]]]),
  redfern: () => bake([...Array(8)].map((_, i) => { const a = i / 8 * 6.283; return [G.cone(.3, 1.8, 4), ['#e2482a', '#b8302c', '#f08a2c'][i % 3], [Math.cos(a) * .6, .7, Math.sin(a) * .6], [0, -a, -.8], [.35, 1, 1]]; })),
  pyramid: () => bake([...[0, 1, 2, 3, 4].flatMap(i => [[G.box(11 - i * 1.9, 1.7, 11 - i * 1.9), i % 2 ? '#a9ab92' : '#979a82', [0, .85 + i * 1.7, 0]], [G.box(11.25 - i * 1.9, .2, 11.25 - i * 1.9), '#6fae4a', [0, 1.7 + i * 1.7, 0]]]), ...[0, 1.571].flatMap(r => [...Array(11)].map((_, i) => [G.box(2.3, .82, .75), i % 2 ? '#c6c8ae' : '#b7b99e', [Math.sin(r) * (5.9 - i * .42), .4 + i * .78, Math.cos(r) * (5.9 - i * .42)], [0, r, 0]])), [G.box(3.4, 2.6, 3.4), '#b7b99e', [0, 9.8, 0]], [G.box(4, .5, 4), '#979a82', [0, 11.2, 0]], [G.box(3.3, .4, 3.3), '#6fae4a', [0, 11.6, 0]], [G.box(1, 1.6, 3.5), '#26221c', [0, 9.4, 0]], [G.box(3.5, 1.6, 1), '#26221c', [0, 9.4, 0]], ...[...Array(10)].map((_, i) => [G.cyl(.07, .07, 1.5 + i % 3, 5), '#4f9a3a', [Math.cos(i * 2.1) * 5.3, 1.6 + i % 4 * 1.2, 5.45 - Math.floor(i % 4) * .9]])]),
  tiki: () => bake([[G.cyl(1, 1.1, 5.4, 12), '#9a5a2c', [0, 2.7, 0]], ...[.4, 2.9, 5.2].map(y => [G.cyl(1.16, 1.16, .35, 12), '#7a4220', [0, y, 0]]), ...[[1.6, '#e2482a'], [4.1, '#2fa3b0']].flatMap(([y, c]) => [[G.round(1.9, .42, .5, .15), c, [0, y + .85, .75]], ...[-1, 1].flatMap(d => [[G.sph(.33, 10, 8), '#ffe0a0', [d * .42, y + .3, .9], [0, 0, d * .3], [1.2, .85, .6]], [G.sph(.14, 8, 6), '#2a1a14', [d * .42, y + .3, 1.12]], [G.box(.14, .7, .2), c, [d * .86, y, .75]]]), [G.cone(.24, .6, 5), '#7a4220', [0, y + .1, 1.1]], [G.round(1, .5, .35, .12), '#2a1a14', [0, y - .45, .95]], ...[-.3, 0, .3].map(x => [G.box(.18, .16, .12), '#fff3da', [x, y - .32, 1.12]])]), ...[-1, 0, 1].map(d => [G.cone(.35, 1.5, 4), d ? '#5fb648' : '#7acb52', [d * .5, 6, 0], [0, 0, -d * .5], [1, 1, .5]])]),
  lantern: () => bake([[G.cyl(.16, .2, 5, 8), '#c9a040', [0, 2.5, 0]], ...[1, 2.3, 3.6].map(y => [G.cyl(.21, .21, .12, 8), '#8f6a24', [0, y, 0]]), [G.cyl(.09, .09, 1.9, 6), '#c9a040', [.6, 4.6, 0], [0, 0, 1.4]], [G.box(.5, .7, .5), '#ffe27a', [1.3, 3.8, 0]], [G.cone(.5, .4, 4), '#3a2a24', [1.3, 4.35, 0], [0, .785, 0]], [G.box(.6, .1, .6), '#3a2a24', [1.3, 3.42, 0]]]),
  sundae: () => bake([...[[-1.6, .5], [1.6, .5], [0, -1.2]].flatMap(([x, z], i) => [[G.cone(1.6, 4.6, 14), '#e0a355', [x, 2.2, z], [Math.PI, 0, 0]], [G.tor(1.5, .22, 18), '#c98638', [x, 4.4, z], [1.57, 0, 0]], [G.sph(1.85, 16, 12), ['#fff0cf', '#9be3c4', '#8a5236'][i], [x, 5.4, z]], ...[...Array(9)].map((_, j) => [G.sph(.5, 8, 6), ['#fff0cf', '#9be3c4', '#8a5236'][i], [x + Math.cos(j * .7) * 1.5, 4.7, z + Math.sin(j * .7) * 1.5]])]), [G.sph(2.3, 18, 14), '#ff9cc0', [0, 8, 0]], ...[...Array(11)].map((_, j) => [G.sph(.6, 8, 6), '#ff9cc0', [Math.cos(j * .571) * 1.9, 7, Math.sin(j * .571) * 1.9]]), [G.sph(2.36, 18, 8), '#5a3020', [0, 8.35, 0], [0, 0, 0], [1, .9, 1]], ...[...Array(8)].map((_, j) => [G.cap(.34, 1 + j % 3 * .4), '#5a3020', [Math.cos(j * .785) * 2.12, 7.9 - j % 3 * .2, Math.sin(j * .785) * 2.12]]), ...[...Array(20)].map((_, j) => { const a = j * 2.4, h = .25 + j % 5 * .16; return [G.cap(.09, .3), ['#ffd84a', '#5ad1f0', '#ff5fa0', '#9be88a'][j % 4], [Math.cos(a) * 2.36 * Math.cos(h), 8.35 + 2.15 * Math.sin(h), Math.sin(a) * 2.36 * Math.cos(h)], [j, j, 0]]; }), [G.sph(1.35, 14, 8), '#fffaf0', [0, 10.5, 0], [0, 0, 0], [1, .55, 1]], [G.sph(.95, 14, 8), '#fffaf0', [0, 11.1, 0], [0, 0, 0], [1, .6, 1]], [G.sph(.6, 12, 8), '#e01f34', [0, 11.9, 0]], [G.cyl(.05, .05, 1, 5), '#7a2a24', [.2, 12.7, 0], [0, 0, -.4]], [G.cone(.9, 3.6, 12), '#e0a355', [-1.7, 10.9, 0], [0, 0, .45]]]),
  cane: () => bake([...[...Array(9)].map((_, i) => [G.cyl(.36, .36, .56, 10), i % 2 ? '#fff' : '#e8304a', [0, .28 + i * .55, 0], [0, 0, 0]]), ...[...Array(8)].map((_, i) => [new THREE.TorusGeometry(1.1, .36, 8, 3, .47), i % 2 ? '#e8304a' : '#fff', [1.1, 5, 0], [0, 0, Math.PI - (i + 1) * .47]])]),
  floss: () => bake([[G.cyl(.18, .3, 2.4, 7), '#8f6a5a', [0, 1.2, 0]], [G.cyl(.08, .14, 1.3, 6), '#8f6a5a', [.4, 2.2, 0], [0, 0, -.7]], ...[[0, 3.9, 0, 1.5], [.95, 3.3, .3, 1.05], [-.95, 3.3, .2, 1.1], [.1, 3.2, -.9, 1], [0, 3.1, .9, 1], [0, 5.1, 0, 1]].map(([x, y, z, r]) => [G.sph(r, 10, 7), '#fff', [x, y, z]])]),
  bear: () => bake([[G.sph(1, 11, 8), '#fff', [0, 1.1, 0], [0, 0, 0], [1, 1.1, .85]], [G.sph(.78, 11, 8), '#fff', [0, 2.6, .05]], ...[-1, 1].flatMap(d => [[G.sph(.3, 8, 6), '#fff', [d * .55, 3.2, 0]], [G.sph(.36, 8, 6), '#fff', [d * .8, 1.5, .5]], [G.sph(.45, 8, 6), '#fff', [d * .55, .4, .7]], [G.sph(.09, 6, 5), '#5a4a5a', [d * .28, 2.75, .74]]]), [G.sph(.3, 8, 6), '#fff', [0, 2.45, .72]], [G.sph(.1, 6, 5), '#5a4a5a', [0, 2.55, 1]]]),
  marsh: () => bake([[G.cyl(1, 1, 1.5, 16), '#fffaf6', [0, .8, 0]], [G.sph(1, 16, 8), '#fff', [0, 1.5, 0], [0, 0, 0], [1, .25, 1]], [G.cyl(.85, .85, 1.3, 16), '#ffd3e2', [1.7, .6, .6], [0, 0, 1.5]]]),
  whip: () => bake([[G.cone(9, 9, 16), '#8a5a48', [0, 3, 0]], [G.sph(6.4, 18, 10), '#ff9cc0', [0, 6, 0], [0, 0, 0], [1, .42, 1]], ...[...Array(9)].map((_, i) => [G.sph(1.4, 10, 8), '#ff9cc0', [Math.cos(i * .698) * 5.4, 4.9 - i % 2, Math.sin(i * .698) * 5.4], [0, 0, 0], [1, 1.3, 1]]), [G.sph(4.6, 18, 10), '#fff6ee', [0, 7.8, 0], [0, 0, 0], [1, .5, 1]], [G.sph(3.2, 16, 10), '#ffc2d8', [0, 9.6, 0], [0, 0, 0], [1, .55, 1]], [G.sph(2, 14, 10), '#fff6ee', [0, 11.2, 0], [0, 0, 0], [1, .6, 1]], [G.cone(1.1, 2.6, 12), '#ffc2d8', [.2, 12.9, 0], [0, 0, -.2]]]),
  tyres: () => bake([0, 1, 2].map(i => [G.tor(.62, .3, 14), '#fff', [i % 2 * .06, .3 + i * .58, 0], [1.57, 0, 0]])),
  archsnow: (r, i) => bake([[G.tor(r, 2, 20, Math.PI), '#2fb3bd', [0, 0, 0], [0, 0, 0], [1, .85, 1.7]], ...[...Array(15)].map((_, k) => { const a = k / 14 * Math.PI; return [G.ico(3 + (k + i) % 3 * .5, 0), ['#4fd3cf', '#7be6df', '#2aa7b8'][(k + i) % 3], [Math.cos(a) * r, Math.sin(a) * r * .85, (k % 2 - .5) * 1.6], [k + i, k * 2, 0]]; }), ...[...Array(9)].map((_, k) => { const a = (k + 1) / 10 * Math.PI; return [G.sph(3.4, 10, 7), '#fbfeff', [Math.cos(a) * (r + 2.4), Math.sin(a) * (r + 2.6) * .85, 0], [0, 0, a - 1.57], [1.2, .55, 1.3]]; }), ...[...Array(8)].map((_, k) => { const a = (k + 1.5) / 10 * Math.PI, l = 1.4 + (k + i) % 3 * .9; return [G.cone(.38, l, 6), '#c4fbf4', [Math.cos(a) * (r - 2.6), Math.sin(a) * (r - 2.6) * .85 - l / 2, 0], [Math.PI, 0, 0]]; })]),
  archnight: (r, i) => bake([0, 1, 2].flatMap(k => [[G.tor(r - 1 - k * .1, .28, 36, Math.PI), ['#ff5fd0', '#5af0ea', '#ffe05a'][(k + i) % 3], [0, 0, (k - 1) * 1.7], [0, 0, 0], [1, .82, 1]]])),
  fan: () => bake([[G.cap(.38, .7), '#fff', [0, .75, 0]], [G.sph(.34), '#f2b98c', [0, 1.75, 0]]])
};

function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t;
}

function imageTex(name, w, h, fallback, over, rep) {
  let ctx; const t = canvasTex(w, h, c => { ctx = c; fallback(c, w, h); if (over) over(c, w, h); }, rep);
  t.ready = loadImage(name).then(i => { ctx.globalAlpha = 1; ctx.drawImage(i, 0, 0, w, h); if (over) over(ctx, w, h); t.needsUpdate = true; }).catch(() => {}); return t;
}
