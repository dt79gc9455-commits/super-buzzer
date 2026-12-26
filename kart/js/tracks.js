/* Circuits : tracé (points [x, z, hauteur]), décor, bonus. Tout ce qui se règle sans toucher au moteur.
   ramps : [position, écart, 1 = deltaplane] ; gens : obstacles qui bougent [position, amplitude, vitesse, sorte] ; grav : pesanteur (1 = normale). */
'use strict';
const ROAD = 8.5;   // demi-largeur de la route
const WALL = 14.5;  // distance du centre aux barrières
const SCALE = 1.35; // agrandissement général des tracés
const STEP = 2;     // un échantillon du tracé tous les 2 m
/* ways : chemins en plus. a : où il quitte la piste, n : longueur de piste remplacée (en échantillons).
   cut : raccourci étroit et lent (bend, pull : forme de la courbe). Sinon : route parallèle, à d mètres de la piste. */

const TRACKS = [
  {
    id: 'plage', name: 'Plage Mangue', note: 'Large et rapide', theme: 'beach',
    pts: [[0,-112,2],[55,-112,2],[108,-96,2],[136,-52,3],[122,-6,5],[92,28,7],[98,70,6],[134,104,4],[118,150,3],[62,158,2.5],[22,124,3],[-22,96,4],[-74,112,5],[-124,92,4],[-140,40,3],[-112,-4,3],[-86,-40,3],[-100,-84,2],[-58,-112,2]],
    ways: [{ cut: true, a: 387, n: 128, side: 1, bend: 0.65, pull: 1.2 }, { a: 64, n: 150, d: 28 }],
    boxes: [.13, .37, .62, .86], coins: [.06, .22, .45, .55, .74], pads: [[.235, -3], [.50, 4], [.95, 0]],
    ramps: [[.785, 0]], gens: [[.18, 7, .7], [.42, 7, .8], [.69, 7, .7]], ads: [[.09, -1], [.28, 1], [.56, -1], [.84, 1]], grip: 9,
    sky: ['#1583d8', '#6fd0f2', '#ffe9b8'], fog: '#fbe1b2', fogD: [140, 520], sun: ['#fff2cf', 2.6, [60, 90, 30]], hemi: ['#d9f4ff', '#e8c88c', 1.5],
    road: '#6b6470', line: '#fff4d6', side: '#f3d592', wall: ['#ff4b3e', '#fff7e6'],
    music: { bpm: 138, root: 60, chords: [[0,4,7],[5,9,12],[7,11,14],[0,4,7]], mel: '4.7.9.7.4.2.0.2.5.9.c.9.7...b.7.e.b.7.4.7...4...' }
  },
  {
    id: 'glacier', name: 'Glacier Menthe', note: 'Ça glisse et ça saute', theme: 'snow',
    pts: [[0,-100,4],[50,-104,4],[102,-108,6],[146,-80,9],[140,-32,13],[96,-20,16],[50,-34,17],[10,-10,16],[24,34,13],[74,42,11],[118,54,10],[130,100,8],[92,130,6],[40,118,6],[-8,98,8],[-52,118,11],[-102,110,13],[-126,66,12],[-96,28,10],[-68,-8,8],[-98,-42,6],[-96,-86,4],[-50,-102,4]],
    ways: [{ cut: true, a: 187, n: 92, side: -1, bend: 0.65, pull: 1.2 }, { a: 364, n: 130, d: -28 }],
    boxes: [.10, .36, .60, .84], coins: [.05, .20, .50, .70, .92], pads: [[.24, 3], [.785, -3], [.96, 0]],
    ramps: [[.385, 0], [.56, 0]], gens: [[.16, 7, .7], [.31, 7, .8], [.485, 7, .7], [.73, 7, .8]], ads: [[.08, 1], [.30, -1], [.43, 1], [.62, -1], [.83, 1]], arches: [[.15, 9], [.68, 7]], grip: 5.2,
    sky: ['#3a7fc4', '#a8dcf0', '#f6f3ff'], fog: '#f1fbfd', fogD: [110, 430], sun: ['#fff6ea', 2.2, [-50, 80, 40]], hemi: ['#eaf6ff', '#a9c6e6', 1.7],
    road: '#8fb4d2', line: '#ffffff', side: '#f3f8ff', wall: ['#12a594', '#ffffff'],
    music: { bpm: 126, root: 57, chords: [[0,3,7],[8,12,15],[3,7,10],[10,14,17]], mel: '7...c.a.7.3.5.7.8...c...f.c.a.8.7.a.3...7...a.e.a.7.5.2.' }
  },
  {
    id: 'foraine', name: 'Nuit Foraine', note: 'Virages serrés sous les néons', theme: 'night',
    pts: [[0,-90,1],[46,-92,1],[92,-84,1],[112,-44,2],[78,-14,4],[34,-22,5],[2,6,5],[26,44,4],[74,40,3],[122,34,2],[142,76,2],[108,112,3],[58,104,5],[12,108,6],[-24,140,5],[-74,136,3],[-88,92,2],[-54,58,2],[-46,20,3],[-84,-6,3],[-128,-26,2],[-122,-74,1],[-78,-92,1],[-38,-90,1]],
    ways: [{ cut: true, a: 577, n: 98, side: 1, bend: 0.65, pull: 0.8 }, { a: 314, n: 130, d: -28 }],
    boxes: [.12, .33, .58, .80], coins: [.05, .26, .46, .66, .93], pads: [[.20, 3], [.32, -3], [.80, 0]],
    ramps: [[.49, 0]], gens: [[.265, 6, .9], [.41, 6, 1], [.655, 6, .9], [.88, 6, 1]], ads: [[.07, -1], [.36, 1], [.57, -1], [.84, 1]], arches: [[.14, 7], [.62, 7]], grip: 9,
    sky: ['#0d0a35', '#3d1a6e', '#d43f7c'], fog: '#d977a1', fogD: [90, 420], sun: ['#b9a8ff', 1.3, [30, 90, -50]], hemi: ['#a596ff', '#7a3c80', 1.9],
    road: '#41386b', line: '#ffd84a', side: '#6a3f86', wall: ['#22e0d0', '#ff3f8e'],
    music: { bpm: 146, root: 62, chords: [[0,3,7],[5,8,12],[10,14,17],[7,11,14]], mel: '0.3.7.3.c.7.3.7.5.8.c.8.f.c.8.5.a.e.a.5.a.7.5.2.7.b.e.b.7.b.e...' }
  },
  {
    id: 'volcan', name: 'Volcan Grenadine', note: 'Montée raide, grand plongeon', theme: 'volcano',
    pts: [[0,-120,3],[60,-122,3],[116,-104,5],[140,-58,8],[110,-20,11],[60,-30,14],[14,-44,17],[-20,-10,19],[10,28,18],[66,30,14],[118,44,10],[140,92,7],[100,132,5],[44,118,4],[-6,92,4],[-50,120,5],[-104,130,6],[-142,92,6],[-126,44,5],[-84,20,5],[-74,-24,5],[-116,-52,4],[-128,-98,3],[-84,-124,3],[-40,-120,3]],
    ways: [{ cut: true, a: 67, n: 104, side: 1, bend: 0.65, pull: 1.2 }, { a: 399, n: 130, d: -28 }],
    boxes: [.12, .30, .60, .84], coins: [.05, .22, .47, .70, .92], pads: [[.20, 3], [.53, -3], [.96, 0]],
    ramps: [[.35, 0]], gens: [[.155, 7, .8], [.47, 7, .9], [.665, 7, .8], [.785, 7, .9]], ads: [[.08, 1], [.30, -1], [.57, 1], [.82, -1]], arches: [.25, .66], grip: 9,
    sky: ['#5a2a50', '#b8323a', '#f08a3c'], fog: '#ea7a45', fogD: [120, 500], sun: ['#ffd0a0', 2.3, [-60, 80, 40]], hemi: ['#ffc9b0', '#a8483a', 1.9],
    road: '#54505a', line: '#ffd84a', side: '#5a3a30', wall: ['#ff6a1f', '#3a2430'],
    music: { bpm: 150, root: 57, chords: [[0,3,7],[1,5,8],[3,7,10],[1,5,8]], mel: '0.0.7.5.3.1.0...1.1.8.7.5.3.1...3.3.a.8.7.5.3...8.7.5.3.1.3.1...' }
  },
  {
    id: 'jungle', name: 'Jungle Tambour', note: 'Longue et tout en courbes', theme: 'jungle',
    pts: [[0,-96,3],[48,-100,3],[92,-120,4],[138,-104,5],[146,-56,6],[108,-28,6],[62,-44,7],[22,-30,8],[30,12,9],[74,24,8],[124,20,6],[150,60,4],[128,106,3],[82,108,3],[48,74,4],[6,62,6],[-30,92,8],[-66,130,9],[-116,124,8],[-138,80,6],[-108,46,5],[-60,34,5],[-38,-6,5],[-72,-36,4],[-122,-30,3],[-150,-70,3],[-118,-110,3],[-68,-108,3],[-32,-96,3]],
    ways: [{ cut: true, a: 627, n: 92, side: -1, bend: 0.65, pull: 1.2 }, { a: 419, n: 130, d: -28 }],
    boxes: [.11, .35, .62, .81], coins: [.05, .23, .44, .67, .93], pads: [[.30, -3], [.70, 3], [.96, 0]],
    ramps: [[.54, 0]], gens: [[.18, 7, .8], [.43, 7, .7], [.675, 7, .8], [.88, 7, .9]], ads: [[.08, -1], [.33, 1], [.50, -1], [.80, 1]], arches: [.17, .66], grip: 8,
    sky: ['#82cfd6', '#9ad9cf', '#fdeeb8'], fog: '#fdeebf', fogD: [110, 440], sun: ['#fff3c8', 2.5, [50, 90, -40]], hemi: ['#e6fff0', '#8fae5a', 1.6],
    road: '#bd7748', line: '#fff0c4', side: '#2f7a2c', wall: ['#2f8f4a', '#ffd23f'],
    music: { bpm: 132, root: 60, chords: [[0,4,7],[0,4,7],[5,9,12],[7,11,14]], mel: '0.4.7.4.9.7.4...0.4.7.4.c.9.7...5.9.c.9.e.c.9...7.b.e.b.7.4.2...' }
  },
  {
    id: 'bonbon', name: 'Planète Bonbon', note: 'Bosses et grands sauts', theme: 'candy',
    pts: [[0,-130,2],[56,-128,2],[104,-108,3],[112,-62,5],[72,-36,8],[66,4,10],[108,24,9],[148,52,7],[140,104,5],[92,124,4],[54,92,5],[16,66,7],[-26,84,9],[-44,128,8],[-92,138,6],[-134,108,4],[-132,58,3],[-88,36,3],[-46,14,4],[-44,-30,5],[-88,-50,5],[-134,-66,4],[-136,-112,3],[-90,-134,2],[-44,-132,2]],
    ways: [{ cut: true, a: 97, n: 116, side: -1, bend: 0.65, pull: 1.2 }, { a: 314, n: 150, d: -28 }],
    boxes: [.10, .32, .57, .84], coins: [.05, .22, .45, .61, .92], pads: [[.28, 3], [.79, -3], [.96, 0]],
    ramps: [[.39, 0], [.68, 0]], gens: [[.155, 7, .8], [.51, 7, .9], [.625, 7, .8], [.89, 7, .9]], ads: [[.08, 1], [.31, -1], [.54, 1], [.83, -1]], arches: [.16, .61, .88], grip: 8,
    sky: ['#1f4a72', '#6a4bb0', '#f29ac6'], fog: '#e698c2', fogD: [120, 480], sun: ['#fff0fa', 2.1, [40, 90, 50]], hemi: ['#f4e4ff', '#e79ac0', 1.8],
    road: '#7d4a30', line: '#fff6e2', side: '#f4b8c6', wall: ['#ff5fa0', '#ffffff'],
    music: { bpm: 142, root: 65, chords: [[0,4,7],[9,12,16],[5,9,12],[7,11,14]], mel: '7.c.b.c.7.4.0...9.c.b.c.9.4.0...5.9.c.9.a.9.5...7.b.e.b.d.b.7...' }
  },
  {
    id: 'manoir', name: 'Manoir Potiron', note: 'Fantômes et grand vol plané', theme: 'haunt',
    pts: [[0,-118,2],[56,-118,2],[112,-108,3],[138,-66,5],[112,-26,8],[62,-34,11],[16,-44,14],[-14,-14,16],[10,22,17],[60,20,17],[112,24,16],[142,62,15],[120,106,15],[70,118,15],[22,114,14],[-30,110,8],[-80,106,4],[-128,90,4],[-140,44,4],[-102,16,4],[-68,-12,4],[-86,-48,3],[-128,-66,3],[-136,-106,2],[-92,-124,2],[-44,-118,2]],
    ways: [{ cut: true, a: 307, n: 110, side: 1, bend: .65, pull: 1.2 }, { a: 544, n: 130, d: 30 }],
    boxes: [.09, .33, .52, .80], coins: [.05, .21, .40, .73, .93], pads: [[.24, 3], [.47, -3], [.965, 0]],
    ramps: [[.535, 0, 1]], gens: [[.15, 7, .8], [.37, 8, 1], [.44, 7, .9], [.76, 7, .85], [.87, 8, .7]], ads: [[.08, -1], [.30, 1], [.50, -1], [.83, 1]], arches: [.19, .355, .645], grip: 9,
    sky: ['#101a3c', '#23466b', '#4d91a1'], fog: '#4d91a1', fogD: [80, 400], sun: ['#e4ecff', 2.3, [-50, 90, -40]], hemi: ['#c4d4ff', '#7a64a0', 2.4],
    road: '#6d7488', line: '#d9f5c0', side: '#57456e', wall: ['#ff8a1f', '#3a2850'],
    music: { bpm: 134, root: 57, chords: [[0,3,7],[0,3,6],[5,8,12],[7,11,14]], mel: '0...3.7.6...3...0...3.6.c...b...5...8.c.b...8...7.b.e.b.7.6.3.1.' }
  },
  {
    id: 'desert', name: 'Désert Cactus', note: 'Tornades et deltaplanes', theme: 'desert',
    pts: [[0,-130,3],[60,-130,3],[118,-122,4],[152,-82,6],[140,-34,8],[92,-20,9],[40,-34,10],[-10,-40,11],[-48,-12,12],[-30,30,13],[20,38,14],[74,34,15],[124,48,15],[148,92,15],[116,134,15],[60,142,15],[4,140,9],[-50,134,4],[-104,124,4],[-144,88,5],[-140,36,8],[-112,-8,9],[-118,-58,5],[-138,-100,4],[-98,-130,3],[-46,-132,3]],
    ways: [{ cut: true, a: 47, n: 122, side: 1, bend: .65, pull: 1.2 }, { a: 559, n: 90, d: 28 }],
    boxes: [.10, .33, .49, .90], coins: [.05, .20, .38, .66, .94], pads: [[.16, 3], [.42, -3], [.70, 0], [.965, 0]],
    ramps: [[.29, 0], [.535, 0, 1], [.80, 0, 1]], gens: [[.13, 10, .9], [.25, 10, 1.1], [.39, 10, 1], [.76, 10, .9], [.195, 6, .6, 1], [.45, 6, .7, 1], [.675, 6, .6, 1]], ads: [[.08, 1], [.31, -1], [.50, 1], [.70, -1]], arches: [.22, .45, .76], grip: 8,
    sky: ['#2f9fb8', '#8fd6cf', '#fec881'], fog: '#fec881', fogD: [140, 540], sun: ['#ffe9bf', 2.7, [60, 80, -40]], hemi: ['#fff0d6', '#d88a52', 1.5],
    road: '#b98352', line: '#fff3d0', side: '#e8a45c', wall: ['#1fa39a', '#fff0d0'],
    music: { bpm: 152, root: 57, chords: [[0,3,7],[8,12,15],[10,14,17],[7,11,14]], mel: '0.7.7.a.7.5.3.0.8.c.c.f.c.a.8...a.e.e.a.9.a.e...7.b.e.b.8.7.5.2.' }
  },
  {
    id: 'ocean', name: 'Océan Perle', note: 'On flotte sous la mer', theme: 'ocean',
    pts: [[0,-108,3],[54,-110,3],[104,-126,4],[148,-100,6],[150,-48,9],[112,-16,11],[64,-26,12],[18,-50,12],[-26,-34,11],[-30,10,10],[14,30,9],[62,24,8],[112,38,7],[146,78,6],[126,124,6],[74,128,8],[34,94,10],[-10,84,12],[-50,110,13],[-96,132,11],[-142,104,8],[-138,52,7],[-96,30,7],[-84,-10,6],[-116,-44,5],[-140,-84,4],[-104,-118,3],[-52,-110,3]],
    ways: [{ cut: true, a: 757, n: 104, side: 1, bend: .65, pull: 1.2 }, { a: 499, n: 150, d: -28 }],
    boxes: [.10, .32, .56, .83], coins: [.05, .22, .43, .68, .92], pads: [[.27, 3], [.63, -3], [.965, 0]],
    ramps: [[.17, 0], [.45, 0], [.74, 0]], gens: [[.14, 5, .6], [.30, 6, .5], [.40, 5, .7], [.60, 6, .6], [.87, 5, .7]], ads: [[.08, 1], [.29, -1], [.54, 1], [.81, -1]], arches: [[.20, 9], [.50, 8], [.78, 9]], grip: 7.5, grav: .55,
    sky: ['#0b3f86', '#1c8fc4', '#61d0cb'], fog: '#61d0cb', fogD: [70, 380], sun: ['#dffcff', 2, [30, 100, 30]], hemi: ['#b8f4ff', '#3f8fb0', 1.9],
    road: '#3fa9c4', line: '#ffffff', side: '#8fd0d0', wall: ['#ff7f9f', '#fff4ea'],
    music: { bpm: 120, root: 62, chords: [[0,4,7],[9,12,16],[5,9,12],[7,11,14]], mel: '7...4...c...b...9...c...7...4...5...9...c...e...b...9...7.b.e...' }
  },
  {
    id: 'nuages', name: 'Cité des Nuages', note: 'Deltaplane au-dessus du vide', theme: 'sky', dirt: '#e8b86a',
    pts: [[0,-134,6],[58,-134,6],[112,-120,7],[146,-78,10],[124,-34,13],[76,-30,15],[44,-66,16],[0,-78,17],[-28,-40,18],[0,0,18],[48,14,16],[96,16,13],[140,42,10],[138,92,8],[92,116,7],[44,96,8],[14,58,10],[-32,50,11],[-50,92,11],[-88,128,10],[-136,108,9],[-142,58,8],[-104,26,8],[-84,-14,8],[-112,-54,7],[-148,-90,6],[-116,-130,6],[-58,-134,6]],
    ways: [{ cut: true, a: 467, n: 146, side: -1, bend: .35, pull: 1.2 }, { a: 649, n: 130, d: -28 }],
    boxes: [.13, .34, .56, .89], coins: [.05, .24, .44, .62, .95], pads: [[.335, 3], [.60, -3], [.97, 0]],
    ramps: [[.21, 0], [.375, 0, 1]], gens: [[.155, 6, .7], [.90, 7, .8]], ads: [[.09, 1], [.30, -1], [.48, 1], [.93, -1]], arches: [[.105, 3], [.945, 3]], grip: 9,
    sky: ['#5cb0ea', '#eab4d4', '#ffe0b0'], fog: '#ecb9c6', fogD: [150, 560], sun: ['#fff0d8', 2.4, [50, 90, 60]], hemi: ['#ffeaf4', '#b8c890', 1.7],
    road: '#efeae2', line: '#6ab4ec', side: '#86c25a', wall: ['#e0a83c', '#ffffff'],
    music: { bpm: 134, root: 64, chords: [[0,4,7],[7,11,14],[9,12,16],[5,9,12]], mel: '4.7.c...b.c.7...b.7.e...b.7.2...c.9.c...e.c.9...5.9.c.b.9.7.5...' }
  }
];

