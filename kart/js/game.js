/* Zinzin Kart : moteur de course, adversaires, objets, caméra, écrans. */
'use strict';
{
const $ = id => document.getElementById(id), { clamp, lerp } = THREE.MathUtils;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pick = a => a[Math.floor(Math.random() * a.length)], damp = (r, dt) => 1 - Math.exp(-r * dt);
const LAPS = 3, VMAX = 34, GRAV = 25, POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const LEVELS = [{ id: 'doux', name: 'Tranquille', v: .86, ai: .925 }, { id: 'sport', name: 'Sport', v: 1, ai: .965 }, { id: 'zinzin', name: 'Zinzin', v: 1.12, ai: 1.0 }];
const DRIFT = [[.75, .7, '#4fc3ff'], [1.6, 1.25, '#ff9a1f'], [2.8, 2.0, '#ff4fd0']]; // durée de dérapage, turbo gagné, couleur
const WALLIN = WALL - .55;

/* ---------- Réglages mémorisés ---------- */
const save = (() => { try { return JSON.parse(localStorage.getItem('zinzin-kart')) || {}; } catch (e) { return {}; } })();
save.best = save.best || {};
const persist = () => { try { localStorage.setItem('zinzin-kart', JSON.stringify(save)); } catch (e) { /* stockage indisponible */ } };
if (!save.v) { if (save.track === 3) save.track = 6; save.v = 2; }
if (save.v < 3) { if (save.track >= 6) save.track += 3; save.v = 3; } // l'ancien Grand Prix était le 4e choix
const CUPS = ['Coupe Mangue', 'Coupe Bonbon', 'Coupe Perle'], COUPES = [[0, 1, 2], [3, 4, 5], [6, 7, 8, 9]], court = t => t.name.split(' ').pop(), CUP = TRACKS.length, SHORT = ['#0f9bb5', '#4a8fd0', '#8a2f92', '#c4461c', '#2f8f4a', '#e0559a', '#5a4688', '#d9813a', '#1f88b4', '#5b9be0']; // COUPES : circuits courus à la suite
let sel = { racer: clamp(save.racer | 0, 0, 7), track: clamp(save.track === undefined ? 0 : save.track | 0, 0, CUP + CUPS.length - 1), level: clamp(save.level === undefined ? 1 : save.level | 0, 0, 2) };

/* ---------- Rendu ---------- */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .2, 1500);
{ // un petit ciel de studio, pour les reflets sur la peinture des karts
  const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  box(40, 20, 40, 0, 6, 0, '#a9c4dc', .75); box(38, .1, 38, 0, -2, 0, '#6d6460', .6); box(14, .1, 5, 0, 14, 4, '#fff', 7); box(5, .1, 14, -9, 13, -3, '#fff', 5); box(.1, 5, 12, 18, 6, 0, '#fff', 3);
  const g = new THREE.PMREMGenerator(renderer); shine.env = g.fromScene(s, .03).texture; g.dispose();
}
let pixel = Math.min(window.devicePixelRatio || 1, 2);

/* Vignettes des pilotes et des objets : photographiées depuis les vrais modèles. */
const pics = {}, hatPics = [], faces = {}; let shoot; // shoot : photographie un modèle, seulement hors course
{
  renderer.setClearColor(0, 0);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, .1, 50), l = new THREE.DirectionalLight('#fff', 2.4); l.position.set(2, 4, 5); s.add(l, new THREE.HemisphereLight('#fff', '#d9b9a0', 2));
  const ready = () => { renderer.setPixelRatio(1); renderer.setSize(192, 192, false); };
  shoot = (geo, y, dist, ry) => { const m = geo.isObject3D ? geo : new THREE.Mesh(geo, PAINT()); m.rotation.y = ry; s.add(m); c.position.set(0, y + .35, dist); c.lookAt(0, y, 0); renderer.render(s, c); const u = renderer.domElement.toDataURL(); s.remove(m); m.traverse(x => { if (x.geometry) { if (!x.geometry.userData.keep) x.geometry.dispose(); if (!x.material.userData.keep && ![...skins.values()].includes(x.material)) x.material.dispose(); } }); return u; };
  shoot.ready = ready; ready(); const shot = (k, ...a) => { pics[k] = shoot(...a); };
  HATS.forEach((h, i) => { hatPics.push(i ? shoot(bake(h[1]()), i === 1 || i === 9 ? .42 : i === 4 || i === 5 ? .88 : .72, i === 4 || i === 5 ? 2.7 : 2.3, -.35) : ''); });
  for (const k in ITEMS) shot(k, ITEMS[k].geo(), k === 'miel' ? 0 : .05, k === 'fusee' ? 9.4 : 4.4, k === 'orage' ? 0 : k === 'fusee' ? -.95 : -.5);
  pics.reine = IMG + 'reine.webp';
}
let W = 1, H = 1, rotated = false, flat = false; // flat : écran avec clavier, on ne pivote pas
const px = e => rotated ? e.clientY : e.clientX, py = e => rotated ? H - e.clientX : e.clientY; let zoom = 1;
function resize() {
  // Téléphone tenu droit : toute la page pivote d'un quart de tour, le jeu est toujours en paysage.
  rotated = !flat && matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth;
  W = rotated ? innerHeight : innerWidth; H = rotated ? innerWidth : innerHeight; const w = W, h = H, c = document.body.classList;
  // Petit écran en paysage : l'interface est dessinée sur 640 × 345 au moins, puis réduite pour que tout tienne.
  const small = H <= 520 && W > H, k = small ? Math.min(1, W / 640, H / 345) : 1, vw = W / k, vh = H / k, st = document.body.style; zoom = k;
  st.setProperty('--w', vw + 'px'); st.setProperty('--h', vh + 'px'); st.setProperty('--k', k); st.setProperty('--tx', (rotated ? H : 0) + 'px');
  c.toggle('rotated', rotated); c.toggle('scaled', k < 1); c.toggle('narrow', vw <= 860); c.toggle('tiny', vw <= 420); c.toggle('low', vh <= 640); c.toggle('compact', small); c.toggle('vlow', vh <= 420);
  renderer.setPixelRatio(pixel); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
}
addEventListener('resize', () => { if (!zoomed()) resize(); }); resize();
// L'iPhone ignore « user-scalable=no » : on bloque le pincement, et une page restée zoomée revient à sa taille.
function zoomed() { return !!window.visualViewport && visualViewport.scale > 1.02; }
for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
for (const n of ['touchstart', 'touchmove']) document.addEventListener(n, e => { if (e.touches.length > 1 && e.cancelable && !e.target.closest('#touch')) e.preventDefault(); }, { passive: false });
function unzoom() { if (!zoomed()) return; const m = document.querySelector('meta[name=viewport]'), c = m.content; m.content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1.01'; setTimeout(() => { m.content = c; scrollTo(0, 0); resize(); }, 60); }
document.addEventListener('touchend', () => setTimeout(unzoom, 80)); addEventListener('pageshow', () => setTimeout(unzoom, 300));
/* Tenue choisie pour chaque pilote, et portrait qui va avec. */
save.looks = save.looks || {}; 
save.auto = save.auto || [(save.looks[RACERS[sel.racer].id] || [])[5] | 0, 0]; // [voiture, roues] : le même choix quel que soit le pilote
const myLook = id => { const l = cleanLook(save.looks[RACERS[id].id]); l[5] = save.auto[0]; l[7] = save.auto[1]; return cleanLook(l); };
function face(id, look) {
  const l = cleanLook(look), key = id + ':' + l; if (faces[key]) return faces[key];
  const r = dress(RACERS[id], l), tall = r.kind === 'lapin' || r.kind === 'robot', up = l[4] ? .28 : tall ? .34 : .16; shoot.ready(); faces[key] = shoot(makeHead(r), up, l[4] || tall ? 4.6 : 3.5, -.22); resize(); return faces[key];
}

/* ---------- Particules ---------- */
const FXN = 260, puffMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#fff' }), FXN), puffs = [], O = new THREE.Object3D(), C = new THREE.Color();
puffMesh.frustumCulled = false; scene.add(puffMesh);
for (let i = 0; i < FXN; i++) { puffs.push({ t: 0, d: 1 }); puffMesh.setColorAt(i, C.set('#fff')); }
let puffI = 0;
function puff(x, y, z, color, size, life, vx = 0, vy = 1, vz = 0, g = 0) { const p = puffs[puffI]; puffI = (puffI + 1) % FXN; Object.assign(p, { x, y, z, size, t: life, d: life, vx, vy, vz, g }); puffMesh.setColorAt(puffs.indexOf(p), C.set(color)); puffMesh.instanceColor.needsUpdate = true; }
function burst(x, y, z, cols, n, sp, size = .3, life = .8) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; puff(x, y, z, cols[i % cols.length], size * (.6 + Math.random() * .8), life * (.6 + Math.random() * .7), Math.cos(a) * sp * Math.random(), sp * (.4 + Math.random() * .7), Math.sin(a) * sp * Math.random(), 14); } }
function stepPuffs(dt) { puffs.forEach((p, i) => { if (p.t > 0) { p.t -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } O.position.set(p.x || 0, p.y || 0, p.z || 0); O.rotation.set(0, 0, 0); const near = p.t > 0 ? clamp((Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z) - 1.5) / 6, 0, 1) : 0; O.scale.setScalar(p.t > 0 ? near * p.size * Math.sin(Math.min(1, .25 + p.t / p.d) * Math.PI * .5) * Math.min(1, p.t / p.d * 2) + .0001 : .0001); O.updateMatrix(); puffMesh.setMatrixAt(i, O.matrix); }); puffMesh.instanceMatrix.needsUpdate = true; }

/* ---------- État de la partie ---------- */
let world = null, karts = [], me = null, state = 'menu', clock = 0, raceT = 0, count = 0, gp = null, objs = [], paused = false, camH = 0, shake = 0, order = [], finishers = 0, look = 0, camPos = new THREE.Vector3(), endT = 0, T = 0;
const itemGeo = {}, itemMat = PAINT(), geoOf = k => itemGeo[k] || (itemGeo[k] = ITEMS[k].geo());
const blobMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, map: canvasTex(64, 64, c => { const g = c.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(20,10,30,.55)'); g.addColorStop(1, 'rgba(20,10,30,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }) });
const blobGeo = new THREE.PlaneGeometry(3, 4).rotateX(-Math.PI / 2);

function loadWorld(i) {
  if (world && world.def === TRACKS[i]) return;
  if (world) { scene.remove(world.group); world.dispose(); }
  world = buildWorld(TRACKS[i]); scene.add(world.group); scene.fog = world.fog; scene.background = world.fog.color; drawMapBase();
}
function clearRace() { stepSouffles(9); reineT = -99; for (const k of karts) { scene.remove(k.m.root, k.blob); if (k.tag) { k.m.root.remove(k.tag); k.tag.material.map.dispose(); k.tag.material.dispose(); } k.m.root.traverse(o => { if (o.geometry && !o.geometry.userData.keep && !k.m.wheels.some(w => w.w === o)) o.geometry.dispose(); }); } for (const o of objs) scene.remove(o.mesh); karts = []; objs = []; puffs.forEach(p => { p.t = 0; }); }

