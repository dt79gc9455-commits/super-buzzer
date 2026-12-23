/* Circuits : tracé (points [x, z, hauteur]), décor, bonus. Tout ce qui se règle sans toucher au moteur. */
'use strict';
const ROAD = 8.5;   // demi-largeur de la route
const WALL = 14.5;  // distance du centre aux barrières
const SCALE = 1.35; // agrandissement général des tracés
const STEP = 2;     // un échantillon du tracé tous les 2 m

const TRACKS = [
  {
    id: 'plage', name: 'Plage Mangue', note: 'Large et rapide', theme: 'beach',
    pts: [[0,-112,2],[55,-112,2],[108,-96,2],[136,-52,3],[122,-6,5],[92,28,7],[98,70,6],[134,104,4],[118,150,3],[62,158,2.5],[22,124,3],[-22,96,4],[-74,112,5],[-124,92,4],[-140,40,3],[-112,-4,3],[-86,-40,3],[-100,-84,2],[-58,-112,2]],
    boxes: [.13, .37, .62, .86], coins: [.06, .22, .45, .55, .74], pads: [[.235, -3], [.50, 4], [.95, 0]],
    ramps: [[.785, 0]], ads: [[.09, -1], [.28, 1], [.56, -1], [.84, 1]], grip: 9,
    sky: ['#1583d8', '#6fd0f2', '#ffe9b8'], fog: '#fbe1b2', fogD: [140, 520], sun: ['#fff2cf', 2.6, [60, 90, 30]], hemi: ['#d9f4ff', '#e8c88c', 1.5],
    road: '#6b6470', line: '#fff4d6', side: '#f3d592', wall: ['#ff4b3e', '#fff7e6'],
    music: { bpm: 138, root: 60, chords: [[0,4,7],[5,9,12],[7,11,14],[0,4,7]], mel: '4.7.9.7.4.2.0.2.5.9.c.9.7...b.7.e.b.7.4.7...4...' }
  },
  {
    id: 'glacier', name: 'Glacier Menthe', note: 'Ça glisse et ça saute', theme: 'snow',
    pts: [[0,-100,4],[50,-104,4],[102,-108,6],[146,-80,9],[140,-32,13],[96,-20,16],[50,-34,17],[10,-10,16],[24,34,13],[74,42,11],[118,54,10],[130,100,8],[92,130,6],[40,118,6],[-8,98,8],[-52,118,11],[-102,110,13],[-126,66,12],[-96,28,10],[-68,-8,8],[-98,-42,6],[-96,-86,4],[-50,-102,4]],
    boxes: [.10, .36, .60, .84], coins: [.05, .20, .50, .70, .92], pads: [[.24, 3], [.785, -3], [.96, 0]],
    ramps: [[.385, 0], [.56, 0]], ads: [[.08, 1], [.27, -1], [.43, 1], [.62, -1], [.83, 1]], grip: 5.2,
    sky: ['#3a7fc4', '#a8dcf0', '#f6f3ff'], fog: '#f1fbfd', fogD: [110, 430], sun: ['#fff6ea', 2.2, [-50, 80, 40]], hemi: ['#eaf6ff', '#a9c6e6', 1.7],
    road: '#8fb4d2', line: '#ffffff', side: '#f3f8ff', wall: ['#12a594', '#ffffff'],
    music: { bpm: 126, root: 57, chords: [[0,3,7],[8,12,15],[3,7,10],[10,14,17]], mel: '7...c.a.7.3.5.7.8...c...f.c.a.8.7.a.3...7...a.e.a.7.5.2.' }
  },
  {
    id: 'foraine', name: 'Nuit Foraine', note: 'Virages serrés sous les néons', theme: 'night',
    pts: [[0,-90,1],[46,-92,1],[92,-84,1],[112,-44,2],[78,-14,4],[34,-22,5],[2,6,5],[26,44,4],[74,40,3],[122,34,2],[142,76,2],[108,112,3],[58,104,5],[12,108,6],[-24,140,5],[-74,136,3],[-88,92,2],[-54,58,2],[-46,20,3],[-84,-6,3],[-128,-26,2],[-122,-74,1],[-78,-92,1],[-38,-90,1]],
    boxes: [.12, .33, .58, .80], coins: [.05, .26, .46, .66, .93], pads: [[.20, 3], [.32, -3], [.80, 0]],
    ramps: [[.49, 0]], ads: [[.07, -1], [.36, 1], [.54, -1], [.84, 1]], grip: 9,
    sky: ['#0d0a35', '#3d1a6e', '#d43f7c'], fog: '#d977a1', fogD: [90, 420], sun: ['#b9a8ff', 1.3, [30, 90, -50]], hemi: ['#a596ff', '#7a3c80', 1.9],
    road: '#41386b', line: '#ffd84a', side: '#6a3f86', wall: ['#22e0d0', '#ff3f8e'],
    music: { bpm: 146, root: 62, chords: [[0,3,7],[5,8,12],[10,14,17],[7,11,14]], mel: '0.3.7.3.c.7.3.7.5.8.c.8.f.c.8.5.a.e.a.5.a.7.5.2.7.b.e.b.7.b.e...' }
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
