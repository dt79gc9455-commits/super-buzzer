/* Rends-moi Ma Toque : une seule toque de chef pour tout le monde. Qui la porte marque du temps ; les autres foncent pour la voler. 45 s.
   Règles en haut (testées dans Node), image en bas. En ligne : le serveur envoie sans cesse qui la porte et depuis combien de temps. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).toque = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const R = 6.8, SAFE = .9, HEAVY = 4.75, CFG = { time: 45, speed: 5.3, cool: 1.9, spot: U.ring(5), bound: U.round(R) };
  const BOTS = { tranquille: { react: .5, dash: .7, fear: 2.6 }, sport: { react: .3, dash: 1.8, fear: 3.6 }, zinzin: { react: .14, dash: 4, fear: 4.6 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.holder = null; this.since = 0; this.held = Object.fromEntries(this.ids.map((id) => [id, 0])); }
    give(id) { this.from = this.holder; this.holder = id; this.since = this.t; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt); if (this.holder) this.held[this.holder] += dt;
      for (const id of this.mine) { const p = this.p[id]; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev, id === this.holder ? HEAVY : CFG.speed); if (!this.holder && p.stun <= 0 && Math.hypot(p.x, p.z) < .9) { const e = { t: 'grab', id, at: this.t }; this.apply(e); ev.push(e); } } return ev;
    }
    apply(e) { if (e.t === 'grab') { if (!this.holder) this.give(e.id); } else { super.apply(e); if (e.t === 'bump' && e.to === this.holder && this.t - this.since > SAFE) this.give(e.id); } }
    world() { return { h: this.ids.indexOf(this.holder), s: this.ids.map((id) => U.r3(this.held[id])) }; }
    setWorld(w, s) { const id = w.h < 0 ? null : this.ids[w.h]; if (id !== this.holder && (s === null || this.t - this.since > .8)) this.give(id); this.ids.forEach((q, i) => { const v = w.s[i] + (q === id && s !== null ? Math.max(0, this.t - s) : 0); if (Math.abs(v - this.held[q]) > .35) this.held[q] = v; }); }
    score(id) { return Math.floor(this.held[id] + .001); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, Math.round(this.held[id] * 10) / 10])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], me = this.holder === p.id; p.think -= dt; if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6); p.hot = 9;
        if (!this.holder) p.goal = [0, 0];
        else if (me) { let x = -p.x * .12, z = -p.z * .12; for (const id of this.ids) if (id !== p.id) { const q = this.p[id], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < L.fear) { x += dx / d * (L.fear - d); z += dz / d * (L.fear - d); } p.hot = Math.min(p.hot, d); } const e = Math.hypot(p.x, p.z); if (e > R - 2) { const s = Math.sign(p.x * z - p.z * x) || 1; x += -p.z / e * s * 2 - p.x / e * 1.4; z += p.x / e * s * 2 - p.z / e * 1.4; } const l = Math.hypot(x, z) || 1; p.goal = [p.x + x / l * 3, p.z + z / l * 3]; }
        else { const h = this.p[this.holder], d = Math.hypot(h.x - p.x, h.z - p.z), k = Math.min(.5, d / 9), a = p.k * 1.57; p.goal = [h.x + h.vx * k + Math.cos(a) * Math.min(1, d * .15), h.z + h.vz * k + Math.sin(a) * Math.min(1, d * .15)]; p.hot = d; }
      }
      const o = this.toward(p, ...p.goal, .15); if (p.cool <= 0 && (me ? p.hot < 1.9 : p.hot < 2.7 && this.t - this.since > SAFE * .7) && p.r() < dt * L.dash) o.press = true; return o;
    }
  }

  /* ---------- Image : la terrasse du grand chef ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffd7e6', ground: '#6fc3a0', props: [['cupcake', -10.6, -6.6, 1, -.8], ['donut', 10.8, -6.4, 1, -.8], ['parasol', -5, -9, 1, -.8], ['parasol', 5, -9, 1, -.8], ['lolly', -11, 1.6, .7, -.8], ['lolly', 11.2, 1.4, .7, -.8]] });
    d.solid([[G.cyl(R + .5, R + .8, .8, 60), '#8c4a6b', [0, -.41, 0]]]); d.disc(R + .3, { map: canvasTex(1024, 1024, (c, S) => { const m = S / 2; c.fillStyle = '#fff7ee'; c.fillRect(0, 0, S, S); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#ffb7cf' : '#fff7ee'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, m, i / 16 * 6.2832, (i + 1) / 16 * 6.2832); c.fill(); } c.fillStyle = '#fff7ee'; c.beginPath(); c.arc(m, m, 150, 0, 7); c.fill(); c.strokeStyle = '#d94f7f'; c.lineWidth = 22; c.beginPath(); c.arc(m, m, 150, 0, 7); c.stroke(); c.beginPath(); c.arc(m, m, m - 12, 0, 7); c.stroke(); }) });
    const hat = d.add(new THREE.Mesh(bake([[G.cyl(.46, .42, .5, 24), '#ffffff', [0, .25, 0]], [G.cyl(.48, .48, .12, 24), '#ff4f7b', [0, .08, 0]], [G.sph(.4, 16, 12), '#ffffff', [.26, .72, 0]], [G.sph(.4, 16, 12), '#fbf4ff', [-.24, .72, .12]], [G.sph(.42, 16, 12), '#ffffff', [0, .82, -.2]], [G.sph(.36, 16, 12), '#fbf4ff', [.05, .9, .16]]]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .12 }))), halo = new THREE.Mesh(new THREE.RingGeometry(.95, 1.25, 40), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .9, depthWrite: false })), pos = new THREE.Vector3(0, .6, 0), to = new THREE.Vector3(); halo.rotation.x = -Math.PI / 2; st.scene.add(halo); let last = null, sec = 0;
    return {
      camera: { look: [0, .6, .8], tilt: .84, halfW: 8.3, halfH: 6.2 },
      event(e) { if (e.t === 'bump') { const v = st.pilots[e.to].root.position; st.burst({ x: v.x, y: 1.4, z: v.z }, 8, ['#ffffff', '#ffd23f']); if (e.to === st.me) st.shake(.3); } },
      update(dt, T) {
        const h = sim.holder; if (h !== last) { if (h) { st.float(h, h === st.me ? 'À moi !' : 'Volée !', false); if (h === st.me) st.beat(3); else if (last === st.me) st.beat(0, true); } last = h; } if (h === st.me && sim.score(h) !== sec) { sec = sim.score(h); st.beat(2); }
        if (h) to.set(sim.p[h].x, 2.35, sim.p[h].z); else to.set(0, .7 + Math.sin(T * 4) * .15, 0); pos.lerp(to, Math.min(1, dt * 18)); hat.position.copy(pos); hat.rotation.set(0, T * (h ? .6 : 2), h ? Math.sin(T * 9) * .08 : 0); hat.scale.setScalar(h ? 1.1 : 1.35); halo.position.set(pos.x, .05, pos.z); halo.scale.setScalar(1 + Math.sin(T * 8) * .07);
        sim.ids.forEach((id, i) => { const p = sim.p[id]; st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(id === h ? [[-.5, 1.9, .1], [.5, 1.9, .1]] : p.stun > 0 ? U.HANDS.sad : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(!h ? 'Cours prendre la toque !' : h === st.me ? (sim.t < 20 ? 'Tu l\'as : sauve-toi !' : '') : sim.t < 9 ? 'Fonce sur lui pour la voler !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'grab' ? (U.when(sim, e, x) && U.near(sim.p[id], { x: 0, z: 0 }, 1 + 2 * x) ? { t: 'grab', id, at: e.at } : null) : U.Walk.legal(sim, id, e, x); }
  return { id: 'toque', legal, name: 'Rends-moi Ma Toque', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, chip: (sim, id) => `${sim.score(id)} s`, unit: (n) => `${n} s`, rules: ['Prends la toque et garde-la.', 'Chaque seconde compte.', 'Fonce sur le porteur pour la voler !'], Sim, view, BOTS };
});