function nameTag(name) {
  const t = canvasTex(256, 64, (c, w, h) => { c.font = '700 38px Fredoka, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; const l = Math.min(w, c.measureText(name).width + 34); c.fillStyle = 'rgba(42,26,46,.8)'; c.beginPath(); c.roundRect ? c.roundRect((w - l) / 2, 4, l, h - 8, 24) : c.rect((w - l) / 2, 4, l, h - 8); c.fill(); c.fillStyle = '#fff'; c.fillText(name, w / 2, h / 2 + 2, w - 24); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, fog: false })); s.scale.set(3.4, .85, 1); s.position.y = 3.15; return s;
}
/* Place les huit karts sur la grille ; ids = ordre de départ. */
const botLook = id => [0, 0, 0, 0, 0, [0, 1, 4, 2, 1, 6, 5, 3][id], [0, 0, 0, 0, 0, 5, 0, 0][id], [0, 3, 4, 0, 2, 3, 1, 1][id]];
function setupGrid(ids, player, names = {}, looks = {}) {
  clearRace(); for (const id of ids) pics[RACERS[id].id] = face(id, looks[id] || id === player && myLook(id));
  finishers = 0; raceT = 0;
  ids.forEach((id, i) => {
    const r = dress(RACERS[id], looks[id] || (id === player ? myLook(id) : !names[id] && botLook(id))), u = world.N - 4 - i * 2.6, lat = i % 2 ? 3.4 : -3.4, p = world.at(u), m = makeKart(r), blob = new THREE.Mesh(blobGeo, blobMat);
    const k = { r, id, m, blob, me: id === player, human: id === player || !!names[id], name: names[id] || r.name, net: null, x: p.x + p.rx * lat, z: p.z + p.rz * lat, y: 0, vy: 0, h: p.h, va: p.h, v: 0, st: 0, i: Math.round(u) % world.N, u, lat, prog: u - world.N, gy: 0, q: p, way: null, plan: null, air: 0, grounded: true, dr: 0, charge: 0, boost: 0, spin: 0, spinA: 0, inv: 0, small: 0, shield: 0, coins: 0, item: null, n: 0, roll: 0, lane: lat, laneT: 0, useT: 0, lap: 0, lapT: 0, best: 1e9, done: 0, slow: 0, wrong: 0, vis: 0, skill: 1 + (Math.random() - .5) * .035, rot: 0, lastAim: 0, sq: 1 };
    k.y = k.gy = world.ground(u, lat); scene.add(m.root, blob); karts.push(k); if (k.me) me = k; else if (names[id]) m.root.add(k.tag = nameTag(names[id]));
  });
  // les adversaires les plus en forme changent à chaque course
  karts.filter(k => !k.me).sort(() => Math.random() - .5).forEach((k, i) => { k.skill = 1.012 - i * .0085; });
  camH = me.h; rank(); for (const k of karts) pose(k, 0);
  for (const b of world.boxes) b.t = 0; for (const c of world.coins) c.t = 0;
}

/* ---------- Repérage sur le circuit ---------- */
/* k.way : le chemin en plus où l'on roule (null sur la piste), k.wi et k.wu : l'endroit sur ce chemin. k.u reste l'avancée sur la piste. k.q : le morceau de route sous les roues. */
function locate(k) {
  const { P, N, ways } = world, old = k.u; let w = k.way && onWay(k.way, k.x, k.z, k.wi - 8, k.wi + 8);
  if (w && (w.end || Math.abs(w.lat) > w.w.wall + 8)) w = null;
  if (w) k.i = ((Math.round(w.q.at) % N) + N) % N;
  let b = 1e9, bi = k.i; for (let d = -8; d <= 8; d++) { const i = ((k.i + d) % N + N) % N, q = P[i], e = (q.x - k.x) ** 2 + (q.z - k.z) ** 2; if (e < b) { b = e; bi = i; } }
  const q = P[bi], dx = k.x - q.x, dz = k.z - q.z, lat = dx * q.rx + dz * q.rz, f = (dx * q.tx + dz * q.tz) / STEP, out = Math.abs(lat) > WALLIN || Math.abs(f) > 2; k.path = false;
  if (!w && (out || Math.abs(lat) > ROAD)) for (const o of ways) if (k.i > o.u0 - 14 && k.i < o.u1 + 14) { const r = onWay(o, k.x, k.z); if (r.end || Math.abs(r.lat) > o.wall - .55) continue; if (out) w = r; else k.path = Math.abs(r.lat) < o.road; }
  if (w && out) { k.way = w.w; k.wi = w.i; k.wu = w.u; k.q = w.q; k.lat = w.lat; k.u = (w.q.at + clamp(w.u - w.i, -1, 1) * (w.w.Q[Math.min(w.w.n, w.i + 1)].at - w.w.Q[Math.max(0, w.i - 1)].at) / 2 + N) % N; }
  else { k.way = null; k.i = bi; k.u = (bi + f + N) % N; k.lat = lat; k.q = q; }
  let du = k.u - old; if (du > N / 2) du -= N; if (du < -N / 2) du += N; return du;
}
const wallOf = k => (k.way ? k.way.wall - .55 : WALLIN), offRoad = k => !k.path && Math.abs(k.lat) > (k.way ? k.way.road : ROAD) + .3;
const floor = (k, d = 0) => (k.way ? world.groundWay(k.way, k.wu + d, k.lat) : world.ground(k.u + d, k.lat));
/* La route n échantillons plus loin, sur le chemin suivi ou choisi. */
function ahead(k, n) {
  const w = k.way || k.plan; if (!w) return world.at(k.u + n);
  const j = k.way ? k.wu + n : k.u + n - w.u0; return j < 0 ? world.at(k.u + n) : j <= w.n ? w.Q[Math.round(j)] : world.at(w.u1 + j - w.n);
}
const near2 = (a, b, r) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
function rank() { order = [...karts].sort((a, b) => (a.done && b.done) ? a.time - b.time : a.done ? -1 : b.done ? 1 : b.prog - a.prog); order.forEach((k, i) => { k.pos = i + 1; }); }

/* ---------- Effets subis ---------- */
function hit(k, why) {
  if (k.fus > 0 || k.inv > 0 || k.done) return false;
  if (k.shield > 0) { k.shield = 0; k.inv = .6; burst(k.x, k.y + 1, k.z, ['#8fe9ff', '#fff'], 14, 7); if (k.me) Sound.play('bubble'); emit({ n: 'hit', k: k.id, r: 0 }); return false; }
  emit({ n: 'hit', k: k.id, r: 1 }); k.spin = 1.15; k.inv = 3; k.dr = 0; k.charge = 0; k.boost = 0; const lost = Math.min(3, k.coins); k.coins -= lost;
  burst(k.x, k.y + 1, k.z, lost ? ['#ffc21f', '#fff'] : ['#fff', '#ffd23f'], 14, 9);
  if (k.me) { Sound.play('hit'); shake = .5; say(why, 1.2, true); } return true;
}
function boost(k, t) { k.boost = Math.max(k.boost, t); if (k.me) Sound.play('boost'); }

/* ---------- Objets ---------- */
function giveItem(k) { if (k.item || k.roll > 0) return; k.roll = 1.1; if (k.me) Sound.play('box'); }
function drawItem(k) {
  const pos = Math.ceil(k.pos * 8 / karts.length), w = k.pos === 1 ? { miel: 5, bulle: 3, balle: 3, piment: 1 } : pos <= 3 ? { balle: 4, piment: 3, miel: 3, bulle: 2, abeille: 3 } : pos <= 6 ? { piment: 4, abeille: 4, trio: 2, balle: 2, bulle: 1, orage: .5 } : { trio: 5, piment: 3, abeille: 3, orage: 2.2 };
  if (k.pos > 1 && k.pos === karts.length && raceT > 15 && premier() && (premier().prog - k.prog) * STEP > 25) w.fusee = 10; // le dernier, s'il est vraiment distancé
  if (pos > 3 && raceT > 12 && raceT - reineT > 12 && !karts.some(q => q.item === 'reine')) w.reine = pos > 6 ? 6 : 4; // une à la fois, jamais dans les premières places
  let s = Math.random() * Object.values(w).reduce((a, b) => a + b, 0); for (const n in w) if ((s -= w[n]) <= 0) return n; return 'piment';
}
/* La super abeille est un dessin (img/reine.webp) toujours face à la caméra ; le modèle 3D sert de secours tant qu'il n'est pas chargé. */
let reineMat = null; loadImage('reine.webp').then(i => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; reineMat = new THREE.SpriteMaterial({ map: t, alphaTest: .4, alphaToCoverage: true, fog: false }); }, () => { });
function spawn(kind, k, extra) { const plat = kind === 'reine' && reineMat, mesh = plat ? new THREE.Sprite(reineMat) : new THREE.Mesh(geoOf(kind), itemMat); mesh.castShadow = !plat; scene.add(mesh); const o = Object.assign({ kind, mesh, own: k, x: k.x, y: k.y, z: k.z, i: k.i, u: k.u, lat: k.lat, way: k.way, wi: k.wi, wu: k.wu, q: k.q, t: 0 }, extra); objs.push(o); return o; }
function useItem(k, back) {
  if (!k.item || k.spin > 0 || k.fus > 0) return; if (k.item === 'reine' && premier() === k) { if (k.me) say('Tu es premier, garde-la !', 1.2, true); return; }
  const it = k.item, fx = Math.sin(k.h), fz = Math.cos(k.h);
  if (it === 'trio') { boost(k, 1.15); if (--k.n <= 0) k.item = null; return; }
  k.item = null; const tgt = order[k.pos - 2], p = { n: 'use', it, k: k.id, o: k.id + ':' + (++seq), x: k.x, z: k.z, h: k.h, v: k.v, back: !!back, tgt: tgt && !tgt.done ? tgt.id : -1, pos: k.pos };
  if (it === 'fusee') { k.fus = 6; k.dr = 0; k.charge = 0; k.trick = 0; k.glide = 0; k.small = 0; if (k.me) { Sound.play('alerte'); Sound.play('boost'); say('Fusée !', 1.1, true); shake = .35; } } else if (it === 'piment') boost(k, 1.4); else if (it === 'bulle') { k.shield = 8; if (k.me) Sound.play('bubble'); } else {
    if (it === 'balle' && back) { const b = objs.find(o => BEES.includes(o.kind) && o.tgt === k && !o.dead && near2(o, k, 45)); if (b) p.h = Math.atan2(k.x - b.x, k.z - b.z); } // tirée derrière, la balle part vers l'abeille qui nous suit
    emit(p); launch(k, p);
  }
}
let seq = 0, reineT = -99; const BEES = ['abeille', 'reine'], premier = () => order.find(q => !q.done);
/* Met en jeu un objet lancé, ici ou chez un autre joueur. */
function launch(k, p) {
  const fx = Math.sin(p.h), fz = Math.cos(p.h), it = p.it;
  if (it === 'miel') { spawn('miel', k, { o: p.o, x: p.x - fx * 3, z: p.z - fz * 3, life: 60 }); if (k.me) Sound.play('drop'); }
  else if (it === 'balle') { const s = p.back ? -1 : 1, v = Math.max(50, Math.abs(p.v) + 20) * s; spawn('balle', k, { o: p.o, x: p.x + fx * 2.6 * s, z: p.z + fz * 2.6 * s, vx: fx * v, vz: fz * v, life: 9 }); if (k.me) Sound.play('shoot'); }
  else if (it === 'abeille') { spawn('abeille', k, { o: p.o, x: p.x + fx * 2.6, z: p.z + fz * 2.6, a: p.h, tgt: karts.find(q => q.id === p.tgt) || null, life: 14 }); if (k.me) Sound.play('shoot'); }
  else if (it === 'reine') { reineT = raceT; spawn('reine', k, { o: p.o, x: p.x, z: p.z, a: p.h, tgt: null, life: 30, lock: 0 }); Sound.play('alerte'); if (k.me) say('Super abeille !', 1.1, true); }
  else if (it === 'orage') { Sound.play('storm'); flash = 1; for (const o of karts) if (o !== k && o.pos < p.pos && !o.done && mine(o)) { if (hit(o, 'Foudroyé !')) o.small = 4.5; } if (k.me) say('Orage !', 1, true); }
}
let flash = 0, vise = false; // vise : le prochain tir part derrière
function struck(o, k, ok) { if (ok && o.own === me && k !== me) { Sound.play('coin'); say(k.name + ' est touché !', 1.1, true); } }
/* Super abeille : explosion. Chacun décide pour les karts qu'il conduit. */
let souffles = [];
function explose(o, x, y, z) {
  o.dead = true; if (o.mesh.parent) scene.remove(o.mesh);
  for (const [c, r] of [['#ff7a1f', 4.4], ['#ffe27a', 2.9]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, depthWrite: false })); m.position.set(x, y + 1, z); scene.add(m); souffles.push({ m, r, t: 0 }); }
  burst(x, y + 1, z, ['#ff5a1f', '#ffd23f', '#4a3a44', '#fff'], 40, 15, .42, 1); Sound.play('boum'); if (Math.hypot(me.x - x, me.z - z) < 40) shake = Math.max(shake, .6);
  for (const k of karts) if (mine(k) && Math.hypot(k.x - x, k.z - z) < 6.5 && Math.abs(k.y - y) < 6 && hit(k, 'Boum !')) { k.vy = k === o.tgt ? 12 : 8; k.grounded = false; k.hop = false; k.trick = 0; k.glide = 0; k.air = 0; }
  if (o.own === me && o.tgt && o.tgt !== me) say('Boum sur ' + o.tgt.name + ' !', 1.3, true);
}
function stepSouffles(dt) { souffles = souffles.filter(s => { s.t += dt; const q = s.t / .55; if (q < 1) { s.m.scale.setScalar(s.r * (1 - (1 - q) ** 3) + .1); s.m.material.opacity = .85 * (1 - q); return true; } scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); return false; }); }
function stepObjs(dt) {
  stepSouffles(dt);
  for (const o of objs) {
    o.t += dt; if (o.t > o.life) o.dead = true;
    if (o.kind === 'balle') {
      o.x += o.vx * dt; o.z += o.vz * dt; locate(o); const q = o.q, wall = wallOf(o);
      if (Math.abs(o.lat) > wall) { const s = Math.sign(o.lat), nx = q.rx * s, nz = q.rz * s, d = o.vx * nx + o.vz * nz; if (d > 0) { o.vx -= 2 * d * nx; o.vz -= 2 * d * nz; burst(o.x, o.y, o.z, ['#fff'], 4, 4, .2, .4); o.b = (o.b || 0) + 1; if (o.b > 7) o.dead = true; } o.x -= nx * (Math.abs(o.lat) - wall); o.z -= nz * (Math.abs(o.lat) - wall); }
      o.y = floor(o) + .75; o.mesh.rotation.set(o.t * 14, o.t * 3, 0);
    } else if (o.kind === 'abeille') {
      const g = o.tgt && !o.tgt.done ? o.tgt : null, v = 52; let tx, tz;
      if (g && near2(o, g, 13)) { tx = g.x; tz = g.z; } else { if (g && g.way && !o.way) o.plan = g.way; const q = ahead(o, 5); tx = q.x; tz = q.z; }
      const a = Math.atan2(tx - o.x, tz - o.z); o.a = o.a === undefined ? o.own.h : o.a + wrap(a - o.a) * damp(9, dt); o.x += Math.sin(o.a) * v * dt; o.z += Math.cos(o.a) * v * dt; locate(o);
      o.y = floor(o) + 1.4 + Math.sin(o.t * 9) * .2; o.mesh.rotation.set(0, o.a, Math.sin(o.t * 30) * .15);
    } else if (o.kind === 'reine') { // vole au-dessus de tout le monde jusqu'au premier, se balance devant lui, puis plonge
      if (!o.lock || !o.tgt || o.tgt.done) { o.tgt = premier() || null; o.lock = 0; } const g = o.tgt, pres = g && near2(o, g, 15);
      if (!g) o.dead = true;
      else if (o.lock || pres) {
        o.lock += dt; const q = Math.min(1, Math.max(0, (o.lock - .75) / .4)), av = 7 * (1 - q), b = Math.sin(o.lock * 9) * 2.2 * (1 - q), f = damp(16, dt), sx = Math.sin(g.va), cz = Math.cos(g.va); o.x = lerp(o.x, g.x + sx * av + cz * b, f); o.z = lerp(o.z, g.z + cz * av - sx * b, f); o.x += Math.sin(g.va) * g.v * dt * (1 - f); o.z += Math.cos(g.va) * g.v * dt * (1 - f); o.a += wrap(g.va + Math.PI - o.a) * damp(10, dt); locate(o); o.y = lerp(o.y, g.y + 1 + 2.4 * (1 - q), f);
        if (o.lock > 1.15 && mine(g)) { const e = { n: 'boum', k: g.id, o: o.o, x: g.x, y: g.y, z: g.z }; emit(e); explose(o, g.x, g.y, g.z); continue; } if (o.lock > 4) o.dead = true;
      } else { const q = world.at(o.i + 5), a = Math.atan2(q.x - o.x, q.z - o.z); o.a += wrap(a - o.a) * damp(9, dt); o.x += Math.sin(o.a) * 66 * dt; o.z += Math.cos(o.a) * 66 * dt; locate(o); o.y = lerp(o.y, floor(o) + 5, damp(5, dt)); }
      o.mesh.rotation.set(0, o.a, Math.sin(o.t * 30) * .12); if (o.mesh.isSprite) o.mesh.material.rotation = Math.sin(o.t * 16) * .1; if ((o.fx = (o.fx || 0) - dt) <= 0) { o.fx = .04; puff(o.x - Math.sin(o.a) * 1.4, o.y, o.z - Math.cos(o.a) * 1.4, pick(['#ff8a1f', '#ffd23f', '#fff']), .4, .45); }
    } else { if (!o.set) { o.set = 1; locate(o); const wall = wallOf(o); if (Math.abs(o.lat) > wall) o.lat = wall * Math.sign(o.lat); } o.y = lerp(o.y, floor(o) + .1, damp(12, dt)); }
    o.mesh.position.set(o.x, o.y, o.z); o.mesh.scale.setScalar(Math.min(1, o.t * 6 + .1) * (o.kind === 'miel' ? 1.25 : o.kind === 'reine' ? o.mesh.isSprite ? 5.6 : 1.9 : 1));
    if (!o.dead && o.kind !== 'reine') for (const k of karts) if (mine(k) && !(k === o.own && o.t < .7) && near2(o, k, o.kind === 'miel' ? 1.9 : 2) && k.y - o.y < 1.6 && k.y - o.y > -2.4) { const ok = hit(k, { miel: 'Ça colle !', balle: 'Touché !', abeille: 'Piqué !' }[o.kind]); struck(o, k, ok); emit({ n: 'die', k: k.id, o: o.o, r: ok ? 1 : 0 }); o.dead = true; break; }
    // une balle arrête une abeille ; en ligne, c'est le joueur qui a tiré la balle qui décide
    if (!o.dead && o.kind === 'balle' && mine(o.own)) for (const q of objs) if (!q.dead && BEES.includes(q.kind) && q.own !== o.own && near2(o, q, q.kind === 'reine' ? 4.2 : 3.2)) { o.dead = q.dead = true; for (const x of [o, q]) emit({ n: 'die', k: o.own.id, o: x.o, r: 0 }); burst(q.x, q.y, q.z, ['#ffd23f', '#1fb5ff', '#fff'], 16, 8, .3, .6); if (o.own === me) { Sound.play('coin'); say(q.kind === 'reine' ? 'Super abeille arrêtée !' : 'Abeille arrêtée !', 1.2, true); } break; }
    if (!o.dead && o.kind !== 'miel' && o.kind !== 'reine') for (const q of objs) if (q !== o && !q.dead && q.kind === 'miel' && near2(o, q, 1.8)) { o.dead = q.dead = true; break; }
    if (o.dead && o.mesh.parent) { burst(o.x, o.y, o.z, o.kind === 'miel' ? ['#f6a40f'] : ['#fff', '#ffd23f'], 8, 5, .25, .5); scene.remove(o.mesh); }
  }
  objs = objs.filter(o => { if (o.dead) scene.remove(o.mesh); return !o.dead; });
}

