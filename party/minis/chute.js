/* Chute Libre : on tombe du ciel et on vise les anneaux. Violet : 1 point. Doré, plus petit : 3. 45 s. Chacun peut passer dans chaque anneau. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).chute = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 44, RAD = 4.6, EVERY = 1.45, CFG = { time: TIME, start: (i, n) => ({ x: Math.cos(i / n * 6.28) * 2, z: Math.sin(i / n * 6.28) * 2, vx: 0, vz: 0, n: 0 }), pose: ['x', 'z', 'vx', 'vz'] }, SPEED = 6.2, BOTS = { tranquille: { react: .5, err: 1.5, gold: .25 }, sport: { react: .32, err: 1, gold: .5 }, zinzin: { react: .16, err: .6, gold: .85 } };
  class Sim extends U.Lanes {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 41 + 7); this.rings = []; let x = 0, z = 0; const put = (at, gold, away) => { let a, l, u, v, k = 0; do { a = r() * 6.28; l = Math.sqrt(r()) * (RAD - .7); u = Math.cos(a) * l; v = Math.sin(a) * l; } while (k++ < 30 && (Math.hypot(u - x, v - z) < 2.4 || Math.hypot(u - x, v - z) > away)); this.rings.push({ i: this.rings.length, at, x: u, z: v, gold, r: gold ? .85 : 1.3 }); return [u, v]; }; for (let t = 3; t < TIME - 1; t += EVERY) { const n = this.rings.length; if (n > 3 && r() < .4) put(t, 1, 8); [x, z] = put(t, 0, 5.8); } this.got = Object.fromEntries(this.ids.map((id) => [id, {}])); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) { const p = this.p[id], o = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; let x = o.x || 0, z = o.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } const k = Math.min(1, dt * 5); p.vx += (x * SPEED - p.vx) * k; p.vz += (z * SPEED - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt; const e = Math.hypot(p.x, p.z); if (e > RAD) { p.x *= RAD / e; p.z *= RAD / e; } for (; p.n < this.rings.length && this.rings[p.n].at <= this.t; p.n++) { const q = this.rings[p.n]; if (U.near(p, q, q.r)) { const w = { t: 'anneau', id, i: q.i, at: U.r3(this.t) }; this.apply(w); ev.push(w); } } }
      return ev;
    }
    apply(e) { if (e.t === 'anneau') this.got[e.id][e.i] = 1; }
    score(id) { let n = 0; for (const i in this.got[id]) n += this.rings[i].gold ? 3 : 1; return n; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    brain(p, dt) { const L = BOTS[this.bots[p.id]]; if ((p.think -= dt) <= 0) { p.think = L.react * (.6 + p.r() * .8); const l = this.rings.filter((q) => q.at > this.t && q.at < this.t + 2); let q = l.find((g) => g.gold && g.at - this.t > Math.hypot(g.x - p.x, g.z - p.z) / SPEED - .1); if (q && p.saw !== q.i) { p.saw = q.i; p.take = p.r() < L.gold; } if (!q || !p.take) q = l.find((g) => !g.gold); if (q) { if (p.aim !== q.i) { p.aim = q.i; const a = p.r() * 6.28, m = p.r() * L.err; p.off = [Math.cos(a) * m, Math.sin(a) * m]; } p.goal = [q.x + p.off[0], q.z + p.off[1]]; } } if (!p.goal) return {}; const x = p.goal[0] - p.x - p.vx * .15, z = p.goal[1] - p.z - p.vz * .15, l = Math.hypot(x, z); return l < .2 ? {} : { x: x / Math.max(.8, l), z: z / Math.max(.8, l) }; }
  }
  /* ---------- Image : le ciel, vu d'au-dessus ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#6cc4f5', ground: null }), FALL = 15; d.flat(300, 300, { color: '#4fae5a' }, 0, -95, 0); const land = []; for (let i = 0; i < 30; i++) land.push([G.cyl(5 + i % 4 * 2, 6 + i % 4 * 2, .6, 12), ['#6fc46a', '#e8d08a', '#3f9a54', '#58b4d8'][i % 4], [(i * 37 % 110) - 55, -94.5 + i * .12, (i * 53 % 110) - 55]]); d.solid(land);
    const g = (c, r) => bake([[G.tor(r, .14, 40), c, [0, 0, 0], [Math.PI / 2, 0, 0]]]), geo = [g('#7a2fe0', 1.3), g('#ffc21f', .85)], rings = sim.rings.map((q) => { const m = d.add(new THREE.Mesh(geo[q.gold], new THREE.MeshBasicMaterial({ vertexColors: true })), q.x, -99, q.z, false); return m; }), puffs = [...Array(14)].map((_, i) => d.add(new THREE.Mesh(G.sph(1.1 + i % 3 * .5, 10, 7), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .28 })), (i % 2 ? 1 : -1) * (7 + i % 4 * 2.2), -i * 6, (i * 5 % 13) - 6, false)), edge = U.halo(st, RAD + .55, RAD + .7, '#ffffff', .35), shade = Object.fromEntries(sim.ids.map((id) => [id, U.halo(st, .28, .5, st.info[id].kart, .9)]));
    return {
      camera: { look: [0, 0, 0], tilt: 1.3, halfW: 8.2, halfH: 5.5 },
      event(e) { if (e.t !== 'anneau') return; const q = sim.rings[e.i]; if (q.gold || e.id === st.me) st.float(e.id, `+${q.gold ? 3 : 1}`); if (e.id === st.me) { st.beat(q.gold ? 3 : 1 + e.i % 3); st.burst({ x: q.x, y: .3, z: q.z }, 10, [q.gold ? '#ffc21f' : '#7a2fe0']); } },
      update(dt, T) {
        rings.forEach((m, i) => { const q = sim.rings[i], y = (sim.t - q.at) * FALL; m.visible = y > -62 && y < 7; m.position.y = y; }); puffs.forEach((m, i) => { m.position.y = ((T * 16 + i * 6) % 84) - 76; }); const q = sim.rings.find((o) => o.at > sim.t); void edge;
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; st.place(id, p.x, 0, p.z, 0, 0, false); v.root.scale.setScalar(id === st.me ? 1.2 : .85); v.body.rotation.x = -1.05 + p.vz * .05; v.body.rotation.z = -p.vx * .06; v.hands([-.95, 1.5 + Math.sin(T * 9 + i) * .06, -.1], [.95, 1.5 + Math.sin(T * 9 + i + 1) * .06, -.1]); const s = shade[id]; s.visible = !!q && id === st.me; if (s.visible) s.position.set(p.x, (sim.t - q.at) * FALL, p.z); });
        st.hint(sim.t < 5 ? 'Passe au milieu des anneaux !' : sim.t < 10 ? 'L\'anneau doré vaut 3 !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const q = e.t === 'anneau' && Number.isInteger(e.i) && sim.rings[e.i]; return q && !sim.got[id][e.i] && U.when(sim, e, x) && Math.abs(e.at - q.at) < .1 && U.near(sim.p[id], q, q.r + .8 + 2 * x) ? { t: 'anneau', id, i: e.i, at: e.at } : null; }
  return { id: 'chute', legal, name: 'Chute Libre', stick: true, move: 'te déplacer dans le ciel', unit: U.pts, rules: ['Tu tombes du ciel !', 'Passe dans les anneaux : 1 point chacun.', 'Le petit anneau doré vaut 3 points.'], Sim, view, BOTS };
});
