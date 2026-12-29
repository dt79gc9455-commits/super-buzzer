/* La Pirogue, 2 contre 2 : dans chaque pirogue, l'un rame à gauche, l'autre à droite. Ensemble on va tout droit, seul on tourne. On ramasse les fruits du lagon.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun annonce ses coups de rame (« row ») ; les pirogues et les fruits du serveur font foi (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).pirogue = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HX = 8.2, HZ = 4.8, SHOWN = 5, GAP = .24, PUSH = 1.6, SPIN = 1.15, REACH = 1.15, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const BOTS = { tranquille: { gap: .66, miss: .3 }, sport: { gap: .46, miss: .12 }, zinzin: { gap: .33, miss: .03 } };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 2), ids.slice(2)]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.got = {}; this.trail = []; this.p = {}; const r = U.random(seed);
      this.boats = [-1, 1].map((s) => ({ x: s * 5.6, z: 0, dir: -s * Math.PI / 2, v: 0, w: 0 })); this.fruits = [];
      for (let i = 0; i < 160; i++) { let x, z, n = 0; do { x = (r() * 2 - 1) * (HX - 1.2); z = (r() * 2 - 1) * (HZ - 1.1); } while (n++ < 40 && (this.fruits.slice(-SHOWN).some((q) => Math.hypot(q.x - x, q.z - z) < 2.5) || (i < SHOWN && Math.abs(x) > 4))); this.fruits.push({ i, x, z, n: i % 6 === 4 ? 3 : 1 }); }
      ids.forEach((id, i) => { this.p[id] = { id, k: i < 2 ? 0 : 1, side: i % 2 ? 1 : -1, cool: 0, last: -9, r: U.random(seed * 31 + i * 7919 + 5) }; }); // side : -1 rame à gauche (tourne à droite), 1 rame à droite
    }
    get over() { return this.t >= TIME; }
    shown() { const n = Object.keys(this.got).length + SHOWN; return this.fruits.filter((q) => q.i < n && this.got[q.i] === undefined); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.ids) this.p[id].cool = Math.max(0, this.p[id].cool - dt);
      for (const id of this.mine) { const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; if (inp.press && p.cool <= 0) { const e = { t: 'row', id, at: this.t }; this.apply(e); ev.push(e); } }
      for (const b of this.boats) {
        b.v *= Math.exp(-dt); b.w *= Math.exp(-2.6 * dt); b.dir += b.w * dt; b.x += Math.sin(b.dir) * b.v * dt; b.z += Math.cos(b.dir) * b.v * dt; const x = U.clamp(b.x, -HX + 1, HX - 1), z = U.clamp(b.z, -HZ + .9, HZ - .9);
        if (x !== b.x || z !== b.z) { b.x = x; b.z = z; b.v *= Math.exp(-5 * dt); b.w += Math.sign(turn(Math.atan2(-b.x, -b.z) - b.dir)) * 2.2 * dt; } // contre la rive, le courant ramène doucement vers le large
      }
      const [a, b] = this.boats, dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || .01; if (d < 1.8) { const k = (1.8 - d) / 2 / d; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; }
      if (this.net === 'ami') { this.trail.push([this.t, this.boats.map((q) => [q.x, q.z, q.dir])]); if (this.trail.length > 120) this.trail.shift(); } else for (const q of this.shown()) { const l = this.boats.map((o) => Math.hypot(o.x - q.x, o.z - q.z)), k = l[0] < l[1] ? 0 : 1; if (l[k] < REACH) this.got[q.i] = k; }
      return ev;
    }
    apply(e) { const p = this.p[e.id]; if (e.t !== 'row' || !p) return; const b = this.boats[p.k]; p.cool = GAP; p.last = e.at; b.v = Math.min(5, b.v + PUSH); b.w += p.side * SPIN; }
    // Les pirogues du serveur : on compare au même instant, puis on se recale en douceur.
    world() { return { b: this.boats.map((q) => [q.x, q.z, q.dir, q.v, q.w].map(U.r3)), g: Object.entries(this.got).map((q) => q.join(':')).join() }; }
    setWorld(w, s) {
      this.got = Object.fromEntries(w.g ? w.g.split(',').map((q) => q.split(':').map(Number)) : []); if (s === null) { w.b.forEach((q, i) => { const [x, z, dir, v, r] = q; Object.assign(this.boats[i], { x, z, dir, v, w: r }); }); return; }
      let old = null; for (const q of this.trail) if (q[0] <= s + .01) old = q; if (!old) return; w.b.forEach((q, i) => { const o = old[1][i], b = this.boats[i], d = [q[0] - o[0], q[1] - o[1], turn(q[2] - o[2])], k = Math.hypot(d[0], d[1]) > 2.5 ? 1 : .12; b.x += d[0] * k; b.z += d[1] * k; b.dir += d[2] * k; for (const l of this.trail) if (l[0] >= old[0]) { l[1][i][0] += d[0] * k; l[1][i][1] += d[1] * k; l[1][i][2] += d[2] * k; } });
    }
    pts(k) { let n = 0; for (const i in this.got) if (this.got[i] === k) n += this.fruits[i].n; return n; }
    score(id) { return this.pts(this.p[id].k); }
    result() { const a = this.pts(0), b = this.pts(1); return { winner: a > b ? 0 : b > a ? 1 : null }; }
    pose() { return {}; }
    setPose() { /* les pirogues viennent du serveur */ }
    brain(p) { // les deux coéquipiers visent le même fruit, sans se parler
      const L = BOTS[this.bots[p.id]], b = this.boats[p.k]; if (p.cool > 0 || this.t < (p.next || 0)) return {}; let best = 99, a = 0, far = 0;
      for (const q of this.shown()) { const d = Math.hypot(q.x - b.x, q.z - b.z), w = turn(Math.atan2(q.x - b.x, q.z - b.z) - b.dir - b.w * .3), v = d + Math.abs(w) * 1.4 - q.n * .5; if (v < best) { best = v; a = w; far = d; } }
      p.next = this.t + L.gap * (.8 + p.r() * .4); const wide = Math.max(.22, Math.min(.6, .8 / (far + .1))); if (p.r() < L.miss) return {}; return Math.abs(a) < wide || Math.sign(a) === p.side ? { press: true } : {};
    }
  }

  /* ---------- Image : un lagon ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#a5ecf2', ground: '#f3d596', props: [['palm', -10.6, -7.4, .95, -.5], ['palm', 10.8, -7.6, 1, -.5], ['jungleTree', -4.6, -9, .8, -.5], ['mango', 4.4, -8.8, .9, -.5], ['fern', 0, -7.4, .8, -.5], ['fern', -10.6, 3.6, .8, -.5], ['fern', 10.7, 3.4, .8, -.5]] });
    d.solid([[G.round(HX * 2 + 1.8, .5, HZ * 2 + 1.8, .2), '#ffe7ae', [0, -.35, 0]]]); d.flat(HX * 2 + .4, HZ * 2 + .4, { map: canvasTex(1024, 620, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * .6); g.addColorStop(0, '#1d9fc7'); g.addColorStop(1, '#5fd8dc'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 5; for (let i = 0; i < 46; i++) { const x = (i * 197) % w, y = (i * 89) % h; c.beginPath(); c.arc(x, y, 18, .3, 2.6); c.stroke(); } }) }, 0, -.06, 0);
    const hull = (c) => bake([[G.sph(1, 26, 12), c, [0, .1, 0], [0, 0, 0], [.62, .34, 1.75]], [G.sph(1, 26, 12), '#5d3218', [0, .24, 0], [0, 0, 0], [.48, .26, 1.5]], [G.cone(.22, .7, 10), '#ffd23f', [0, .5, 1.62], [.5, 0, 0]], [G.sph(.13, 8, 6), '#ffffff', [.34, .32, 1.2]], [G.sph(.13, 8, 6), '#ffffff', [-.34, .32, 1.2]], [G.box(.9, .08, .3), '#ffe0a8', [0, .42, .55]], [G.box(.9, .08, .3), '#ffe0a8', [0, .42, -.6]]]);
    const boats = [0, 1].map((k) => d.add(new THREE.Mesh(hull(st.TEAM[k].color), d.mat))), oar = bake([[G.cyl(.05, .05, 1.7, 7), '#8a5a37', [0, 0, 0]], [G.round(.34, .55, .08, .03), '#fff4dc', [0, -1, 0]]]), oars = Object.fromEntries(sim.ids.map((id) => [id, d.add(new THREE.Mesh(oar, d.mat))])), rowed = {};
    const small = bake([[G.sph(.42, 16, 12), '#ff9d1f', [0, 0, 0], [0, 0, 0], [1, .85, 1.2]], [G.cone(.13, .3, 5), '#3f9d4a', [0, .42, 0]]]), big = bake([[G.sph(.55, 18, 14), '#ffd23f', [0, 0, 0], [0, 0, 0], [1, 1, 1]], [G.cone(.2, .5, 6), '#ffffff', [0, .62, 0]]]), shown = new Map(), had = new Set(); const arrow = d.flat(1.5, 1.5, { map: canvasTex(128, 128, (c) => { c.strokeStyle = c.fillStyle = '#ff12c4'; c.lineWidth = 16; c.beginPath(); c.arc(64, 64, 42, 3.4, 5.6); c.stroke(); c.beginPath(); c.moveTo(118, 66); c.lineTo(76, 42); c.lineTo(110, 14); c.fill(); }), transparent: true, depthWrite: false }, 0, .5, 0);
    return {
      camera: { look: [0, .3, -.5], tilt: .95, halfW: 8.8, halfH: 5.9 },
      event(e) { if (e.t === 'row') { rowed[e.id] = .3; const b = sim.boats[sim.p[e.id].k], s = sim.p[e.id].side; if (e.id === st.me) st.beat(1); st.burst({ x: b.x + Math.cos(b.dir) * s * -1 * -.9, y: .1, z: b.z - Math.sin(b.dir) * s * .9 }, 3, ['#ffffff', '#bdf3ff']); } },
      update(dt, T) {
        for (const i in sim.got) if (!had.has(i)) { had.add(i); const q = sim.fruits[i], k = sim.got[i], id = sim.teams[k][0]; st.burst({ x: q.x, y: .6, z: q.z }, q.n > 1 ? 20 : 10, ['#ffd23f', '#ff9d1f', '#ffffff']); st.float(k === st.role && sim.teams[k].includes(st.me) ? st.me : id, `+${q.n}`, false); }
        const now = new Set(); for (const q of sim.shown()) { now.add(q.i); let m = shown.get(q.i); if (!m) { m = d.add(new THREE.Mesh(q.n > 1 ? big : small, d.mat), q.x, 0, q.z); m.k = 0; shown.set(q.i, m); } m.k = Math.min(1, m.k + dt * 4); m.scale.setScalar(m.k); m.position.y = .28 + Math.sin(T * 3 + q.i) * .1; m.rotation.y = T + q.i; } for (const [i, m] of shown) if (!now.has(i)) { scene.remove(m); shown.delete(i); }
        sim.boats.forEach((b, k) => { boats[k].position.set(b.x, .05 + Math.sin(T * 2.4 + k * 2) * .05, b.z); boats[k].rotation.set(0, b.dir, -b.w * .06); });
        for (const id of sim.ids) { const p = sim.p[id], b = sim.boats[p.k], fx = Math.sin(b.dir), fz = Math.cos(b.dir), o = p.side < 0 ? .55 : -.6, s = -p.side, rx = fz * s, rz = -fx * s; rowed[id] = Math.max(0, (rowed[id] || 0) - dt); const w = Math.sin((1 - rowed[id] / .3) * Math.PI) * (rowed[id] ? 1 : 0); st.place(id, b.x + fx * o, .22, b.z + fz * o, b.dir, 0, false); st.pilots[id].root.scale.setScalar(.82); st.pilots[id].hands([-.1 + s * .35, 1 + w * .3, .4], [.1 + s * .5, .75, .45 - w * .3]); const m = oars[id]; m.position.set(b.x + fx * (o + .25 - w * .7) + rx * .85, .62, b.z + fz * (o + .25 - w * .7) + rz * .85); m.rotation.set(0, b.dir, -s * -.55); }
        const me = sim.p[st.me]; arrow.visible = !!me && sim.t < 12; if (me) { const b = sim.boats[me.k]; arrow.position.set(b.x + Math.sin(b.dir) * 2.4, .3, b.z + Math.cos(b.dir) * 2.4); arrow.scale.set(me.side < 0 ? 1 : -1, 1, 1); arrow.rotation.z = b.dir - Math.PI; }
        st.hint(!me ? '' : sim.t < 5 ? (me.side < 0 ? 'Tu rames à gauche : ça tourne à droite' : 'Tu rames à droite : ça tourne à gauche') : sim.t < 9 ? 'Ramez ensemble pour aller tout droit !' : sim.t > TIME - 8 && sim.pts(0) === sim.pts(1) ? 'Égalité ! Encore un fruit !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'row' && U.when(sim, e, x) && e.at >= sim.p[id].last + GAP * .8 ? { t: 'row', id, at: e.at } : null; }
  return { id: 'pirogue', legal, name: 'La Pirogue', button: 'Ramer', tap: true, stick: false, chip: () => '', points: (sim, k) => sim.pts(k), cool: (sim, id) => sim.p[id].cool / GAP, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Appuie pour ramer : chacun a son côté.', 'À deux, on va tout droit. Seul, on tourne.', 'Ramasse plus de fruits que l\'autre pirogue !'], Sim, view, BOTS };
});