/* Aspiration : rester juste derrière un kart rapide remplit k.asp ; à 1, coup de turbo. */
const ASPI = 1.3;
function aspire(k, dt) {
  const fx = Math.sin(k.va), fz = Math.cos(k.va); let ok = false;
  if (state === 'race' && !k.done && k.grounded && !k.off && k.boost <= 0 && k.spin <= 0 && k.v > 18) for (const o of karts) if (o !== k && o.v > 15 && o.spin <= 0) { const dx = o.x - k.x, dz = o.z - k.z, d = dx * fx + dz * fz; if (d > 2 && d < 14 && Math.abs(dx * fz - dz * fx) < 1.7 && Math.abs(o.y - k.y) < 2 && Math.cos(o.va - k.va) > .85) { ok = true; break; } }
  k.asp = ok ? (k.asp || 0) + dt / ASPI : Math.max(0, (k.asp || 0) - dt * 1.5);
  if (k.asp >= 1) { k.asp = 0; boost(k, .9); if (k.me) say('Aspiration !', 1, true); }
  else if (ok && k.asp > .15 && (k.aspT = (k.aspT || 0) - dt) <= 0) { k.aspT = .05; const s = Math.random() < .5 ? -1 : 1, g = 1.2 + Math.random() * .4; puff(k.x + fx * 2.4 + fz * s * g, k.y + .4 + Math.random() * 1.3, k.z + fz * 2.4 - fx * s * g, '#dff6ff', .1 + k.asp * .1, .3, fx * (k.v - 22), 0, fz * (k.v - 22)); }
}

/* ---------- Physique d'un kart ---------- */
/* Super fusée : pilote toute seule, intouchable et renverse ceux qu'elle touche. S'arrête au bout de 6 s ou dans les trois premiers. */
function stepFusee(k, dt) {
  const d = 5 + k.v * .12, q = ahead(k, d), l = clamp(k.lat, -4, 4) * .6;
  for (const n of ['boost', 'small', 'shield']) if (k[n] > 0) k[n] = Math.max(0, k[n] - dt); k.spin = 0; k.inv = Math.max(k.inv, .2); k.held = false; k.asp = 0;
  k.v += (VMAX * LEVELS[sel.level].v * 1.75 - k.v) * damp(3.5, dt); const e = wrap(Math.atan2(q.x + q.rx * l - k.x, q.z + q.rz * l - k.z) - k.h); k.h += e * damp(12, dt); k.va = k.h; k.st += (clamp(-e * 2, -1, 1) - k.st) * damp(8, dt);
  k.x += Math.sin(k.h) * k.v * dt; k.z += Math.cos(k.h) * k.v * dt; k.prog += locate(k);
  const R = k.way ? k.way.road : ROAD, o = Math.abs(k.lat) - R; if (o > 0 && !k.path) { const p = k.q, s = Math.sign(k.lat); k.x -= p.rx * s * o; k.z -= p.rz * s * o; k.lat = R * s; }
  k.gy = floor(k); k.y = Math.max(k.gy + .1, k.y + (k.gy + .75 - k.y) * damp(7, dt)); k.grounded = true; k.off = false; k.lastSl = 0; k.air = 0; k.hop = false; k.vy = 0;
  if ((k.fxT = (k.fxT || 0) - dt) <= 0) { k.fxT = .025; puff(k.x - Math.sin(k.h) * 3, k.y + .6, k.z - Math.cos(k.h) * 3, pick(['#ff7a1f', '#ffd23f', '#fff', '#8d8794']), .42, .5, (Math.random() - .5) * 3, 1, (Math.random() - .5) * 3); }
  tours(k, dt); if ((k.fus -= dt) <= 0 || k.pos <= 3 && k.fus < 5 || k.done) { k.fus = 0; k.inv = 1.5; k.v = Math.min(k.v, VMAX * 1.25); k.grounded = false; k.vy = 1; burst(k.x, k.y + 1, k.z, ['#ff7a1f', '#ffd23f', '#fff'], 16, 8, .35, .6); if (!k.done) boost(k, .7); }
}
function tours(k, dt) {
  if (k.done || state === 'grid') return; k.lapT += dt; const lap = Math.floor(k.prog / world.N);
  if (lap >= 1 && lap > k.lap) { k.lap = lap; k.best = Math.min(k.best, k.lapT); if (k.me && lap < LAPS) { if (lap === LAPS - 1) { say('Dernier tour !', 1.8); Sound.play('last'); Sound.hurry(); } else { say('Tour ' + (lap + 1), 1.2, true); Sound.play('lap'); } } k.lapT = 0; if (lap >= LAPS) finish(k); }
}
function stepKart(k, c, dt) {
  if (k.fus > 0) return stepFusee(k, dt);
  const L = LEVELS[sel.level], fly = !k.grounded;
  for (const n of ['boost', 'inv', 'small', 'shield']) if (k[n] > 0) k[n] = Math.max(0, k[n] - dt);
  if (k.roll > 0 && (k.roll -= dt) <= 0) { k.item = drawItem(k); k.n = 3; k.useT = 1 + Math.random() * 4; if (k.me) Sound.play('ready'); }
  const off = !fly && offRoad(k); k.off = off;
  let max = VMAX * L.v * k.r.vmax * (1 + .005 * k.coins) * (c.rubber || 1); if (off && k.boost <= 0) max *= k.r.off; else if (k.way && k.way.cut && k.boost <= 0) max *= .86; /* terre : le piment fait vraiment la différence */ if (k.small > 0) max *= .7; if (k.boost > 0) max *= 1.3;
  if (k.spin > 0) { k.spin -= dt; k.v *= Math.exp(-2.3 * dt); k.spinA = Math.max(0, k.spin) / 1.15 * Math.PI * 4; }
  else if (c.brk) { k.v -= (k.v > 0 ? 36 : 14) * dt; if (k.v < -9) k.v = -9; }
  else if (k.boost > 0) k.v += (max - k.v) * damp(5, dt);
  else if (k.v > max) k.v += (max - k.v) * damp(off ? 3.2 : 1.6, dt);
  else if (c.acc) k.v = Math.min(max, k.v + (17 * k.r.acc * (1 - (Math.max(0, k.v) / max) ** 2) + 1.2) * dt);
  else k.v *= Math.exp(-.9 * dt);
  k.st += (clamp(c.steer, -1, 1) - k.st) * damp(11, dt);

  // saut, figure et dérapage
  if (c.drift && !k.held) { if (!fly) { k.vy = 4.4; k.grounded = false; k.hop = true; if (k.me) Sound.play('hop'); } else if (!k.hop && k.air > .05 && !k.trick) { k.trick = 1; if (k.me) { Sound.play('spark'); } } }
  k.held = c.drift;
  if (k.dr) {
    const lv = DRIFT.filter(d => k.charge >= d[0]).length;
    if (!c.drift || k.v < 11 || k.spin > 0) { if (lv && !c.brk && k.spin <= 0) boost(k, DRIFT[lv - 1][1]); k.dr = 0; k.charge = 0; k.dl = 0; }
    else if (!fly) { k.charge += dt * (1 + .7 * Math.max(0, k.st * k.dr)) * (off ? .3 : 1); if (lv > (k.dl || 0)) { k.dl = lv; if (k.me) Sound.play('spark'); } }
  } else if (c.drift && !fly && k.v > 13 && Math.abs(k.st) > .3 && k.spin <= 0) { k.dr = Math.sign(k.st); k.charge = 0; k.dl = 0; }

  const turn = k.r.turn * (c.turn || 1); let w = k.dr ? (.92 + .74 * k.st * k.dr) * k.dr * turn : k.st * 1.32 * turn * Math.min(1, Math.abs(k.v) / 9) * Math.sign(k.v || 1);
  if (k.spin > 0) w = 0; if (fly) w *= k.glide ? .8 : .55; k.h -= w * dt;
  k.va += wrap(k.h - k.va) * damp(k.dr ? 3.6 : c.turn ? 9 : world.def.grip, dt);
  k.x += Math.sin(k.va) * k.v * dt; k.z += Math.cos(k.va) * k.v * dt;
  const was = k.way; k.prog += locate(k); if (k.me && k.way && !was && !k.done && state === 'race') say(k.way.cut ? 'Raccourci !' : 'Route bis !', .9, true);

  // barrières
  const q = k.q, wall = wallOf(k), over = Math.abs(k.lat) - wall;
  if (over > 0) {
    const s = Math.sign(k.lat), nx = q.rx * s, nz = q.rz * s, vx = Math.sin(k.va) * k.v, vz = Math.cos(k.va) * k.v, vn = vx * nx + vz * nz; k.x -= nx * over; k.z -= nz * over; k.lat = wall * s;
    if (vn > 0) { const back = k.v < 0, tx = vx - nx * vn * 1.15, tz = vz - nz * vn * 1.15, sp = Math.max(Math.hypot(tx, tz) - vn * .25, 0); if (back) k.v = -sp; else { k.va = Math.atan2(tx, tz); k.v = sp; k.h += wrap(k.va - k.h) * .35; } if (vn > 7) { k.dr = 0; k.charge = 0; if (k.me) { Sound.play('bump'); shake = Math.min(.4, vn * .02); } burst(k.x + nx, k.y + .8, k.z + nz, ['#fff', '#ffd23f'], 6, 5, .2, .4); } }
  }

  // hauteur
  const gy = floor(k);
  if (k.grounded) { const sl = clamp((gy - k.gy) / dt, -9, 9); if (gy < k.y - .6) { const r = world.ramps.find(r => r.wing && !k.way && Math.abs(k.u - r.i - r.len) < 5); k.glide = r ? 1 : 0; if (r && k.me) Sound.play('spark'); k.grounded = false; k.vy = Math.max(0, k.lastSl || 0) + 1.5; k.air = 0; k.hop = false; k.trick = 0; } else { k.y = gy; k.lastSl = sl; } }
  else { k.vy -= GRAV * (k.glide ? .3 : 1) * (k.hop ? 1 : world.def.grav || 1) * dt; if (k.glide) k.vy = Math.max(k.vy, -7); k.y += k.vy * dt; k.air += dt; if (k.y <= gy) { k.y = gy; k.grounded = true; if (k.air > .35) { k.sq = .72; for (let i = 0; i < 6; i++) puff(k.x, k.y + .2, k.z, '#fff', .4, .5, (Math.random() - .5) * 7, 1.5, (Math.random() - .5) * 7); } if (k.trick) boost(k, .8); if (k.glide) boost(k, .6); k.glide = 0; k.trick = 0; k.air = 0; k.hop = false; } }
  k.gy = gy;

  // bonus au sol
  if (!k.done || k.me) {
    for (const b of world.boxes) if (b.t <= 0 && near2(b, k, 1.9) && k.y < b.y + 1.5) { b.t = 4; emit({ n: 'box', k: k.id, i: world.boxes.indexOf(b) }); giveItem(k); burst(b.x, b.y, b.z, ['#ffd23f', '#ff5fa0', '#27a7e0'], 10, 6, .22, .6); }
    for (const b of world.coins) if (b.t <= 0 && near2(b, k, 1.7) && k.y < b.y + 1.2) { b.t = 12; emit({ n: 'coin', k: k.id, i: world.coins.indexOf(b) }); if (k.coins < 10) k.coins++; if (k.me) Sound.play('coin'); }
    if (k.grounded) for (const p of world.pads) { if ((p.way || null) !== k.way) continue; const d = (p.way ? k.wu : k.u) - p.i; if (Math.abs(d) < 2 && Math.abs(k.lat - p.l) < 2.9 && k.boost < .8) boost(k, 1); }
  }
  if (state !== 'grid') if (!k.way) for (const g of world.gens) { const d = k.u - g.i; if (Math.abs(d) < 1.1 && Math.abs(k.lat - g.at(world.clock)) < (g.k.r || 2) && k.y < k.gy + 2 && hit(k, g.k.choc) && g.k.vol) { k.vy = g.k.vol; k.grounded = false; k.hop = false; k.trick = 0; k.air = 0; } }
  tours(k, dt);
  if (!k.done && state !== 'grid') {
    k.wrong = Math.cos(wrap(k.h - q.h)) < -.3 && k.v > 3 ? k.wrong + dt : 0;
  }
  aspire(k, dt); trail(k, dt);
}
function trail(k, dt) {
  const off = k.off;
  const bx = k.x - Math.sin(k.h) * 1.3, bz = k.z - Math.cos(k.h) * 1.3, rx = -Math.cos(k.h), rz = Math.sin(k.h);
  k.fxT = (k.fxT || 0) - dt; if (k.fxT <= 0 && k.grounded) { k.fxT = .035; const lv = DRIFT.filter(d => k.charge >= d[0]).length;
    if (k.dr) for (const s of [-1, 1]) { const x = bx + rx * s * .95, z = bz + rz * s * .95; lv ? puff(x, k.y + .15, z, DRIFT[lv - 1][2], .17 + lv * .035, .3, (Math.random() - .5) * 5, 2 + Math.random() * 3, (Math.random() - .5) * 5, 9) : puff(x, k.y + .15, z, '#e8e0ea', .22, .35); }
    else if (off && Math.abs(k.v) > 8) puff(bx + rx * (Math.random() - .5) * 2, k.y + .2, bz + rz * (Math.random() - .5) * 2, world.def.side, .4, .5, 0, 2);
    if (k.boost > 0) puff(bx - Math.sin(k.h), k.y + .6, bz - Math.cos(k.h), pick(['#ffd23f', '#ff7a1f', '#fff']), .3, .3); }
}
function collide() {
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j]; if (!mine(a) && !mine(b)) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01, R = 2.05;
    if (a.fus > 0 || b.fus > 0) { const [f, o] = a.fus > 0 ? [a, b] : [b, a]; if (d < 2.9 && !(o.fus > 0) && mine(o) && Math.abs(a.y - b.y) < 2.5 && hit(o, 'Renversé !') && f === me) Sound.play('coin'); continue; }
    if (d > R || Math.abs(a.y - b.y) > 1.5) continue;
    const nx = dx / d, nz = dz / d, o = R - d, wa = b.r.w / (a.r.w + b.r.w), wb = 1 - wa; if (mine(a)) { a.x -= nx * o * wa; a.z -= nz * o * wa; } if (mine(b)) { b.x += nx * o * wb; b.z += nz * o * wb; }
    const rel = (Math.sin(a.va) * a.v - Math.sin(b.va) * b.v) * nx + (Math.cos(a.va) * a.v - Math.cos(b.va) * b.v) * nz;
    if (rel > 2) { const fa = Math.sin(a.va) * nx + Math.cos(a.va) * nz, fb = Math.sin(b.va) * nx + Math.cos(b.va) * nz; if (mine(a)) a.v -= rel * .5 * wa * Math.max(0, fa); if (mine(b)) b.v += rel * .5 * wb * Math.max(0, fb); if ((a.me || b.me) && rel > 3) { Sound.play('bump'); shake = Math.max(shake, .12); } }
  }
}

