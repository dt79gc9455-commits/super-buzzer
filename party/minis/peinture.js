/* Peinture Fraîche : chacun peint les carreaux où il passe. En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : chaque carreau garde l'heure de son dernier coup de rouleau. Le plus récent gagne, donc l'ordre d'arrivée des messages ne change rien. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).peinture = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NX = 15, NZ = 9, N = NX * NZ, PLAY = 45, COUNT = 46.2, LAST = 51.4, END = 52.4, SPEED = 5.4, COOL = 3, POTS = [6, 16, 26, 36], SECRET = 35; // de COUNT à LAST : on compte les carreaux
  // Robots : temps entre deux décisions, envie d'aller vers les zones à prendre, vers le premier, vers le pot, et d'utiliser l'élan.
  const BOTS = { tranquille: { react: .9, free: .15, lead: 0, pot: .25, dash: .1, idle: .16 }, sport: { react: .55, free: .7, lead: 0, pot: .6, dash: .3, idle: .05 }, zinzin: { react: .32, free: 1, lead: .5, pot: .95, dash: .6, idle: 0 } };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const X = (i) => i % NX - (NX - 1) / 2, Z = (i) => Math.floor(i / NX) - (NZ - 1) / 2, tileAt = (x, z) => Math.max(0, Math.min(NX - 1, Math.round(x + (NX - 1) / 2))) + NX * Math.max(0, Math.min(NZ - 1, Math.round(z + (NZ - 1) / 2)));
  const AROUND = [...Array(N)].map((_, i) => [...Array(N).keys()].filter((j) => Math.abs(X(i) - X(j)) <= 1 && Math.abs(Z(i) - Z(j)) <= 1));

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.time = PLAY; this.t = 0; const r = random(seed); this.log = []; this.tiles = Array(N).fill(null); this.count = Object.fromEntries(ids.map((id) => [id, 0]));
      this.pots = POTS.map((t) => ({ at: t + r() * 2, i: 1 + Math.floor(r() * (NX - 2)) + NX * (1 + Math.floor(r() * (NZ - 2))), who: null, when: Infinity }));
      const S = [[-5, -3], [5, 3], [5, -3], [-5, 3]]; this.p = {}; ids.forEach((id, i) => { const [x, z] = S[i % 4]; this.p[id] = { id, x, z, vx: 0, vz: 0, dir: Math.atan2(-x, -z), cool: 0, dash: 0, on: -1, r: random(seed * 31 + i * 7919 + 5), think: 0, goal: null, press: false }; });
    }
    get over() { return this.t >= END; }
    get playing() { return this.t < PLAY; }
    pot() { return this.pots.find((q) => q.who === null && this.t >= q.at); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; if (!this.playing) { for (const id of this.mine) { const p = this.p[id]; p.vx *= .8; p.vz *= .8; } return ev; }
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l > .15) p.dir = Math.atan2(x, z);
        p.cool = Math.max(0, p.cool - dt); p.dash = Math.max(0, p.dash - dt); if (inp.press && p.cool <= 0) { p.cool = COOL; p.dash = .34; ev.push({ t: 'dash', id }); }
        const k = Math.min(1, dt * 16); if (p.dash > 0) { p.vx = Math.sin(p.dir) * 12; p.vz = Math.cos(p.dir) * 12; } else { p.vx += (x * SPEED - p.vx) * k; p.vz += (z * SPEED - p.vz) * k; } p.x += p.vx * dt; p.z += p.vz * dt;
        for (const o of this.ids) if (o !== id) { const q = this.p[o], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < .85) { p.x += dx / d * (.85 - d) * .5; p.z += dz / d * (.85 - d) * .5; } }
        const mx = NX / 2 - .4, mz = NZ / 2 - .4; p.x = Math.max(-mx, Math.min(mx, p.x)); p.z = Math.max(-mz, Math.min(mz, p.z));
        const i = tileAt(p.x, p.z), was = this.tiles[i]; if (i !== p.on || !was || was.id !== id) { p.on = i; const e = { t: 'paint', id, i, at: this.t }; this.apply(e); ev.push(e); }
        const n = this.pots.findIndex((q) => q.who === null && this.t >= q.at && Math.hypot(X(q.i) - p.x, Z(q.i) - p.z) < .95); if (n >= 0) { const e = { t: 'pot', id, n, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    put(i, id, at) { const w = this.tiles[i]; if (w && (w.at > at || (w.at === at && this.ids.indexOf(w.id) <= this.ids.indexOf(id)))) return; if (w) this.count[w.id]--; this.tiles[i] = { id, at }; this.count[id]++; }
    apply(e) {
      if (!this.p[e.id] || e.at > PLAY) return;
      if (e.t === 'paint' && e.i >= 0 && e.i < N) { this.log.push(e); this.put(e.i, e.id, e.at); }
      else if (e.t === 'pot' && this.pots[e.n]) { // au premier arrivé ; si un message en retard change le gagnant, on refait tout le tableau
        const q = this.pots[e.n]; if (e.at > q.when || (e.at === q.when && this.ids.indexOf(e.id) >= this.ids.indexOf(q.who))) return; const redo = q.who !== null; q.who = e.id; q.when = e.at;
        if (!redo) for (const j of AROUND[q.i]) this.put(j, e.id, e.at); else { this.tiles.fill(null); for (const id of this.ids) this.count[id] = 0; for (const l of this.log) this.put(l.i, l.id, l.at); for (const o of this.pots) if (o.who !== null) for (const j of AROUND[o.i]) this.put(j, o.who, o.when); }
      }
    }
    // Pendant le décompte : combien de carreaux sont déjà comptés pour chacun. Tout le monde monte ensemble, le dernier qui monte encore gagne.
    get tally() { if (this.t < COUNT) return 0; const k = Math.min(1, (this.t - COUNT) / (LAST - COUNT)), top = Math.max(1, ...Object.values(this.count)); return k === 1 ? top : Math.floor(top * (1 - (1 - k) ** 1.7)); }
    score(id) { return this.t < COUNT ? this.count[id] : Math.min(this.count[id], this.tally); }
    result() { return { scores: { ...this.count } }; }
    pose(id) { const { x, z, vx, vz, dir } = this.p[id]; return { x, z, vx, vz, dir }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }

    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], out = {}; p.think -= dt; const near = p.goal && Math.hypot(p.goal[0] - p.x, p.goal[1] - p.z) < .45;
      if (p.think <= 0 || near) {
        p.think = L.react * (1.6 + p.r() * 1.4); const pot = this.pot(), wants = pot && (p.potSeen === pot ? p.potYes : (p.potSeen = pot, p.potYes = p.r() < L.pot)); p.press = p.r() < L.dash;
        if (p.r() < L.idle) p.goal = null; else if (wants) p.goal = [X(pot.i), Z(pot.i)];
        else if (p.r() >= L.free) { const i = Math.floor(p.r() * N); p.goal = [X(i), Z(i)]; }
        else { // la zone qui rapporte le plus pour la distance
          const lead = this.ids.reduce((a, b) => (this.count[b] > this.count[a] ? b : a)), hunt = lead !== p.id && p.r() < L.lead; let best = -1, win = null;
          for (let n = 0; n < 14; n++) { const i = Math.floor(p.r() * N), d = Math.hypot(X(i) - p.x, Z(i) - p.z); if (d < 1.2) continue; let v = 0; for (const j of AROUND[i]) { const w = this.tiles[j]; if (!w) v += 1; else if (w.id !== p.id) v += hunt && w.id === lead ? 1.5 : 1; } v /= 2.2 + d; if (v > best) { best = v; win = i; } } if (win !== null) p.goal = [X(win), Z(win)];
        }
      }
      if (p.goal) { const x = p.goal[0] - p.x, z = p.goal[1] - p.z, d = Math.hypot(x, z); if (d > .15) { out.x = x / d; out.z = z / d; } if (p.press && d > 3.2) { out.press = true; p.press = false; } } return out;
    }
  }

  /* ---------- Image : un atelier de peintre géant ---------- */
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color('#f2b872');
    const wood = canvasTex(512, 512, (c, S) => { for (let i = 0; i < 4; i++) { c.fillStyle = ['#eeb06a', '#e9a75f', '#f1b773', '#e6a259'][i]; c.fillRect(0, i * 128, S, 128); c.fillStyle = '#c98543'; c.fillRect(0, i * 128, S, 4); c.strokeStyle = 'rgba(170,100,40,.25)'; c.lineWidth = 3; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, i * 128 + 24 + k * 27); c.bezierCurveTo(170, i * 128 + 14 + k * 27, 340, i * 128 + 36 + k * 27, S, i * 128 + 24 + k * 27); c.stroke(); } } }, true); wood.repeat.set(9, 9);
    const table = add(new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ map: wood })), 0, -.75, 0); table.rotation.x = -Math.PI / 2; table.castShadow = false;
    add(new THREE.Mesh(bake([[G.round(NX + .9, .7, NZ + .9, .16), '#8c5a34', [0, -.38, 0]], [G.round(NX + .3, .3, NZ + .3, .06), '#cfd6de', [0, -.16, 0]]]), mat));
    const cols = Object.fromEntries(sim.ids.map((id) => [id, st.info[id].kart])), jar = (c, x, z, s = 1) => { const m = add(new THREE.Mesh(bake([[G.cyl(1.05, .95, 1.9, 26), '#eef2f6', [0, .95, 0]], [G.cyl(1.09, 1.09, .16, 26), '#c3ccd6', [0, 1.88, 0]], [G.cyl(.94, .94, .1, 26), c, [0, 1.93, 0]], [G.cyl(1.075, 1.02, .8, 26), c, [0, .95, 0]], [G.sph(.22, 10, 8), c, [.98, 1.35, .3], [0, 0, 0], [.6, 1.6, .8]]]), mat), x, -.75, z); m.scale.setScalar(s); return m; };
    const list = Object.values(cols); [[-9.8, -4.4], [9.9, -4.2], [-10.4, 1.4], [10.4, 1.8]].forEach(([x, z], i) => jar(list[i % list.length], x, z, 1.1)); jar('#ffd23f', -3.6, -7.2, 1.2); jar('#2f7df0', 4.2, -7.4, 1);
    const brush = (c, x, z, a, s = 1) => { const m = add(new THREE.Mesh(bake([[G.cyl(.2, .3, 4.4, 14), c, [0, 2.6, 0]], [G.cyl(.36, .3, .7, 14), '#cbd3da', [0, .2, 0]], [G.cone(.42, 1.2, 14), '#4a3a30', [0, -.7, 0], [Math.PI, 0, 0]]]), mat), x, -.3, z); m.rotation.set(Math.PI / 2, 0, a); m.scale.setScalar(s); return m; }; brush('#e8262c', 1.4, -7, 1.35); brush('#3fb65a', -7.6, -6.6, -1.1, .9);

    // Carreaux : la forme du motif dit à qui ils sont, pas seulement la couleur.
    const flat = new THREE.PlaneGeometry(.95, .95); flat.rotateX(-Math.PI / 2); const inst = (m, n = N) => { const x = new THREE.InstancedMesh(flat, m, n); x.frustumCulled = false; x.receiveShadow = true; scene.add(x); return x; }, o = new THREE.Object3D(), hide = (m, i) => { o.scale.setScalar(.0001); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    const base = inst(new THREE.MeshLambertMaterial({ color: '#ffffff' })); for (let i = 0; i < N; i++) { o.position.set(X(i), .002, Z(i)); o.scale.setScalar(1); o.updateMatrix(); base.setMatrixAt(i, o.matrix); }
    const pattern = (color, n) => canvasTex(128, 128, (c, S) => { c.fillStyle = color; c.fillRect(0, 0, S, S); c.fillStyle = c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 13; c.lineCap = 'round'; if (n === 0) for (const [x, y] of [[36, 36], [92, 36], [36, 92], [92, 92]]) { c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); } else if (n === 1) for (const d of [-64, 0, 64]) { c.beginPath(); c.moveTo(d - 10, 138); c.lineTo(d + 138, -10); c.stroke(); } else if (n === 2) { c.beginPath(); c.moveTo(64, 30); c.lineTo(64, 98); c.moveTo(30, 64); c.lineTo(98, 64); c.stroke(); } else { c.beginPath(); c.arc(64, 64, 30, 0, 7); c.stroke(); } });
    const layer = Object.fromEntries(sim.ids.map((id, n) => [id, inst(new THREE.MeshLambertMaterial({ map: pattern(cols[id], n) }))])), age = new Float32Array(N).fill(9), owner = Array(N).fill(null), pop = new Float32Array(N).fill(9);
    // Le rouleau que chacun pousse devant soi, et le pot arc-en-ciel.
    for (const id of sim.ids) { const g = new THREE.Mesh(bake([[G.cyl(.2, .2, .86, 16), cols[id], [0, .21, .98], [0, 0, Math.PI / 2]], [G.cyl(.09, .09, 1, 8), '#5b6570', [0, .21, .98], [0, 0, Math.PI / 2]], [G.tube([[.5, .21, .98], [.56, .5, .92], [.1, .58, .85], [0, .8, .62]], .045, 14), '#5b6570'], [G.cap(.075, .5), '#8c5a34', [0, .95, .5], [-.55, 0, 0]]]), mat); g.castShadow = true; st.pilots[id].body.add(g); st.pilots[id].hands([-.12, .92, .52], [.12, 1.08, .42]); }
    const pot = add(new THREE.Mesh(bake([[G.cyl(.52, .42, .8, 22), '#f5f8fb', [0, .5, 0]], [G.tor(.52, .06, 22), '#9aa6b2', [0, .9, 0], [Math.PI / 2, 0, 0]], ...['#e8262c', '#ffb21f', '#38b54a', '#2f7df0'].map((c, i) => [G.sph(.27, 12, 8), c, [Math.cos(i * 1.571) * .22, .92, Math.sin(i * 1.571) * .22], [0, 0, 0], [1, .55, 1]]), [G.tor(.5, .035, 20, Math.PI), '#5b6570', [0, .92, 0]]]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#fff', emissiveIntensity: .12 }))), halo = new THREE.Mesh(new THREE.PlaneGeometry(2.94, 2.94), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(128, 128, (c, S) => { c.clearRect(0, 0, S, S); c.strokeStyle = '#ff9d00'; c.lineWidth = 9; c.setLineDash([21, 10]); c.strokeRect(6, 6, S - 12, S - 12); }) })); halo.rotation.x = -Math.PI / 2; halo.position.y = .03; scene.add(halo);
    let counted = 0;

    return {
      camera: { look: [0, 0, .45], tilt: 1.02, halfW: 10.2, halfH: 5.6 },
      event(e) { if (e.t !== 'pot') return; const q = sim.pots[e.n]; st.float(e.id, 'Splash !'); st.burst({ x: X(q.i), y: .3, z: Z(q.i) }, 26, [cols[e.id], '#ffffff']); if (e.id === st.me) st.shake(.25); },
      update(dt, T) {
        const n = sim.tally, dirty = {}; const rank = {}; // rang de chaque carreau chez son propriétaire, pour le décompte
        for (let i = 0; i < N; i++) {
          const w = sim.tiles[i], id = w && w.id; if (id !== owner[i]) { if (owner[i]) hide(layer[owner[i]], i); owner[i] = id; age[i] = 0; } age[i] += dt; if (!id) continue; rank[id] = (rank[id] || 0) + 1; const done = n > 0 && rank[id] <= n; if (done && pop[i] > 5) pop[i] = 0; if (!n) pop[i] = 9; else if (done) pop[i] = Math.min(4, pop[i] + dt * 4);
          const k = Math.min(1, age[i] * 7), up = done ? Math.sin(Math.min(1, pop[i]) * Math.PI) * .8 : 0; o.position.set(X(i), .012 + up, Z(i)); o.scale.setScalar(k * (sim.t >= COUNT - .4 && !done ? .72 : 1)); o.updateMatrix(); layer[id].setMatrixAt(i, o.matrix); dirty[id] = 1;
        }
        for (const id of sim.ids) layer[id].instanceMatrix.needsUpdate = true; if (n !== counted) counted = n;
        const q = sim.playing && sim.pot(); pot.visible = halo.visible = !!q; if (q) { pot.position.set(X(q.i), .12 + Math.abs(Math.sin(T * 3.4)) * .22, Z(q.i)); pot.rotation.y = T * 1.6; halo.position.x = X(q.i); halo.position.z = Z(q.i); halo.material.opacity = .65 + Math.sin(T * 7) * .3; }
        const still = sim.t >= COUNT, lead = Math.max(...sim.ids.map((id) => sim.count[id]));
        for (const id of sim.ids) { const p = sim.p[id], win = still && sim.t >= LAST && sim.count[id] === lead, line = (sim.ids.indexOf(id) - (sim.ids.length - 1) / 2) * 2.9, a = Math.max(0, Math.min(1, (sim.t - PLAY) / 1.1)), go = a * a * (3 - 2 * a); st.place(id, p.x + (line - p.x) * go, win ? Math.abs(Math.sin(T * 8)) * .4 : 0, p.z + (3.1 - p.z) * go, go === 1 ? 0 : go > 0 ? Math.atan2(line - p.x, 3.1 - p.z) : p.dir, go === 1 ? 0 : go > 0 ? .8 : Math.hypot(p.vx, p.vz) / SPEED, false); if (still) st.tag(id, String(sim.score(id)), sim.count[id] > n ? '' : sim.count[id] === lead && sim.t >= LAST ? 'good' : ''); }
        st.hint(sim.t < 3 ? 'Cours pour peindre le sol !' : sim.t < PLAY && q ? 'Vite, le pot de peinture !' : sim.t >= SECRET && sim.t < SECRET + 3 ? 'Les scores sont cachés…' : sim.t >= PLAY && sim.t < COUNT ? 'On compte les carreaux !' : '');
      },
    };
  }
  // Contrôle du serveur. x : vitesse du jeu (1, sauf dans les tests).
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id], at = Number.isFinite(e.at) && e.at >= sim.t - 3 * x && e.at <= Math.min(PLAY, sim.t + .6 * x), near = (i, d) => Math.hypot(p.x - X(i), p.z - Z(i)) < d * x;
    if (e.t === 'dash') return { t: 'dash', id };
    if (e.t === 'paint') return at && Number.isInteger(e.i) && e.i >= 0 && e.i < N && near(e.i, 2) ? { t: 'paint', id, i: e.i, at: e.at } : null;
    if (e.t === 'pot') { const q = Number.isInteger(e.n) && sim.pots[e.n]; return q && at && e.at >= q.at && near(q.i, 2.2) ? { t: 'pot', id, n: e.n, at: e.at } : null; }
    return null;
  }
  return { id: 'peinture', legal, name: 'Peinture Fraîche', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / COOL, unit: (n) => `${n} carreau${n > 1 ? 'x' : ''}`,
    chip: (sim, id) => (sim.t >= SECRET && sim.t < COUNT ? '?' : String(sim.score(id))),
    rules: ['Cours : tu peins tous les carreaux où tu passes.', 'Repeins ceux des autres !', 'Pot de peinture : une grosse éclaboussure.'], Sim, view, BOTS };
});
