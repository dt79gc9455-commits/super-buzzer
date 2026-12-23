/* Modèles 3D fabriqués par le code : karts, pilotes, objets, décors. */
'use strict';
const G = {
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  sph: (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b),
  cyl: (r1, r2, h, n = 14) => new THREE.CylinderGeometry(r1, r2, h, n),
  cone: (r, h, n = 12) => new THREE.ConeGeometry(r, h, n),
  cap: (r, h) => new THREE.CapsuleGeometry(r, h, 5, 12),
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

/* vmax / acc / turn : multiplicateurs ; w : poids dans les chocs. */
const RACERS = [
  { id: 'rouki', name: 'Rouki', kind: 'renard', fur: '#f07a24', belly: '#fff3e0', kart: '#e8262c', trim: '#ffd23f', vmax: 1, acc: 1, turn: 1, w: 1 },
  { id: 'bulo', name: 'Bulo', kind: 'grenouille', fur: '#58b947', belly: '#e9f7b9', kart: '#1f8f4d', trim: '#ffef5a', vmax: .985, acc: 1.12, turn: 1.05, w: .9 },
  { id: 'momo', name: 'Momo', kind: 'panda', fur: '#ffffff', belly: '#ffffff', kart: '#2b2d3a', trim: '#ff5a5f', vmax: 1.015, acc: .92, turn: .97, w: 1.2 },
  { id: 'pipa', name: 'Pipa', kind: 'lapin', fur: '#ffd3df', belly: '#ffffff', kart: '#ff5fa0', trim: '#ffffff', vmax: .98, acc: 1.15, turn: 1.07, w: .8 },
  { id: 'grizou', name: 'Grizou', kind: 'ours', fur: '#8a5a37', belly: '#e2bd8f', kart: '#f39a1d', trim: '#3a2418', vmax: 1.03, acc: .84, turn: .93, w: 1.4 },
  { id: 'kiki', name: 'Kiki', kind: 'poussin', fur: '#ffd52e', belly: '#fff3a8', kart: '#27a7e0', trim: '#ffffff', vmax: .97, acc: 1.2, turn: 1.1, w: .7 },
  { id: 'lulu', name: 'Lulu', kind: 'chat', fur: '#8f7bd6', belly: '#efe8ff', kart: '#6533b8', trim: '#4fe3c8', vmax: .995, acc: 1.02, turn: 1.04, w: .95 },
  { id: 'zed', name: 'Zed', kind: 'robot', fur: '#b9c6cf', belly: '#26343f', kart: '#0fa3a3', trim: '#ff8a1f', vmax: 1.02, acc: .95, turn: .95, w: 1.15 }
];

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

/* Personnalisation : un look = [carrosserie, détails, pelage, roues, chapeau], 0 = d'origine. */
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
const cleanLook = l => [0, 1, 2, 3, 4].map(i => { const v = l && Number.isInteger(l[i]) ? l[i] : 0; return v >= 0 && v < (i === 4 ? HATS : PAINTS).length ? v : 0; });
function dress(r, l) { l = cleanLook(l); return { ...r, kart: PAINTS[l[0]] || r.kart, trim: PAINTS[l[1]] || r.trim, fur: PAINTS[l[2]] || r.fur, rim: PAINTS[l[3]] || '#e9e4d8', hat: l[4] }; }

const WHEEL = rim => bake([[G.cyl(.36, .36, .34, 20), '#26232b', [0, 0, 0], [0, 0, Math.PI / 2]], [G.cyl(.2, .2, .37, 14), rim, [0, 0, 0], [0, 0, Math.PI / 2]], [G.box(.39, .09, .3), '#8c8794']]);
const wheelGeo = {}; let wheelMat;

/* Un kart complet. L'avant regarde vers +z. */
function makeKart(r) {
  const root = new THREE.Group(), tilt = new THREE.Group(), mat = PAINT(), C = r.kart, T = r.trim, D = '#2c2933';
  root.add(tilt);
  const parts = [
    [G.profile([[1.55, .2], [1.6, .36], [.75, .62], [.35, .56], [.2, .36], [-1.05, .36], [-1.2, .75], [-1.35, .75], [-1.35, .2]], .98), C],
    [G.round(1.9, .16, .42, .07), T, [0, .26, 1.6]], [G.round(1.75, .2, .3, .08), D, [0, .32, -1.42]],
    [G.round(.44, .4, 1.2, .14), C, [.68, .4, -.05]], [G.round(.44, .4, 1.2, .14), C, [-.68, .4, -.05]],
    [G.round(.1, .12, 1.0, .04), T, [.89, .46, -.05]], [G.round(.1, .12, 1.0, .04), T, [-.89, .46, -.05]],
    [G.profile([[1.35, .47], [.8, .68], [.72, .66], [1.3, .43]], .34, .02), T],
    [G.round(.8, .85, .22, .1), D, [0, .8, -.72], [-.18, 0, 0]],
    [G.round(1.65, .09, .42, .04), T, [0, 1.18, -1.42], [.12, 0, 0]], [G.box(.08, .5, .2), D, [.5, .92, -1.36]], [G.box(.08, .5, .2), D, [-.5, .92, -1.36]],
    [G.cyl(.03, .03, .62), D, [0, .72, .5], [-.95, 0, 0]]
  ];
  for (const x of [-.32, .32]) parts.push([G.cyl(.12, .1, .5), '#cfd2d8', [x, .55, -1.55], [1.35, 0, 0]], [G.cyl(.09, .09, .02), '#1a1620', [x, .605, -1.8], [1.35, 0, 0]], [G.sph(.12), '#fff6c9', [x * 1.55, .42, 1.42], [0, 0, 0], [1, .8, .6]]);
  for (const z of [1.02, -1.0]) parts.push([G.cyl(.06, .06, 1.7), '#6d6874', [0, .36, z], [0, 0, Math.PI / 2]]);
  // buste et bras
  const suit = r.kind === 'robot' ? r.fur : r.trim;
  parts.push([G.cap(.33, .3), r.kind === 'panda' ? '#2b2530' : r.fur, [0, .86, -.34]], [G.sph(.27), r.belly, [0, .86, -.16], [0, 0, 0], [1, 1.2, .7]], [G.tor(.27, .075), suit === '#ffffff' ? '#e8262c' : suit, [0, 1.16, -.33], [Math.PI / 2, 0, 0]]);
  for (const d of [-1, 1]) parts.push([G.cap(.095, .42), r.kind === 'panda' ? '#2b2530' : r.fur, [d * .33, .98, .05], [1.25, 0, d * .22]], [G.sph(.125), r.kind === 'robot' ? r.trim : r.belly, [d * .24, .96, .35]]);
  const body = new THREE.Mesh(bake(parts), mat); body.castShadow = true; tilt.add(body);
  const steer = new THREE.Group(); steer.position.set(0, .95, .36); steer.rotation.x = -.95; // volant
  const sw = new THREE.Mesh(bake([[G.tor(.25, .045), D], [G.box(.44, .06, .04), T]]), mat); steer.add(sw); tilt.add(steer);
  const head = new THREE.Mesh(bake(headParts(r)), mat); head.position.set(0, 1.62, -.3); head.castShadow = true; tilt.add(head);
  const rim = r.rim || '#e9e4d8', wg = wheelGeo[rim] = wheelGeo[rim] || WHEEL(rim); wheelMat = wheelMat || PAINT();
  const wheels = [[-.86, 1.02], [.86, 1.02], [-.9, -1], [.9, -1]].map(([x, z], i) => {
    const g = new THREE.Group(), w = new THREE.Mesh(wg, wheelMat); g.position.set(x, .36, z); if (i > 1) w.scale.setScalar(1.12); w.castShadow = true; g.add(w); tilt.add(g); return { g, w };
  });
  const bubble = new THREE.Mesh(G.sph(1.95, 24, 16), new THREE.MeshPhongMaterial({ color: '#8fe9ff', transparent: true, opacity: .32, shininess: 120, depthWrite: false })); bubble.position.y = .9; bubble.visible = false; root.add(bubble);
  const flames = new THREE.Group(); for (const x of [-.32, .32]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.17, 1, 10), new THREE.MeshBasicMaterial({ color: '#ffb52e' })); f.rotation.x = -Math.PI / 2 - .1; f.position.set(x, .6, -2.25); flames.add(f); } flames.visible = false; tilt.add(flames);
  return { root, tilt, head, sw, wheels, bubble, flames };
}