/* ---------- Adversaires ---------- */
function brain(k, dt) {
  const c = { acc: true, brk: false, steer: 0, drift: false, turn: 1.6 }, { N } = world, far = 4 + Math.abs(k.v) * .17;
  // à l'approche d'un chemin : on le prend parfois, plus volontiers le raccourci avec un turbo en poche
  for (const w of world.ways) { const d = w.u0 - k.u; if (d > 0 && d < 24) { if (k.seen !== w) { k.seen = w; k.plan = Math.random() < (w.cut ? (k.item === 'piment' || k.item === 'trio' ? .8 : .3) : .5) ? w : null; } } else if (k.seen === w && (k.u > w.u1 || k.u < w.u0 - 40)) k.seen = k.plan = null; }
  const q = ahead(k, far), on = q.at === undefined ? null : k.way || k.plan, half = on ? on.road : ROAD;
  if ((k.laneT -= dt) <= 0) { k.laneT = 2 + Math.random() * 3; k.lane = (Math.random() - .5) * 9; if (!k.item && k.roll <= 0) for (const b of world.boxes) { const d = (b.i - k.u + N) % N; if (d > 6 && d < 40 && b.t <= 0 && (b.way || null) === k.way) { k.lane = pick([-6, -3, 0, 3, 6]); k.laneT = 2.2; break; } } }
  let cur = 0; for (let j = 2; j < 22; j += 4) cur += ahead(k, j).k / 5;
  let l = clamp(k.lane * (1 - Math.min(.7, Math.abs(cur) * 18)) + clamp(cur * 190, -5.5, 5.5), -half + 1.4, half - 1.4);
  for (const o of objs) if (o.kind === 'miel' && o.way === k.way) { const d = (o.u - k.u + N) % N; if (d < 18 && Math.abs(o.lat - l) < 2.4) l += (l > o.lat ? 1 : -1) * 3.2 * (l > 5 ? -1 : l < -5 ? -1 : 1); }
  if (!on) for (const g of world.gens) { const d = (g.i - k.u + N) % N; if (d < 22) { const x = g.at(world.clock + d * STEP / Math.max(8, k.v)); const r = (g.k.r || 2) + 1.4; if (Math.abs(x - l) < r) l = clamp(x + (x > 0 ? -r - 1 : r + 1), -ROAD + 1, ROAD - 1); } }
  const e = wrap(Math.atan2(q.x + q.rx * l - k.x, q.z + q.rz * l - k.z) - k.h); c.steer = clamp(-e * 3, -1, 1);
  if (Math.abs(e) > .7 && k.v > 16) c.acc = false;
  const hs = karts.filter(h => h.human && !h.done), gap = hs.length && !k.human ? (hs.reduce((t, h) => t + h.prog, 0) / hs.length - k.prog) * STEP : 0; c.rubber = LEVELS[sel.level].ai * k.skill * (1 + clamp(gap / 130, -1, 1) * .055);
  if (k.me) c.rubber = .95;
  k.garde = k.item ? (k.garde || 0) + dt : 0;
  if (k.garde > 8 && !k.done && k.spin <= 0) { // gardé trop longtemps : en tête, la balle part derrière et le reste est abandonné
    k.garde = 0; if (k.item === 'balle') useItem(k, k.pos === 1); else if (k.pos === 1 && ['abeille', 'reine'].includes(k.item)) k.item = null; else if (k.item !== 'abeille') useItem(k);
  } else if (k.item && !k.done && (k.useT -= dt) <= 0) {
    const f = order[k.pos - 2], g = f ? (f.prog - k.prog) * STEP : 99; const straight = Math.abs(cur) < .012;
    if (k.item === 'piment' || k.item === 'trio' ? straight : k.item === 'balle' ? g < 28 && straight : k.item === 'abeille' ? f && (!f.human || T - f.lastAim > 9) : true) { if (k.item === 'abeille' && f.human) f.lastAim = T; useItem(k); k.useT = 1.2; } else k.useT = .3;
  }
  if (Math.abs(k.v) < 3 && k.spin <= 0) { if ((k.slow += dt) > 2) { const p = k.q; k.x = p.x; k.z = p.z; k.h = k.va = p.h; k.v = 8; k.slow = 0; } } else k.slow = 0;
  return c;
}

/* ---------- Commandes ---------- */
const keys = {}, touch = { on: false, steer: 0, rear: false, drift: false, brk: false, item: false }, pad = {};
const MAP = { ArrowUp: 'acc', KeyW: 'acc', ArrowDown: 'brk', KeyS: 'brk', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'drift', ShiftLeft: 'item', ShiftRight: 'item', KeyE: 'item', Enter: 'item', KeyC: 'back', KeyX: 'rear' };
addEventListener('keydown', e => {
  if (state === 'menu' || !$('panel').hidden) { if (e.code === 'Escape' && !$('panel').hidden) { if (paused) setPause(false); else if (state === 'menu' ? !screen : online && !shown) $('panel').hidden = true; } return; }
  if (e.code === 'Escape' || e.code === 'KeyP') return setPause(true);
  if (e.code === 'KeyM') return toggleSound();
  const m = MAP[e.code]; if (!m) return; e.preventDefault(); if (e.repeat) return; keys[m] = true; if (m === 'item') keys.useNow = true; if (m === 'rear') tirArriere(); if (m === 'acc' || m === 'drift') pressed();
});
addEventListener('keyup', e => { const m = MAP[e.code]; if (m) keys[m] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (!online && (state === 'race' || state === 'grid')) setPause(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !online && (state === 'race' || state === 'grid')) setPause(true); });
function touchMode() { if (touch.on) return; touch.on = true; document.body.classList.add('touch'); $('touch').hidden = false; $('vol').hidden = !('DeviceOrientationEvent' in window); }
if (matchMedia('(pointer: coarse)').matches) touchMode();
addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touchMode(); }, true);
for (const [id, k] of [['t-drift', 'drift'], ['t-brake', 'brk']]) {
  const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); touch[k] = true; b.classList.add('on'); if (k === 'drift') pressed(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { touch[k] = false; b.classList.remove('on'); });
}
$('slot').addEventListener('pointerdown', e => { e.preventDefault(); keys.useNow = true; });
/* Tir derrière soi : joystick tiré vers l'arrière, frein tenu, ou touche X. Seule la balle se lance dans les deux sens. */
function tirArriere() { if (me && me.item === 'balle') keys.useNow = keys.rearNow = true; }
/* Joystick : il se place sous le pouce, n'importe où dans la moitié gauche, et suit s'il en sort. */
let stick = null; const RAY = 56, base = $('stick'), knob = $('knob');
function seat() { const s = base.offsetWidth / 2, w = W / zoom, h = H / zoom; base.style.left = clamp(stick.x, s, w - s) - s + 'px'; base.style.top = clamp(stick.y, s, h - s + 14) - s + 'px'; base.style.bottom = 'auto'; }
function aim(x, y) {
  let dx = x - stick.x, dy = y - stick.y; const d = Math.hypot(dx, dy);
  if (d > RAY * 1.6) { const e = d - RAY * 1.6; stick.x += dx / d * e; stick.y += dy / d * e; seat(); }
  if (d > RAY) { dx *= RAY / d; dy *= RAY / d; } const v = Math.abs(dx / RAY);
  touch.steer = v < .1 ? 0 : Math.sign(dx) * Math.min(1, Math.pow((v - .1) / .8, 1.15)); // petit jeu au centre, puis progressif
  touch.rear = dy > RAY * .5; // tiré vers l'arrière
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
}
/* Volant : on tourne le téléphone lui-même. L'angle est celui du bord de l'écran avec l'horizon, donc il marche téléphone droit comme presque à plat. */
let volant = false, capteur = 0, envers = false; // capteur : heure de la dernière mesure
const PLEIN = 30, JEU = 2.5, volantPossible = () => touch.on && 'DeviceOrientationEvent' in window, tenu = () => volant && Date.now() - capteur < 1000;
function incline(e) {
  if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return; const R = Math.PI / 180, b = e.beta * R, g = e.gamma * R, ux = -Math.cos(b) * Math.sin(g), uy = Math.sin(b); // le haut, vu du téléphone
  const o = window.screen.orientation, a = ((typeof window.orientation === 'number' ? window.orientation : o ? o.angle : 0) + (rotated ? 90 : 0)) * R; let sx = ux * Math.cos(a) - uy * Math.sin(a); const sy = ux * Math.sin(a) + uy * Math.cos(a);
  if (sy < -.5) envers = true; else if (sy > .5) envers = false; if (envers) sx = -sx; // certains téléphones comptent l'angle de l'écran dans l'autre sens
  const d = Math.asin(clamp(-sx, -1, 1)) / R, v = clamp((Math.abs(d) - JEU) / (PLEIN - JEU), 0, 1); capteur = Date.now(); if (stick) letGo();
  touch.steer = Math.sign(d) * Math.pow(v, 1.15); $('roue').style.transform = `rotate(${d.toFixed(1)}deg)`;
}
function majVolant() { document.body.classList.toggle('volant', volant); $('vol').hidden = !volantPossible(); $('vol').setAttribute('aria-pressed', String(volant)); $('vol-txt').textContent = volant ? 'Volant activé' : 'Volant désactivé'; }
function arretVolant() { volant = false; capteur = 0; touch.steer = 0; removeEventListener('deviceorientation', incline); majVolant(); }
async function mettreVolant(on, rappel) { // rappel : volant déjà choisi lors d'une partie précédente
  if (!on) { arretVolant(); save.volant = false; persist(); return ''; }
  const D = window.DeviceOrientationEvent; let ok = !!D; try { if (D && D.requestPermission) ok = await D.requestPermission() === 'granted'; } catch (x) { ok = false; }
  if (!ok) { arretVolant(); if (!rappel) { save.volant = false; persist(); } return 'Ton téléphone a refusé l\'accès aux mouvements. Ferme complètement le jeu, rouvre-le, puis choisis « Autoriser ».'; }
  letGo(); volant = true; capteur = 0; removeEventListener('deviceorientation', incline); addEventListener('deviceorientation', incline); majVolant();
  for (let i = 0; i < 15 && volant && !capteur; i++) await new Promise(r => setTimeout(r, 100));
  if (volant && !capteur) { arretVolant(); save.volant = false; persist(); return 'Ce téléphone ne donne pas son inclinaison au jeu. Tu peux continuer avec le joystick.'; }
  save.volant = volant; persist(); return '';
}
function letGo() { stick = null; touch.steer = 0; touch.rear = false; knob.style.transform = base.style.left = base.style.top = base.style.bottom = ''; base.classList.remove('held'); }
$('view').addEventListener('pointerdown', e => { if (!touch.on || tenu() || stick || state === 'menu' || px(e) > W * .55) return; stick = { id: e.pointerId, x: px(e) / zoom, y: py(e) / zoom }; base.classList.add('held'); seat(); });
addEventListener('pointermove', e => { if (stick && e.pointerId === stick.id) aim(px(e) / zoom, py(e) / zoom); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (stick && e.pointerId === stick.id) letGo(); });
document.addEventListener('contextmenu', e => { if (state !== 'menu') e.preventDefault(); });

/* Départ canon : appuyer sur l'accélérateur (ou Dérape) quand le « 1 » est affiché. */
let startPress = null; function pressed() { if (state === 'grid') startPress = count; }
function controls() {
  const g = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(Boolean), c = { acc: !!keys.acc, brk: !!keys.brk, steer: (keys.r ? 1 : 0) - (keys.l ? 1 : 0), drift: !!keys.drift, back: !!keys.back, use: !!keys.useNow, rear: !!keys.rearNow }; keys.useNow = keys.rearNow = false;
  if (touch.rear || keys.brk || volant && touch.brk) c.rear = true;
  if (volant && capteur && !tenu()) { touch.steer = 0; capteur = 0; } // plus de mesure : roues droites, et le joystick reprend la main
  if (touch.on) { if (touch.steer) c.steer = touch.steer; c.drift = c.drift || touch.drift; c.brk = c.brk || touch.brk; if (!c.brk) c.acc = true; }
  if (g) { const b = n => g.buttons[n] && g.buttons[n].pressed, x = g.axes[0] || 0; if (Math.abs(x) > .15) c.steer = x; if ((g.axes[1] || 0) > .5 || b(13)) c.rear = true; if (b(14)) c.steer = -1; if (b(15)) c.steer = 1; const a = b(0) || b(7); if (a && !pad.a) pressed(); pad.a = a; c.acc = c.acc || a; c.brk = c.brk || b(1) || b(6); c.drift = c.drift || b(5); const u = b(2) || b(4); if (u && !pad.u) c.use = true; pad.u = u; c.back = c.back || b(3); const s = b(9); if (s && !pad.s) setPause(!paused); pad.s = s; }
  if (c.brk) c.acc = false; return c;
}

/* ---------- Boucle de simulation ---------- */
function step(dt) {
  T += dt;
  if (fete) stepFete(dt);
  if (state === 'grid') {
    const was = Math.ceil(count); count = online ? (online.at - Net.now()) / 1000 : count - dt; const n = Math.ceil(count);
    if (n !== was && n > 0 && n <= 3) { say(String(n), 1); Sound.play('beep'); }
    if (count <= 0) { state = 'race'; say('Partez !', 1); Sound.play('go'); Sound.music(world.def.music); if (startPress !== null && startPress < .85) boost(me, 1.2); for (const k of karts) if (!k.me && Math.random() < .3) k.boost = .7; }
    for (const k of karts) k.rev = Math.random() * .03;
  } else if (state === 'race' || state === 'end') {
    raceT = online ? Math.max(0, (Net.now() - online.at) / 1000) : raceT + dt; const c = controls();
    for (const k of karts) { if (!mine(k)) stepRemote(k, dt); else if (k.me && !k.done && !auto) { if (c.use) useItem(k, c.back || c.rear); stepKart(k, c, dt); } else stepKart(k, brain(k, dt), dt); }
    world.clock = raceT; look = c.back && state === 'race'; vise = c.rear || c.back; collide(); stepObjs(dt); rank(); if (online) sendState(dt);
    if (state === 'end' && (endT -= dt) <= 0 && $('panel').hidden) results();
  }
  shake = Math.max(0, shake - dt); stepPuffs(dt);
}
let auto = false;
function finish(k) {
  k.done = ++finishers; k.time = raceT; if (online && mine(k)) { arrivees.set(k.id, { n: 'fin', r: online.at, k: k.id, t: k.time, b: k.best }); annonce(); } rank(); refreshResults(); if (!k.me) return;
  state = 'end'; endT = 2.6; Sound.music(null); Sound.play(k.pos <= 3 ? 'win' : 'lose'); say(k.pos === 1 && !(online && Net.silence > 700) ? 'Victoire !' : 'Arrivée !', 2.4);
  const id = world.def.id, b = save.best[id] || {}; k.record = !b.t || raceT < b.t; save.best[id] = { t: Math.min(b.t || 1e9, raceT), lap: Math.min(b.lap || 1e9, k.best) }; persist();
  if (k.pos <= 3) for (let i = 0; i < 90; i++) puff(k.x + (Math.random() - .5) * 16 + Math.sin(k.h) * 14, k.y + 6 + Math.random() * 7, k.z + (Math.random() - .5) * 16 + Math.cos(k.h) * 14, pick(['#ff4b3e', '#ffd23f', '#1fb5ff', '#58b947', '#ff5fa0']), .2, 2.6, (Math.random() - .5) * 3, -1, (Math.random() - .5) * 3, 1.5);
}

/* ---------- Jeu en ligne ----------
   Chacun simule son kart et envoie sa position 20 fois par seconde ; les karts des autres sont prolongés
   entre deux envois. C'est toujours le propriétaire d'un kart qui décide s'il est touché. */
