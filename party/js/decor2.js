/* Décor des plateaux Banquise Givrée, Gâteau Géant et Manoir Minuit. Même principe que decor.js :
   des modèles ajoutés à SCENERY, et pour chaque genre de plateau une fonction que board.js appelle avec ses outils. */
'use strict';
{
const tour = (n, f) => [...Array(n)].map((_, i) => f(i, i / n * 6.2832)), O = new THREE.Object3D();
Object.assign(SCENERY, {
  /* ---------- Banquise ---------- */
  igloo: () => bake([[G.sph(2.1, 22, 12), '#f7fcff', [0, .1, 0]], ...[.55, 1.2, 1.75].map((y) => [G.tor(Math.sqrt(2.14 ** 2 - (y - .1) ** 2), .05, 30), '#a9d6ea', [0, y, 0], [1.5708, 0, 0]]), ...tour(9, (i, a) => [G.box(.07, .6, .07), '#a9d6ea', [Math.cos(a) * 2.08, .3, Math.sin(a) * 2.08]]), [G.cyl(1, 1, 1.5, 18), '#e6f5fc', [0, .35, 2.2], [1.5708, 0, 0]], [G.tor(.98, .16, 22), '#b9e2f2', [0, .35, 2.95]], [G.cyl(.78, .78, .06, 18), '#2b5f86', [0, .35, 2.95], [1.5708, 0, 0]]]),
  cabane: () => SCENERY.lodge(),
  /* ---------- Manoir ---------- */
  cypres: () => bake([[G.cyl(.22, .3, .9, 7), '#7a5236', [0, .4, 0]], [G.sph(1, 12, 10), '#2f7d4a', [0, 2.6, 0], [0, 0, 0], [.8, 2.1, .8]], [G.sph(.8, 10, 8), '#3b9257', [.1, 3.2, .1], [0, 0, 0], [.75, 1.8, .75]]]),
  muret: () => bake([[G.round(4.6, 1.05, .9, .2), '#357f4b', [0, .5, 0]], [G.round(4.7, .3, 1, .14), '#4a9c5c', [0, 1.05, 0]], ...[-1.7, -.6, .5, 1.6].flatMap((x, i) => [-1, 1].map((s) => [G.sph(.13, 6, 5), i % 2 ? '#ff9ac0' : '#fff', [x, .75 + i % 2 * .15, s * .48]]))]),
});

const label = (text, sub) => { // petite pancarte de taille fixe à l'écran
  const draw = (c) => { c.clearRect(0, 0, 256, 128); c.beginPath(); c.roundRect(8, 8, 240, 112, 30); c.fillStyle = sub; c.strokeStyle = '#fff'; c.lineWidth = 10; c.stroke(); c.fill(); c.font = '62px "Titan One", Fredoka, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(text, 96, 68); c.beginPath(); c.arc(186, 64, 34, 0, 7); c.fillStyle = '#ffc21f'; c.strokeStyle = '#2a1a2e'; c.lineWidth = 6; c.fill(); c.stroke(); c.beginPath(); c.ellipse(184, 66, 19, 14, -.5, 0, 7); c.fillStyle = '#f28a00'; c.fill(); };
  const map = canvasTex(256, 128, draw), s = new THREE.Sprite(new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthTest: false, transparent: true, fog: false })); if (document.fonts) document.fonts.load('40px "Titan One"').then(() => { draw(map.image.getContext('2d')); map.needsUpdate = true; }).catch(() => {}); s.scale.set(.088, .044, 1); s.center.set(.5, 0); s.renderOrder = 5; return s;
};
const light = canvas => { const g = canvas.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,225,150,.9)'); g.addColorStop(.35, 'rgba(255,200,110,.35)'); g.addColorStop(1, 'rgba(255,180,90,0)'); canvas.fillStyle = g; canvas.fillRect(0, 0, 64, 64); };