/* Échantillonne le tracé en points équidistants avec tangente, normale droite et courbure (positive = vers la droite). */
function buildPath(def) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  let curve = new THREE.CatmullRomCurve3(def.pts.map(p => V(p[0] * SCALE, p[2], p[1] * SCALE)), true, 'centripetal');
  // On adoucit le tracé pour qu'aucun virage ne soit plus serré que ce qu'un kart peut prendre.
  curve.arcLengthDivisions = 2000;
  let q = curve.getSpacedPoints(400).slice(0, 400);
  for (let n = 0; n < 60; n++) q = q.map((v, i) => { const a = q[(i + 399) % 400], b = q[(i + 1) % 400]; return V((a.x + b.x + 2 * v.x) / 4, (a.y + b.y + 2 * v.y) / 4, (a.z + b.z + 2 * v.z) / 4); });
  curve = new THREE.CatmullRomCurve3(q, true);
  curve.arcLengthDivisions = 4000;
  const N = Math.round(curve.getLength() / STEP), P = [];
  const pts = curve.getSpacedPoints(N);
  for (let i = 0; i < N; i++) P.push({ x: pts[i].x, y: pts[i].y, z: pts[i].z });
  for (let i = 0; i < N; i++) {
    const a = P[(i + N - 1) % N], b = P[(i + 1) % N], p = P[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; p.rx = -p.tz; p.rz = p.tx; p.h = Math.atan2(p.tx, p.tz);
  }
  for (let i = 0; i < N; i++) {
    const d = P[(i + 2) % N].h - P[(i + N - 2) % N].h;
    P[i].k = -Math.atan2(Math.sin(d), Math.cos(d)) / (4 * STEP);
  }
  return { P, N, at: u => P[((Math.round(u) % N) + N) % N] };
}