const ITEMS = {
  piment: { name: 'Piment', geo: () => bake([[G.cone(.34, 1.25, 14), '#ff2f1f', [0, -.12, 0], [Math.PI, 0, .25]], [G.sph(.35), '#ff2f1f', [.14, .48, 0], [0, 0, 0], [1, .7, 1]], [G.cyl(.05, .08, .42), '#3f9d2f', [.2, .82, 0], [0, 0, -.4]], [G.sph(.2), '#3f9d2f', [.15, .68, 0], [0, 0, 0], [1.1, .4, 1.1]]]) },
  trio: { name: 'Trio de piments', geo: () => bake([-1, 0, 1].map(i => [ITEMS.piment.geo(), '#fff', [i * .52, i ? -.12 : .18, i ? 0 : .2], [0, 0, -i * .35], .78])) },
  miel: { name: 'Flaque de miel', geo: () => bake([[G.cyl(1, 1.1, .12, 22), '#f6a40f', [0, 0, 0]], [G.sph(.45), '#ffbf2e', [.5, .04, .55], [0, 0, 0], [1.2, .25, 1]], [G.sph(.4), '#ffbf2e', [-.7, .04, -.4], [0, 0, 0], [1.2, .25, 1]], [G.sph(.5), '#ffd35c', [0, .08, 0], [0, 0, 0], [1.2, .3, 1]]]) },
  balle: { name: 'Balle rebond', geo: () => bake([[G.sph(.7, 24, 16), '#1fb5ff'], [G.tor(.62, .14, 26), '#fff', [0, 0, 0], [1.2, .3, 0]], [G.sph(.25), '#ffd23f', [0, .55, .32]]]) },
  abeille: { name: 'Abeille', geo: () => bake([[G.sph(.55), '#ffc81f', [0, 0, 0], [0, 0, 0], [.95, .9, 1.25]], [G.tor(.47, .1), '#2a1d1a', [0, 0, -.12], [0, 0, 0], [1, .96, 1]], [G.tor(.37, .1), '#2a1d1a', [0, 0, -.42]], [G.cone(.1, .3), '#2a1d1a', [0, 0, -.8], [-Math.PI / 2, 0, 0]], [G.sph(.38), '#eafaff', [.42, .5, -.05], [0, 0, -.7], [.55, 1.1, .2]], [G.sph(.38), '#eafaff', [-.42, .5, -.05], [0, 0, .7], [.55, 1.1, .2]], [G.sph(.13), '#fff', [.2, .16, .56]], [G.sph(.13), '#fff', [-.2, .16, .56]], [G.sph(.07), '#1a1216', [.2, .16, .67]], [G.sph(.07), '#1a1216', [-.2, .16, .67]]]) },
  bulle: { name: 'Bulle bouclier', geo: () => bake([[G.sph(.72, 26, 18), '#7fe3ff'], [G.sph(.2), '#ffffff', [-.28, .34, .5], [0, 0, .6], [1.4, .8, .5]], [G.sph(.08), '#ffffff', [-.42, .08, .57]]]) },
  orage: { name: 'Orage', geo: () => bake([[G.sph(.42), '#8a7fd0', [-.38, .35, 0]], [G.sph(.52), '#a79df0', [.08, .48, 0]], [G.sph(.38), '#8a7fd0', [.52, .32, 0]], [G.profile([[.1, .25], [-.3, -.35], [-.02, -.35], [-.22, -.95], [.38, -.18], [.08, -.18], [.36, .25]], .2, .03), '#ffe02e', [0, 0, .15], [0, Math.PI / 2, 0]]]) }
};

