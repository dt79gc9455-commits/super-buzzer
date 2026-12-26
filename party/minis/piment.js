/* Piment Brûlant : un joueur tient un piment qui va exploser. Il touche un autre joueur pour le lui donner. Qui le tient quand ça saute est brûlé. 5 explosions.
   Règles en haut (testées dans Node), image en bas. En ligne : seul celui qui tient le piment peut le passer ; le serveur annonce l'explosion (« boom ») et envoie qui le tient. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).piment = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const R = 6.6, BOOMS = 5, REST = 2, TOUCH = 1.15, BACK = 1.1, CFG = { time: 60, speed: 5.2, cool: 2.4, spot: U.ring(4.2), bound: U.round(R) }, HOT = 5.9; // HOT : celui qui a le piment court plus vite
  const BOTS = { tranquille: { react: .5, fear: 2.6, dash: .5 }, sport: { react: .3, fear: 3.6, dash: 1.4 }, zinzin: { react: .15, fear: 4.6, dash: 3 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); const r = U.random(o.seed || 1); this.fuses = []; let t = 1; for (let k = 0; k < BOOMS; k++) { t += 5.5 + r() * 4; this.fuses.push(t); t += REST; } this.first = U.mix(this.ids.slice(), r); while (this.first.length < BOOMS) this.first.push(...U.mix(this.ids.slice(), r)); this.n = 0; this.holder = this.first[0]; this.since = 0; this.burns = {}; this.held = {}; for (const id of this.ids) this.burns[id] = this.held[id] = 0; this.time = this.fuses[BOOMS - 1] + 1.6; }
    get rest() { return this.n > 0 && this.t < this.fuses[this.n - 1] + REST; } // après une explosion, on souffle
    get left() { return this.n < BOOMS ? this.fuses[this.n] - this.t : 0; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt); const live = !this.rest && this.n < BOOMS && this.left > 0; if (live) this.held[this.holder] += dt;
      for (const id of this.mine) this.move(this.p[id], this.bots[id] ? this.brain(this.p[id], dt) : inputs[id] || {}, dt, ev, id === this.holder && live ? HOT : CFG.speed);
      if (live && this.mine.includes(this.holder) && this.p[this.holder].stun <= 0) { const p = this.p[this.holder]; let best = null, d = TOUCH; for (const id of this.ids) if (id !== p.id && !(id === this.from && this.t - this.since < BACK)) { const l = Math.hypot(this.p[id].x - p.x, this.p[id].z - p.z); if (l < d) { d = l; best = id; } } if (best !== null && this.t - this.since > .35) { const e = { t: 'pass', id: p.id, to: best, at: this.t }; this.apply(e); ev.push(e); } }
      if (this.net !== 'ami' && this.n < BOOMS && this.t >= this.fuses[this.n] + (this.net ? .4 : 0)) { const e = { t: 'boom', n: this.n, who: this.holder }; this.apply(e); ev.push(e); } return ev;
    }
    apply(e) {
      if (e.t === 'pass') { this.from = e.id; this.holder = e.to; this.since = this.t; const p = this.p[e.to]; if (this.mine.includes(e.to)) { p.stun = Math.max(p.stun, .3); p.safe = Math.max(p.safe, .8); } }
      else if (e.t === 'boom') { if (e.n !== this.n) return; this.burns[e.who]++; this.n++; if (this.n < BOOMS) { this.holder = this.first[this.n]; this.from = null; this.since = this.fuses[this.n - 1] + REST; } if (this.mine.includes(e.who)) this.p[e.who].stun = 1.4; } else super.apply(e);
    }
    world() { return { h: this.ids.indexOf(this.holder), n: this.n }; }
    setWorld(w, s) { if (w.n === this.n && (s === null || this.t - this.since > .9) && this.ids[w.h] !== this.holder) { this.holder = this.ids[w.h]; this.from = null; } if (s === null) this.since = this.t; }
    score(id) { return this.burns[id]; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, -this.burns[id] * 100 - Math.round(this.held[id] * 10) / 10])) }; } // égalité : celui qui l'a tenu le moins longtemps
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], me = this.holder === p.id && !this.rest; p.think -= dt; if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6); if (me) { let best = 99, q = null; for (const id of this.ids) if (id !== p.id && !(id === this.from && this.t - this.since < BACK)) { const o = this.p[id], l = Math.hypot(o.x - p.x, o.z - p.z) + p.r() * .8; if (l < best) { best = l; q = o; } } p.goal = q ? [q.x + q.vx * .25, q.z + q.vz * .25] : [0, 0]; p.hot = best; }
        else { const h = this.p[this.holder], dx = p.x - h.x, dz = p.z - h.z, l = Math.hypot(dx, dz) || .01; if (l < L.fear && !this.rest) { let x = dx / l, z = dz / l; const e = Math.hypot(p.x, p.z); if (e > R - 1.8) { const s = Math.sign(p.x * z - p.z * x) || 1; x = x * .3 - p.z / e * s * 1.1 - p.x / e * .5; z = z * .3 + p.x / e * s * 1.1 - p.z / e * .5; } p.goal = [p.x + x * 4, p.z + z * 4]; p.hot = l; } else { const a = p.r() * 6.28, d = p.r() * 4.4; p.goal = [Math.cos(a) * d, Math.sin(a) * d]; p.think += .8; p.hot = 9; } }
      }
      const o = this.toward(p, ...p.goal, .25); if (p.cool <= 0 && p.hot < 2.9 && p.r() < dt * L.dash) o.press = true; return o;
    }
  }

  /* ---------- Image : la place du marché ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffcf87', ground: '#d98b4a', props: [['cabin', -11.5, -6.4, .8, -.8], ['cabin', 11.5, -6.8, .8, -.8], ['parasol', -4.6, -8.8, 1, -.8], ['parasol', 4.6, -9, 1, -.8], ['palm', 0, -11, 1.1, -.8], ['drum', -10, 2.4, .5, -.8], ['drum', 10.2, 2, .5, -.8]] });
    d.solid([[G.cyl(R + .5, R + .7, .8, 60), '#a24f2c', [0, -.41, 0]]]); d.disc(R + .3, { map: canvasTex(1024, 1024, (c, S) => { const m = S / 2; c.fillStyle = '#ffe3b3'; c.fillRect(0, 0, S, S); for (let r = 9; r > 0; r--) for (let i = 0; i < 8 + r * 4; i++) { const n = 8 + r * 4; c.fillStyle = (i + r) % 2 ? '#f7b267' : '#ffe0a8'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, m * r / 9, i / n * 6.2832, (i + 1) / n * 6.2832); c.fill(); } c.fillStyle = '#e8562c'; c.beginPath(); c.arc(m, m, 62, 0, 7); c.fill(); c.strokeStyle = '#e8562c'; c.lineWidth = 26; c.beginPath(); c.arc(m, m, m - 13, 0, 7); c.stroke(); }) });
    const chili = d.add(new THREE.Mesh(bake([[ITEMS.piment.geo(), '#fff', [0, 0, 0]]]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ff5a00', emissiveIntensity: 0 }))), spark = d.add(new THREE.Mesh(G.ico(.2), new THREE.MeshBasicMaterial({ color: '#ffe14a' })), 0, 0, 0, false), halo = new THREE.Mesh(new THREE.RingGeometry(.95, 1.25, 40), new THREE.MeshBasicMaterial({ color: '#ff2f1f', transparent: true, opacity: .8, depthWrite: false })); halo.rotation.x = -Math.PI / 2; st.scene.add(halo); const pos = new THREE.Vector3(0, 4, 0), soot = {}; let tick = 0;
    return {
      camera: { look: [0, .6, .2], tilt: .84, halfW: 8.2, halfH: 6.2 },
      event(e) { if (e.t === 'pass') { st.float(e.to, 'Tiens !', e.to === st.me); if (e.to === st.me) st.beat(0, true); if (e.id === st.me) st.beat(3); } if (e.t === 'boom') { soot[e.who] = 1.6; const v = st.pilots[e.who].root.position; st.float(e.who, 'BOUM !', true); st.burst({ x: v.x, y: 2.4, z: v.z }, 34, ['#ff2f1f', '#ffb01f', '#2a1a2e']); if (e.who === st.me) { st.shake(.5); st.beat(0, true); } else st.beat(0); } },
      update(dt, T) {
        const h = sim.p[sim.holder], live = sim.n < 5 && !sim.rest && sim.left > 0, hot = U.clamp(1 - sim.left / 5, 0, 1); pos.lerp(new THREE.Vector3(h.x, 3.5 + Math.sin(T * 9) * .08, h.z), Math.min(1, dt * 16)); chili.visible = spark.visible = halo.visible = live; chili.position.copy(pos); chili.rotation.set(.3, T * 3, .4); const s = 1 + hot * .45 + Math.sin(T * (8 + hot * 30)) * (.05 + hot * .12); chili.scale.setScalar(s); chili.material.emissiveIntensity = hot * (.5 + Math.sin(T * (8 + hot * 30)) * .5); spark.position.set(pos.x + .3, pos.y + .95 * s, pos.z); spark.scale.setScalar(.7 + Math.sin(T * 40) * .4); halo.position.set(h.x, .05, h.z); halo.scale.setScalar(1 + Math.sin(T * 10) * .08);
        if (live) { tick -= dt; if (tick <= 0) { tick = .75 - hot * .55; st.beat(sim.left < 2 ? 2 : 1); } } sim.ids.forEach((id, i) => { const p = sim.p[id], me = live && id === sim.holder; soot[id] = Math.max(0, (soot[id] || 0) - dt); st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.tag(id, me && sim.left < 3 ? String(Math.ceil(sim.left)) : '', 'bad'); st.pilots[id].hands(...(me ? U.HANDS.up : soot[id] ? U.HANDS.sad : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(!live ? (sim.n >= BOOMS ? '' : 'On souffle…') : sim.holder === st.me ? 'Vite, touche quelqu\'un !' : sim.n === 0 && sim.t < 6 ? 'Fuis celui qui tient le piment !' : sim.left < 2.5 ? 'Il va exploser !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'pass' ? (sim.holder === id && e.to !== id && sim.ids.includes(e.to) && sim.n < BOOMS && U.when(sim, e, x) && e.at <= sim.fuses[sim.n] + .02 && U.near(sim.p[id], sim.p[e.to], TOUCH + 1.6 * x) ? { t: 'pass', id, to: e.to, at: e.at } : null) : U.Walk.legal(sim, id, e, x); }
  return { id: 'piment', legal, name: 'Piment Brûlant', button: 'Foncer', stick: true, clock: false, cool: (sim, id) => sim.p[id].cool / CFG.cool, chip: (sim, id) => (sim.burns[id] ? `${sim.burns[id]} 🔥` : ''), unit: (n) => (n ? `brûlé ${n} fois` : 'jamais brûlé'), rules: ['Tu tiens le piment ? Touche quelqu\'un !', 'Sinon, sauve-toi.', 'Il explose : ne l\'aie pas en main !'], Sim, view, BOTS };
});
