/* La scène 3D de Zinzin Party : lumière, caméra, pilotes, dé, effets. Ne connaît pas les règles.
   Toutes les animations passent par tween() et suivent Scene.speed. */
'use strict';
const Scene = (() => {
  const $ = (id) => document.getElementById(id), app = $('app'), view = $('view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, { lerp } = THREE.MathUtils;
  const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, alpha: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .5, 500); scene.fog = new THREE.Fog('#bfeef0', 70, 210); scene.background = new THREE.Color('#bfeef0');
  const sky = new THREE.HemisphereLight('#e6f8ff', '#e8cf9c', 1.55); scene.add(sky);
  const sun = new THREE.DirectionalLight('#fff2cf', 2.5); sun.position.set(16, 34, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 24, bottom: -24, near: 5, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; scene.add(sun);
  let sharp = 2, world = null, going = false, T = 0, W = 1, H = 1, turned = false, fit = 60;

  /* ---------- Animations ---------- */
  const tweens = new Set();
  const tween = (ms, f = () => {}) => new Promise((ok) => tweens.add({ t: 0, ms, f, ok })), ease = (k) => k * k * (3 - 2 * k);
  function advance(dt) { for (const w of [...tweens]) { w.t += dt * 1000 * S.speed; const k = Math.min(1, w.t / w.ms); w.f(k); if (k === 1) { tweens.delete(w); w.ok(); } } }

  /* ---------- Caméra : suit un point, ou montre toute l'île ---------- */
  const WIDE = { x: 0, z: 1.1 }, goal = { x: 0, z: 1.1, d: 0, h: 0, up: 0 }, now = { x: 0, z: 1.1, d: 0, h: 0, up: 0 }; let wide = true;
  let upright = false; // vrai pendant qu'on écrit au clavier : la page reste droite, et le clavier ne la fait pas pivoter
  function resize() {
    turned = !upright && matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth; app.classList.toggle('turn', turned);
    W = turned ? innerHeight : innerWidth; H = turned ? innerWidth : innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, sharp)); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    const t = Math.tan(cam.fov * Math.PI / 360); fit = Math.max(24.5 / (t * cam.aspect) + 6, 17 / t); if (!now.d) now.d = goal.d = fit;
  }
  addEventListener('resize', resize);
  /* Loupe de l'iPhone : on refuse le geste à deux doigts ; si la page est quand même agrandie, on la remet à sa taille. */
  for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  const vv = window.visualViewport, meta = document.querySelector('meta[name=viewport]'), normal = meta && meta.content; let loupe = 0, tries = 0;
  const unzoom = () => { clearTimeout(loupe); loupe = setTimeout(() => { if (vv.scale < 1.02) { tries = 0; return; } if (tries++ > 2) return; meta.content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1'; setTimeout(() => { meta.content = normal; scrollTo(0, 0); resize(); }, 60); }, 250); };
  if (vv && meta) { vv.addEventListener('resize', unzoom); document.addEventListener('visibilitychange', unzoom); addEventListener('pageshow', unzoom); }
  const fingers = new Map(), at = (e) => (turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]), spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  const zoom = (k) => { if (wide) { goal.d = goal.d || fit; Object.assign(goal, { x: now.x, z: now.z, d: Math.max(12, Math.min(fit, now.d * k)) }); free = true; } }; let free = false; // en vue d'ensemble : glisser et zoomer librement
  view.addEventListener('pointerdown', (e) => { view.setPointerCapture(e.pointerId); fingers.set(e.pointerId, at(e)); });
  view.addEventListener('pointermove', (e) => {
    const p = fingers.get(e.pointerId); if (!p || !wide) return; const q = at(e);
    if (fingers.size === 2) { const a = spread(); fingers.set(e.pointerId, q); zoom(a / Math.max(20, spread())); return; }
    if (!free) Object.assign(goal, WIDE, { d: fit }); free = true; const k = goal.d / H * .62; goal.x = Math.max(-24, Math.min(24, goal.x - (q[0] - p[0]) * k)); goal.z = Math.max(-16, Math.min(16, goal.z - (q[1] - p[1]) * k * 1.25)); fingers.set(e.pointerId, q);
  });
  for (const n of ['pointerup', 'pointercancel']) view.addEventListener(n, (e) => fingers.delete(e.pointerId));
  view.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); }, { passive: false });
  const target = new THREE.Vector3(); let subject = null; // point ou pilote suivi
  /* De près : la caméra monte avec les étages, et passe au-dessus du volcan quand on marche derrière. */
  function moveCamera(dt) {
    if (wide && !free) Object.assign(goal, WIDE, { d: fit }); else if (!wide && subject) { target.copy(subject.isVector3 ? subject : subject.root.position); goal.x = target.x; goal.z = target.z - 1.7; goal.d = 16.5; }
    const near = !wide && subject, cone = near && world && world.cone; goal.h = near ? Math.max(0, (subject.isVector3 ? target.y : world.spot(subject.at).y) - 1.2) : 0; goal.up = cone && target.z < cone[1] && Math.abs(target.x - cone[0]) < 8 ? .36 : 0;
    const k = calm ? 1 : 1 - Math.exp(-4.5 * dt * Math.max(1, S.speed * .7)); for (const a in now) now[a] += (goal[a] - now[a]) * k;
    const tilt = .98 - .42 * (1 - Math.min(1, now.d / fit)) + now.up; const y = now.h + 1.5 + 2.2 * (1 - Math.min(1, now.d / fit)); /* de près, on vise plus haut : le dé tient sous le bandeau */ cam.position.set(now.x, y + Math.sin(tilt) * now.d, now.z + Math.cos(tilt) * now.d); cam.lookAt(now.x, y, now.z);
  }

  /* ---------- Pilotes ---------- */
  const pilots = new Map(), REST = [[-.5, .62, .32], [.5, .62, .32]], UP = [[-.62, 1.95, .2], [.62, 1.95, .2]];
  function pilot(id, racer, n, mine) { const p = makePilot(RACERS[racer]); p.id = id; p.at = n; p.phase = pilots.size * 1.7; p.busy = false; p.root.scale.setScalar(1.2); p.hands(...REST); scene.add(p.root); if (mine) glow(p); pilots.set(id, p); return p; }
  /* Mon pilote en fluo : contour épais autour de chaque morceau et cercle au sol. Rose, car rien d'autre ne l'est autant sur l'herbe, le sable ou la mer. */
  const FLUO = '#ff12c4', fluoRing = new THREE.RingGeometry(.62, .92, 40), fluoDisc = new THREE.CircleGeometry(.62, 40); fluoRing.rotateX(-Math.PI / 2); fluoDisc.rotateX(-Math.PI / 2);
  const outline = new THREE.MeshBasicMaterial({ color: FLUO, side: THREE.BackSide, fog: false }); outline.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * .085;'); };
  // Caché derrière un autre pilote ou un décor : sa silhouette rose se voit à travers, en pointillé. Dessinée avant lui, elle disparaît là où il est visible.
  const ghost = new THREE.MeshBasicMaterial({ color: FLUO, fog: false, depthWrite: false, depthFunc: THREE.GreaterDepth }); ghost.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', 'if (mod(floor(gl_FragCoord.x / 2.) + floor(gl_FragCoord.y / 2.), 2.) < .5) discard;\n#include <clipping_planes_fragment>'); };
  function glow(p) {
    const list = []; p.root.traverse((m) => { if (m.isMesh && m.geometry.attributes.normal) list.push(m); }); for (const m of list) { const o = new THREE.Mesh(m.geometry, outline); o.raycast = () => {}; const g = new THREE.Mesh(m.geometry, ghost); g.raycast = () => {}; g.renderOrder = 1; m.renderOrder = o.renderOrder = 2; m.add(o, g); p.lines = (p.lines || []).concat([[o, m], [g, m]]); }
    const ring = new THREE.Mesh(fluoRing, new THREE.MeshBasicMaterial({ color: FLUO, transparent: true, depthWrite: false, fog: false })), disc = new THREE.Mesh(fluoDisc, new THREE.MeshBasicMaterial({ color: FLUO, transparent: true, opacity: .35, depthWrite: false, fog: false })); ring.position.y = .08; disc.position.y = .075; p.root.add(ring, disc); p.halo = ring; return p;
  }
  // Le contour suit la forme (les bras changent de taille) et le cercle bat doucement.
  function pulse(p) { for (const [o, m] of p.lines) o.geometry = m.geometry; if (!calm) p.halo.scale.setScalar(1 + Math.sin(performance.now() / 180) * .07); }
  const turn = (p, a, ms = 160) => { const from = p.root.rotation.y, d = Math.atan2(Math.sin(a - from), Math.cos(a - from)); return tween(ms, (k) => { p.root.rotation.y = from + d * k; }); };
  // Range les pilotes d'une même case en cercle ; la Couronne monte s'il y a quelqu'un dessous.
  function settle(ms = 260) {
    const by = {}; for (const p of pilots.values()) (by[p.at] = by[p.at] || []).push(p); const all = [];
    for (const n in by) by[n].forEach((p, i) => { const a = p.root.position.clone(), b = world.spot(+n, i, by[n].length); if (a.distanceTo(b) > .02) all.push(tween(ms, (k) => p.root.position.lerpVectors(a, b, ease(k)))); });
    world.setCrown(world.crown, !!by[world.crown]); return Promise.all(all);
  }
  let foot = 1; async function hop(id, n, ms = 330, high = .75) {
    const p = pilots.get(id), a = p.root.position.clone(), b = world.spot(n); p.busy = true; p.at = n; Son.play('pas', .75, foot = foot === 1 ? 1.12 : 1); turn(p, Math.atan2(b.x - a.x, b.z - a.z), ms * .5);
    await tween(ms, (k) => { p.root.position.lerpVectors(a, b, k); p.root.position.y += Math.sin(k * Math.PI) * high; const s = Math.sin(k * Math.PI * 2) * .35; p.hands([-.5, .75 + s, .35], [.5, .75 - s, .35]); }); p.hands(...REST); p.busy = false;
  }
  async function leap(id, n) { // tremplin
    const p = pilots.get(id), a = p.root.position.clone(), b = world.spot(n); p.busy = true; turn(p, Math.atan2(b.x - a.x, b.z - a.z)); await tween(260, (k) => { p.root.scale.y = 1.2 - .35 * Math.sin(k * Math.PI); }); p.at = n; p.hands(...UP); Son.play('tremplin'); ring(a, CASES.tremplin.c);
    await tween(1050, (k) => { p.root.position.lerpVectors(a, b, ease(k)); p.root.position.y += Math.sin(k * Math.PI) * 6; p.root.rotation.x = calm ? 0 : k * Math.PI * 2; }); p.root.rotation.x = 0; p.hands(...REST); ring(b, CASES.tremplin.c); p.busy = false;
  }
  async function mood(id, happy) { // content : saute les bras en l'air ; déçu : se tasse et secoue la tête
    const p = pilots.get(id), y = p.root.position.y; p.busy = true; turn(p, 0); if (happy) p.hands(...UP);
    await tween(happy ? 760 : 700, (k) => { if (happy) p.root.position.y = y + Math.abs(Math.sin(k * Math.PI * 2)) * .7; else { p.root.scale.y = 1.2 - .2 * Math.sin(k * Math.PI); p.head.rotation.y = Math.sin(k * Math.PI * 5) * .4 * (1 - k); } });
    p.root.position.y = y; p.root.scale.y = 1.2; p.head.rotation.y = 0; p.hands(...REST); p.busy = false;
  }

  /* ---------- Effets : anneau de couleur, pièces, confettis ---------- */
  const flat = new THREE.RingGeometry(.86, 1, 40); flat.rotateX(-Math.PI / 2);
  const here = () => (S.stage ? S.stage.scene : scene); // plateau ou mini-jeu en cours
  function ring(pos, color) { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.position.copy(pos); m.position.y += .1; here().add(m); tween(650, (k) => { m.scale.setScalar(1 + k * 2.2); m.material.opacity = 1 - k; }).then(() => { m.removeFromParent(); m.material.dispose(); }); }
  const coinGeo = MANGO_COIN(), bitGeo = G.box(.16, .16, .04), gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, metalness: .25, emissive: '#4a2e00' });
  function burst(pos, n, { coins = true, colors = ['#e8262c', '#ffd23f', '#2f7df0', '#2fa84a', '#ff5fa0'], up = 1, ms = 950 } = {}) {
    if (calm) return; const mats = coins ? [gold] : colors.map((c) => new THREE.MeshBasicMaterial({ color: c })), list = [...Array(n)].map((_, i) => { const m = new THREE.Mesh(coins ? coinGeo : bitGeo, mats[i % mats.length]), a = i / n * 6.2832 + Math.random(); m.v = [Math.cos(a) * (1 + Math.random()), up * (3.4 + Math.random() * 2.4), Math.sin(a) * (1 + Math.random())]; here().add(m); return m; });
    tween(ms, (k) => { const t = k * ms / 1000; for (const m of list) { m.position.set(pos.x + m.v[0] * t * 1.5, pos.y + 1.6 + m.v[1] * t - 5.5 * t * t, pos.z + m.v[2] * t * 1.5); m.rotation.set(t * 9 + m.v[0], t * 7, 0); m.scale.setScalar(Math.min(1, (1 - k) * 4)); } }).then(() => { for (const m of list) m.removeFromParent(); if (!coins) mats.forEach((m) => m.dispose()); });
  }

  /* ---------- Dé de 1 à 10 : les chiffres défilent, puis le bon s'affiche ---------- */
  const die = new THREE.Group(), faces = []; let spinning = false, face; {
    const ink = '#d01f28', tex = (n) => canvasTex(128, 128, (c, S) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = ink; c.font = '400 108px "Titan One", Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, S / 2, S / 2 + 6); });
    die.redraw = () => { faces.forEach((t) => t.dispose()); faces.length = 0; for (let n = 1; n <= 10; n++) faces.push(tex(n)); if (face) face.map = faces[0]; };
    die.redraw(); face = new THREE.MeshStandardMaterial({ map: faces[0], roughness: .4 }); const body = new THREE.Mesh(G.round(1.3, 1.3, 1.3, .3), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .4 })); body.castShadow = true; die.add(body);
    for (const [x, y, z, a, b] of [[0, 0, 1, 0, 0], [0, 0, -1, 0, Math.PI], [1, 0, 0, 0, Math.PI / 2], [-1, 0, 0, 0, -Math.PI / 2], [0, 1, 0, -Math.PI / 2, 0], [0, -1, 0, Math.PI / 2, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.7, .7), face); m.position.set(x * .656, y * .656, z * .656); m.rotation.set(a, b, 0); die.add(m); } die.traverse((m) => { m.renderOrder = 3; }); /* après la silhouette rose, pour ne pas la porter */
    die.visible = false; scene.add(die);
  }
  const overHead = (p, h = 3.5) => { die.position.copy(p.root.position); die.position.y += h; };
  function dieHide() { die.visible = spinning = false; }
  function dieSpin(id) { const p = pilots.get(id); overHead(p); die.scale.setScalar(1); die.visible = spinning = true; turn(p, 0); }
  async function dieStop(id, n, quick) {
    const p = pilots.get(id); p.busy = true; const y = p.root.position.y, a = p.root.position; await tween(150, (k) => { a.y = y + k * .9; p.hands(...UP); }); spinning = false; Son.play('de'); face.map = faces[n - 1]; const r = die.rotation.clone();
    await tween(170, (k) => { a.y = y + (1 - k) * .9; die.rotation.set(lerp(r.x % 6.2832, .32, k), lerp(r.y % 6.2832, 0, k), 0); die.scale.setScalar(1 + .45 * Math.sin(k * Math.PI)); }); p.hands(...REST); ring(p.root.position, '#ffffff'); await tween(quick ? 260 : 620); await tween(180, (k) => die.scale.setScalar(1 - k * .98)); die.visible = false; p.busy = false;
  }

  /* ---------- Couronne et cadeau ---------- */
  async function crownTo(id) { // la Couronne se pose sur la tête
    const p = pilots.get(id), m = new THREE.Mesh(CROWN(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .25, emissive: '#5a3a00', emissiveIntensity: .5 })); scene.add(m); world.showCrown(false); p.busy = true; turn(p, 0); p.hands(...UP); const y = p.root.position.y;
    await tween(900, (k) => { m.position.set(p.root.position.x, y + lerp(6.5, 3.35, ease(k)), p.root.position.z); m.rotation.y = k * 9; }); Son.play('couronne'); burst(p.root.position, 40, { coins: false, ms: 1700, up: 1.3 }); ring(p.root.position, '#ffd23f');
    await tween(1400, (k) => { const h = Math.abs(Math.sin(k * Math.PI * 3)) * .6; p.root.position.y = y + h; m.position.y = y + 3.35 + h; m.rotation.y += .05; }); await tween(220, (k) => m.scale.setScalar(1 - k * .98)); scene.remove(m); m.geometry.dispose(); m.material.dispose(); p.root.position.y = y; p.hands(...REST); p.busy = false;
  }
  async function crownMove(n) { world.setCrown(n, [...pilots.values()].some((p) => p.at === n)); world.showCrown(true); Son.play('envol'); ring(world.spot(n), '#ffd23f'); burst(world.spot(n), 10); await tween(1100); }
  const giftGeo = bake([[G.round(1.1, .8, 1.1, .1), '#2fa84a', [0, .4, 0]], [G.round(1.25, .3, 1.25, .08), '#48c763', [0, .92, 0]], [G.box(.24, .84, 1.14), '#fff', [0, .42, 0]], [G.box(.26, .33, 1.28), '#fff', [0, .92, 0]], ...[-1, 1].map((d) => [G.tor(.2, .07, 14), '#fff', [d * .2, 1.22, 0], [0, 0, d * .5]])]);
  async function gift(id) { const p = pilots.get(id), m = new THREE.Mesh(giftGeo, PAINT()); m.castShadow = true; scene.add(m); await tween(520, (k) => { m.position.copy(p.root.position); m.position.y += lerp(7, 2.9, ease(k)); m.rotation.y = k * 4; }); await tween(420, (k) => { m.rotation.z = Math.sin(k * 30) * .15; m.scale.setScalar(1 + k * .3); }); Son.play('cadeau'); burst(p.root.position, 22, { coins: false }); scene.remove(m); m.material.dispose(); }

  /* ---------- Objets : au-dessus d'une tête, en vol, posés sur une case ou sur un pilote ---------- */
  const models = {}, model = (k) => { const m = new THREE.Mesh(models[k] = models[k] || ITEMS[k].geo(), PAINT()); m.castShadow = true; return m; }, drop = (m) => { m.removeFromParent(); m.material.dispose(); };
  async function show(id, k) { // on brandit l'objet
    const p = pilots.get(id), m = model(k); scene.add(m); Son.play('objet'); p.busy = true; turn(p, 0); p.hands(...UP); await tween(820, (t) => { m.position.copy(p.root.position); m.position.y += 3.3 + Math.sin(t * Math.PI) * .5; m.rotation.y = t * 7; m.scale.setScalar(1.15 * Math.min(1, t * 5, (1 - t) * 8 + .02)); }); drop(m); p.hands(...REST); p.busy = false;
  }
  async function fly(id, to, k, back) { const m = model(k), a = pilots.get(id).root.position.clone(), b = pilots.get(to).root.position.clone(); scene.add(m); Son.play('abeille'); for (const [f, t] of back ? [[a, b], [b, a]] : [[a, b]]) { m.rotation.y = Math.atan2(t.x - f.x, t.z - f.z); await tween(620, (q) => { m.position.lerpVectors(f, t, ease(q)); m.position.y += 2.4 + Math.sin(q * Math.PI) * 1.6 + Math.sin(q * 40) * .08; }); if (f === a) burst(b, 8, { coins: back === 'coins', up: .5 }); } drop(m); }
  const puddles = new Map(); function honey(n, on) { const old = puddles.get(n); if (old) { drop(old); puddles.delete(n); } if (!on) return; const m = model('miel'), at = world.spot(n); m.position.copy(at); m.position.y += .06; m.scale.set(.95, 1.4, .95); m.castShadow = false; scene.add(m); puddles.set(n, m); }
  const SHELL = new THREE.SphereGeometry(1.25, 28, 20); // bulle : autour du pilote ; orage : nuage au-dessus de lui
  function wear(id, k, on) {
    const p = pilots.get(id); p.wears = p.wears || {}; if (!!p.wears[k] === !!on) return; if (!on) { drop(p.wears[k]); delete p.wears[k]; return; }
    const m = p.wears[k] = k === 'bulle' ? new THREE.Mesh(SHELL, new THREE.MeshStandardMaterial({ color: '#7fe3ff', transparent: true, opacity: .34, roughness: .1, depthWrite: false })) : model('orage'); m.position.y = k === 'bulle' ? 1.15 : 3.1; if (k === 'bulle') m.scale.y = 1.15; p.root.add(m);
  }
  function icons(list, px = 112) { // images des objets, photographiées depuis les modèles
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 1, .1, 50), l = new THREE.DirectionalLight('#fff', 2.4), bg = renderer.getClearAlpha(), box = new THREE.Box3(), mid = new THREE.Vector3(), size = new THREE.Vector3(); l.position.set(2, 4, 5); s.add(l, new THREE.HemisphereLight('#fff', '#d9b9a0', 2)); renderer.setClearColor(0, 0); renderer.setPixelRatio(1);
    const o = Object.fromEntries(list.map((k) => { const m = model(k); s.add(m); if (k === 'abeille') m.rotation.y = -.7; box.setFromObject(m).getCenter(mid); const d = Math.max(...box.getSize(size).toArray()) * (k === 'miel' ? 1.7 : 1.95), up = k === 'miel' ? 1 : .35; c.position.set(mid.x, mid.y + d * up, mid.z + d); c.lookAt(mid); renderer.setSize(px, px, false); renderer.render(s, c); const u = view.toDataURL(); drop(m); return [k, u]; })); renderer.setClearAlpha(bg); resize(); return o;
  }

  /* ---------- Surprises des plateaux ---------- */
  async function train(e) { // il roule jusqu'à la gare, prend ceux qui l'attendent et les dépose à la suivante
    const t = world.train, go = (i, ms) => { const f = t.path(i); return tween(ms, (k) => { f(ease(k)); up.forEach((p, j) => { if (p.aboard) { p.root.position.copy(t.seat(j)); p.root.rotation.y = t.turn; } }); }); }, up = e.riders.map((id) => pilots.get(id)); Son.play('tchou'); await go(e.at, 1500); Son.play('train', .8); if (!up.length) return t.set(e.to);
    t.mark(e.to); const jump = (list) => Promise.all(list.map(([p, b, ms]) => { const a = p.root.position.clone(); p.busy = true; return tween(ms, (k) => { p.root.position.lerpVectors(a, b, k); p.root.position.y += Math.sin(k * Math.PI) * 1.2; }); }));
    await jump(up.map((p, i) => [p, t.seat(i), 420])); for (const p of up) { p.aboard = true; p.hands(...UP); } Son.play('tchou'); await go(e.to, 1900); const spot = board().train[e.to]; for (const p of up) { p.aboard = false; p.at = spot; } await jump(up.map((p, i) => [p, world.spot(spot, i, up.length), 420])); for (const p of up) { p.hands(...REST); p.busy = false; turn(p, 0); } t.set(e.to); ring(world.spot(spot), '#4fd8ff');
  }
  // Banquise : le pingouin glisse de case en case, ou s'envole loin quand on l'attrape
  async function slide(path) { const a = world.ami; Son.play('glisse'); for (const n of path) { const from = a.obj.position.clone(), to = a.place(n), y = Math.atan2(to.x - from.x, to.z - from.z); await tween(360, (k) => { a.obj.position.lerpVectors(from, to, k); a.obj.rotation.set(1.25, y, 0, 'YXZ'); a.obj.position.y += .35; }); } a.set(path.at(-1)); }
  async function caught(id, to) { const a = world.ami, p = pilots.get(id), from = a.obj.position.clone(), end = a.place(to); Son.play('envol'); burst(p.root.position, 12, { up: 1.2 }); await tween(1000, (k) => { a.obj.position.lerpVectors(from, end, ease(k)); a.obj.position.y += Math.sin(k * Math.PI) * 6; a.obj.rotation.set(calm ? 0 : k * 12.566, 0, 0); }); a.set(to); ring(end, '#8fe3ff'); }
  // Manoir : l'écran s'assombrit, le plateau de nuit prend la place de celui du jour, puis la lumière revient
  async function midnight(change) { const veil = document.createElement('div'); veil.className = 'minuit'; view.after(veil); await tween(700, (k) => { veil.style.opacity = k; }); change(); await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); await tween(900, (k) => { veil.style.opacity = 1 - k; }); veil.remove(); }
  const board = () => world.board;
  async function volcano(e) { // le sirop recouvre la coulée annoncée et emporte ceux qui y sont
    const v = world.volcan, red = ['#ff2436', '#ff6a4a', '#ff9ab0']; v.pour(e.flow); Son.play('volcan'); for (let i = 0; i < 3; i++) { burst(v.top, 16, { coins: false, colors: red, up: 1.5, ms: 1300 }); await tween(170); } await tween(900, (k) => v.level(ease(k)));
    if (e.hits.length) Son.play('sirop'); await Promise.all(e.hits.map((id, i) => { const p = pilots.get(id), a = p.root.position.clone(), b = world.spot(e.to, i, e.hits.length), y = p.root.rotation.y; p.busy = true; p.at = e.to; p.hands(...UP); return tween(1300, (k) => { p.root.position.lerpVectors(a, b, ease(k)); p.root.position.y += .25 + Math.sin(k * Math.PI) * .5; p.root.rotation.y = calm ? y : y + k * 12.566; }).then(() => { p.root.position.copy(b); p.hands(...REST); p.busy = false; }); }));
    await tween(700, (k) => v.level(1 - ease(k))); v.dry();
  }

  /* ---------- Repères à l'écran : place d'un point 3D dans la page ---------- */
  const v = new THREE.Vector3(); function project(pos, up = 0) { v.copy(pos); v.y += up; v.project(S.stage ? S.stage.cam : cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; }

  /* ---------- Portraits photographiés depuis les vrais modèles ---------- */
  const heads = [];
  function portraits() {
    heads.length = 0;
    const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(28, 1, .1, 50), l = new THREE.DirectionalLight('#fff', 2.4), bg = renderer.getClearAlpha(); l.position.set(2, 4, 5); s.add(l, new THREE.HemisphereLight('#fff', '#d9b9a0', 2)); c.position.set(.5, 1.9, 4.2); c.lookAt(0, 1.62, 0);
    const front = c.clone(); front.position.set(0, 1.95, 4.6); front.lookAt(0, 1.95, 0); // têtes de face, base des réactions
    renderer.setClearColor(0, 0); renderer.setPixelRatio(1); const list = RACERS.map((r) => { const p = makePilot(r), shot = (cam, px) => { renderer.setSize(px, px, false); renderer.render(s, cam); return view.toDataURL(); }; s.add(p.root); const u = shot(c, 144); p.body.children.forEach((m) => { m.visible = m === p.head; }); heads.push(shot(front, 256)); s.remove(p.root); return u; }); renderer.setClearAlpha(bg); resize(); return list;
  }

  /* Téléphone qui peine : après 2 mesures de suite sous 48 images par seconde, on affiche un peu moins fin (jamais l'inverse, pour ne pas clignoter). */
  let ticks = 0, last = 0, flick = 0, count = 0, since = 0, slow = 0;
  function watch(ms) {
    if (!count++ || ms - since > 9000) { since = ms; count = 1; return; } if (count < 90) return; const fps = (count - 1) * 1000 / (ms - since); count = 0; if (document.hidden || fps >= 48 || fps < 4) { slow = 0; return; }
    if (++slow < 2 || sharp <= 1) return; slow = 0; sharp = Math.min(sharp, devicePixelRatio || 1) > 1.5 ? 1.5 : 1; if (sharp === 1 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } resize();
  }
  function frame(ms) {
    watch(ms);
    if (world) { const k = Math.max(1, now.d / 60); scene.fog.near = world.air.loin[0] * k; scene.fog.far = world.air.loin[1] * k; } // téléphone debout : caméra plus loin, la brume recule aussi
    const dt = Math.min(.12, ms / 1000 - last); last = ms / 1000; T += dt; advance(dt);
    if (S.stage) { S.stage.frame(dt); if (S.stage) renderer.render(S.stage.scene, S.stage.cam); requestAnimationFrame(frame); return; } // un mini-jeu a pris la place du plateau
    if (spinning) { die.rotation.x += dt * 9; die.rotation.y += dt * 7; if ((flick += dt) > .07) { flick = 0; if (++ticks % 3 === 0) Son.play('tic', .6); face.map = faces[Math.floor(Math.random() * 10)]; } }
    if (world) { world.update(dt, calm ? 0 : T); for (const p of pilots.values()) if (p.halo) pulse(p); if (!calm) for (const p of pilots.values()) if (!p.busy) { p.head.rotation.z = Math.sin(T * 1.6 + p.phase) * .06; p.body.position.y = Math.abs(Math.sin(T * 2.2 + p.phase)) * .05; } }
    moveCamera(dt); renderer.render(scene, cam); if (S.onframe) S.onframe(dt); requestAnimationFrame(frame);
  }

  const S = {
    upright(v) { upright = v; resize(); }, speed: 1, onframe: null, stage: null, point: at, glow, pulse, FLUO, tween, wait: (ms) => tween(ms), project, portraits, heads, pilot, pilots, settle, hop, leap, mood, ring, burst, dieSpin, dieStop, dieHide, crownTo, crownMove, gift, show, fly, honey, wear, icons, train, volcano, slide, caught, midnight, redrawDie: die.redraw, get size() { return [W, H]; }, get wide() { return wide; }, get world() { return world; }, info: () => ({ ...renderer.info.render, ...renderer.info.memory, sharp }),
    load(board) { // montre un plateau, à la place du précédent
      if (board && !(world && world.board === board)) { if (world) world.dispose(); world = buildBoard(board); scene.add(world.group); const a = world.air; scene.background.set(a.fond); scene.fog.color.set(a.fond);  sky.color.set(a.ciel[0]); sky.groundColor.set(a.ciel[1]); sky.intensity = a.ciel[2]; sun.color.set(a.soleil[0]); sun.intensity = a.soleil[1]; }
      resize(); if (!going) { going = true; requestAnimationFrame(frame); }
    },
    clear() { for (const p of pilots.values()) scene.remove(p.root); pilots.clear(); for (const n of [...puddles.keys()]) honey(n, false); die.visible = spinning = false; },
    follow(x) { subject = x; }, setWide(w) { wide = w; free = false; },
  };
  return S;
})();