let online = null, sendT = 0, resync = 0, shown = false;
const mine = k => !online || k.me || online.drv[k.id] === Net.pid;
const emit = e => { if (online) { const k = karts.find(q => q.id === e.k); if (k && mine(k)) Net.send({ t: 'e', e }); } };
const f2 = v => Math.round(v * 100) / 100, f3 = v => Math.round(v * 1000) / 1000;
function sendState(dt) {
  if (resync > 0) { resync -= dt; return; } if ((sendT -= dt) > 0) return; sendT = .05; if (Net.plein) return; const t = Math.round(Net.now()); // réseau bouché : pas de file d'attente de vieilles positions
  Net.send({ t: 's', k: karts.filter(mine).map(k => [t, k.id, f2(k.x), f2(k.y), f2(k.z), f3(wrap(k.h)), f3(wrap(k.va)), f2(k.v), f2(k.st), k.dr, f2(k.charge), (k.boost > 0 ? 1 : 0) | (k.shield > 0 ? 2 : 0) | (k.small > 0 ? 4 : 0) | (k.inv > 0 ? 8 : 0) | (k.grounded ? 16 : 0) | (k.trick ? 32 : 0) | (k.glide ? 64 : 0) | (k.fus > 0 ? 128 : 0), f2(k.prog), f2(k.u), k.lap, f2(k.vy)]) });
}
Net.on.s = m => {
  if (!online || !Array.isArray(m.k)) return;
  for (const a of m.k) { const k = karts.find(q => q.id === a[1]); if (!k || a.length !== 16) continue; const own = online.drv[k.id] === Net.pid; if (own) continue; if (k.net && a[0] <= k.net.t) continue;
    const [t, , x, y, z, h, va, v, st, dr, charge, fl, prog, u, lap, vy] = a, n = k.net = { t, x, y, z, h, va, v, vy, prog, u, age: 0 }; if (k.me) continue; // mon kart conduit par un autre pendant mon absence
    Object.assign(k, { st, dr: Math.sign(dr), charge, lap, grounded: !!(fl & 16), trick: fl & 32 ? 1 : 0, glide: fl & 64 ? 1 : 0 }); if (fl & 1) k.boost = Math.max(k.boost, .2); else k.boost = 0; k.shield = fl & 2 ? 2 : 0; k.small = fl & 4 ? .3 : 0; k.inv = fl & 8 ? .3 : 0; k.fus = fl & 128 ? .4 : 0; for (let r = clamp((Net.now() - t) / 1000, 0, 1.2); r > 0; r -= .05) lead(n, Math.min(r, .05), k); }
};
function lead(n, dt, k) { // prolonge le dernier mouvement connu
  const { N, at } = world; n.age += dt; if (online && Net.silence > 700) n.v += (VMAX * .93 * LEVELS[sel.level].v - n.v) * damp(1.5, dt); else if (n.age > 1.2) n.v *= Math.exp(-2.5 * dt); // si c'est notre réseau qui est coupé, les autres continuent leur course
  // sans nouvelles, on suppose qu'il suit sa route (piste ou raccourci) au lieu de filer tout droit
  if (n.age > .12 && k.spin <= 0) {
    const r = k.way && onWay(k.way, n.x, n.z, k.wi - 14, k.wi + 14), W = r && !r.end ? k.way : null, u = W ? r.u : n.u, pt = d => (W && u + d < W.n - 1 ? W.Q[Math.max(0, Math.round(u + d))] : at(W ? W.u1 : u + d)), dh = wrap(pt(4).h - pt(0).h) * n.v * dt / STEP / 4;
    const s = Math.min(1, (n.age - .12) * 5), q = pt(0), w = k.dr ? (.92 + .74 * k.st * k.dr) * k.dr : k.st * 1.3, t = (1 - s) * -w * dt * .85 + s * (dh + wrap(q.h - n.va) * damp(3, dt)); n.h += t; n.va += t;
    const l = (n.x - q.x) * q.rx + (n.z - q.z) * q.rz, o = Math.abs(l) - (W ? W.road : ROAD) + 1; if (s === 1 && o > 0) { const c = Math.sign(l) * o * damp(4, dt); n.x -= q.rx * c; n.z -= q.rz * c; }
  }
  else if (k.spin <= 0) { const w = k.dr ? (.92 + .74 * k.st * k.dr) * k.dr : k.st * 1.3; n.h -= w * dt * .85; n.va -= w * dt * .85; }
  n.x += Math.sin(n.va) * n.v * dt; n.z += Math.cos(n.va) * n.v * dt; n.prog += n.v * dt / STEP; n.u = (n.u + n.v * dt / STEP + N) % N; if (!k.grounded) { n.vy -= GRAV * dt; n.y += n.vy * dt; }
}
function stepRemote(k, dt) {
  const n = k.net; if (!n) return; lead(n, dt, k);
  if (k.spin > 0) { k.spin -= dt; k.spinA = Math.max(0, k.spin) / 1.15 * Math.PI * 4; } for (const q of ['boost', 'small', 'inv', 'fus']) k[q] = Math.max(0, k[q] - dt * .5);
  if (Math.hypot(n.x - k.x, n.z - k.z) > 32) { k.x = n.x; k.z = n.z; k.h = n.h; }
  // le kart avance à sa vitesse connue et rejoint en douceur sa vraie place : vite s'il en est loin, sans trembler s'il en est près
  k.v += (n.v - k.v) * damp(12, dt); k.va += wrap(n.va - k.va) * damp(12, dt); k.x += Math.sin(n.va) * n.v * dt; k.z += Math.cos(n.va) * n.v * dt; const a = damp(2.5 + Math.min(9, Math.hypot(n.x - k.x, n.z - k.z) * 1.1), dt); k.x += (n.x - k.x) * a; k.z += (n.z - k.z) * a; k.h += wrap(n.h - k.h) * damp(10, dt);
  k.i = ((Math.round(n.u) % world.N) + world.N) % world.N; locate(k); k.prog = n.prog; k.gy = floor(k); k.off = offRoad(k) && k.grounded; k.y = k.grounded && !(k.fus > 0) ? k.gy : Math.max(k.gy, k.y + (n.y - k.y) * damp(16, dt)); trail(k, dt);
}
Net.on.e = m => {
  const e = m.e, k = online && karts.find(q => q.id === e.k); if (!k) return;
  if (e.n === 'box' && world.boxes[e.i]) { const b = world.boxes[e.i]; if (b.t <= 0) burst(b.x, b.y, b.z, ['#ffd23f', '#ff5fa0', '#27a7e0'], 10, 6, .22, .6); b.t = 4; }
  else if (e.n === 'coin' && world.coins[e.i]) world.coins[e.i].t = 12;
  else if (e.n === 'use' && ['miel', 'balle', 'abeille', 'orage', 'reine'].includes(e.it) && [e.x, e.z, e.h, e.v, e.pos].every(Number.isFinite) && objs.length < 80) launch(k, e);
  else if (e.n === 'hit') { burst(k.x, k.y + 1, k.z, e.r ? ['#fff', '#ffd23f'] : ['#8fe9ff', '#fff'], 14, 8); if (e.r) k.spin = 1.15; }
  else if (e.n === 'die') { const o = objs.find(q => q.o === e.o); if (o) { struck(o, k, e.r); o.dead = true; burst(o.x, o.y, o.z, ['#fff', '#ffd23f'], 8, 5, .25, .5); scene.remove(o.mesh); } }
  else if (e.n === 'boum' && [e.x, e.y, e.z].every(Number.isFinite)) { const o = objs.find(q => q.o === e.o && !q.dead); if (o) { o.tgt = k; explose(o, e.x, e.y, e.z); } }
};
/* Arrivées : répétées chaque seconde jusqu'à la réponse du serveur, pour survivre à une coupure. Le serveur donne à tous le même classement. */
const arrivees = new Map(), annonce = () => { for (const e of arrivees.values()) Net.send({ t: 'e', e }); };
setInterval(annonce, 1000);
Net.on.fin = m => {
  for (const [id, e] of arrivees) if (e.r !== m.at || (online && me.id === id ? m.par[id] : m.fin[id])) arrivees.delete(id);
  if (!online || online.at !== m.at) return;
  for (const k of karts) if (!k.me && Number.isFinite(m.fin[k.id])) { if (!k.done) k.done = ++finishers; k.time = m.fin[k.id]; k.best = m.tour[k.id] || k.best; }
  rank(); refreshResults();
};
Net.on.drv = m => { if (online) online.drv = m.drv; };
Net.on.go = m => {
  arrivees.clear();
  const g = m.grid, own = g.find(x => x.pid === Net.pid); if (!own) return; choix = false; flat = false; resize(); const names = {}, looks = {}; for (const x of g) if (x.pid) { names[x.id] = String(x.name); looks[x.id] = cleanLook(x.look); }
  sel.level = m.level; sel.racer = own.id; online = { at: m.at, drv: Object.fromEntries(g.map(x => [x.id, x.pid || -1])) }; gp = null; shown = false; startRace(m.track, g.map(x => x.id), names, looks); count = (m.at - Net.now()) / 1000;
};
Net.on.cut = () => { Net.coupe = true; if (online) say('Connexion perdue, retour en cours', 6, true); };
Net.on.you = () => { if (online && Net.coupe) say('Connexion retrouvée', 1.5, true); Net.coupe = false; };
Net.on.lost = () => { const was = online || screen === 'lobby'; online = null; if (was) { menu(); entry('La connexion au salon est perdue. Tu peux le rejoindre avec son code.'); } };
Net.on.err = m => { if (screen === 'entry') entry(m.m); };
Net.on.room = m => { const p = m.players.find(q => q.pid === Net.pid); if (!p) return; if (online) { refreshResults(); return; } if (fete) { if (m.champ && m.champ.n >= m.champ.len) return lobby(); menu(); } if (m.state === 'race' && p.race && screen !== 'lobby') return; const moved = sel.racer !== p.racer || (sel.track !== m.track); sel.racer = p.racer; sel.track = m.track; sel.level = m.level; if (moved || screen !== 'lobby') preview(); lobby(); };