const SCENERY = {
  palm: () => bake([...[0, 1, 2, 3].map(i => [G.cyl(.3 - i * .035, .38 - i * .035, 1.9, 8), i % 2 ? '#a8743f' : '#b9854c', [i * i * .11, .9 + i * 1.75, 0], [0, 0, -.06 - i * .06]]),
    ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i / 7 * 6.283; return [[G.cone(.55, 2.3, 4), i % 2 ? '#2f9e44' : '#46b84f', [1.1 + Math.cos(a) * 1.15, 7.35, Math.sin(a) * 1.15], [0, -a, -1.35], [.28, 1, 1]], [G.cone(.5, 1.9, 4), i % 2 ? '#2f9e44' : '#46b84f', [1.1 + Math.cos(a) * 2.7, 6.75, Math.sin(a) * 2.7], [0, -a, -2.1], [.25, 1, 1]]]; }),
    ...[0, 2, 4].map(a => [G.sph(.27, 10, 8), '#7a4a21', [1.1 + Math.cos(a) * .4, 6.95, Math.sin(a) * .4]])]),
  parasol: () => bake([[G.cyl(.07, .07, 3), '#fff', [0, 1.5, 0]], ...[...Array(8)].map((_, i) => { const g = new THREE.ConeGeometry(1.9, .8, 2, 1, true, i / 8 * 6.283, .785); return [g, i % 2 ? '#fff' : '#ff4b3e', [0, 3, 0]]; }), [G.box(.8, .12, 2.2), '#27a7e0', [1.7, .3, 0]], [G.box(.8, .12, .9), '#27a7e0', [1.7, .65, -1.35], [.9, 0, 0]]]),
  hut: () => bake([[G.box(4, 2.6, 3.4), '#e8b06a', [0, 1.3, 0]], [G.cone(3.7, 2, 4), '#c9793a', [0, 3.5, 0], [0, .785, 0]], [G.box(2.6, 1.1, .2), '#3b2a2a', [0, 1.6, 1.7]], [G.box(3, .2, .9), '#fff3da', [0, 1, 2]], [G.box(3.4, .5, 1.1), '#ff4b3e', [0, 2.55, 2.1], [.35, 0, 0]]]),
  rock: () => bake([[G.ico(1.5, 1), '#8d8391', [0, .6, 0], [.3, .5, 0], [1.2, .8, 1]], [G.ico(.9, 1), '#a79cab', [1.4, .3, .5]]]),
  pine: () => bake([[G.cyl(.3, .4, 1.4, 8), '#7a5236', [0, .7, 0]], ...[0, 1, 2].flatMap(i => [[G.cone(2.2 - i * .55, 2.6, 10), ['#1d7f6b', '#24917a', '#2ba389'][i], [0, 2.4 + i * 1.55, 0]], [G.cone(1.45 - i * .38, 1.5, 10), '#fff', [0, 3.02 + i * 1.55, 0]]])]),
  snowman: () => bake([[G.sph(1.1), '#fff', [0, .9, 0]], [G.sph(.8), '#fff', [0, 2.3, 0]], [G.sph(.56), '#fff', [0, 3.35, 0]], [G.cone(.1, .6), '#ff8a1f', [0, 3.35, .75], [1.57, 0, 0]], [G.tor(.55, .15), '#e8262c', [0, 2.92, 0], [1.57, 0, 0]], [G.cyl(.42, .42, .55), '#2c2933', [0, 4.05, 0]], [G.cyl(.7, .7, .08), '#2c2933', [0, 3.78, 0]], [G.sph(.07), '#111', [.18, 3.5, .5]], [G.sph(.07), '#111', [-.18, 3.5, .5]]]),
  crystal: () => bake([[G.cone(.8, 3.6, 6), '#6fe0ea', [0, 1.8, 0]], [G.cone(.55, 2.3, 6), '#a4f1f3', [.9, 1, .3], [0, 0, -.35]], [G.cone(.5, 1.9, 6), '#48c3dd', [-.8, .9, -.2], [0, 0, .4]]]),
  chalet: () => bake([[G.box(5, 3, 4.4), '#a5633a', [0, 1.5, 0]], [G.profile([[-3.1, 2.7], [0, 5.4], [3.1, 2.7]], 5.8, .15), '#fff', [0, .1, 0]], [G.box(1.1, 1.9, .2), '#5a3018', [0, .95, 2.2]], [G.box(1, .9, .2), '#ffd76a', [1.6, 1.7, 2.2]], [G.box(1, .9, .2), '#ffd76a', [-1.6, 1.7, 2.2]], [G.box(.7, 1.8, .7), '#7d6b70', [1.5, 5, -.6]]]),
  tent: () => bake([...[...Array(12)].map((_, i) => [new THREE.CylinderGeometry(3, 3, 3, 1, 1, true, i / 12 * 6.283, .5236), i % 2 ? '#fff1d6' : '#ff3f6e', [0, 1.5, 0]]), ...[...Array(12)].map((_, i) => [new THREE.ConeGeometry(3.6, 2.6, 1, 1, true, i / 12 * 6.283, .5236), i % 2 ? '#fff1d6' : '#ff3f6e', [0, 4.2, 0]]), [G.sph(.3), '#ffd84a', [0, 5.6, 0]]]),
  lamp: () => bake([[G.cyl(.1, .16, 5.5, 8), '#3a2a63', [0, 2.75, 0]], [G.sph(.42), '#fff3b0', [0, 5.7, 0]], [G.cyl(.3, .4, .3, 8), '#3a2a63', [0, .15, 0]]]),
  candy: () => bake([[G.cyl(.12, .12, 3.6, 8), '#fff', [0, 1.8, 0]], [G.cyl(1.1, 1.1, .35, 24), '#ff3f8e', [0, 4.3, 0], [1.57, 0, 0]], [G.tor(.7, .14), '#fff', [0, 4.3, 0], [0, 0, 0], [1, 1, 1.6]], [G.sph(.3), '#ffd84a', [0, 4.3, 0]]]),
  spire: () => bake([[0, 0, 5.2, 1.1], [1.5, .5, 3.6, .9], [-1.3, .7, 2.9, .85], [.4, -1.4, 2.2, .8], [-.8, -1, 4.1, .8]].flatMap(([x, z, h, r], i) => [[G.cyl(r, r * 1.08, h, 6), ['#4b3a48', '#5a4552', '#3f3040'][i % 3], [x, h / 2, z]], [G.cyl(r * .8, r * .8, .12, 6), i % 2 ? '#7b5f68' : '#ff8a2a', [x, h + .05, z]]])),
  geyser: () => bake([[G.cyl(1.1, 2.6, 2, 9), '#4a3038', [0, 1, 0]], [G.cyl(.95, .95, .2, 9), '#ffb02e', [0, 2, 0]], ...[0, 1, 2, 3].map(i => [G.cap(.22, .9), '#ff6a1f', [Math.cos(i * 1.7) * 1.45, 1.35 - i * .12, Math.sin(i * 1.7) * 1.45], [Math.sin(i * 1.7) * .65, 0, -Math.cos(i * 1.7) * .65]]), [G.sph(.45, 10, 8), '#ffd84a', [.2, 2.15, .1]]]),
  burnt: () => bake([[G.cyl(.2, .45, 4, 7), '#2e2028', [0, 2, 0], [0, 0, .08]], [G.cyl(.08, .17, 2.4, 6), '#3a2830', [.8, 3.6, 0], [0, 0, -.9]], [G.cyl(.07, .15, 2, 6), '#3a2830', [-.75, 3.1, .2], [.2, 0, .95]], [G.cyl(.05, .1, 1.4, 6), '#2e2028', [-.1, 4.4, -.4], [-.6, 0, .1]], [G.sph(.16, 8, 6), '#ff8a2a', [1.7, 4.3, 0]], [G.sph(.14, 8, 6), '#ff8a2a', [-1.55, 3.7, .4]]]),
  jungleTree: () => bake([[G.cyl(.45, .85, 7.5, 9), '#7a5232', [0, 3.75, 0]], ...[0, 1, 2, 3].map(i => [G.cone(.5, 2, 5), '#6b4629', [Math.cos(i * 1.57) * .9, .5, Math.sin(i * 1.57) * .9], [Math.sin(i * 1.57) * -.5, 0, Math.cos(i * 1.57) * .5]]), ...[[0, 8.6, 0, 3], [2.2, 7.7, .6, 2.1], [-2, 7.9, 1, 2.2], [.2, 7.6, -2.2, 2.1], [-.4, 10.2, .3, 2]].map(([x, y, z, r], i) => [G.ico(r, 1), ['#2f9440', '#3dab4a', '#27803a', '#46b551', '#5cc65a'][i], [x, y, z], [i, i, 0], [1, .68, 1]]), ...[0, 1, 2, 3, 4].map(i => [G.cyl(.05, .05, 2.6 + i % 3, 5), '#6fbf4a', [Math.cos(i * 1.3) * 2.3, 5.6 - i % 3 * .4, Math.sin(i * 1.3) * 2.3]])]),
  fern: () => bake([...Array(9)].map((_, i) => { const a = i / 9 * 6.283; return [G.cone(.42, 2.3, 4), i % 2 ? '#3fae4b' : '#2a8c43', [Math.cos(a) * .85, .8, Math.sin(a) * .85], [0, -a, -.95], [.3, 1, 1]]; }).concat([[G.sph(.3, 10, 8), '#ff6fa8', [0, 1, 0]], [G.sph(.13, 8, 6), '#ffd84a', [0, 1.27, 0]]])),
  drum: () => bake([[G.cyl(1.35, 1, 2.2, 18), '#b5562a', [0, 1.1, 0]], [G.cyl(1.28, 1.28, .12, 18), '#fff0cf', [0, 2.24, 0]], [G.tor(1.34, .13, 22), '#ffd23f', [0, 2.14, 0], [1.57, 0, 0]], [G.tor(1.04, .12, 22), '#ffd23f', [0, .16, 0], [1.57, 0, 0]], ...[...Array(8)].map((_, i) => { const a = i / 8 * 6.283; return [G.box(.13, 2, .13), i % 2 ? '#2f8f4a' : '#fff0cf', [Math.cos(a) * 1.22, 1.12, Math.sin(a) * 1.22], [0, -a, 0]]; })]),
  temple: () => bake([...[0, 1, 2, 3].map(i => [G.box(9 - i * 2, 1.7, 9 - i * 2), i % 2 ? '#b9ad8c' : '#a89c7c', [0, .85 + i * 1.7, 0]]), ...[0, 1, 2, 3].map(i => [G.box(9.3 - i * 2, .22, 9.3 - i * 2), '#5fa648', [0, 1.72 + i * 1.7, 0]]), [G.box(2.2, 7, 1.3), '#cbbf9c', [0, 3, 3], [-.52, 0, 0]], [G.box(2.4, 1.7, 2.4), '#c4b894', [0, 7.6, 0]], [G.box(1, 1.2, .2), '#33291f', [0, 7.4, 1.22]], [G.cone(2.2, 1.3, 4), '#e8a93a', [0, 9.05, 0], [0, .785, 0]]]),
  totem: () => bake([['#d9542e', 1], ['#2fa38a', 2.9], ['#ffc02e', 4.8]].flatMap(([c, y], i) => [[G.round(1.7, 1.8, 1.6, .2), c, [0, y, 0]], [G.sph(.27, 10, 8), '#fff', [-.42, y + .3, .8]], [G.sph(.27, 10, 8), '#fff', [.42, y + .3, .8]], [G.sph(.13, 8, 6), '#1d1820', [-.42, y + .3, 1.04]], [G.sph(.13, 8, 6), '#1d1820', [.42, y + .3, 1.04]], [G.box(.95, .22, .2), '#3a2320', [0, y - .4, .8]]]).concat([-1, 1].map(d => [G.round(1.6, .5, .3, .12), '#7ac74f', [d * 1.4, 5.1, 0], [0, 0, d * .35]]))),
  lolly: () => bake([[G.cyl(.14, .14, 4.2, 8), '#fff', [0, 2.1, 0]], [G.cyl(1.5, 1.5, .4, 26), '#ff6fa8', [0, 5.2, 0], [1.57, 0, 0]], [G.tor(1.08, .13), '#fff', [0, 5.2, 0], [0, 0, 0], [1, 1, 1.9]], [G.tor(.58, .13), '#fff', [0, 5.2, 0], [0, 0, 0], [1, 1, 1.9]], [G.sph(.24), '#fff', [0, 5.2, 0]]]),
  cupcake: () => bake([[G.cyl(1.9, 1.35, 1.9, 14), '#8fd3f0', [0, .95, 0]], ...[...Array(14)].map((_, i) => { const a = i / 14 * 6.283; return [G.box(.16, 1.9, .16), '#fff', [Math.cos(a) * 1.64, .95, Math.sin(a) * 1.64], [Math.sin(a) * .28, 0, -Math.cos(a) * .28]]; }), [G.sph(2.1), '#fff3e2', [0, 2.2, 0], [0, 0, 0], [1, .5, 1]], [G.sph(1.6), '#ffb3d1', [0, 3, 0], [0, 0, 0], [1, .5, 1]], [G.sph(1.05), '#fff3e2', [0, 3.7, 0], [0, 0, 0], [1, .55, 1]], [G.sph(.42), '#e8262c', [0, 4.45, 0]]]),
  icecream: () => bake([[G.cone(1.15, 3.4, 14), '#e0a355', [0, 1.7, 0], [Math.PI, 0, 0]], [G.tor(1.1, .16), '#c98638', [0, 3.35, 0], [1.57, 0, 0]], [G.sph(1.25), '#a8ecd2', [0, 4, 0]], [G.sph(1), '#ffb3d1', [.1, 5.3, 0]], [G.sph(.75), '#fff3e2', [0, 6.3, 0]], [G.cyl(.14, .14, 1.5, 8), '#7d4a30', [.7, 6.6, 0], [0, 0, -.5]]]),
  gum: () => bake([[G.sph(1, 16, 10), '#fff', [0, .35, 0], [0, 0, 0], [1, 1.05, 1]]]),
  donut: () => bake([[G.tor(2.4, 1.05, 26), '#d99a55'], [G.tor(2.4, 1.0, 26), '#ff7fb5', [0, 0, .2], [0, 0, 0], [1, 1, 1]], ...[...Array(16)].map((_, i) => { const a = i / 16 * 6.283, r = 2.4 + (i % 3 - 1) * .45; return [G.cap(.09, .3), ['#fff', '#ffd84a', '#5ad1f0', '#8f7bff'][i % 4], [Math.cos(a) * r, Math.sin(a) * r, 1.17], [0, 0, i * 2]]; })]),
  /* Arches au-dessus de la route (rayon : du centre aux pieds) */
  archvolcano: r => bake([[G.tor(r, 1.5, 16, Math.PI), '#4b3a48', [0, 0, 0], [0, 0, 0], [1, .8, 1]]].concat([...Array(13)].map((_, i) => { const a = i / 12 * Math.PI; return [G.ico(2.5 - Math.sin(a) * .5, 0), ['#4b3a48', '#3f3040', '#5a4552'][i % 3], [Math.cos(a) * r, Math.sin(a) * r * .8, 0], [i, i * 2, 0]]; }), [...Array(6)].map((_, i) => { const a = (i + 1.5) / 8 * Math.PI; return [G.cone(.35, 1.8, 7), '#ff8a2a', [Math.cos(a) * (r - .6), Math.sin(a) * (r - .6) * .8 - 1.5, 0], [Math.PI, 0, 0]]; }))),
  archjungle: r => bake([-1, 1].flatMap(d => [...[0, 1, 2, 3, 4].map(i => [G.round(2.6 - i % 2 * .3, 2.5, 2.6 - i % 2 * .3, .2), i % 2 ? '#b9ad8c' : '#a89c7c', [d * r, 1.2 + i * 2.5, 0]]), [G.round(3, .5, 3, .15), '#5fa648', [d * r, 9, 0]]]).concat([[G.round(r * 2 + 5, 2, 3, .25), '#b9ad8c', [0, 14, 0]], [G.round(r * 2 + 5.4, .5, 3.3, .15), '#5fa648', [0, 15.1, 0]], [G.round(4, 3.6, 3.4, .4), '#cbbf9c', [0, 14.4, 0]], ...[-1, 1].map(d => [G.sph(.45, 10, 8), '#ffd23f', [d * .9, 15, 1.6]]), ...[-1, 1].map(d => [G.sph(.45, 10, 8), '#ffd23f', [d * .9, 15, -1.6]]), [G.box(2, .4, 3.7), '#4a3a28', [0, 13.6, 0]]], [...Array(10)].map((_, i) => [G.cyl(.09, .09, 1.6 + i % 3 * .9, 5), '#4fae4a', [(i - 4.5) * 3.1, 12.4 - i % 3 * .45, 1.2]]))),
  archcandy: r => bake([...Array(20)].map((_, i) => [G.tor(r, 1.1, 3, Math.PI / 20 + .002), i % 2 ? '#fff' : '#ff3f7a', [0, 0, 0], [0, 0, i * Math.PI / 20]])),
  fan: () => bake([[G.cap(.38, .7), '#fff', [0, .75, 0]], [G.sph(.34), '#f2b98c', [0, 1.75, 0]]])
};

function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t;
}

/* Images du dossier img/. Le jeu démarre avec un motif dessiné par le code, remplacé dès que l'image arrive ;
   sans réseau ou en ouvrant le fichier directement, ce motif reste en place. */
const loadImage = (() => { const cache = {}; return n => cache[n] = cache[n] || fetch(`img/${n}.jpg`).then(r => { if (!r.ok) throw new Error(n); return r.blob(); }).then(b => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(b); })); })();
function imageTex(name, w, h, fallback, over, rep) {
  let ctx; const t = canvasTex(w, h, c => { ctx = c; fallback(c, w, h); if (over) over(c, w, h); }, rep);
  t.ready = loadImage(name).then(i => { ctx.globalAlpha = 1; ctx.drawImage(i, 0, 0, w, h); if (over) over(ctx, w, h); t.needsUpdate = true; }).catch(() => {}); return t;
}
