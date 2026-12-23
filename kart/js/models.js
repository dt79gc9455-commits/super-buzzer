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

function headParts(r) {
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

const WHEEL = () => bake([[G.cyl(.36, .36, .34, 20), '#26232b', [0, 0, 0], [0, 0, Math.PI / 2]], [G.cyl(.2, .2, .37, 14), '#e9e4d8', [0, 0, 0], [0, 0, Math.PI / 2]], [G.box(.39, .09, .3), '#8c8794']]);
let wheelGeo, wheelMat;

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
  wheelGeo = wheelGeo || WHEEL(); wheelMat = wheelMat || PAINT();
  const wheels = [[-.86, 1.02], [.86, 1.02], [-.9, -1], [.9, -1]].map(([x, z], i) => {
    const g = new THREE.Group(), w = new THREE.Mesh(wheelGeo, wheelMat); g.position.set(x, .36, z); if (i > 1) w.scale.setScalar(1.12); w.castShadow = true; g.add(w); tilt.add(g); return { g, w };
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
