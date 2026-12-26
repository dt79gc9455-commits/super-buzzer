/* Circuits : tracé (points [x, z, hauteur]), décor, bonus. Tout ce qui se règle sans toucher au moteur. */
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
    ramps: [[.785, 0]], ads: [[.09, -1], [.28, 1], [.56, -1], [.84, 1]], grip: 9,
    sky: ['#1583d8', '#6fd0f2', '#ffe9b8'], fog: '#fbe1b2', fogD: [140, 520], sun: ['#fff2cf', 2.6, [60, 90, 30]], hemi: ['#d9f4ff', '#e8c88c', 1.5],
    road: '#6b6470', line: '#fff4d6', side: '#f3d592', wall: ['#ff4b3e', '#fff7e6'],
    music: { bpm: 138, root: 60, chords: [[0,4,7],[5,9,12],[7,11,14],[0,4,7]], mel: '4.7.9.7.4.2.0.2.5.9.c.9.7...b.7.e.b.7.4.7...4...' }
  },
  {
    id: 'glacier', name: 'Glacier Menthe', note: 'Ça glisse et ça saute', theme: 'snow',
    pts: [[0,-100,4],[50,-104,4],[102,-108,6],[146,-80,9],[140,-32,13],[96,-20,16],[50,-34,17],[10,-10,16],[24,34,13],[74,42,11],[118,54,10],[130,100,8],[92,130,6],[40,118,6],[-8,98,8],[-52,118,11],[-102,110,13],[-126,66,12],[-96,28,10],[-68,-8,8],[-98,-42,6],[-96,-86,4],[-50,-102,4]],
    ways: [{ cut: true, a: 187, n: 92, side: -1, bend: 0.65, pull: 1.2 }, { a: 364, n: 130, d: -28 }],
    boxes: [.10, .36, .60, .84], coins: [.05, .20, .50, .70, .92], pads: [[.24, 3], [.785, -3], [.96, 0]],
    ramps: [[.385, 0], [.56, 0]], ads: [[.08, 1], [.30, -1], [.43, 1], [.62, -1], [.83, 1]], arches: [[.15, 9], [.68, 7]], grip: 5.2,
    sky: ['#3a7fc4', '#a8dcf0', '#f6f3ff'], fog: '#f1fbfd', fogD: [110, 430], sun: ['#fff6ea', 2.2, [-50, 80, 40]], hemi: ['#eaf6ff', '#a9c6e6', 1.7],
    road: '#8fb4d2', line: '#ffffff', side: '#f3f8ff', wall: ['#12a594', '#ffffff'],
    music: { bpm: 126, root: 57, chords: [[0,3,7],[8,12,15],[3,7,10],[10,14,17]], mel: '7...c.a.7.3.5.7.8...c...f.c.a.8.7.a.3...7...a.e.a.7.5.2.' }
  },
  {
    id: 'foraine', name: 'Nuit Foraine', note: 'Virages serrés sous les néons', theme: 'night',
    pts: [[0,-90,1],[46,-92,1],[92,-84,1],[112,-44,2],[78,-14,4],[34,-22,5],[2,6,5],[26,44,4],[74,40,3],[122,34,2],[142,76,2],[108,112,3],[58,104,5],[12,108,6],[-24,140,5],[-74,136,3],[-88,92,2],[-54,58,2],[-46,20,3],[-84,-6,3],[-128,-26,2],[-122,-74,1],[-78,-92,1],[-38,-90,1]],
    ways: [{ cut: true, a: 577, n: 98, side: 1, bend: 0.65, pull: 0.8 }, { a: 314, n: 130, d: -28 }],
    boxes: [.12, .33, .58, .80], coins: [.05, .26, .46, .66, .93], pads: [[.20, 3], [.32, -3], [.80, 0]],
    ramps: [[.49, 0]], ads: [[.07, -1], [.36, 1], [.57, -1], [.84, 1]], arches: [[.14, 7], [.62, 7]], grip: 9,
    sky: ['#0d0a35', '#3d1a6e', '#d43f7c'], fog: '#d977a1', fogD: [90, 420], sun: ['#b9a8ff', 1.3, [30, 90, -50]], hemi: ['#a596ff', '#7a3c80', 1.9],
    road: '#41386b', line: '#ffd84a', side: '#6a3f86', wall: ['#22e0d0', '#ff3f8e'],
    music: { bpm: 146, root: 62, chords: [[0,3,7],[5,8,12],[10,14,17],[7,11,14]], mel: '0.3.7.3.c.7.3.7.5.8.c.8.f.c.8.5.a.e.a.5.a.7.5.2.7.b.e.b.7.b.e...' }
  },
  {
    id: 'volcan', name: 'Volcan Grenadine', note: 'Montée raide, grand plongeon', theme: 'volcano',
    pts: [[0,-120,3],[60,-122,3],[116,-104,5],[140,-58,8],[110,-20,11],[60,-30,14],[14,-44,17],[-20,-10,19],[10,28,18],[66,30,14],[118,44,10],[140,92,7],[100,132,5],[44,118,4],[-6,92,4],[-50,120,5],[-104,130,6],[-142,92,6],[-126,44,5],[-84,20,5],[-74,-24,5],[-116,-52,4],[-128,-98,3],[-84,-124,3],[-40,-120,3]],
    ways: [{ cut: true, a: 67, n: 104, side: 1, bend: 0.65, pull: 1.2 }, { a: 399, n: 130, d: -28 }],
    boxes: [.12, .30, .60, .84], coins: [.05, .22, .47, .70, .92], pads: [[.20, 3], [.53, -3], [.96, 0]],
    ramps: [[.35, 0]], ads: [[.08, 1], [.30, -1], [.57, 1], [.82, -1]], arches: [.25, .66], grip: 9,
    sky: ['#5a2a50', '#b8323a', '#f08a3c'], fog: '#ea7a45', fogD: [120, 500], sun: ['#ffd0a0', 2.3, [-60, 80, 40]], hemi: ['#ffc9b0', '#a8483a', 1.9],
    road: '#54505a', line: '#ffd84a', side: '#5a3a30', wall: ['#ff6a1f', '#3a2430'],
    music: { bpm: 150, root: 57, chords: [[0,3,7],[1,5,8],[3,7,10],[1,5,8]], mel: '0.0.7.5.3.1.0...1.1.8.7.5.3.1...3.3.a.8.7.5.3...8.7.5.3.1.3.1...' }
  },
  {
    id: 'jungle', name: 'Jungle Tambour', note: 'Longue et tout en courbes', theme: 'jungle',
    pts: [[0,-96,3],[48,-100,3],[92,-120,4],[138,-104,5],[146,-56,6],[108,-28,6],[62,-44,7],[22,-30,8],[30,12,9],[74,24,8],[124,20,6],[150,60,4],[128,106,3],[82,108,3],[48,74,4],[6,62,6],[-30,92,8],[-66,130,9],[-116,124,8],[-138,80,6],[-108,46,5],[-60,34,5],[-38,-6,5],[-72,-36,4],[-122,-30,3],[-150,-70,3],[-118,-110,3],[-68,-108,3],[-32,-96,3]],
    ways: [{ cut: true, a: 627, n: 92, side: -1, bend: 0.65, pull: 1.2 }, { a: 419, n: 130, d: -28 }],
    boxes: [.11, .35, .62, .81], coins: [.05, .23, .44, .67, .93], pads: [[.30, -3], [.70, 3], [.96, 0]],
    ramps: [[.54, 0]], ads: [[.08, -1], [.33, 1], [.50, -1], [.80, 1]], arches: [.17, .66], grip: 8,
    sky: ['#82cfd6', '#9ad9cf', '#fdeeb8'], fog: '#fdeebf', fogD: [110, 440], sun: ['#fff3c8', 2.5, [50, 90, -40]], hemi: ['#e6fff0', '#8fae5a', 1.6],
    road: '#bd7748', line: '#fff0c4', side: '#2f7a2c', wall: ['#2f8f4a', '#ffd23f'],
    music: { bpm: 132, root: 60, chords: [[0,4,7],[0,4,7],[5,9,12],[7,11,14]], mel: '0.4.7.4.9.7.4...0.4.7.4.c.9.7...5.9.c.9.e.c.9...7.b.e.b.7.4.2...' }
  },
  {
    id: 'bonbon', name: 'Planète Bonbon', note: 'Bosses et grands sauts', theme: 'candy',
    pts: [[0,-130,2],[56,-128,2],[104,-108,3],[112,-62,5],[72,-36,8],[66,4,10],[108,24,9],[148,52,7],[140,104,5],[92,124,4],[54,92,5],[16,66,7],[-26,84,9],[-44,128,8],[-92,138,6],[-134,108,4],[-132,58,3],[-88,36,3],[-46,14,4],[-44,-30,5],[-88,-50,5],[-134,-66,4],[-136,-112,3],[-90,-134,2],[-44,-132,2]],
    ways: [{ cut: true, a: 97, n: 116, side: -1, bend: 0.65, pull: 1.2 }, { a: 314, n: 150, d: -28 }],
    boxes: [.10, .32, .57, .84], coins: [.05, .22, .45, .61, .92], pads: [[.28, 3], [.79, -3], [.96, 0]],
    ramps: [[.39, 0], [.68, 0]], ads: [[.08, 1], [.31, -1], [.54, 1], [.83, -1]], arches: [.16, .48, .88], grip: 8,
    sky: ['#1f4a72', '#6a4bb0', '#f29ac6'], fog: '#e698c2', fogD: [120, 480], sun: ['#fff0fa', 2.1, [40, 90, 50]], hemi: ['#f4e4ff', '#e79ac0', 1.8],
    road: '#7d4a30', line: '#fff6e2', side: '#f4b8c6', wall: ['#ff5fa0', '#ffffff'],
    music: { bpm: 142, root: 65, chords: [[0,4,7],[9,12,16],[5,9,12],[7,11,14]], mel: '7.c.b.c.7.4.0...9.c.b.c.9.4.0...5.9.c.9.a.9.5...7.b.e.b.d.b.7...' }
  },
  {
    id: 'recif', name: 'Récif Bulle', note: 'Tunnel de verre sous la mer', theme: 'reef', tile: 22, dirt: '#d9b06a', tyres: ['#ff7a6a', '#ffd23f', '#5fd8f0'],
    pts: [[0,-118,2],[52,-120,2],[104,-112,3],[142,-78,4],[140,-30,5],[100,-4,5],[52,-12,5],[10,-36,6],[-36,-44,7],[-66,-14,7],[-44,22,6],[2,28,5],[52,34,4],[98,50,3],[120,92,3],[88,130,3],[36,136,3],[-6,104,4],[-50,84,5],[-92,108,5],[-136,92,4],[-146,44,4],[-116,8,4],[-112,-36,3],[-138,-78,2],[-104,-116,2],[-50,-118,2]],
    ways: [{ cut: true, a: 392, n: 110, side: 1, bend: .65, pull: 1.2 }, { a: 649, n: 130, d: -28 }],
    boxes: [.12, .33, .60, .93], coins: [.05, .22, .36, .52, .70], pads: [[.24, 3], [.61, -3], [.965, 0]],
    ramps: [[.262, 0]], ads: [[.09, -1], [.31, 1], [.63, -1], [.94, 1]], arches: [[.385, 14]], grip: 7.6,
    sky: ['#0b4a94', '#1e86c8', '#46d8da'], fog: '#43cfd6', fogD: [70, 360], sun: ['#d8fbff', 2, [30, 100, 20]], hemi: ['#c4f4ff', '#3f8fa8', 1.8],
    road: '#e8cf9a', line: '#ffffff', side: '#3fbfc8', wall: ['#ff6f61', '#fff3d8'],
    music: { bpm: 124, root: 62, chords: [[0,4,7],[9,12,16],[5,9,12],[7,11,14]], mel: '7...4.7.b...9.7.9...c...b.9.4...5.9.c...e.c.9...7...b...9.7.2...' }
  },
  {
    id: 'desert', name: 'Désert Caramel', note: 'Dunes, temple et long raccourci', theme: 'desert', tile: 24, dirt: '#c98a4a', tyres: ['#8a5ac0', '#fff0d2'],
    pts: [[0,-128,3],[54,-128,3],[96,-104,4],[92,-58,6],[48,-42,8],[34,-2,10],[72,24,11],[118,6,11],[150,38,9],[142,88,7],[98,110,5],[50,88,5],[8,64,6],[-34,86,7],[-42,128,8],[-90,146,7],[-136,122,6],[-140,72,5],[-100,48,5],[-60,22,6],[-64,-24,7],[-108,-42,6],[-146,-72,4],[-128,-118,3],[-80,-128,3],[-40,-128,3]],
    ways: [{ cut: true, a: 512, n: 188, side: -1, bend: .65, pull: 1.2 }, { a: 259, n: 150, d: 28 }],
    boxes: [.10, .28, .55, .90], coins: [.05, .20, .42, .71, .94], pads: [[.43, -3], [.815, 3], [.965, 0]],
    ramps: [[.695, 0]], ads: [[.08, 1], [.24, -1], [.56, 1], [.92, -1]], arches: [.15, .27, .60, .75], grip: 7.8,
    sky: ['#4a4490', '#d8705a', '#ffd070'], fog: '#f3b56a', fogD: [140, 540], sun: ['#ffe0a8', 2.6, [-70, 70, 50]], hemi: ['#ffe6d0', '#c87a48', 1.7],
    road: '#d9a85c', line: '#fff6e2', side: '#e8a55c', wall: ['#7d4fb0', '#fff0d2'],
    music: { bpm: 136, root: 57, chords: [[0,4,7],[1,5,8],[0,4,7],[1,5,8]], mel: '0.1.4.5.7...8.7.5.4.1.4.5...1...7.8.b.8.7...5.4.5.7.5.4.1...0...' }
  },
  {
    id: 'manoir', name: 'Manoir Citrouille', note: 'Virages serrés au clair de lune', theme: 'manor', tile: 20, dirt: '#6e4a34', tyres: ['#e8792a', '#33303a'],
    pts: [[0,-96,2],[44,-98,2],[88,-112,2],[130,-92,3],[130,-46,4],[88,-30,5],[46,-40,5],[10,-20,6],[16,24,7],[60,38,6],[102,20,5],[140,44,4],[138,92,3],[96,110,3],[52,92,3],[14,112,3],[-26,136,4],[-72,124,5],[-84,80,5],[-50,50,6],[-44,6,6],[-84,-12,5],[-122,14,4],[-150,-20,3],[-140,-70,2],[-96,-92,2],[-44,-96,2]],
    ways: [{ cut: true, a: 542, n: 92, side: -1, bend: .65, pull: 1.2 }, { a: 379, n: 110, d: -28 }],
    boxes: [.12, .33, .55, .84], coins: [.05, .24, .42, .64, .92], pads: [[.195, 3], [.63, -3], [.965, 0]],
    ramps: [[.202, 0]], ads: [[.08, -1], [.35, 1], [.62, -1], [.86, 1]], arches: [.15, .42, .82, .92], grip: 8.6,
    sky: ['#0d1030', '#4a3a78', '#f0a860'], fog: '#94667a', fogD: [90, 430], sun: ['#cfd4ff', 1.9, [-60, 90, 70]], hemi: ['#c4b8f4', '#a06a48', 2.4],
    road: '#8a86a4', line: '#ffe9a8', side: '#a8622c', wall: ['#f0761c', '#8fc83a'],
    music: { bpm: 140, root: 57, chords: [[0,3,7],[8,12,15],[5,8,12],[7,11,14]], mel: '0...3.2.0.7...8.7.6.7...3...8.7.5.3.2...5...b.a.b.e.b...7...2...' }
  },
  {
    id: 'nuages', name: 'Cité des Nuages', note: 'Longue route au-dessus du vide', theme: 'sky', tile: 22, dirt: '#e8b86a', tyres: ['#ff9ab8', '#fff', '#8fc8f0'],
    pts: [[0,-134,6],[58,-134,6],[112,-120,7],[146,-78,10],[124,-34,13],[76,-30,15],[44,-66,16],[0,-78,17],[-28,-40,18],[0,0,18],[48,14,16],[96,16,13],[140,42,10],[138,92,8],[92,116,7],[44,96,8],[14,58,10],[-32,50,11],[-50,92,11],[-88,128,10],[-136,108,9],[-142,58,8],[-104,26,8],[-84,-14,8],[-112,-54,7],[-148,-90,6],[-116,-130,6],[-58,-134,6]],
    ways: [{ cut: true, a: 467, n: 146, side: -1, bend: .35, pull: 1.2 }, { a: 649, n: 130, d: -28 }],
    boxes: [.13, .34, .56, .89], coins: [.05, .24, .44, .62, .95], pads: [[.35, 3], [.60, -3], [.97, 0]],
    ramps: [[.21, 0], [.385, 0]], ads: [[.09, 1], [.30, -1], [.48, 1], [.93, -1]], arches: [[.105, 3], [.41, 4], [.90, 3]], grip: 9,
    sky: ['#5cb0ea', '#eab4d4', '#ffe0b0'], fog: '#ecb9c6', fogD: [150, 560], sun: ['#fff0d8', 2.4, [50, 90, 60]], hemi: ['#ffeaf4', '#b8c890', 1.7],
    road: '#efeae2', line: '#6ab4ec', side: '#86c25a', wall: ['#e0a83c', '#ffffff'],
    music: { bpm: 134, root: 64, chords: [[0,4,7],[7,11,14],[9,12,16],[5,9,12]], mel: '4.7.c...b.c.7...b.7.e...b.7.2...c.9.c...e.c.9...5.9.c.b.9.7.5...' }
  }
];

/* Coupes du Grand Prix : les circuits courus à la suite. */
const CUPS = [['Coupe Mangue', [0, 1, 2]], ['Coupe Bonbon', [3, 4, 5]], ['Coupe Nuages', [6, 7, 8, 9]]];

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
