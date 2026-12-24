/* Les objets d'un niveau en 3D : pièces mangue, Clochettes, caisses, tambours, lanternes, coffres, toboggans, gong.
   Suit l'état de la partie (shared/aventure-partie.js), sans rien décider. */
'use strict';
const Objets = (() => {
  const paint = PAINT(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), O = '#ffc21f', BOIS = ['#c98a4b', '#dba262', '#9a6231'];
  const mesh = (geo, mat = paint) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; return m; }, soft = canvasTex(128, 128, (c, w) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.clearRect(0, 0, w, w); c.fillStyle = g; c.fillRect(0, 0, w, w); }), glow = (color, opacity = .5, map = soft) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, depthWrite: false, fog: false });

  /* ---------- Modèles ---------- */
  const MANGUE = [[G.sph(.17, 12, 8), '#ff8f1c', [0, -.01, 0], [0, 0, .5], [1.15, .86, .5]], [G.sph(.07, 8, 6), '#3fa845', [.12, .16, 0], [0, 0, .5], [1.5, .6, .5]]];
  const geo = {
    piece: bake([[G.cyl(.36, .36, .1, 22), O, [0, 0, 0], [Math.PI / 2, 0, 0]], [G.tor(.33, .05, 22), '#ffe27a'], [G.cyl(.27, .27, .13, 20), '#ffd95a', [0, 0, 0], [Math.PI / 2, 0, 0]], ...MANGUE]),
    cloche: bake([[new THREE.LatheGeometry([[0, .42], [.13, .41], [.21, .34], [.25, .16], [.29, -.06], [.36, -.22], [.42, -.3], [.4, -.34], [.3, -.3], [0, -.28]].map(([x, y]) => new THREE.Vector2(x, y)), 26), O], [G.tor(.29, .035, 26), '#fff0a8', [0, -.05, 0], [Math.PI / 2, 0, 0]], [G.sph(.11), '#e08a00', [0, -.38, 0]], [G.tor(.1, .035, 14), '#e08a00', [0, .5, 0]]]),
    caisse: bake([[G.round(.98, .98, 1.1, .06), '#d79a55', [0, .5, 0]], ...[-1, 1].flatMap((d) => [[G.box(1, .16, 1.16), BOIS[2], [0, .5 + d * .41, 0]], [G.box(.16, 1, 1.16), BOIS[2], [d * .41, .5, 0]]]), [G.sph(.2, 12, 8), '#ff8f1c', [0, .48, .57], [0, 0, .5], [1.2, .95, .35]], [G.sph(.08, 8, 6), '#3fa845', [.14, .68, .58], [0, 0, .5], [1.5, .6, .4]]]),
    planche: bake([[G.box(.5, .16, .12), BOIS[0]]]),
    coffre: bake([[G.round(1.2, .55, .8, .06), '#b5562a', [0, .3, 0]], ...[-1, 0, 1].map((d) => [G.box(.12, .58, .84), O, [d * .5, .3, 0]])]),
    couvercle: bake([[G.cyl(.4, .4, 1.2, 18), '#c9663a', [0, 0, .4], [0, 0, Math.PI / 2], [.75, 1, 1]], ...[-1, 0, 1].map((d) => [G.cyl(.42, .42, .12, 18), O, [d * .5, 0, .4], [0, 0, Math.PI / 2], [.75, 1, 1]]), [G.round(.22, .24, .1, .04), '#fff0a8', [0, -.02, .82]]]),
    porte: bake([...[-1, 1].map((d) => [G.round(.3, 2.1, 1.3, .08), BOIS[0], [d * .95, 1.05, -.65]]), [G.round(2.3, .36, 1.4, .1), BOIS[1], [0, 2.2, -.65]], [G.cone(.95, .7, 4), '#2f9e44', [0, 2.72, -.65], [0, Math.PI / 4, 0], [1.25, 1, .8]], [G.box(1.65, .12, .5), '#ff6a3d', [0, .07, .1], [.18, 0, 0]], ...[-1, 1].map((d) => [G.round(.14, .26, .62, .05), '#ffd23f', [d * .8, .16, .1]])]),
    fleche: bake([[G.cone(.3, .42, 4), '#ffd23f', [0, 0, 0], [Math.PI, Math.PI / 4, 0], [1, 1, .4]], [G.box(.2, .3, .1), '#ffd23f', [0, .32, 0]]]),
  };
  const trou = new THREE.MeshBasicMaterial({ color: '#1d1026' });

  /* ---------- Objets nombreux : on ne dessine que ceux qui sont à l'écran ---------- */
  const many = (g, n) => { const m = new THREE.InstancedMesh(g, paint, n); m.castShadow = true; m.frustumCulled = false; m.count = 0; Vue.scene.add(m); return m; }, coins = many(geo.piece, 160), boxes = many(geo.caisse, 90), planks = many(geo.planche, 48), drops = many(bake([[G.sph(.24, 14, 10), '#ffb31f'], [G.sph(.13, 10, 8), '#ffcf5a', [-.2, .05, 0]], [G.sph(.07, 8, 6), '#fff3b8', [.08, .1, .19]]]), 6), pools = many(ITEMS.miel.geo(), 8), spots = []; boxes.receiveShadow = true;
  const bits = [], pops = []; // morceaux de caisse ; pièces qui sautent

  let group = null, room = '', T = 0, near = null; const L = { bells: [], drums: [], lanterns: [], chests: [], slides: [], gong: null };
  const icon = { piment: () => ITEMS.piment.geo(), miel: () => bake([[G.sph(.5, 16, 12), '#ffb31f'], [G.cone(.4, .7, 16), '#ffb31f', [0, .5, 0]], [G.sph(.16), '#fff3b8', [-.18, .1, .4]]]), bulle: () => ITEMS.bulle.geo(), balle: () => ITEMS.balle.geo() };

  function build(game) {
    room = game.room; group = new THREE.Group(); Vue.level.add(group); bits.length = pops.length = spots.length = 0; near = null; for (const k of ['bells', 'drums', 'lanterns', 'chests', 'slides']) L[k] = []; L.gong = null; const here = (l) => l.filter((o) => o.room === room), add = (m, x, y, z = 0) => { m.position.set(x, y, z); group.add(m); return m; }, W = game.world;
    for (const b of here(game.map.bells)) { const g = add(new THREE.Group(), b.x, b.y + .55), halo = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), glow('#fff3a0', .85)); halo.position.z = -.35; g.add(mesh(geo.cloche), halo); L.bells.push({ b, g, gone: 0 }); }
    for (let y = 0; y < W.h; y++) { const row = W.rows[W.h - 1 - y]; for (const m of row.matchAll(/T+/g)) { const n = m[0].length, d = add(mesh(SCENERY.drum()), m.index + n / 2, y, -.1); d.scale.set(.43 * n, .445, .43); L.drums.push({ x0: m.index, x1: m.index + n, y, d, hit: 9 }); } }
    for (const l of here(game.map.lanterns)) { const g = add(new THREE.Group(), l.x - .5, l.y, -1.1), lamp = new THREE.Mesh(G.box(.58, .74, .58), new THREE.MeshBasicMaterial({ color: '#77808c' })), halo = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), glow('#ffd95a', 0)); lamp.position.set(1.3, 3.8, 0); halo.position.set(1.3, 3.8, .4); g.add(mesh(SCENERY.lantern()), lamp, halo); g.scale.setScalar(.68); L.lanterns.push({ l, lamp, halo, k: game.lit.has(game.key(l)) ? 1 : 0 }); }
    for (const c of here(game.map.chests)) { const g = add(new THREE.Group(), c.x, c.y, -.45), lid = mesh(geo.couvercle); lid.position.set(0, .56, -.4); const show = mesh(c.power ? icon[c.power]() : geo.piece); show.scale.setScalar(c.power ? .5 : 1); show.position.y = 1.65; g.add(mesh(geo.coffre), lid, show); L.chests.push({ c, lid, show, k: 0 }); }
    for (const s of here(game.map.slides)) { const g = add(new THREE.Group(), s.x, s.y, -.95), hole = new THREE.Mesh(G.box(1.66, 2.05, .1), trou), arrow = mesh(geo.fleche); hole.position.set(0, 1.02, -1.25); g.add(mesh(geo.porte), hole, arrow); for (const d of [-1, 1]) { const w = new THREE.Mesh(G.box(.05, 2.05, 1.2), trou); w.position.set(d * .8, 1.02, -.68); g.add(w); } L.slides.push({ s, arrow }); }
    const g = game.map.gong; if (g && g.room === room) {
      const top = 5 * 1.5, G5 = add(new THREE.Group(), g.x + .35, g.y, -.35), parts = [...[-1, 1].flatMap((d) => [[G.cyl(.13, .15, top + .7, 10), '#c9a040', [d * 1.02, (top + .7) / 2, -.1]], ...[1.2, 2.7, 4.2, 5.7, 7.2].map((y) => [G.cyl(.17, .17, .1, 10), '#8f6a24', [d * 1.02, y, -.1]])]), [G.round(2.7, .3, .4, .1), '#d01f28', [0, top + .75, -.1]], [G.cone(.35, .6, 4), O, [0, top + 1.2, -.1], [0, Math.PI / 4, 0]]]; G5.add(mesh(bake(parts)));
      L.gong = { discs: ZPartie.REGLES.gong.map((n, i) => { const map = canvasTex(256, 256, (c, w) => { c.fillStyle = ['#c98a4b', '#d79a3f', '#e6ad35', '#f3bf2c', '#ffd23f'][i]; c.fillRect(0, 0, w, w); c.strokeStyle = 'rgba(120,60,10,.45)'; c.lineWidth = 9; for (const r of [104, 74]) { c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } c.fillStyle = '#3a2130'; c.font = '400 92px "Titan One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 128, 134); }), hang = new THREE.Group(), side = new THREE.MeshStandardMaterial({ color: '#b9791f', roughness: .4 }), d = mesh(G.cyl(.64, .64, .16, 30), [side, new THREE.MeshStandardMaterial({ map, roughness: .4 }), side]); d.rotation.set(Math.PI / 2, Math.PI / 2, 0); d.position.y = -.7; hang.position.y = i * 1.5 + 1.45; hang.add(d); G5.add(hang); return { hang, hit: 9 }; }), wave: new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40), glow('#fff3a0', 0, null)), k: 9 }; group.add(L.gong.wave);
    }
  }

  function event(e, game) {
    if (e.t === 'caisse') { for (let i = 0; i < 7; i++) bits.push({ x: e.cx + .5, y: e.cy + .5, vx: (i - 3) * 1.5, vy: 5 + (i * 3) % 5, a: i, s: i % 2 ? 9 : -8, z: .2 + (i % 3) * .25, life: 1 }); if (e.n) for (let i = 0; i < e.n; i++) pops.push({ x: e.cx + .5 + (i - 1) * .5, y: e.cy + .7, k: -i * .08 }); Vue.puff(e.cx + .5, e.cy + .4, 5, { color: '#f1cf9a' }); }
    else if (e.t === 'flaque' || e.t === 'englue') { Vue.puff(e.x, e.y + .2, 8, { color: '#ffb31f', force: 2.4, up: 2, size: .14 }); if (e.t === 'flaque') spots.push({ x: e.x, y: Math.floor(e.y + .35), life: 1 }); }
    else if (e.t === 'piece') Vue.puff(e.x, e.y - .1, 4, { color: '#ffe27a', force: 1.6, up: .8, size: .08 });
    else if (e.t === 'clochette') Vue.puff(e.x, e.y, 12, { color: '#ffd23f', force: 3.4, up: 2.4, size: .13 });
    else if (e.t === 'tambour') { for (const [cx] of e.cells) for (const d of L.drums) if (cx >= d.x0 && cx < d.x1 && Math.abs(game.p.y - d.y - 1) < .6) d.hit = 0; Vue.puff(game.p.x, game.p.y, e.fort ? 12 : 6, { color: e.fort ? '#ffd23f' : '#fff1cf', force: e.fort ? 4 : 2.4 }); }
    else if (e.t === 'lanterne') Vue.puff(e.x, e.y + 2.3, 12, { color: '#ffd95a', force: 2.6, up: 2.2, size: .13 });
    else if (e.t === 'coffre') { Vue.puff(e.x, e.y + .8, 8, { color: '#ffe27a' }); if (e.n) for (let i = 0; i < 5; i++) pops.push({ x: e.x + (i - 2) * .45, y: e.y + .9, k: -i * .07 }); }
    else if (e.t === 'fin') { L.gong.discs[e.gong].hit = 0; L.gong.k = 0; L.gong.wave.position.set(e.x + .35, e.y, 0); Vue.puff(e.x, e.y, 18, { color: '#ffd23f', force: 5, up: 4, size: .16 }); }
  }

  const put = (m, x, y, z, turn, s, roll = 0) => { if (m.count >= m.instanceMatrix.count) return; Q.setFromAxisAngle(UP, turn); if (roll) Q.multiply(new THREE.Quaternion().setFromAxisAngle(V.set(0, 0, 1), roll)); m.setMatrixAt(m.count++, M.compose(V.set(x, y, z), Q, S.setScalar(s))); };
  function frame(dt, game) {
    if (!group || room !== game.room) return; T += dt; const W = game.world, c = Vue.eye, x0 = Math.max(0, Math.floor(c.x - 13)), x1 = Math.min(W.w - 1, Math.ceil(c.x + 13)); coins.count = boxes.count = planks.count = drops.count = pools.count = 0; for (const d of game.drops) put(drops, d.x, d.y, .1, d.vx > 0 ? 0 : Math.PI, 1 + Math.sin(T * 20) * .1); for (let i = spots.length; i--;) { const s = spots[i]; s.life -= dt * 1.2; if (s.life <= 0) spots.splice(i, 1); else if ((game.world.tile(Math.floor(s.x), s.y - 1) || {}).solid) put(pools, s.x, s.y + .03, .3, s.x, .42 * Math.min(1, s.life * 2.5)); }
    for (let y = 0; y < W.h; y++) { const row = W.rows[W.h - 1 - y]; for (let x = x0; x <= x1; x++) { if (row[x] === 'X') put(boxes, x + .5, y, -.02, 0, 1); else if (row[x] === 'o' && !game.taken.has(`${room}:${x},${y}`)) put(coins, x + .5, y + .5 + Math.sin(T * 3 + x * .7) * .06, 0, T * 2.6 + x * .35, 1); } }
    for (let i = pops.length; i--;) { const p = pops[i]; p.k += dt * 2.1; if (p.k > 1) { pops.splice(i, 1); continue; } if (p.k > 0) put(coins, p.x, p.y + Math.sin(p.k * 2.2) * 1.7, .5, T * 14, 1 - p.k * p.k * .6); }
    for (let i = bits.length; i--;) { const b = bits[i]; b.life -= dt * 1.1; if (b.life <= 0) { bits.splice(i, 1); continue; } b.vy -= 26 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.s * dt; put(planks, b.x, b.y, b.z, 0, Math.min(1, b.life * 3), b.a); }
    for (const m of [coins, boxes, planks, drops, pools]) m.instanceMatrix.needsUpdate = true;

    for (const o of L.bells) { const have = game.bag.has(o.b.n) || game.kept.has(o.b.n); o.gone = Math.max(0, Math.min(1, o.gone + (have ? dt * 3 : -dt * 3))); o.g.visible = o.gone < 1; o.g.position.y = o.b.y + .55 + Math.sin(T * 2.2 + o.b.n) * .08 + o.gone * 1.4; o.g.children[0].rotation.set(0, T * 1.6, Math.sin(T * 5) * .12); o.g.scale.setScalar((1 - o.gone * .8) * 1.05); o.g.children[1].scale.setScalar(1 + Math.sin(T * 4) * .1); }
    for (const o of L.drums) { o.hit += dt; const k = o.hit < .45 ? Math.sin(o.hit * 28) * Math.exp(-o.hit * 7) : 0; o.d.scale.y = .445 * (1 - k * .35); }
    for (const o of L.lanterns) { const on = game.lit.has(game.key(o.l)); o.k += ((on ? 1 : 0) - o.k) * Math.min(1, dt * 6); o.lamp.material.color.setRGB(.2 + o.k * .8, .22 + o.k * .55, .27 - o.k * .1); o.halo.material.opacity = o.k * (.8 + Math.sin(T * 5) * .08); }
    for (const o of L.chests) { const open = game.opened.has(game.key(o.c)); o.k += ((open ? 1 : 0) - o.k) * Math.min(1, dt * 9); o.lid.rotation.x = -o.k * 1.9; o.show.visible = o.k < .9; o.show.position.y = 1.65 + Math.sin(T * 2.6) * .1 + o.k * .8; o.show.rotation.y = T * 1.7; }
    near = null; for (const o of L.slides) { const d = Math.abs(game.p.x - o.s.x) < 2.4 && Math.abs(game.p.y - o.s.y) < 2; if (d) near = o; o.arrow.visible = d && !game.slide; o.arrow.position.set(0, 3.7 + Math.sin(T * 7) * .16, .1); }
    if (L.gong) { L.gong.k += dt; for (const d of L.gong.discs) { d.hit += dt; d.hang.rotation.x = d.hit < 3 ? Math.sin(d.hit * 13) * .7 * Math.exp(-d.hit * 1.3) : 0; } const k = L.gong.k; L.gong.wave.material.opacity = k < .7 ? .8 * (1 - k / .7) : 0; L.gong.wave.scale.setScalar(1 + k * 6); }
  }
  return { build, event, frame, dry: (game) => game.rooms[game.room].def.theme === 'grotte' };
})();