window.DECORS = {
  /* Le pingouin se promène avec son sac de pièces ; il se tient au bord de sa case pour laisser voir les pilotes. */
  glace({ board, group, anim, shade }) {
    const bird = new THREE.Group(), body = shade(new THREE.Mesh(bake([[G.sph(.46, 18, 14), '#27344f', [0, .48, 0], [0, 0, 0], [1, 1.05, 1.1]], [G.sph(.36, 16, 12), '#fff', [0, .46, .2], [0, 0, 0], [.95, 1.05, .95]], [G.sph(.3, 16, 12), '#27344f', [0, 1.02, .08]], ...[-1, 1].flatMap((s) => [[G.sph(.075, 8, 6), '#fff', [s * .12, 1.1, .32]], [G.sph(.04, 6, 5), '#111827', [s * .12, 1.1, .39]], [G.sph(.2, 8, 6), '#27344f', [s * .46, .55, .05], [0, 0, s * .5], [.35, 1.3, .8]], [G.sph(.16, 8, 5), '#ffb01f', [s * .2, .04, .3], [0, 0, 0], [1, .4, 1.4]]]), [G.cone(.09, .24, 8), '#ffb01f', [0, 1, .42], [1.5708, 0, 0]], [G.tor(.3, .1, 20), '#e8262c', [0, .8, .08], [1.5708, 0, 0]], [G.sph(.34, 12, 9), '#c98a50', [0, .62, -.52], [0, 0, 0], [1, 1.1, .8]], [G.tor(.13, .06, 12), '#ffc21f', [0, .98, -.5], [1.5708, 0, 0]]]), MATTE())); group.remove(body); bird.add(body); bird.scale.setScalar(1.25); group.add(bird);
    const halo = new THREE.Mesh(new THREE.RingGeometry(1.24, 1.6, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb01f', transparent: true, depthWrite: false })), tag = label('+' + ZPEngine.CFG.fish, '#1f5fc4'); group.add(halo, tag);
    const place = (n) => { const c = board.cases[n]; return new THREE.Vector3(c.x + .62, c.y + .16, c.z - .72); }, ami = { obj: bird, place, at: 0, set(n) { ami.at = n; bird.position.copy(place(n)); bird.rotation.set(0, .2, 0); } };
    anim.push((dt, T) => { body.rotation.z = Math.sin(T * 3.2) * .09; const c = board.cases[ami.at]; halo.position.set(c.x, c.y + .1, c.z); halo.scale.setScalar(1.02 + Math.sin(T * 4) * .06); tag.position.copy(bird.position); const up = c.z < -9; tag.center.y = up ? 1 : 0; tag.position.y += up ? 0 : 2 + Math.sin(T * 3) * .12; if (up) tag.position.z += 2.2; }); ami.set(0);
    // Neige qui tombe, et aurore dans le ciel de l'image
    const n = 260, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(), r = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }; for (let i = 0; i < n; i++) pos.set([r(i, 1) * 60 - 30, r(i, 2) * 16, r(i, 3) * 44 - 22], i * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const snow = new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff', size: .22, transparent: true, opacity: .9, depthWrite: false })); snow.frustumCulled = false; group.add(snow);
    anim.push((dt, T) => { for (let i = 0; i < n; i++) { pos[i * 3 + 1] = 16 - (T * (1.2 + r(i, 4)) + r(i, 2) * 16) % 16; } g.attributes.position.needsUpdate = true; snow.position.x = Math.sin(T * .3) * 1.4; });
    return { ami };
  },

  /* Le gâteau : un dernier étage avec sa cerise et ses bougies, de la crème au bord des étages, et une barrière en sucre devant chaque raccourci payant. */
  gateau({ board, group, anim, ground, shade }) {
    const [x, z] = board.def.cone, y = ground(x, z) - .1, base = shade(new THREE.Mesh(bake([
      [G.cyl(1, 1, 2.2, 44), '#fff3e2', [0, 1.1, 0], [0, 0, 0], [6.4, 1, 3.5]], [G.cyl(1.01, 1.01, .32, 44), '#ff7fb5', [0, .9, 0], [0, 0, 0], [6.4, 1, 3.5]], [G.cyl(1.03, 1.03, .3, 44), '#ff9cc8', [0, 2.2, 0], [0, 0, 0], [6.4, 1, 3.5]],
      ...tour(22, (i, a) => [G.sph(.42, 10, 8), i % 2 ? '#fff' : '#ffd3e6', [Math.cos(a) * 6.3, .2, Math.sin(a) * 3.45], [0, 0, 0], [1, .9, 1]]), ...tour(22, (i, a) => [G.cap(.26, .3 + (i * 7 % 4) * .14), '#ff9cc8', [Math.cos(a) * 6.45, 1.95 - (i * 7 % 4) * .08, Math.sin(a) * 3.55]]),
      ...tour(14, (i, a) => [G.sph(.34, 10, 8), '#fff', [Math.cos(a) * 5.5, 2.45, Math.sin(a) * 2.8]]), [G.sph(1.15, 20, 14), '#e3143c', [0, 3.3, 0]], [G.sph(.3, 8, 6), '#ff8fa0', [-.4, 3.8, .75]], [G.tube([[0, 4.3, 0], [.3, 5, 0], [.9, 5.5, -.1]], .07, 12), '#3f8a3a'],
      ...[-4, -2.4, 2.4, 4].flatMap((k, i) => tour(5, (j) => [G.cyl(.2, .2, .3, 10), j % 2 ? '#fff' : ['#2f7df0', '#ffc21f', '#7b4fd6', '#2fa84a'][i], [k, 2.5 + j * .3, 0]])),
    ]), MATTE())); base.position.set(x, y, z);
    const flames = [-4, -2.4, 2.4, 4].map((k) => { const m = new THREE.Mesh(G.sph(.2, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffb52e', fog: false })); m.position.set(x + k, y + 4.25, z); group.add(m); return m; }); anim.push((dt, T) => flames.forEach((m, i) => m.scale.set(1 + Math.sin(T * 11 + i) * .1, 1.6 + Math.sin(T * 9 + i * 2) * .25, 1)));
    // Prix des raccourcis
    for (const k in board.peage) { const c = board.cases[k], from = board.cases.find((q) => q.next.includes(+k)), a = Math.atan2(c.x - from.x, c.z - from.z), mx = from.x + (c.x - from.x) * .5, mz = from.z + (c.z - from.z) * .5, my = ground(mx, mz), gate = shade(new THREE.Mesh(bake([-1, 1].flatMap((s) => [...Array(5)].map((_, i) => [G.cyl(.2, .2, .42, 10), i % 2 ? '#fff' : '#e8304a', [s * 1.35, .2 + i * .42, 0]])).concat([-1, 1].map((s) => [G.sph(.3, 12, 8), '#ffd84a', [s * 1.35, 2.35, 0]]))), MATTE())); gate.position.set(mx, my, mz); gate.rotation.y = a; const t = label(board.peage[k], '#c2185b'); t.position.set(mx, my + 2.5, mz); group.add(t); }
    return {};
  },

  /* Le manoir : au grand jour, une fontaine et des fleurs ; après minuit, fenêtres allumées, lune, fantômes et lampes. */
  manoir({ board, def, group, anim, ground, shade, many }) {
    const night = !!def.noir, [x, z] = def.manoir, y = ground(x, z) - .1, wall = night ? '#6b6f9c' : '#f2e2c4', wall2 = night ? '#5b5f8c' : '#e6d0a8', roof = night ? '#33305e' : '#3f7f8c', trim = night ? '#8d8fc0' : '#fff', wood = night ? '#4a2f4a' : '#8a4f28', glass = [], house = [
      [G.box(8.6, 4.2, 4.4), wall, [0, 2.1, 0]], [G.box(8.9, .4, 4.7), trim, [0, 4.2, 0]], [G.box(9, .5, 4.8), wall2, [0, .25, 0]], [G.cone(3.6, 2.6, 4).rotateY(Math.PI / 4), roof, [0, 5.6, 0], [0, 0, 0], [1.78, 1, .98]],
      ...[-1, 1].flatMap((s) => [[G.cyl(1.35, 1.45, 6, 12), wall2, [s * 4.6, 3, .9]], [G.cyl(1.5, 1.5, .35, 12), trim, [s * 4.6, 5.9, .9]], [G.cone(1.8, 2.8, 12), roof, [s * 4.6, 7.4, .9]], [G.sph(.2, 8, 6), '#ffc21f', [s * 4.6, 8.9, .9]], [G.box(.7, 1.6, .7), wall2, [s * 2, 6.6, -.6]], [G.round(1.5, 2.6, .3, .1), wood, [s * 4.45, 1.3, -.9], [0, 0, 0], [.1, 1, 1]], [G.box(.3, 2.9, 1.9), night ? '#9dffd0' : trim, [s * 4.32, 1.4, -1.3]], [G.box(.34, 2.5, 1.5), night ? '#0d1430' : wood, [s * 4.34, 1.25, -1.3]]]), // une porte de chaque côté : le passage secret, ouvert la nuit
      [G.round(1.7, 2.6, .3, .1), wood, [0, 1.3, 2.25]], [G.cyl(.85, .85, .3, 18), wood, [0, 2.55, 2.25], [1.5708, 0, 0]], [G.sph(.09, 6, 5), '#ffc21f', [.5, 1.3, 2.45]], [G.box(2.6, .3, 1), trim, [0, .15, 2.7]],
    ]; for (const [a, b, c, r] of [[-2.6, 1.7, 2.24, 0], [2.6, 1.7, 2.24, 0], [-2.6, 3.3, 2.24, 0], [2.6, 3.3, 2.24, 0], [0, 3.5, 2.24, 0], [-4.6, 4.6, 2.26, 0], [4.6, 4.6, 2.26, 0], [-4.6, 2.4, 2.3, 0], [4.6, 2.4, 2.3, 0]]) { house.push([G.box(1, 1.2, .1), trim, [a, b, c], [0, r, 0]]); glass.push([G.box(.78, .98, .14), night ? '#ffd257' : '#8fd6ee', [a, b, c], [0, r, 0]]); }
    const M = shade(new THREE.Mesh(bake(house), MATTE())), W = new THREE.Mesh(bake(glass), new THREE.MeshBasicMaterial({ vertexColors: true })); M.position.set(x, y, z); W.position.copy(M.position); M.scale.setScalar(.95); W.scale.setScalar(.95); group.add(W);
    // Fontaine
    const [fx, fz] = def.fontaine, fy = ground(fx, fz), stone = night ? '#8f94c4' : '#efe6d6', basin = shade(new THREE.Mesh(bake([[G.cyl(2.3, 2.45, .7, 28), stone, [0, .3, 0]], [G.cyl(2, 2, .1, 28), night ? '#5affc8' : '#6fd6f2', [0, .64, 0]], [G.cyl(.3, .45, 1.6, 12), stone, [0, 1.1, 0]], [G.cyl(1.1, .5, .35, 20), stone, [0, 1.9, 0]], [G.cyl(.95, .95, .08, 20), night ? '#5affc8' : '#6fd6f2', [0, 2.08, 0]], [G.sph(.26, 10, 8), '#ffc21f', [0, 2.3, 0]]]), MATTE())); basin.position.set(fx, fy, fz); basin.scale.setScalar(.85);
    const drops = new THREE.InstancedMesh(G.sph(.12, 6, 5), new THREE.MeshBasicMaterial({ color: night ? '#a8ffe6' : '#e8fbff' }), 24); drops.frustumCulled = false; group.add(drops); anim.push((dt, T) => { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, k = (T * .9 + i * .37) % 1; O.position.set(fx + Math.cos(a) * k * 1.5, fy + 2 + Math.sin(k * 2.6) * .8 - k * k * 1.7, fz + Math.sin(a) * k * 1.5); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); drops.setMatrixAt(i, O.matrix); } drops.instanceMatrix.needsUpdate = true; });
    if (!night) return {};

    // La nuit : lampes, citrouilles, fantômes et lune
    const soft = canvasTex(64, 64, light), at = def.decor.filter(([k]) => k === 'lampadaire').map(([, a, b, , s]) => [a, ground(a, b), b]), pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(at.flatMap(([a, h, b]) => [a, h + 2.85, b]), 3)); const halos = new THREE.Points(pg, new THREE.PointsMaterial({ map: soft, size: 4.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); halos.frustumCulled = false; group.add(halos);
    const pools = new THREE.InstancedMesh(new THREE.CircleGeometry(3.4, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }), at.length); at.forEach(([a, h, b], i) => { O.position.set(a, h + .22, b); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); pools.setMatrixAt(i, O.matrix); }); pools.frustumCulled = false; group.add(pools);
    const pumpkins = [[-3.4, 7.6, .3], [3.6, 7.4, -.3], [12.6, 8.4, 0], [-18.2, -9, .5], [18.2, -9, -.5], [-12, .8, .2], [13, 1.8, -.2]].map(([a, b, r], i) => [a, ground(a, b), b, r, 1 + i % 3 * .15]); many(bake([...tour(8, (i, a) => [G.sph(.42, 10, 8), i % 2 ? '#ff8a1f' : '#f2720c', [Math.cos(a) * .32, .4, Math.sin(a) * .32], [0, 0, 0], [.8, 1, .8]]), [G.cyl(.07, .1, .3, 6), '#4f8a3a', [0, .88, 0]]]), MATTE(), pumpkins); many(bake([...[-1, 1].map((s) => [G.sph(.1, 6, 5), '#ffe45a', [s * .22, .62, .57], [0, 0, 0], [1, 1.2, .6]]), [G.box(.4, .1, .1), '#ffe45a', [0, .36, .64]]]), new THREE.MeshBasicMaterial({ vertexColors: true }), pumpkins, false);
    const list = [[-14, 1.6, 3], [13.6, 1.4, 3], [0, 6.6, 5], [-6, -15, 2], [7, -15, 2]], ghosts = new THREE.InstancedMesh(bake([[G.sph(.6, 16, 10), '#fff', [0, .9, 0]], [G.cyl(.6, .7, .9, 16), '#fff', [0, .5, 0]], ...tour(7, (i, a) => [G.sph(.2, 7, 5), '#fff', [Math.cos(a) * .52, .08, Math.sin(a) * .52]]), ...[-1, 1].flatMap((s) => [[G.sph(.1, 8, 6), '#1c2444', [s * .2, 1, .54], [0, 0, 0], [1, 1.4, .6]], [G.sph(.1, 7, 5), '#ffb0d0', [s * .36, .8, .5], [0, 0, 0], [1, .6, .5]]]), [G.sph(.09, 8, 6), '#1c2444', [0, .74, .6], [0, 0, 0], [1, 1.2, .5]]]), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .88, emissive: '#5f7fb8', emissiveIntensity: .7 }), list.length); ghosts.frustumCulled = false; group.add(ghosts);
    anim.push((dt, T) => { list.forEach(([a, b, r], i) => { const k = T * .35 * (i % 2 ? -1 : 1) + i * 2; O.position.set(a + Math.cos(k) * r, 2.1 + Math.sin(T * 1.6 + i) * .3, b + Math.sin(k) * r * .6); O.rotation.set(0, Math.sin(T * .6 + i) * .7, Math.sin(T * 1.3 + i) * .1); O.scale.setScalar(1); O.updateMatrix(); ghosts.setMatrixAt(i, O.matrix); }); ghosts.instanceMatrix.needsUpdate = true; });
    const moon = new THREE.Mesh(G.sph(9, 28, 18), new THREE.MeshBasicMaterial({ color: '#fff6cf', fog: false })); moon.position.set(-46, 40, -120); group.add(moon);
    return {};
  },
};
}
