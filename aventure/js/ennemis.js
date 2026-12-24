/* Les ennemis en 3D : Pinçou, Boudin, Cocopic, Bzzou. Suit la troupe de la partie (shared/aventure-ennemis.js), sans rien décider.
   Chacun est tourné vers la caméra pour qu'on voie toujours sa tête. */
'use strict';
const Ennemis = (() => {
  const paint = PAINT(), part = (parts, at = [0, 0, 0]) => { const m = new THREE.Mesh(bake(parts), paint); m.position.set(...at); m.castShadow = true; return m; }, set = (...kids) => { const g = new THREE.Group(); g.add(...kids); return g; }, DARK = '#2a1a2e';
  /* Un œil : blanc, pupille, et sourcil fâché (penché vers le nez). d : -1 à gauche, 1 à droite. */
  const eye = (x, y, z, r, d, lid = DARK) => [[G.sph(r, 14, 10), '#ffffff', [x, y, z]], [G.sph(r * .52, 10, 8), DARK, [x - d * r * .25, y - r * .1, z + r * .68]], [G.sph(r * .16, 6, 5), '#ffffff', [x - d * r * .1, y + r * .18, z + r * 1.13]], [G.round(r * 1.9, r * .5, r * .5, r * .2), lid, [x, y + r * .95, z + r * .45], [0, 0, d * .42]]];

  /* ---------- Modèles : { root, anim(e, T, dt, o) } ; le pied est à y = 0, le visage vers +z ---------- */
  const FAIRE = {
    pincou() { // crabe rose : deux grosses pinces, les yeux au bout de deux tiges
      const P = '#ff3f7d', Q = '#ffd0dc', body = part([[G.sph(.4, 22, 14), P, [0, .4, 0], [0, 0, 0], [1.25, .72, .95]], [G.sph(.3, 16, 10), Q, [0, .33, .19], [0, 0, 0], [1.15, .66, .8]], ...[-1, 1].flatMap((d) => [[G.cyl(.045, .05, .24, 8), P, [d * .17, .74, .08]], ...eye(d * .17, .92, .1, .145, d, '#a3123f')]), [G.tube([[-.13, .3, .43], [0, .25, .46], [.13, .3, .43]], .024, 10), DARK], ...[[-.24, .56], [.02, .64], [.26, .54]].map(([x, y]) => [G.sph(.05, 8, 6), '#ffa3bf', [x, y, .22]])]);
      const claw = (d) => { const jaw = part([[G.sph(.17, 14, 10), P, [d * .05, .13, 0], [0, 0, -d * .25], [.62, 1.15, .7]]], [0, .12, 0]), base = part([[G.sph(.17, 14, 10), P, [0, 0, 0], [0, 0, 0], [1.05, .9, .8]], [G.sph(.17, 14, 10), P, [-d * .13, .2, 0], [0, 0, d * .4], [.5, 1, .65]], [G.sph(.07, 8, 6), '#ffffff', [-d * .09, .36, 0]], [G.cyl(.05, .05, .24, 8), P, [-d * .12, -.12, 0], [0, 0, -d * .9]]], [d * .62, .56, .18]); base.add(jaw); return { base, jaw, d }; }, claws = [claw(-1), claw(1)];
      const legs = [-1, 1].flatMap((d) => [0, 1, 2].map((i) => { const l = part([[G.tube([[0, 0, 0], [d * .17, .08, 0], [d * .24, -.24, 0]], .042, 8), '#d92a63']], [d * .32, .25, .2 - i * .2]); return { l, d, i }; }));
      return { root: set(body, ...claws.map((c) => c.base), ...legs.map((l) => l.l)), yaw: .3, anim(e, T) { const s = e.x * 9; body.position.y = Math.abs(Math.sin(s)) * .05; body.rotation.z = Math.sin(s) * .06; for (const { l, d, i } of legs) l.rotation.z = Math.sin(s + i * 2.1 + d) * .4; for (const c of claws) { c.base.position.y = .56 + Math.sin(T * 5 + c.d) * .05; c.jaw.rotation.z = c.d * -(Math.max(0, Math.sin(T * 9 + c.d)) * .55); } } };
    },
    boudin() { // ballon de plage aux joues gonflées
      const ball = new THREE.SphereGeometry(.52, 24, 18), col = [], C = new THREE.Color(), TONS = ['#ff4b3e', '#ffffff', '#2f7df0', '#ffc21f', '#ffffff', '#20b26b']; const flat = ball.toNonIndexed(), q = flat.attributes.position; for (let i = 0; i < q.count; i += 3) { const x = (q.getX(i) + q.getX(i + 1) + q.getX(i + 2)) / 3, y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, z = (q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2)) / 3; C.set(Math.hypot(x, z) < .13 ? '#e5283a' : TONS[Math.floor((Math.atan2(z, x) / 6.2832 + 1.0417) * 6) % 6]); for (let k = 0; k < 3; k++) col.push(C.r, C.g, C.b); } flat.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const body = part([[flat, '#fff', [0, .52, 0], [.95, 0, .5]]]), face = part([...[-1, 1].flatMap((d) => eye(d * .19, .66, .4, .14, d, '#7c0f1c')), [G.tube([[-.17, .32, .5], [0, .41, .54], [.17, .32, .5]], .035, 12), DARK], ...[-1, 1].map((d) => [G.sph(.09, 10, 8), '#ff8fa0', [d * .33, .46, .38], [0, 0, 0], [1, .75, .5]])]), feet = part([-1, 1].map((d) => [G.sph(.13, 12, 8), '#7c0f1c', [d * .2, .05, .12], [0, 0, 0], [1, .6, 1.45]])), all = set(body, face); let squash = 0;
      return { root: set(all, feet), yaw: .35, anim(e, T, dt) { const to = e.ground ? .3 : Math.max(-.16, Math.min(.05, -Math.abs(e.vy) * .013)); squash += (to - squash) * Math.min(1, dt * 22); all.scale.set(1 + squash * .55, 1 - squash, 1 + squash * .55); body.rotation.y = Math.sin(T * 3) * .15; feet.visible = true; feet.rotation.x = e.ground ? 0 : .5; feet.position.y = e.ground ? 0 : -.03; } };
    },
    cocopic() { // noix de coco qui roule : le corps et ses piquants tournent, le visage reste devant
      const spikes = [], N = 26; for (let i = 0; i < N; i++) { const y = 1 - (i + .5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, v = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); spikes.push([G.cone(.085, .27, 7), '#fff1cf', [v.x * .5, v.y * .5, v.z * .5], [q.x, q.y, q.z]]); }
      const ball = part([[G.sph(.4, 20, 14), '#6b3d22'], ...[0, 1, 2, 3].map((i) => [G.tor(.395, .016, 26), '#8a5432', [0, 0, 0], [0, i * .8, i * .5]]), ...spikes], [0, .46, 0]), face = part([[G.sph(.3, 16, 12), '#a8703f', [0, .44, .2], [0, 0, 0], [1, .86, .8]], ...[-1, 1].flatMap((d) => eye(d * .13, .52, .4, .11, d, '#ffcf3a')), [G.tube([[-.14, .3, .44], [-.05, .34, .47], [.05, .3, .47], [.14, .34, .44]], .026, 14), DARK]]);
      return { root: set(ball, face), yaw: .3, anim(e) { ball.rotation.z = -(e.x - e.homeX) / .46; face.position.y = Math.abs(Math.sin(e.x * 7)) * .03; } };
    },
    bzzou() { // moustique violet : gros yeux ronds, longue trompe, ailes rapides
      const V = '#8a4fe0', body = part([[G.sph(.24, 16, 12), V, [0, .4, 0], [0, 0, 0], [1, 1, .95]], ...[0, 1, 2].map((i) => [G.sph(.17 - i * .03, 12, 10), i % 2 ? '#ffd23f' : '#6a34bd', [0, .29 - i * .05, -.22 - i * .16]]), [G.cone(.055, .5, 10), '#ff6a3d', [0, .3, .42], [Math.PI / 2 + .35, 0, 0]], ...[-1, 1].flatMap((d) => [...eye(d * .15, .53, .16, .15, d, '#4a1f91'), [G.tube([[d * .06, .6, .05], [d * .14, .78, .06], [d * .26, .84, .1]], .018, 8), DARK], [G.sph(.04, 8, 6), '#ffd23f', [d * .26, .84, .1]], ...[0, 1].map((i) => [G.tube([[d * .12, .24, .06 - i * .14], [d * .22, .12, .06 - i * .14], [d * .2, -.03, .1 - i * .14]], .018, 8), DARK])])]);
      const air = new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: .75, side: THREE.DoubleSide, depthWrite: false }), wings = [-1, 1].map((d) => { const w = new THREE.Mesh(new THREE.CircleGeometry(.3, 18), air), g = new THREE.Group(); w.scale.set(1.25, .62, 1); w.position.x = d * .36; g.position.set(d * .1, .62, -.12); g.add(w); return { g, d }; });
      return { root: set(body, ...wings.map((w) => w.g)), yaw: .75, anim(e, T) { for (const { g, d } of wings) g.rotation.z = d * (.35 + Math.sin(T * 62) * .6); body.rotation.x = .1 + Math.sin(T * 6) * .06; } };
    },
  };

  /* ---------- Suivi de la partie ---------- */
  const text = (t, fill, w = 128) => new THREE.SpriteMaterial({ depthTest: false, fog: false, map: canvasTex(w, 128, (c, w2, h) => { c.font = '400 88px "Titan One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = DARK; c.strokeText(t, w2 / 2, h / 2 + 4); c.fillStyle = fill; c.fillText(t, w2 / 2, h / 2 + 4); }) });
  const COULE = bake([[new THREE.SphereGeometry(.92, 20, 8, 0, 7, 0, 1.25), '#ffb31f'], ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * .9; return [G.sph(.17, 10, 8), '#ffb31f', [Math.cos(a) * .86, .18 - (i % 3) * .14, Math.sin(a) * .86], [0, 0, 0], [1, 2 + i % 3 * .5, .8]]; }), [G.sph(.14, 8, 6), '#fff3b8', [-.4, .72, .42]]]); // miel qui coule sur la tête
  let group = null, room = '', T = 0, live = [], marks = null; const flying = [], notes = [];
  function build(game) { // après Vue.build : l'ancien décor est déjà enlevé
    marks = marks || { oh: text('!', '#ff3f58'), n: Object.fromEntries(ZEnnemis.GAINS.map((n) => [n, text('+' + n, '#ffd23f', 200)])) }; room = game.room; group = new THREE.Group(); Vue.level.add(group); flying.length = notes.length = 0;
    live = game.foes.list.map((e) => { const m = FAIRE[e.kind](), oh = new THREE.Sprite(marks.oh); oh.scale.setScalar(.95); oh.visible = false; oh.renderOrder = 5; const miel = new THREE.Mesh(COULE, paint); miel.visible = false; miel.scale.setScalar(ZEnnemis.ESPECES[e.kind].w * 1.12); m.root.add(miel); group.add(m.root, oh); m.face = e.dir; m.root.visible = !e.dead; return { m, oh, miel, id: e.n, oh1: 0, px: e.x, py: e.y }; });
  }
  function event(e) {
    if (e.t === 'battu') { const o = live.find((l) => l.id === e.id); if (o) { o.m.root.visible = true; flying.push({ o, x: e.x, y: e.y, vx: -e.dir * 1.6, vy: 0, t: 0 }); } const s = new THREE.Sprite(marks.n[e.n]); s.scale.set(1.5, .96, 1); s.renderOrder = 6; group.add(s); notes.push({ s, x: e.x, y: e.y + 1.2, t: 0 }); Vue.puff(e.x, e.y + .4, 9, { color: '#ffffff', force: 3.6, up: 1.6, size: .17 }); }
    else if (e.t === 'touche') Vue.puff(e.x, e.y + .8, 9, { color: '#ff8fa0', force: 3.8, up: 2.4, size: .15 });
  }
  /* k : part du pas en cours ; step() garde la place d'avant, pour un mouvement fluide. */
  function step(game) { if (room === game.room) for (const o of live) { const e = game.foes.list[o.id]; o.px = e.x; o.py = e.y; } }
  const edge = { g: document.getElementById('alerte-g'), d: document.getElementById('alerte-d') };
  function frame(dt, game, k) {
    if (!group || room !== game.room) return; T += dt; const [w, h] = Vue.size, half = Vue.tall * w / h / 2, warn = { g: null, d: null };
    for (const o of live) {
      const e = game.foes.list[o.id]; if (e.dead) { o.oh.visible = false; if (!flying.some((f) => f.o === o)) o.m.root.visible = false; continue; }
      const x = o.px + (e.x - o.px) * k, y = o.py + (e.y - o.py) * k, r = o.m.root, near = Math.abs(x - Vue.eye.x) < half + 3; r.visible = near; o.m.face += (e.dir - o.m.face) * Math.min(1, dt * 12);
      if (near) { r.position.set(x, y, .05); r.rotation.set(0, o.m.face * o.m.yaw, 0); r.scale.setScalar(1); o.m.anim(e, T * (e.slow > 0 ? .35 : 1), dt); o.miel.visible = e.slow > 0; o.miel.position.y = ZEnnemis.ESPECES[e.kind].h * .52; }
      o.oh1 = e.seen > 0 ? o.oh1 + dt : 0; o.oh.visible = e.seen > 0 && o.oh1 < .6; o.oh.position.set(x, y + ZEnnemis.ESPECES[e.kind].h + .75 + Math.sin(Math.min(1, o.oh1 * 5) * 3.1416) * .25, .6);
      const off = x - Vue.eye.x, side = off < 0 ? 'g' : 'd'; if (e.awake && Math.abs(off) > half - .2 && Math.abs(off) < half + 4 && Math.abs(y - Vue.eye.y) < Vue.tall / 2 && (off < 0 ? e.dir > 0 : e.dir < 0)) warn[side] = y; // il arrive et on ne le voit pas encore
    }
    for (const s of ['g', 'd']) { const b = edge[s], y = warn[s]; if (b.hidden !== (y === null)) b.hidden = y === null; if (y !== null) b.style.top = `${Math.max(22, Math.min(44, (.5 - (y + .4 - Vue.eye.y) / Vue.tall) * 100)).toFixed(1)}%`; }
    for (let i = flying.length; i--;) { const f = flying[i], r = f.o.m.root; f.t += dt; if (f.t < .12) { r.position.set(f.x, f.y, .05); r.scale.set(1.35, .35, 1.35); continue; } if (!f.vy) f.vy = 7; f.vy -= 30 * dt; f.x += f.vx * dt; f.y += f.vy * dt; r.scale.setScalar(1); r.position.set(f.x, f.y + .8, 1.3); r.rotation.set(Math.PI, 0, f.t * 5); if (f.t > 1.4) { r.visible = false; flying.splice(i, 1); } } // aplati, puis culbute hors de l'image
    for (let i = notes.length; i--;) { const n = notes[i]; n.t += dt; n.s.position.set(n.x, n.y + 1.1 * Math.min(1, n.t * 2.2), .9); n.s.visible = n.t < .9; if (n.t >= .9) { group.remove(n.s); notes.splice(i, 1); } }
  }
  return { build, event, step, frame };
})();
