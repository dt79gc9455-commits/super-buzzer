/* Bats des Ailes ! : chaque appui donne un coup d'ailes, sinon on tombe. On passe dans les trous des murs : 1 point, 2 bien au milieu. Cogné : étourdi un instant. 45 s. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).ailes = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, TOP = 7.4, G0 = 17, FLAP = 6, EVERY = 1.75, THICK = .16, HURT = 1, CFG = { time: TIME, start: () => ({ y: 3.6, vy: 0, hurt: 0, n: 0, pts: 0 }), pose: ['y', 'vy', 'hurt'] }, BOTS = { tranquille: { err: .95, late: .3 }, sport: { err: .72, late: .17 }, zinzin: { err: .32, late: .04 } };
  class Sim extends U.Lanes {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 47 + 21); this.walls = []; let y = 3.6; for (let t = 3.2; t < TIME - .5; t += EVERY) { const half = Math.max(1.02, 1.5 - this.walls.length * .03); let v; do { v = 1.6 + r() * (TOP - 3.2); } while (Math.abs(v - y) > 2.9 || Math.abs(v - y) < .4); y = v; this.walls.push({ i: this.walls.length, at: t, y, half }); } this.got = Object.fromEntries(this.ids.map((id) => [id, {}])); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], say = (e) => { this.apply(e); ev.push(e); }; p.hurt = Math.max(0, p.hurt - dt); const w = this.walls[p.n]; let press = (inputs[id] || {}).press; if (this.bots[id]) press = this.brain(p, dt, w);
        if (p.hurt > .35) { p.vy += (3.6 - p.y) * dt * 6; p.vy *= Math.exp(-3 * dt); } else { if (press) { p.vy = FLAP; ev.push({ t: 'aile', id }); } p.vy = Math.max(-9, p.vy - G0 * dt); } p.y += p.vy * dt; if (p.y < .1) { p.y = .1; p.vy = 4; } if (p.y > TOP) { p.y = TOP; p.vy = Math.min(0, p.vy); }
        if (w && this.t >= w.at - THICK && p.hurt <= 0 && Math.abs(p.y + .35 - w.y) > w.half - .3 && !p.hit) { p.hit = true; p.hurt = HURT; p.vy = 0; say({ t: 'aie', id, i: w.i }); } if (w && this.t >= w.at + THICK) { if (!p.hit && p.hurt <= 0) say({ t: 'trou', id, i: w.i, v: Math.abs(p.y + .35 - w.y) < .4 ? 2 : 1, at: U.r3(this.t) }); p.hit = false; p.n++; }
      }
      return ev;
    }
    apply(e) { if (e.t === 'trou' && !this.got[e.id][e.i]) { this.got[e.id][e.i] = e.v; this.p[e.id].pts += e.v; } }
    score(id) { return this.p[id].pts; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    brain(p, dt, w) { const L = BOTS[this.bots[p.id]], q = w && w.at - this.t < 1.45 ? w : null; if (p.seen !== (q ? q.i : -1)) { p.seen = q ? q.i : -1; p.off = (p.r() + p.r() - 1) * L.err; } const goal = (q ? q.y : 3.8) - 1.25 + (p.off || 0); p.think -= dt; if (p.y + p.vy * .06 < goal && p.vy < 2 && p.think <= 0) { p.think = L.late * (.4 + p.r()); return true; } return false; }
  }
  /* ---------- Image : un ciel de bonbons, vu de côté ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#8fdcff', ground: null }), V = 6.6, X0 = -4, n = sim.ids.length; d.flat(120, 60, { color: '#7ccf68' }, 0, -.5, -24); for (let i = 0; i < 12; i++) { const m = d.add(new THREE.Mesh(G.sph(1.2 + i % 3 * .6, 12, 8), new THREE.MeshLambertMaterial({ color: '#fff' })), 0, 2 + i * 2.3 % 7, -7 - i % 3 * 3, false); m.scale.y = .55; m.k = i; (st.clouds = st.clouds || []).push(m); } const clouds = st.clouds; st.clouds = null;
    const wall = (w) => { const parts = [], c = ['#ff6fa8', '#ffc21f', '#6fd06a', '#8f7bff'][w.i % 4]; for (const s of [-1, 1]) { const a = w.y + s * w.half, len = 13; parts.push([G.cyl(.72, .72, len, 20), c, [0, a + s * len / 2, 0]], [G.cyl(.92, .92, .5, 20), '#ffffff', [0, a + s * .25, 0]]); } parts.push([G.ico(.2), '#ffd23f', [0, w.y, 0]]); return bake(parts); }, walls = sim.walls.map((w) => d.add(new THREE.Mesh(wall(w), d.mat)));
    const wing = Object.fromEntries(sim.ids.map((id) => [id, [-1, 1].map((s) => { const m = d.add(new THREE.Mesh(bake([[G.sph(.5, 12, 8), '#ffffff', [0, .1, s * .5], [s * .2, 0, 0], [.7, .18, 1.2]], [G.sph(.36, 12, 8), st.info[id].kart, [-.15, .05, s * .8], [s * .2, 0, 0], [.7, .16, 1]]]), d.mat)); m.s = s; return m; })])), flap = Object.fromEntries(sim.ids.map((id) => [id, 0]));
    return {
      camera: { look: [0, 3.5, 0], tilt: .05, halfW: 7.4, halfH: 4.5 },
      event(e) { if (e.t === 'aile') { flap[e.id] = .22; if (e.id === st.me) st.beat(1); } if (e.t === 'aie') { st.float(e.id, 'Aïe !', true); if (e.id === st.me) { st.beat(0, true); st.shake(.3); } } if (e.t === 'trou' && e.id === st.me) { st.float(e.id, e.v > 1 ? 'Au milieu ! +2' : '+1'); st.beat(e.v > 1 ? 3 : 2); } },
      update(dt, T) {
        walls.forEach((m, i) => { m.position.x = X0 + (sim.walls[i].at - sim.t) * V; m.visible = m.position.x > -18 && m.position.x < 22; }); for (const c of clouds) c.position.x = 20 - (T * 1.4 + c.k * 3.7) % 42;
        sim.ids.forEach((id, i) => { const p = sim.p[id], me = id === st.me, z = me ? .6 : -.5 - i * .35, a = flap[id] = Math.max(0, flap[id] - dt), up = Math.sin(a / .22 * Math.PI) * 1.1; st.place(id, X0 - (me ? 0 : (i + 1) * .25), p.y - .35, z, Math.PI / 2 - .35, 0, p.hurt > .35); const v = st.pilots[id]; v.root.scale.setScalar(me ? .62 : .54); v.body.rotation.x = -U.clamp(p.vy * .05, -.4, .4); v.hands([-.6, 1.2, .2], [.6, 1.2, .2]); v.root.visible = p.hurt <= 0 || Math.sin(T * 30) > -.3; for (const w of wing[id]) { w.position.set(v.root.position.x - .15, p.y + .4, z); w.rotation.set(w.s * (up - .25), 0, .2); w.scale.setScalar(.8); w.visible = v.root.visible; } });
        st.hint(sim.t < 4 ? 'Appuie pour battre des ailes !' : sim.t < 8 ? 'Passe dans le trou, sur l\'étoile !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (e.t === 'aile') return { t: 'aile', id }; const w = Number.isInteger(e.i) && sim.walls[e.i]; if (!w) return null; return e.t === 'aie' ? { t: 'aie', id, i: e.i } : e.t === 'trou' && !sim.got[id][e.i] && (e.v === 1 || e.v === 2) && U.when(sim, e, x) && Math.abs(e.at - w.at - THICK) < .12 ? { t: 'trou', id, i: e.i, v: e.v, at: e.at } : null; }
  return { id: 'ailes', legal, name: 'Bats des Ailes !', button: 'Voler', tap: true, stick: false, unit: U.pts, rules: ['Appuie pour battre des ailes, sinon tu tombes.', 'Passe dans les trous des murs : 1 point.', 'Bien au milieu, sur l\'étoile : 2 points.'], Sim, view, BOTS };
});