const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
let screen = '';
function entry(err = '') {
  screen = 'entry'; if (!flat) { flat = true; resize(); } const inv = (new URLSearchParams(location.search).get('salon') || '').replace(/\D/g, '').slice(0, 4), keep = $('on-name') ? $('on-name').value : save.name || '', kc = $('on-code') ? $('on-code').value : inv;
  $('card').innerHTML = `<h3>Jouer en ligne</h3><p>Jusqu'à 8 joueurs, chacun sur son écran.</p><p id="on-err" role="alert" ${err ? '' : 'hidden'}>${esc(err)}</p><label for="on-name">Ton prénom ou pseudo</label><input id="on-name" maxlength="12" autocomplete="nickname" value="${esc(keep)}"><label for="on-code">Code du salon d'un ami</label><div class="duo"><input id="on-code" maxlength="4" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="1234" value="${esc(kc)}"><button id="on-join" class="big">Rejoindre</button></div><div class="row"><button id="on-create" class="big alt">Créer un salon</button><button id="on-back" class="link">Retour au menu</button></div>`;
  $('panel').hidden = false; $('on-back').onclick = () => { Net.leave(); closeOnline(); };
  const go = async (o, b) => { save.name = $('on-name').value.trim().slice(0, 12); persist(); Sound.init(); for (const x of $('card').querySelectorAll('button')) x.disabled = true; b.textContent = 'Connexion…'; const slow = setTimeout(() => { b.textContent = 'Le serveur se réveille…'; }, 3500);
    let ok = false; for (let i = 0; i < 5 && !ok && screen === 'entry'; i++) { try { await Net.connect(); ok = true; } catch (e) { if (!/^https?:$/.test(location.protocol) || i === 0 && !(await serverHere())) break; await new Promise(z => setTimeout(z, 3000)); } } clearTimeout(slow);
    if (ok) Net.send(Object.assign({ name: save.name || 'Joueur', racer: sel.racer, looks: RACERS.map((_, i) => myLook(i)), track: sel.track % CUP, level: sel.level }, o)); else if (screen === 'entry') entry('Pas de serveur de jeu à cette adresse. Ouvre le jeu depuis l\'adresse du serveur, qui se termine par /kart/.'); };
  $('on-create').onclick = e => go({ t: 'create' }, e.currentTarget); $('on-join').onclick = e => { const code = $('on-code').value; if (code.length !== 4) return entry('Le code du salon fait 4 chiffres.'); go({ t: 'join', code }, e.currentTarget); };
  $('on-code').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
  $('on-code').onkeydown = e => { if (e.key === 'Enter') $('on-join').click(); };
}
const serverHere = () => fetch('ping').then(r => r.ok, () => false);
function closeOnline() { screen = ''; choix = false; flat = false; resize(); $('panel').hidden = true; menu(); }
function champLobby(r) { // entre deux courses d'un championnat en ligne
  screen = 'lobby'; if (flat) { flat = false; resize(); } const c = r.champ, h = Net.host, busy = r.state === 'race', end = c.n >= c.len, boss = r.players.find(p => p.pid === r.host), wait = t => `<p class="wait">${t}</p>`, who = esc(boss ? boss.name : 'L\'hôte');
  const l = c.list.map(x => { const p = r.players.find(q => q.pid === x.pid); return { ...x, name: p ? p.name : RACERS[x.id].name, img: face(x.id, p && p.look), me: x.pid === Net.pid, gain: end ? 0 : x.gain }; }), p = l.findIndex(x => x.me) + 1, circuits = c.tracks;
  const key = [r.code, r.host, ...l.map(x => x.pts)].join(); if (end && champLobby.fete !== key) { // la remise de la coupe, une seule fois
    champLobby.fete = key; $('panel').hidden = true; return ceremony(c.list.slice(0, 3).map(x => { const q = r.players.find(y => y.pid === x.pid); return dress(RACERS[x.id], q ? q.look : botLook(x.id)); }), l[0].name, () => { if (Net.room && Net.room.champ) champLobby(Net.room); });
  }
  if (fete && fete.then) return; // la cérémonie n'est pas finie
  $('card').innerHTML = `<div class="final"><div>${end ? `<h3>${p === 1 ? 'Tu es champion !' : `${esc(l[0].name)} gagne le championnat`}</h3>${podium(l)}` : `<h3>Championnat</h3><p>${c.n ? `${c.n} course${c.n > 1 ? 's' : ''} sur ${c.len}. Tu es ${place(p)}.` : `${c.len} courses.`} Code du salon : <b>${esc(r.code)}</b></p>${steps(circuits, c.n)}`}
    <div class="row">${busy ? wait('Une course est en cours, la suivante arrive.') : h ? `<button id="ch-go" class="big">${end ? 'Nouveau départ' : 'Course suivante'}</button>` : wait(end ? `${who} peut relancer une partie.` : `${who} va lancer la suite.`)}</div><div class="row">${h && !end && !busy ? '<button id="ch-stop" class="link">Arrêter le championnat</button>' : ''}<button id="lob-out" class="link">Quitter le salon</button></div></div>${table(l)}</div>`;
  $('card').classList.add('wide'); $('panel').hidden = false; $('lob-out').onclick = () => { Net.leave(); closeOnline(); }; const stop = () => Net.send({ t: 'stop' });
  if ($('ch-go')) $('ch-go').onclick = () => { full(); if (end) stop(); else Net.send({ t: 'start' }); }; if ($('ch-stop')) $('ch-stop').onclick = stop;
}
/* Choix de la voiture dans le salon : même tableau que dans le garage. */
let choix = false;
function carPick() {
  const focus = document.activeElement && document.activeElement.id, top = $('card').scrollTop;
  $('card').innerHTML = `<div class="tete"><h3>Ta voiture</h3><button id="car-ok" class="big">C'est bon</button></div>${carBoard('c', dress(RACERS[sel.racer], myLook(sel.racer)))}`;
  $('card').classList.add('wide'); $('panel').hidden = false; $('card').scrollTop = top; if (focus && $(focus)) $(focus).focus({ preventScroll: true });
  bindCar('c', () => { Net.send({ t: 'set', looks: RACERS.map((_, i) => myLook(i)) }); carPick(); }); $('car-ok').onclick = () => { Sound.play('ui'); choix = false; lobby(); };
}
function lobby() {
  const r = Net.room; if (!r) return; if (r.champ) return champLobby(r); screen = 'lobby'; if (flat) { flat = false; resize(); } const h = Net.host, me_ = r.players.find(p => p.pid === Net.pid), taken = new Map(r.players.map(p => [p.racer, p])), busy = r.state === 'race', dis = h ? '' : 'disabled', alone = r.players.length < 2 && !r.bots;
  if (choix && !busy) return carPick(); choix = false;
  const boss = r.players.find(p => p.pid === r.host), focus = document.activeElement && document.activeElement.id, top = $('card').scrollTop;
  $('card').innerHTML = `<div id="lob"><div><div class="code"><span>Code du salon</span><b>${esc(r.code)}</b><button id="lob-inv" class="big alt">Copier le lien</button></div><ul>${[...Array(8)].map((_, i) => { const p = r.players[i]; return p ? `<li class="${p === me_ ? 'me' : ''}"><img src="${face(p.racer, p.look)}" alt=""><span>${esc(p.name)}</span><small>${!p.on ? 'déconnecté' : p.pid === r.host ? 'hôte' : ''}</small></li>` : '<li class="free">Place libre</li>'; }).join('')}</ul></div>
    <div><div class="tete"><h3>Ton pilote</h3><button id="lob-car" class="big gold" ${busy ? 'disabled' : ''}>Ma voiture : ${BODIES[save.auto[0]].name}</button></div><div id="lob-r">${RACERS.map((x, i) => { const p = taken.get(i); return `<button id="lr-${i}" style="--c:${x.kart}" aria-label="${x.name}" aria-pressed="${p === me_}" ${busy || p && p !== me_ ? 'disabled' : ''}><img src="${face(i, p ? p.look : myLook(i))}" alt=""></button>`; }).join('')}</div>
    <div class="seg mode">${[[1, '1 course'], [3, '3 courses'], [6, '6 courses'], [10, '10 courses']].map(([n, t]) => `<button id="lm-${n}" aria-pressed="${(r.races || 1) === n}" ${dis}>${t}</button>`).join('')}</div>${r.races > 1 ? `<p class="hasard">${r.races === 10 ? 'Les 10 circuits, dans un ordre' : `${r.races} circuits tirés`} au hasard</p>` : `<div class="seg six">${TRACKS.map((t, i) => `<button id="lt-${i}" class="pic" style="--pic:url(img/mini${i + 1}.jpg)" aria-pressed="${r.track === i}" ${dis}>${t.name}</button>`).join('')}</div>`}<div class="seg">${LEVELS.map((t, i) => `<button id="ll-${i}" aria-pressed="${r.level === i}" ${dis}>${t.name}</button>`).join('')}</div><div class="seg"><button id="lb-1" aria-pressed="${r.bots}" ${dis}>Avec robots</button><button id="lb-0" aria-pressed="${!r.bots}" ${dis}>Entre nous</button></div>
    <div class="row">${busy ? '<p class="wait">Une course est en cours, la prochaine arrive.</p>' : h ? `<button id="lob-go" class="big" ${alone ? 'disabled' : ''}>${alone ? 'Il faut 2 joueurs' : r.races > 1 ? 'C\'est parti !' : 'Lancer la course'}</button>` : `<p class="wait">${esc(boss ? boss.name : 'L\'hôte')} va lancer la course.</p>`}<button id="lob-out" class="link">Quitter le salon</button></div></div></div>`;
  $('card').classList.add('wide'); $('panel').hidden = false; $('card').scrollTop = top; if (focus && $(focus)) $(focus).focus({ preventScroll: true });
  $('lob-car').onclick = () => { Sound.play('ui'); choix = true; carPick(); };
  RACERS.forEach((_, i) => { $('lr-' + i).onclick = () => { save.racer = i; persist(); Net.send({ t: 'set', racer: i }); }; }); if (r.races === 1) TRACKS.forEach((_, i) => { $('lt-' + i).onclick = () => Net.send({ t: 'set', track: i }); }); LEVELS.forEach((_, i) => { $('ll-' + i).onclick = () => Net.send({ t: 'set', level: i }); });
  for (const n of [1, 3, 6, 10]) $('lm-' + n).onclick = () => Net.send({ t: 'set', races: n });
  $('lb-1').onclick = () => Net.send({ t: 'set', bots: true }); $('lb-0').onclick = () => Net.send({ t: 'set', bots: false }); if ($('lob-go')) $('lob-go').onclick = () => { full(); Net.send({ t: 'start' }); };
  $('lob-out').onclick = () => { Net.leave(); closeOnline(); };
  $('lob-inv').onclick = async e => { const b = e.currentTarget, url = location.href.split(/[?#]/)[0] + '?salon=' + r.code; try { if (touch.on && navigator.share) await navigator.share({ title: 'Zinzin Kart', text: 'Rejoins ma course !', url }); else { await navigator.clipboard.writeText(url); b.textContent = 'Lien copié'; } } catch (x) { if (x.name !== 'AbortError') b.textContent = 'Donne le code ' + r.code; } };
}
function toLobby() { Net.send({ t: 'out' }); online = null; sel.track = Net.room ? Net.room.track : 0; menu(); lobby(); }
function refreshResults() { if (online && shown) results(); }
/* Plein écran et verrouillage paysage là où le téléphone le permet (Android). */
/* Plein écran : au premier appui dans un salon ou une course, sauf si le joueur en est sorti exprès. Sur iPhone, seule l'icône de l'écran d'accueil le permet. */
let sorti = false;
const plein = () => document.fullscreenElement || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
const boutonPlein = () => { $('fs').hidden = !!plein() || self !== top; };
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) sorti = true; boutonPlein(); });
addEventListener('pointerup', e => { if (e.pointerType === 'touch' && !sorti && (Net.room || state !== 'menu')) full(); }); boutonPlein();
$('fs').onclick = () => {
  Sound.init(); Sound.play('ui'); if (document.documentElement.requestFullscreen) { sorti = false; return full(true); }
  panel('<h3>Plein écran sur iPhone</h3><p>Dans Safari, touche <b>Partager</b> (le carré avec une flèche), puis <b>Sur l\'écran d\'accueil</b>.</p><p>Ouvre ensuite le jeu avec sa nouvelle icône : il prend tout l\'écran.</p>', [['Compris', () => { $('panel').hidden = true; }]]);
};
function full(force) { if (!(touch.on || force) || !document.documentElement.requestFullscreen || document.fullscreenElement) return; document.documentElement.requestFullscreen().then(() => window.screen.orientation && window.screen.orientation.lock && window.screen.orientation.lock('landscape')).catch(() => {}); }

