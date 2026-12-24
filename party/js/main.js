/* Zinzin Party : affiche le plateau. Pour l'instant une visite de l'île avec les 8 pilotes ; le tour de jeu arrive ensuite (C5). */
'use strict';
{
const $ = (id) => document.getElementById(id), app = $('app'), board = ZPBoards.BOARDS[0];
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .5, 500); scene.fog = new THREE.Fog('#bfeef0', 70, 210); scene.background = new THREE.Color('#bfeef0');
scene.add(new THREE.HemisphereLight('#e6f8ff', '#e8cf9c', 1.55));
const sun = new THREE.DirectionalLight('#fff2cf', 2.5); sun.position.set(16, 34, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 5, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun);

const world = buildBoard(board); scene.add(world.group);
$('name').textContent = board.def.name; $('note').textContent = board.def.note;

/* Pilotes : ?cases=0,5,12… les place où l'on veut ; sinon les 8 sont répartis sur le tour de l'île. */
const want = (new URLSearchParams(location.search).get('cases') || '').split(',').filter((x) => x !== '').map(Number).filter((n) => board.cases[n]);
const where = RACERS.map((_, i) => (want.length ? want[i % want.length] : [0, 3, 7, 11, 15, 20, 25, 30][i])), pilots = RACERS.map((r, i) => {
  const k = makePilot(r), same = where.map((n, j) => (n === where[i] ? j : -1)).filter((j) => j >= 0); k.root.position.copy(world.spot(where[i], same.indexOf(i), same.length)); k.root.scale.setScalar(same.length > 4 ? .8 : 1.25); k.y = k.root.position.y; scene.add(k.root); return k;
});
world.setCrown(board.couronnes[0], where.includes(board.couronnes[0]));

/* Caméra : toute l'île, ou un pilote de près. Glisser pour se déplacer, pincer ou molette pour zoomer. */
const WIDE = { x: 0, z: 1.1, d: 0 }, goal = { ...WIDE }, now = { ...WIDE }; let near = -1, W = 1, H = 1, turned = false, fit = 60;
function resize() {
  turned = matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth; app.classList.toggle('turn', turned);
  W = turned ? innerHeight : innerWidth; H = turned ? innerWidth : innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
  const t = Math.tan(cam.fov * Math.PI / 360); fit = Math.max(24.5 / (t * cam.aspect) + 6, 15.4 / t); // l'île entière tient en largeur et en hauteur
  if (near < 0) goal.d = fit; if (!now.d) now.d = fit;
}
addEventListener('resize', resize); resize();
function look(i) { near = i; if (i < 0) Object.assign(goal, WIDE, { d: fit }); else { const c = board.cases[where[i]]; Object.assign(goal, { x: c.x, z: c.z, d: 14 }); } $('b-near').textContent = i < 0 ? 'Voir de près' : i < pilots.length - 1 ? 'Pilote suivant' : 'Toute l\'île'; }
$('b-near').onclick = () => look(near + 1 < pilots.length ? near + 1 : -1);
const fingers = new Map(), at = (e) => (turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]), spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
const zoom = (k) => { goal.d = Math.max(12, Math.min(fit * 1.1, goal.d * k)); };
$('view').addEventListener('pointerdown', (e) => { $('view').setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); });
$('view').addEventListener('pointermove', (e) => {
  const p = fingers.get(e.pointerId); if (!p) return; const q = at(e);
  if (fingers.size === 2) { const a = spread(); fingers.set(e.pointerId, q); zoom(a / Math.max(20, spread())); return; }
  const k = goal.d / H * .62; goal.x = Math.max(-24, Math.min(24, goal.x - (q[0] - p[0]) * k)); goal.z = Math.max(-16, Math.min(16, goal.z - (q[1] - p[1]) * k * 1.25)); fingers.set(e.pointerId, q);
});
for (const n of ['pointerup', 'pointercancel']) $('view').addEventListener(n, (e) => fingers.delete(e.pointerId));
$('view').addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });

/* Légende */
for (const k in CASES) { const li = document.createElement('li'), c = document.createElement('canvas'), t = document.createElement('span'), b = document.createElement('b'); c.width = c.height = 64; drawCase(c.getContext('2d'), 64, k); b.textContent = CASES[k].name; t.append(b, ' : ' + CASES[k].txt); li.append(c, t); $('legend').append(li); }
$('b-legend').onclick = () => { const h = $('legend').hidden = !$('legend').hidden; $('b-legend').setAttribute('aria-expanded', String(!h)); };

let last = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function frame(ms) {
  const T = ms / 1000, dt = Math.min(.05, T - last); last = T; const k = calm ? 1 : 1 - Math.exp(-4 * dt); for (const a in now) now[a] += (goal[a] - now[a]) * k;
  const tilt = .98 - .5 * (1 - Math.min(1, now.d / fit)); cam.position.set(now.x, 1.5 + Math.sin(tilt) * now.d, now.z + Math.cos(tilt) * now.d); cam.lookAt(now.x, 1.5, now.z);
  world.update(dt, calm ? 0 : T); if (!calm) pilots.forEach((p, i) => { p.root.position.y = p.y + Math.abs(Math.sin(T * 2.2 + i)) * .1; p.head.rotation.z = Math.sin(T * 1.6 + i) * .06; });
  renderer.render(scene, cam); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Promise.race([headsReady, new Promise((r) => setTimeout(r, 8000))]).then(() => { $('load').classList.add('off'); app.dataset.ready = '1'; });
window.ZP = { world, look, info: () => renderer.info.render, heads: () => headsIn };
}