/* Chemins en plus : mêmes échantillons que la piste, et pour chacun « at », l'endroit de la piste auquel il correspond (tours, classement). */
function buildWays(def, { P, N, at }) {
  const sm = t => t * t * (3 - 2 * t);
  return (def.ways || []).map(w => {
    const A = at(w.a), B = at(w.a + w.n), raw = [];
    if (w.cut) {
      const m = Math.hypot(A.x - B.x, A.z - B.z) * w.pull, dir = (p, r) => [(p.tx * Math.cos(r) + p.rx * Math.sin(r)) * m, (p.tz * Math.cos(r) + p.rz * Math.sin(r)) * m], [ax, az] = dir(A, w.side * w.bend), [bx, bz] = dir(B, -w.side * w.bend);
      for (let i = 0; i <= 80; i++) { const u = i / 80, c = u * u * u, q = u * u, a = 2 * c - 3 * q + 1, b = c - 2 * q + u, d = 3 * q - 2 * c, e = c - q; raw.push([a * A.x + b * ax + d * B.x + e * bx, a * A.z + b * az + d * B.z + e * bz]); }
    } else for (let i = 0; i <= w.n; i++) { const p = at(w.a + i), l = w.d * sm(Math.min(1, i / 42)) * sm(Math.min(1, (w.n - i) / 42)); raw.push([p.x + p.rx * l, p.z + p.rz * l]); }
    const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const len = L[L.length - 1], n = Math.round(len / STEP), Q = []; let j = 1;
    for (let i = 0; i <= n; i++) { const l = i / n * len; while (j < raw.length - 1 && L[j] < l) j++; const t = (l - L[j - 1]) / (L[j] - L[j - 1]); Q.push({ x: raw[j - 1][0] + (raw[j][0] - raw[j - 1][0]) * t, z: raw[j - 1][1] + (raw[j][1] - raw[j - 1][1]) * t }); }
    Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); q.tx = (b.x - a.x) / l; q.tz = (b.z - a.z) / l; q.rx = -q.tz; q.rz = q.tx; q.h = Math.atan2(q.tx, q.tz); });
    Q.forEach((q, i) => { const a = Q[Math.max(0, i - 2)], b = Q[Math.min(n, i + 2)], d = b.h - a.h; q.k = -Math.atan2(Math.sin(d), Math.cos(d)) / (4 * STEP); });
    // Près de la piste : même hauteur et même avancée qu'elle. Entre les deux : une pente douce.
    const on = q => { let b = 1e9, k = 0; for (let i = w.a - 20; i <= w.a + w.n + 20; i++) { const p = at(i), e = (p.x - q.x) ** 2 + (p.z - q.z) ** 2; if (e < b) { b = e; k = i; } } const p = at(k), f = ((q.x - p.x) * p.tx + (q.z - p.z) * p.tz) / STEP, u = k + Math.max(-.5, Math.min(.5, f)), i = Math.floor(u), t = u - i; return { u, lat: (q.x - p.x) * p.rx + (q.z - p.z) * p.rz, y: at(i).y * (1 - t) + at(i + 1).y * t }; };
    const O = Q.map(on), out = O.map(o => Math.abs(o.lat) > WALL + 2), s = out.indexOf(true), e = out.lastIndexOf(true), H = e - s, ds = (O[s].y - O[s - 3].y) / 3, de = (O[e + 3].y - O[e].y) / 3;
    Q.forEach((q, i) => {
      if (i <= s || i >= e) { q.at = O[i].u; q.y = O[i].y; return; }
      const t = (i - s) / H, c = t * t * t, k = t * t; q.at = O[s].u + (O[e].u - O[s].u) * t; q.y = (2 * c - 3 * k + 1) * O[s].y + (c - 2 * k + t) * ds * H + (3 * k - 2 * c) * O[e].y + (c - k) * de * H;
    });
    for (let i = 1; i <= n; i++) Q[i].at = Math.max(Q[i].at, Q[i - 1].at + .01);
    return { ...w, Q, n, u0: w.a, u1: w.a + w.n, s, e, road: w.cut ? 4.8 : 6.8, wall: w.cut ? 7 : 9.6, ramp: w.cut ? { i: Math.round(s + H * .45), len: 5, h: 2.1 } : null };
  });
}
/* Endroit d'un chemin le plus proche de (x, z), cherché entre les échantillons i0 et i1. */
function onWay(w, x, z, i0 = 0, i1 = w.n) {
  let b = 1e9, i = 0; for (let j = Math.max(0, i0); j <= Math.min(w.n, i1); j++) { const q = w.Q[j], e = (q.x - x) ** 2 + (q.z - z) ** 2; if (e < b) { b = e; i = j; } }
  const q = w.Q[i], dx = x - q.x, dz = z - q.z, f = (dx * q.tx + dz * q.tz) / STEP; return { w, i, q, u: i + f, lat: dx * q.rx + dz * q.rz, end: Math.abs(f) > 1.5 };
}