/* ---------- Affichage des karts ---------- */
function pose(k, dt) {
  const m = k.m, hf = floor(k, 1.2 / STEP), hb = floor(k, -.6), al = Math.cos(wrap(k.h - k.q.h));
  k.sq += (1 - k.sq) * damp(9, dt); k.vis += ((k.dr ? -k.dr * .3 : 0) - k.vis) * damp(10, dt);
  m.root.position.set(k.x, k.y + (state === 'grid' ? k.rev || 0 : 0), k.z); m.root.rotation.y = k.h + k.vis + (k.spin > 0 ? k.spinA : 0);
  const pitch = k.grounded ? -Math.atan2(hf - hb, 2.4) * al : clamp(-k.vy * .025, -.3, .3); m.tilt.rotation.x += (pitch - m.tilt.rotation.x) * damp(12, dt || .1); m.tilt.rotation.z += (k.st * .06 * Math.min(1, Math.abs(k.v) / 20) + (k.dr ? k.dr * .07 : 0) - m.tilt.rotation.z) * damp(8, dt);
  if (k.trick) k.trA = Math.min(1, (k.trA || 0) + dt * 2.6); else k.trA = 0; if (k.trA) m.root.rotation.y += k.trA * Math.PI * 2;
  const s = k.small > 0 ? .55 : 1; k.sc = lerp(k.sc || 1, s, damp(9, dt)); m.root.scale.set(k.sc * (2 - k.sq), k.sc * k.sq, k.sc * (2 - k.sq));
  k.rot += k.v * dt / .38; m.wheels.forEach((w, i) => { w.w.rotation.x = k.rot; if (i < 2) w.g.rotation.y = -k.st * .42; }); m.sw.rotation.z = -k.st * 1.1;
  m.head.rotation.set(0, -k.st * .35 + (k.me && state === 'menu' ? Math.sin(T * 1.3) * .2 : 0), k.st * .12); m.head.position.y = 1.62 + (state === 'menu' ? Math.sin(T * 2.6 + k.id) * .02 : 0);
  m.bubble.visible = k.shield > 0 && (k.shield > 1.5 || Math.sin(T * 20) > 0); m.flames.visible = k.boost > 0; if (k.boost > 0) m.flames.children.forEach(x => { x.scale.set(1, .9 + Math.random() * .6, 1); });
  if (k.fus > 0 && !k.rocket) { k.rocket = new THREE.Mesh(geoOf('fusee'), itemMat); k.rocket.castShadow = true; k.rocket.position.set(0, .35, .1); k.rocket.scale.set(1.25, 1.1, 1.25); k.m.tilt.add(k.rocket); } if (k.rocket) k.rocket.visible = k.fus > 0;
  m.tilt.visible = !(k.inv > 0 && !(k.fus > 0) && k.spin <= 0 && Math.sin(T * 34) > .3);
  k.gl = lerp(k.gl || 0, k.glide && !k.grounded ? 1 : 0, damp(12, dt)); if (k.gl > .02 && !k.wing) { k.wing = new THREE.Mesh(voile(k.r.kart), PAINT()); k.wing.position.set(0, 1.9, -.3); k.wing.castShadow = true; m.tilt.add(k.wing); } if (k.wing) { k.wing.visible = k.gl > .02; k.wing.scale.set(k.gl, k.gl, k.gl); k.wing.rotation.z = -k.st * .18; }
  k.blob.position.set(k.x, k.gy + .07, k.z); k.blob.rotation.set(0, k.h, 0);
}
/* ---------- Remise de la coupe ---------- */
let fete = null;
function ceremony(top, name, then) { // top : pilotes habillés du 1er au 3e ; then : écran affiché ensuite
  stopFete(); for (const o of objs) scene.remove(o.mesh); objs = []; for (const k of karts) k.m.root.visible = k.blob.visible = false; puffs.forEach(p => { p.t = 0; });
  const p = world.at(11), f = makeFete(top); f.group.position.set(p.x, p.y, p.z); f.group.rotation.y = p.h; scene.add(f.group); fete = { ...f, p, t: 0, then, conf: 0, feu: 3.4, won: false }; state = 'fete';
  Sound.music(null); Sound.engine(-1, 0, 0); $('menu').hidden = $('hud').hidden = $('panel').hidden = $('poster').hidden = true; document.body.classList.remove('in-menu'); $('fete').hidden = false; $('fete').classList.remove('on'); $('fete').querySelector('b').textContent = name;
}
function endFete() { if (!fete || !fete.then) return; const f = fete.then; fete.then = null; if (!fete.won) { fete.won = true; fete.t = Math.max(fete.t, 3.6); } $('fete').hidden = true; f(); }
function stopFete() { if (!fete) return; scene.remove(fete.group); fete.group.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); fete = null; $('fete').hidden = true; for (const k of karts) k.m.root.visible = k.blob.visible = true; if (state === 'fete') state = 'menu'; }
$('fete').onclick = endFete; addEventListener('keydown', e => { if (fete && fete.then && ['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); endFete(); } }, true);
function stepFete(dt) {
  const f = fete, p = f.p, cols = ['#ff4b3e', '#ffd23f', '#1fb5ff', '#58b947', '#ff5fa0', '#ffffff'], put = (x, y, z) => [p.x + x * Math.cos(p.h) + z * Math.sin(p.h), p.y + y, p.z - x * Math.sin(p.h) + z * Math.cos(p.h)]; f.t += dt; f.update(f.t);
  if (f.t >= f.lift + .45 && !f.won) { f.won = true; Sound.play('win'); $('fete').classList.add('on'); for (const x of [-3.6, 3.6]) burst(...put(x, .6, 1.2), cols, 34, 13, .2, 1.8); burst(...put(0, f.haut + .7, .4), ['#fff', '#ffe08a'], 16, 5, .16, .7); }
  if (f.won) { for (f.conf += dt * 34; f.conf > 1; f.conf--) puff(...put((Math.random() - .5) * 11, 6.4 + Math.random() * 1.5, (Math.random() - .6) * 6), pick(cols), .15, 3.6, (Math.random() - .5) * 1.4, -1.7 - Math.random(), (Math.random() - .5) * 1.4);
    if ((f.feu -= dt) < 2.6) { f.feu = 3.4 + Math.random(); burst(...put((Math.random() - .5) * 18, 9 + Math.random() * 3, -14), [pick(cols), '#fff'], 30, 10, .4, 1.3); } }
  if (f.t > 8.5) endFete();
}
function camFete() { // vue large, on s'approche du champion, puis contre-plongée quand la coupe monte
  const f = fete, t = f.t, s = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, a = s(t / 2.2), b = s((t - 2.4) / 1), c = s((t - 4.2) / 2.2), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, far = Math.max(1, 1.45 / cam.aspect);
  let ang = calm ? .2 : lerp(lerp(-1.05, .3, a), -.12, b), d = lerp(lerp(13, 5.6, a), 6.5, b), y = lerp(lerp(6, 2.7, a), 1.5, b), ly = lerp(lerp(1.6, 2.4, a), 3.1, b); ang = lerp(ang, calm ? .2 : Math.sin((t - 4.2) * .32) * .5, c); d = lerp(d, 9.4, c) * far; y = lerp(y, 2.6, c); ly = lerp(ly, 2.35, c);
  const h = f.p.h + ang; cam.clearViewOffset(); cam.position.set(f.p.x + Math.sin(h) * d, f.p.y + y, f.p.z + Math.cos(h) * d); cam.lookAt(f.p.x, f.p.y + ly, f.p.z); cam.fov = 48; cam.updateProjectionMatrix();
}
function camera(dt) {
  if (fete) return camFete();
  const portrait = cam.aspect < .8, w = world, r = me.m.root;
  let fov = 62;
  if (state === 'menu') { const a = me.h + .62 + Math.sin(T * .35) * .3, d = portrait ? 7.6 : 7.2; cam.position.set(me.x + Math.sin(a) * d, me.y + 2.3, me.z + Math.cos(a) * d); const low = H <= 520 && W > H; cam.lookAt(me.x, me.y + (portrait ? -.5 : low ? .9 : -.35), me.z); fov = portrait ? 58 : 46; if (low) cam.setViewOffset(W, H, W * .31, 0, W, H); else cam.clearViewOffset(); }
  else {
    cam.clearViewOffset();
    if (state === 'end') { const a = me.h + 2.4 + T * .3, d = 9; camPos.set(me.x + Math.sin(a) * d, me.y + 3.4, me.z + Math.cos(a) * d); cam.position.lerp(camPos, damp(4, dt)); cam.position.y = Math.max(cam.position.y, me.gy + 1.5); cam.lookAt(me.x, me.y + 1, me.z); }
    else {
      camH += wrap(lerp(me.va, me.va + wrap(me.h - me.va), .55) - camH) * damp(6.5, dt); const h = camH + (look ? Math.PI : 0), d = portrait ? 8.4 : 7.4, up = portrait ? 4.1 : 3.3;
      const intro = state === 'grid' ? Math.max(0, count - 2.6) : 0; // travelling d'arrivée sur la grille
      camY += (me.y - camY) * damp(9, dt); if (state === 'grid') camY = me.y;
      cam.position.set(me.x - Math.sin(h + intro * .9) * (d + intro * 7), camY + up + intro * 4, me.z - Math.cos(h + intro * .9) * (d + intro * 7));
      if (shake > 0) { cam.position.x += (Math.random() - .5) * shake * .9; cam.position.y += (Math.random() - .5) * shake * .9; }
      cam.lookAt(me.x + Math.sin(h) * 5, camY + 1.3, me.z + Math.cos(h) * 5);
      fov = (portrait ? 74 : 62) + clamp(me.v - 20, 0, 30) * .35 + (me.fus > 0 ? 12 : me.boost > 0 ? 7 : 0);
    }
  }
  if (Math.abs(cam.fov - fov) > .05) { cam.fov += (fov - cam.fov) * damp(5, dt || 1); } cam.updateProjectionMatrix();
}
let camY = 0;

/* ---------- Affichage tête haute ---------- */
let msgT = 0; function say(t, d, small) { const m = $('msg'); m.textContent = t; m.className = ''; void m.offsetWidth; m.className = 'pop' + (small ? ' small' : ''); msgT = d; }
const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`, set = (e, v) => { if (e._v !== v) { e._v = v; e.textContent = v; } };
let mapBase = null, mapXY = null;
function drawMapBase() {
  const { P, N } = world, xs = P.map(p => p.x), zs = P.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), s = 224 / Math.max(x1 - x0, z1 - z0);
  mapXY = p => [130 + (p.x - (x0 + x1) / 2) * s, 130 + (p.z - (z0 + z1) / 2) * s]; mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = 260; const c = mapBase.getContext('2d');
  c.lineJoin = 'round'; for (const [w, col] of [[20, 'rgba(42,26,46,.85)'], [11, '#fff']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); P.forEach((p, i) => { const [x, y] = mapXY(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.stroke(); for (const o of world.ways) { c.lineWidth = w * .62; c.strokeStyle = w > 15 ? col : o.cut ? '#ffd23f' : '#8fd0ff'; c.beginPath(); o.Q.slice(o.s - 4, o.e + 5).forEach((p, i) => { const [x, y] = mapXY(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); } }
  const [x, y] = mapXY(P[0]); c.fillStyle = '#e8262c'; c.fillRect(x - 3, y - 11, 6, 22);
}
const roulette = Object.keys(ITEMS);
function hud(dt) {
  if (msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = '';
  const c = $('map').getContext('2d'); c.clearRect(0, 0, 260, 260); c.drawImage(mapBase, 0, 0);
  for (const k of [...order].reverse().filter(k => !k.me).concat(me)) { const [x, y] = mapXY(k); c.beginPath(); c.arc(x, y, k.me ? 14 : 9, 0, 7); c.fillStyle = k.me ? '#ffd23f' : k.r.kart; c.fill(); c.lineWidth = k.me ? 5 : 3; c.strokeStyle = k.me ? '#e8262c' : '#fff'; c.stroke(); }
  set($('lap'), `Tour ${clamp(me.lap + 1, 1, LAPS)}/${LAPS}`); set($('time'), fmt(me.done ? me.time : raceT)); set($('coins'), String(me.coins)); set($('pos').children[0], String(me.pos)); set($('pos').children[1], me.pos === 1 ? 'er' : 'e'); $('pos').style.setProperty('--c', ['#ffd23f', '#e6edf2', '#ffae66'][me.pos - 1] || '#fff'); set($('speed').children[0], String(Math.round(Math.abs(me.v) * 2.9)));
  const it = me.roll > 0 ? roulette[Math.floor(T * 14) % roulette.length] : me.item === 'trio' && me.n < 3 ? 'piment' : me.item, im = $('slot-img'); if (im._v !== it) { im._v = it; it ? im.src = pics[it] : im.removeAttribute('src'); $('slot').classList.toggle('full', !!me.item); } $('slot').classList.toggle('rear', vise && me.item === 'balle');
  const bee = objs.some(o => o.kind === 'abeille' && o.tgt === me), al = me.wrong > 1 ? 'Demi-tour !' : objs.some(o => o.kind === 'reine' && o.tgt === me) ? 'Super abeille sur toi !' : bee ? 'Abeille en approche !' : ''; $('alert').hidden = !al; set($('alert'), al);
  $('speedlines').style.opacity = state !== 'race' ? 0 : me.fus > 0 ? .7 : me.boost > 0 ? .55 : me.asp > .15 ? me.asp * .35 : 0;
  Sound.engine(state === 'race' ? Math.abs(me.v) : state === 'grid' ? (keys.acc ? 14 : 3) : -1, me.boost > 0 || me.fus > 0 ? 1 : 0, state === 'race' && me.dr && me.grounded);
}

/* ---------- Écrans ---------- */
function preview() { if (state !== 'menu') return; loadWorld(sel.track < CUP ? sel.track : COUPES[sel.track - CUP][0]); const ids = RACERS.map((_, i) => i).filter(i => i !== sel.racer); setupGrid([sel.racer, ...ids], sel.racer); }
function menu() { stopFete(); online = null; screen = ''; shown = false; state = 'menu'; gp = null; Sound.music(null); $('menu').hidden = false; $('hud').hidden = true; $('panel').hidden = $('poster').hidden = true; document.body.classList.add('in-menu'); Sound.engine(-1, 0, 0); garage(false); preview(); }
const radio = (host, list, key, onPick) => { host.innerHTML = list.map((x, i) => `<button role="radio" id="${host.id}-${i}" aria-checked="${sel[key] === i}" aria-label="${x.label}" class="${x.img ? x.img.includes('url') ? 'pic cup' : 'pic' : ''}" style="${x.o === undefined ? '' : `order:${x.o};`}--c:${x.c || ''}${x.img ? `;--pic:url(img/${x.img}.jpg)` : ''}">${x.html}</button>`).join(''); [...host.children].forEach((b, i) => { b.onclick = () => { sel[key] = i; save[key] = i; persist(); Sound.init(); Sound.play('ui'); [...host.children].forEach((d, j) => d.setAttribute('aria-checked', j === i)); onPick(); }; }); };
const outline = TRACKS.map(t => { const { P } = buildPath(t), X = P.map(p => p.x), Z = P.map(p => p.z), x = Math.min(...X) - 12, z = Math.min(...Z) - 12; return `<svg viewBox="${x} ${z} ${Math.max(...X) - x + 12} ${Math.max(...Z) - z + 12}" aria-hidden="true"><path d="M${P.filter((_, i) => i % 6 === 0).map(p => p.x.toFixed(0) + ' ' + p.z.toFixed(0)).join('L')}Z"/></svg>`; });
function drawMenu() {
  radio($('racers'), RACERS.map((r, i) => ({ label: r.name, c: r.kart, html: `<img src="${face(i, myLook(i))}" alt="">` })), 'racer', () => { who(); preview(); });
  const info = () => { const t = TRACKS[sel.track], b = t && save.best[t.id]; $('track-info').textContent = t ? b ? 'Record ' + fmt(b.t) : t.note : COUPES[sel.track - CUP].map(i => court(TRACKS[i])).join(', '); };
  radio($('tracks'), [...TRACKS.map((t, i) => ({ label: t.name, c: SHORT[i], img: `mini${i + 1}`, html: `${outline[i]}<b>${t.name}</b>` })), ...CUPS.map((n, i) => ({ label: `Grand Prix, ${n}`, c: ['#e8262c', '#d98200', '#1f7fae'][i], img: COUPES[i].map(t => `mini${t + 1}`).join('.jpg), url(img/'), html: `<svg viewBox="0 0 100 80" aria-hidden="true" style="stroke-width:7"><path d="M30 10H70V34A20 20 0 0 1 30 34ZM30 16H14V22A16 14 0 0 0 31 38M70 16H86V22A16 14 0 0 1 69 38M50 54V68M34 72H66"/></svg><b>${n}</b>` }))], 'track', () => { info(); preview(); }); info();
  radio($('levels'), LEVELS.map(l => ({ label: l.name, html: l.name })), 'level', () => {}); who();
}
function who() { const r = dress(RACERS[sel.racer], myLook(sel.racer)); $('who-name').textContent = r.name; $('stats').innerHTML = `<p>${BODIES[r.body].name}, roues ${ROUES[r.roue].name.toLowerCase()}</p>` + BARRES.slice(0, 3).map(([n, f]) => `<div>${n}<i style="--v:${clamp(f(r), 8, 100)}%"></i></div>`).join(''); }
/* Garage : on habille le pilote choisi, le kart à l'écran change aussitôt. */
const TABS = [['La voiture', []], ['Les couleurs', [[6, 'Motif'], [0, 'Couleur'], [1, 'Détails'], [3, 'Jantes']]], ['Le pilote', [[4, 'Chapeau'], [2, 'Pelage']]]], thumbs = {};
let kartsIn = false; Promise.all([kartsReady, rouesReady]).then(() => { kartsIn = true; if ($('menu').classList.contains('custom')) garage(true); });
function thumb(p, i, r) { // vignettes des modèles et des motifs, aux couleurs choisies
  const key = [p, i, r.kart, r.trim, p === 5 ? [r.rim, r.motif] : p === 7 ? r.rim : ''].join(); if (thumbs[key]) return thumbs[key];
  if (p === 6) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 128; c.height = 64; x.fillStyle = r.kart; x.fillRect(0, 0, 128, 64); x.scale(.5, .5); x.translate(256, 0); x.rotate(Math.PI / 2); x.scale(.5, .5); x.fillStyle = r.trim === r.kart ? '#ffffff' : r.trim; MOTIFS[i][1](x); return thumbs[key] = c.toDataURL(); }
  if (p === 7) { shoot.ready(); const m = new THREE.Group(), w = new THREE.Mesh(wheelGeo[i] = wheelGeo[i] || WHEEL(i), wheelMat(i, r.rim)); w.scale.setScalar(ROUES[i].t); m.add(w); return thumbs[key] = shoot(m, 0, 1.95, -1.1); }
  shoot.ready(); const pic = shoot(chassis({ ...r, body: i, roue: 0 }), .62, 8.2, .75); if (kartsIn) thumbs[key] = pic; return pic;
}
/* Voitures et roues à choisir, avec leurs qualités ; pre = début des identifiants (garage ou salon). */
const BARRES = [['Vitesse', r => 12 + (r.vmax - .97) * 1250], ['Reprise', r => 12 + (r.acc - .7) * 105], ['Virages', r => 12 + (r.turn - .9) * 330], ['Dans l\'herbe', r => 12 + (r.off - .4) * 175], ['Poids', r => 12 + (r.w - .67) * 76]];
const barres = r => BARRES.map(([n, f]) => `<div>${n}<i style="--v:${clamp(f(r), 8, 100)}%"></i></div>`).join('');
function carBoard(pre, now) {
  const rang = (p, n, list) => `<div class="autos ${p === 7 ? 'roues' : ''}" role="radiogroup" aria-label="${n}">${list.map((c, i) => `<button role="radio" id="${pre}-${p}-${i}" aria-checked="${save.auto[p === 7 ? 1 : 0] === i}"><img src="${thumb(p, i, now)}" alt=""><b>${c.name}</b></button>`).join('')}</div>`;
  const [a, b] = save.auto; return `<div class="carb">${rang(5, 'Voiture', BODIES)}${rang(7, 'Roues', ROUES)}<div class="bars">${barres(now)}</div><p><b>${BODIES[a].name}</b> : ${AUTOS[a].note}. <b>Roues ${ROUES[b].name.toLowerCase()}</b> : ${ROUES[b].note}.</p></div>`;
}
function bindCar(pre, then) { for (const [p, list] of [[5, BODIES], [7, ROUES]]) list.forEach((_, i) => { $(`${pre}-${p}-${i}`).onclick = () => { save.auto[p === 7 ? 1 : 0] = i; persist(); Sound.init(); Sound.play('ui'); garage.at = `${pre}-${p}-${i}`; then(); }; }); }
function garage(open) {
  $('menu').classList.toggle('custom', open); $('custom-btn').hidden = open; if (!open) { drawMenu(); return; }
  const r = RACERS[sel.racer], look = myLook(sel.racer), now = dress(r, look), base = [r.kart, r.trim, r.fur, BODIES[now.body].art ? now.trim : '#e9e4d8'], names = ['Origine', 'Rouge', 'Orange', 'Jaune', 'Vert', 'Turquoise', 'Bleu', 'Violet', 'Rose', 'Blanc', 'Noir'], tab = garage.tab || 0, rows = TABS[tab][1];
  const wear = l => { save.looks[r.id] = l; save.auto = [l[5], l[7]]; persist(); Sound.init(); Sound.play('ui'); preview(); garage(true); };
  const btn = (p, i, c) => { const [name, inner] = p === 6 ? [c[0], `<img class="fill" src="${thumb(6, i, now)}" alt="">`] : p === 4 ? [c[0], i ? `<img src="${hatPics[i]}" alt="">` : '✕'] : [names[i], i ? '' : '↺']; return `<button role="radio" id="g-${p}-${i}" aria-checked="${look[p] === i}" aria-label="${name}" title="${name}" style="--c:${p > 3 ? '#f1dfbd' : c || base[p]}">${inner}</button>`; };
  $('garage').innerHTML = `<div class="tabs"><h2>${r.name}</h2><div class="seg">${TABS.map(([n], i) => `<button id="gt-${i}" aria-pressed="${i === tab}">${n}</button>`).join('')}</div></div>` + (tab ? '' : carBoard('g', now)) + rows.map(([p, n]) => `<div class="part"><span>${n}</span><div role="radiogroup" aria-label="${n}">${LOOKS[p].map((c, i) => btn(p, i, c)).join('')}</div></div>`).join('')
    + '<div class="row"><button id="g-ok" class="big">Terminé</button><button id="g-rnd" class="big alt">Au hasard</button><button id="g-reset" class="link">Tout remettre</button></div>';
  resize(); const focus = garage.at; rows.forEach(([p]) => LOOKS[p].forEach((_, i) => { $(`g-${p}-${i}`).onclick = () => { garage.at = `g-${p}-${i}`; const l = look.slice(); l[p] = i; wear(l); }; })); if (focus && $(focus)) $(focus).focus({ preventScroll: true });
  if (!tab) { bindCar('g', () => { preview(); garage(true); }); if (focus && $(focus)) $(focus).focus({ preventScroll: true }); }
  TABS.forEach((_, i) => { $('gt-' + i).onclick = () => { garage.tab = i; garage.at = 'gt-' + i; Sound.play('ui'); garage(true); }; });
  $('g-ok').onclick = () => { Sound.play('ui'); garage.at = ''; garage(false); }; $('g-reset').onclick = () => { garage.at = 'g-reset'; wear(LOOKS.map(() => 0)); };
  $('g-rnd').onclick = () => { garage.at = 'g-rnd'; wear(LOOKS.map(a => Math.floor(Math.random() * a.length))); };
}
$('custom-btn').onclick = () => { Sound.init(); Sound.play('ui'); garage(true); };
function startRace(track, grid, names, looks) {
  stopFete(); screen = ''; loadWorld(track); setupGrid(grid, sel.racer, names, looks); state = 'grid'; count = 4.4; startPress = null; paused = false; msgT = 0; $('msg').textContent = ''; $('menu').hidden = true; $('panel').hidden = true; $('hud').hidden = false; document.body.classList.remove('in-menu'); if (document.activeElement) document.activeElement.blur(); Sound.music(null); camY = me.y; look = 0; for (const k in keys) keys[k] = false;
  const n = TRACKS.indexOf(world.def) + 1, c = $('poster').cloneNode(false); c.innerHTML = `<b>${world.def.name}</b><span>${world.def.note}</span>`; c.style.backgroundImage = `url(img/vue${n}.jpg)`; c.hidden = false; c.onanimationend = e => { if (e.target === c) c.hidden = true; }; $('poster').replaceWith(c); // présentation du circuit
}
const shuffled = () => { const a = RACERS.map((_, i) => i).filter(i => i !== sel.racer).sort(() => Math.random() - .5); a.splice(5, 0, sel.racer); return a; };
$('online').onclick = () => { Sound.init(); entry(); };
$('go').onclick = () => { Sound.init(); full(); if (sel.track >= CUP) { const c = sel.track - CUP; gp = season(CUPS[c], COUPES[c]); startRace(gp.list[0], shuffled()); } else { gp = null; startRace(sel.track, shuffled()); } };
function panel(html, acts) { $('card').classList.remove('wide'); $('card').innerHTML = html + `<div class="row">${acts.map((a, i) => `<button id="act-${i}" class="big ${i ? 'alt' : ''}">${a[0]}</button>`).join('')}</div>`; $('panel').hidden = false; acts.forEach((a, i) => { $('act-' + i).onclick = () => { Sound.play('ui'); a[1](); }; }); $('act-0').focus({ preventScroll: true }); $('card').scrollTop = 0; }
const row = (k, i, a, b) => `<li class="${k.me ? 'me' : ''}"><b>${i + 1}</b><img src="${pics[k.r.id]}" alt=""><span>${esc(k.name)}</span><span>${a}</span><em>${b}</em></li>`;
function results() {
  shown = true; const ref = finishers ? raceT : 0, est = k => k.done ? k.time : ref + (LAPS * world.N - k.prog) * STEP / (VMAX * .93 * LEVELS[sel.level].v), again = ['Rejouer', () => startRace(TRACKS.indexOf(world.def), shuffled())], home = ['Menu', menu];
  if (gp) { order.forEach((k, i) => { gp.gain[k.id] = POINTS[i]; gp.pts[k.id] += POINTS[i]; if (!i) gp.wins[k.id]++; }); gp.n++; if (gp.champ) keepChamp(); }
  const attente = online && arrivees.has(me.id); // le serveur n'a pas encore confirmé notre arrivée
  const head = attente ? 'Arrivée ! Classement en attente…' : me.pos === 1 ? 'Première place !' : me.pos <= 3 ? `Sur le podium : ${me.pos}e` : `${me.pos}e sur ${karts.length}`, sub = `Meilleur tour ${fmt(me.best)}${me.record ? ', et nouveau record du circuit !' : ''}`;
  panel(`<h3>${head}</h3><p>${sub}</p><ol>${order.map((k, i) => row(k, i, online && !k.done && Net.room && Net.room.state === 'race' ? 'en course' : fmt(est(k)), gp ? '+' + POINTS[i] : '')).join('')}</ol>`, online ? [[Net.room && Net.room.champ ? 'Classement' : 'Retour au salon', toLobby]] : gp ? [['Classement', standings]] : [again, home]);
}
const season = (name, list) => ({ name, list, n: 0, pts: Array(8).fill(0), gain: Array(8).fill(0), wins: Array(8).fill(0) });
const place = p => p === 1 ? '1er' : p + 'e';
/* Classement aux points, partagé par les coupes, le championnat et le jeu en ligne : lignes { id, name, img, pts, gain, me } déjà triées. */
const table = l => `<ol class="table">${l.map((x, i) => `<li class="${x.me ? 'me' : ''}"><b>${i + 1}</b><img src="${x.img}" alt=""><span>${esc(x.name)}</span><span>${x.gain ? '+' + x.gain : ''}</span><em>${x.pts} pts</em></li>`).join('')}</ol>`;
const podium = l => `<div class="podium">${[1, 0, 2].map(i => l[i] ? `<div class="p${i + 1}"><img src="${l[i].img}" alt=""><b>${esc(l[i].name)}</b><i>${i + 1}</i></div>` : '').join('')}</div>`;
const steps = (list, n) => `<div class="steps">${list.map((t, i) => `<span class="pic ${i < n ? 'done' : i === n ? 'next' : ''}" style="--pic:url(img/mini${t + 1}.jpg)">${i < n ? '✓ ' : ''}${court(TRACKS[t])}</span>`).join('')}</div>`;
function standings() {
  const list = karts.slice().sort((a, b) => gp.pts[b.id] - gp.pts[a.id] || gp.wins[b.id] - gp.wins[a.id] || a.pos - b.pos), len = gp.list.length, end = gp.n >= len, p = list.indexOf(me) + 1, g = gp;
  const l = list.map(k => ({ id: k.id, name: k.name, img: pics[k.r.id], pts: g.pts[k.id], gain: g.gain[k.id], me: k.me }));
  if (!end) return panel(`<h3>${g.name} : ${g.n} course${g.n > 1 ? 's' : ''} sur ${len}</h3><p>Tu es ${place(p)}. Prochain circuit : ${TRACKS[g.list[g.n]].name}.</p>${table(l)}`, [['Course suivante', () => startRace(g.list[g.n], list.map(k => k.id).reverse())], [g.champ ? 'Continuer plus tard' : 'Abandonner', menu]]);
  if (g.champ) { const c = save.cups = save.cups || {}; c[sel.level] = Math.min(c[sel.level] || 9, p); save.champ = null; persist(); }
  ceremony(list.slice(0, 3).map(k => k.r), list[0].name, () => { panel(`<div class="final"><div><h3>${p === 1 ? `${g.name} : tu es champion !` : `${g.name} : ${place(p)} place`}</h3>${podium(l)}</div>${table(l.map(x => ({ ...x, gain: 0 })))}</div>`, [['Rejouer', () => g.champ ? newChamp() : $('go').onclick()], ['Menu', menu]]); $('card').classList.add('wide'); });
}
/* Championnat solo : tous les circuits à la suite, gardé en mémoire entre deux courses. */
function keepChamp() { save.champ = gp.n < gp.list.length ? { n: gp.n, pts: gp.pts, wins: gp.wins, racer: sel.racer, level: sel.level, last: order.map(k => k.id) } : null; persist(); }
function newChamp() { full(); save.champ = null; gp = season('Championnat', TRACKS.map((_, i) => i)); gp.champ = true; startRace(0, shuffled()); }
function savedChamp() { const c = save.champ, ok = a => Array.isArray(a) && a.length === 8 && a.every(Number.isFinite); return c && c.n > 0 && c.n < TRACKS.length && RACERS[c.racer] && LEVELS[c.level] && ok(c.pts) && ok(c.wins) && ok(c.last) && new Set(c.last).size === 8 && c.last.every(i => RACERS[i]) ? c : null; }
function championship() {
  const c = savedChamp(), cups = save.cups || {}, all = TRACKS.map((_, i) => i), won = `<div class="cups">${LEVELS.map((l, i) => `<span class="m${cups[i] > 3 ? 4 : cups[i] || 0}"><i></i>${l.name}<small>${cups[i] ? place(cups[i]) : 'à gagner'}</small></span>`).join('')}</div>`, back = ['Retour', () => { $('panel').hidden = true; }];
  if (!c) return panel(`<h3>Championnat</h3><p>Les ${TRACKS.length} circuits à la suite, niveau ${LEVELS[sel.level].name}. Chaque arrivée rapporte des points : 15 pour la victoire, 1 pour la dernière place.</p>${steps(all, 0)}${won}`, [['Commencer', newChamp], back]);
  const rang = RACERS.map((_, i) => i).sort((a, b) => c.pts[b] - c.pts[a] || c.wins[b] - c.wins[a] || c.last.indexOf(a) - c.last.indexOf(b)), p = rang.indexOf(c.racer) + 1;
  panel(`<h3>Championnat en cours</h3><p>${RACERS[c.racer].name}, niveau ${LEVELS[c.level].name} : tu es ${place(p)} avec ${c.pts[c.racer]} points après ${c.n} course${c.n > 1 ? 's' : ''}.</p>${steps(all, c.n)}${won}`,
    [['Continuer', () => { full(); sel.racer = c.racer; sel.level = c.level; gp = { ...season('Championnat', all), n: c.n, pts: c.pts.slice(), wins: c.wins.slice(), champ: true }; startRace(all[c.n], rang.slice().reverse()); }], ['Recommencer', () => { save.champ = null; persist(); championship(); }], back]);
}
$('champ-btn').onclick = () => { Sound.init(); Sound.play('ui'); championship(); };
const HELP = () => `<dl>${(touch.on ? [['Tourner', volant ? 'tourne ton téléphone comme un volant' : 'joystick, sous ton pouce gauche'], ['Accélérer', 'automatique'], ['Déraper', 'garde « Dérape » appuyé en tournant'], ['Objet', 'touche la case de l\'objet'], ['Balle en arrière', volant ? 'garde « Frein » appuyé, puis touche l\'objet' : 'tire le joystick vers toi, puis touche l\'objet']] : [['Accélérer', 'flèche haut ou Z'], ['Tourner', 'flèches ou Q et D'], ['Freiner', 'flèche bas ou S'], ['Déraper', 'Espace, maintenu en tournant'], ['Objet', 'Maj, E ou Entrée'], ['Balle en arrière', 'flèche bas + Objet, ou X'], ['Regarder derrière', 'C'], ['Pause, son', 'P, M']]).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
function toggleSound() { Sound.set(!Sound.on); save.mute = !Sound.on; persist(); }
/* Le volant s'active et se coupe depuis l'accueil et depuis la pause, même en ligne. */
const choixVolant = vue => volantPossible() ? [[volant ? 'Couper le volant' : 'Activer le volant', async () => { const t = $('card'), m = await mettreVolant(!volant); if ($('panel').hidden || $('card') !== t || state !== 'race' && state !== 'grid') return; vue(); if (m) t.querySelector('h3').insertAdjacentHTML('afterend', `<p>${m}</p>`); }]] : [];
$('vol').onclick = async () => {
  Sound.init(); Sound.play('ui'); const on = !volant, m = await mettreVolant(on); if (!on || state !== 'menu') return; const ok = [['Compris', () => { $('panel').hidden = true; }]];
  panel(m ? `<h3>Pas de volant</h3><p>${m}</p>` : '<h3>Volant activé</h3><p>Tiens ton téléphone à deux mains, couché, et tourne-le comme un volant.</p><p>Si l\'écran pivote tout seul pendant la course, verrouille la rotation de ton téléphone.</p>', ok);
};
if (save.volant && volantPossible()) { // l'iPhone redemande l'accord à chaque ouverture, et seulement après un appui
  if (DeviceOrientationEvent.requestPermission) document.addEventListener('click', e => { if (!e.target.closest('#vol')) mettreVolant(true, true); }, { once: true, capture: true }); else mettreVolant(true, true);
}
majVolant();
function setPause(p) {
  if (state !== 'race' && state !== 'grid') return; if (p === paused) return; if (online) { const vue = () => panel(`<h3>La course continue</h3>${HELP()}`, [['Reprendre', () => { $('panel').hidden = true; }], ...choixVolant(vue), ['Abandonner', toLobby]]); if (p) vue(); return; } paused = p; Sound.pause(p);
  if (!p) { $('panel').hidden = true; return; }
  const show = () => panel(`<h3>Pause</h3>${HELP()}`, [['Reprendre', () => setPause(false)], ...choixVolant(show), [Sound.on ? 'Couper le son' : 'Remettre le son', () => { toggleSound(); show(); }], ['Quitter', () => { paused = false; Sound.pause(false); menu(); }]]); show();
}
$('pause-btn').onclick = () => setPause(true);
const TIPS = { piment: 'Gros coup de turbo', trio: 'Trois turbos', miel: 'Piège posé derrière toi', balle: 'Devant ou derrière, rebondit et arrête les abeilles', abeille: 'Poursuit le kart devant toi', bulle: 'Bloque une attaque', orage: 'Foudroie tous ceux devant toi', reine: 'Fonce sur le premier et explose', fusee: 'Pour le dernier : pilote toute seule et rattrape les autres' };
$('help-btn').onclick = () => panel(`<h3>Comment jouer</h3>${HELP()}<p>Tiens un dérapage : les étincelles passent au bleu, à l'orange, puis au rose. Relâche pour partir en turbo. Appuie sur ${touch.on ? 'Dérape' : 'Espace'} en l'air après un tremplin pour une figure, et sur ${touch.on ? 'Dérape' : 'l\'accélérateur'} juste après l'affichage du « 1 » pour un départ canon. Reste juste derrière un kart : son aspiration te donne un turbo pour le doubler.</p><div class="items">${Object.keys(ITEMS).map(k => `<div><img src="${pics[k]}" alt=""><span><b>${ITEMS[k].name}</b><br>${TIPS[k]}</span></div>`).join('')}</div>`, [['Compris', () => { $('panel').hidden = true; }]]);

/* ---------- Image par image ---------- */
let last = 0, slowN = 0, frames = 0, acc = 0;
function draw(dt) { if (!fete) for (const k of karts) pose(k, dt); camera(dt); world.update(dt, T, cam, fete ? fete.group.position : me.m.root.position); if (state !== 'menu' && !fete) hud(dt); if (flash > 0) { flash = Math.max(0, flash - dt * 2.5); renderer.toneMappingExposure = 1; $('view').style.filter = flash > .05 ? `brightness(${1 + flash * 1.6})` : ''; } renderer.render(scene, cam); }
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (paused || window.__hold) return; if (online && raw > 1.5 && !me.done) { if (me.net && Net.now() - me.net.t < 3000) { Object.assign(me, { x: me.net.x, z: me.net.z, h: me.net.h, va: me.net.va, v: me.net.v, prog: me.net.prog, lap: Math.max(me.lap, Math.floor(me.net.prog / world.N)), u: me.net.u, i: ((Math.round(me.net.u) % world.N) + world.N) % world.N, way: null }); } resync = .15; } const dt = clamp(raw, .001, .1), n = Math.ceil(dt * 60 - .2) || 1;
  for (let i = 0; i < n; i++) step(dt / n); draw(dt);
  // si l'appareil peine, on allège l'image
  if (raw < .2) { acc += raw; if (++frames === 90) { if (acc / 90 > .024) { if (pixel > 1) { pixel = Math.max(1, pixel - .5); resize(); } else if (renderer.shadowMap.enabled && ++slowN > 1) { renderer.shadowMap.enabled = false; world.sun.castShadow = false; scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); }); } else if (!renderer.shadowMap.enabled && pixel > .75) { pixel = .75; resize(); } } frames = 0; acc = 0; } }
}
if (save.mute) Sound.set(false);
menu();
if (/[?&]salon=/.test(location.search)) entry();
if (document.fonts && document.fonts.ready) document.fonts.load('40px "Titan One"').then(() => { if (state === 'menu') { const d = world.def; scene.remove(world.group); world.dispose(); world = null; loadWorld(TRACKS.indexOf(d)); } }).catch(() => {});
headsReady.then(ok => { // les vrais visages remplacent les portraits provisoires
  if (!ok) return; for (const k in faces) delete faces[k]; if (state !== 'menu') return;
  for (const k of karts) pics[k.r.id] = face(k.id, k.me && myLook(k.id)); if (!$('menu').classList.contains('custom')) drawMenu(); if (screen === 'lobby') lobby();
});
requestAnimationFrame(frame);

/* Accès pour les tests automatiques. */
window.ZK = { get online() { return online; }, stepRemote, step, draw, startRace, shuffled, sel, touch, touchMode, ceremony, get fete() { return fete; }, get s() { return { state, raceT, karts, me, objs, world, order }; }, cam, scene, renderer, get world() { return world; }, set auto(v) { auto = v; }, keys, useItem, lance: launch, results, LEVELS };
}
