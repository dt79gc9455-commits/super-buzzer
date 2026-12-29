/* La Patate Fantôme : un fantôme est caché dans une patate, sur le dos d'un joueur. Lui seul le sait. Le bouton la lance au joueur le plus proche ; ceux qui ne l'ont pas peuvent faire semblant. Au chant du coq, qui l'a perd. 5 nuits.
   Règles en haut (testées dans Node), image en bas. En ligne : seul celui qui l'a peut la passer (« pass ») ; le serveur annonce le coq (« coq ») et qui l'a (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).patate = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const R = 6.6, NIGHTS = 5, REST = 2.4, REACH = 3, BACK = 1.6, PEEK = 2.6, SHOW = .55, CFG = { time: 70, speed: 5, cool: 1.1, spot: U.ring(4.2), bound: U.round(R) };
  const BOTS = { tranquille: { react: .9, fear: 2, fake: .1, aim: .5 }, sport: { react: .5, fear: 3, fake: .22, aim: .75 }, zinzin: { react: .22, fear: 4, fake: .3, aim: 1 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); const r = U.random(o.seed || 1); this.dawns = []; let t = 1; for (let k = 0; k < NIGHTS; k++) { t += 6 + r() * 4.5; this.dawns.push(t); t += REST; } this.first = U.mix(this.ids.slice(), r); while (this.first.length < NIGHTS) this.first.push(...U.mix(this.ids.slice(), r)); this.n = 0; this.holder = this.first[0]; this.from = null; this.since = 0; this.lost = {}; this.held = {}; for (const id of this.ids) this.lost[id] = this.held[id] = 0; this.time = this.dawns[NIGHTS - 1] + 1.8; }
    get rest() { return this.n > 0 && this.t < this.dawns[this.n - 1] + REST; } // le jour, on souffle
    get start() { return this.n ? this.dawns[this.n - 1] + REST : 0; }
    get left() { return this.n < NIGHTS ? this.dawns[this.n] - this.t : 0; }
    get seen() { const k = this.t - this.start; return this.rest || (k > .3 && k % PEEK < SHOW); } // le fantôme se montre à tous un court instant
    target(p) { let best = null, d = REACH; for (const id of this.ids) if (id !== p.id && !(id === this.from && this.t - this.since < BACK)) { const l = Math.hypot(this.p[id].x - p.x, this.p[id].z - p.z); if (l < d) { d = l; best = id; } } return best; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt); const live = !this.rest && this.n < NIGHTS && this.left > 0; if (live) this.held[this.holder] += dt;
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; this.move(p, { x: inp.x, z: inp.z }, dt, ev); if (!inp.press || p.cool > 0 || !live) continue; const to = this.holder === id && this.t - this.since > .3 ? this.target(p) : null, e = to !== null ? { t: 'pass', id, to, at: this.t } : { t: 'bouh', id }; this.apply(e); ev.push(e); p.cool = to === null && this.holder === id ? .35 : CFG.cool;
      }
      if (this.net !== 'ami' && this.n < NIGHTS && this.t >= this.dawns[this.n] + (this.net ? .4 : 0)) { const e = { t: 'coq', n: this.n, who: this.holder }; this.apply(e); ev.push(e); } return ev;
    }
    apply(e) {
      if (e.t === 'pass') { this.from = e.id; this.holder = e.to; this.since = this.t; } else if (e.t === 'coq') { if (e.n !== this.n) return; this.lost[e.who]++; this.n++; if (this.n < NIGHTS) { this.holder = this.first[this.n]; this.from = null; this.since = this.start; } if (this.mine.includes(e.who)) this.p[e.who].stun = 1.4; } else if (e.t !== 'bouh') super.apply(e);
    }
    world() { return { h: this.ids.indexOf(this.holder), n: this.n }; }
    setWorld(w, s) { if (w.n === this.n && (s === null || this.t - this.since > .9) && this.ids[w.h] !== this.holder) { this.holder = this.ids[w.h]; this.from = null; } if (s === null) this.since = this.t; }
    score(id) { return this.lost[id]; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, -this.lost[id] * 100 - Math.round(this.held[id] * 10) / 10])) }; } // égalité : celui qui l'a porté le moins longtemps
    brain(p, dt) { // il ne sait qui a le fantôme que s'il l'a vu
      const L = BOTS[this.bots[p.id]], me = this.holder === p.id && !this.rest; if (this.seen && !this.rest) p.know = this.holder; if (p.know === p.id && !me) p.know = null; if (this.rest) p.know = null; p.think -= dt; if (p.was !== me) { p.was = me; p.wait = L.react * (.6 + p.r()); p.think = 0; }
      if (p.think <= 0 || !p.goal) {
        p.think = .3 + p.r() * .4; if (me) { let best = 99, q = null; for (const id of this.ids) if (id !== p.id && !(id === this.from && this.t - this.since < BACK)) { const o = this.p[id], l = Math.hypot(o.x - p.x, o.z - p.z) + p.r(); if (l < best) { best = l; q = o; } } p.goal = q ? [q.x, q.z] : [0, 0]; }
        else { const h = p.know && this.p[p.know], dx = h ? p.x - h.x : 0, dz = h ? p.z - h.z : 0, l = Math.hypot(dx, dz) || .01; if (h && l < REACH + L.fear * .5) { let x = dx / l, z = dz / l; const e = Math.hypot(p.x, p.z); if (e > R - 1.8) { const s = Math.sign(p.x * z - p.z * x) || 1; x = x * .3 - p.z / e * s - p.x / e * .5; z = z * .3 + p.x / e * s - p.z / e * .5; } p.goal = [p.x + x * 4, p.z + z * 4]; } else { const a = p.r() * 6.28, d = 1 + p.r() * 4; p.goal = [Math.cos(a) * d, Math.sin(a) * d]; p.think += .9; } }
      }
      const o = this.toward(p, ...p.goal, .3); if (me) { p.wait -= dt; if (p.wait <= 0 && this.target(p) !== null && p.r() < dt * 6 * L.aim) o.press = true; } else if (!this.rest && p.r() < dt * L.fake) o.press = true; return o;
    }
  }

  /* ---------- Image : un potager sous la lune ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#2a2f6b', ground: '#2f6b57', light: { HemisphereLight: ['#cdd6ff', 2.1], DirectionalLight: ['#e6eaff', 1.7] }, props: [['pine', -10.8, -7.4, .9, -.8], ['pine', 11, -7.6, 1, -.8], ['jungleTree', -5, -10, .8, -.8], ['jungleTree', 5.4, -10, .8, -.8], ['lantern', -9.4, .6, .8, -.8], ['lantern', 9.6, .8, .8, -.8]] }), day = new THREE.Color('#ffc98a'), night = new THREE.Color('#2a2f6b'); scene.background = night.clone(); const sun = scene.children.filter((l) => l.isHemisphereLight)[0], base = sun ? sun.intensity : 1;
    d.solid([[G.cyl(R + .5, R + .8, .8, 60), '#6b4528', [0, -.41, 0]], ...[...Array(26)].map((_, i) => [G.round(.28, .9, .14, .05), '#d9b98a', [Math.cos(i / 26 * 6.2832) * (R + .35), .3, Math.sin(i / 26 * 6.2832) * (R + .35)], [0, -i / 26 * 6.2832 + Math.PI / 2, 0]])]); d.disc(R + .3, { map: canvasTex(1024, 1024, (c, S) => { const m = S / 2; c.fillStyle = '#8a5f3c'; c.fillRect(0, 0, S, S); for (let y = 0; y < 16; y++) { c.fillStyle = y % 2 ? '#7a5232' : '#9c6e48'; c.fillRect(0, y * 64, S, 50); } c.fillStyle = '#5fae5a'; for (let i = 0; i < 90; i++) { const x = (i * 211) % S, y = Math.floor((i * 97 % S) / 64) * 64 + 25; c.beginPath(); c.ellipse(x, y, 15, 6, .6, 0, 7); c.ellipse(x + 10, y - 4, 13, 5, -.7, 0, 7); c.fill(); } c.fillStyle = '#b98a5c'; c.beginPath(); c.arc(m, m, 130, 0, 7); c.fill(); }) });
    const ghost = new THREE.Mesh(bake([[G.sph(.5, 20, 14), '#ffffff', [0, .35, 0], [0, 0, 0], [1, 1.15, 1]], [G.cyl(.5, .58, .4, 20), '#ffffff', [0, .05, 0]], ...[0, 1, 2, 3, 4].map((i) => [G.sph(.17, 8, 6), '#ffffff', [Math.cos(i * 1.257) * .42, -.18, Math.sin(i * 1.257) * .42]]), [G.sph(.1, 8, 6), '#2a1a4a', [-.17, .5, .45]], [G.sph(.1, 8, 6), '#2a1a4a', [.17, .5, .45]], [G.sph(.13, 8, 6), '#ff6b8f', [0, .22, .5], [0, 0, 0], [1, 1.2, .5]]]), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, emissive: '#7fd8ff', emissiveIntensity: .45 })); scene.add(ghost); const potato = d.add(new THREE.Mesh(bake([[G.sph(.34, 16, 12), '#d9a050', [0, 0, 0], [0, 0, 0], [1.25, .9, 1]], [G.sph(.06, 6, 5), '#8a5a2a', [.2, .15, .25]], [G.sph(.06, 6, 5), '#8a5a2a', [-.2, 0, .3]]]), d.mat));
    const cock = d.add(new THREE.Mesh(bake([[G.sph(.6, 18, 14), '#ffffff', [0, .8, 0], [0, 0, 0], [.9, 1, 1.2]], [G.sph(.36, 14, 10), '#ffffff', [0, 1.6, .45]], [G.cone(.13, .36, 8), '#ffb81f', [0, 1.55, .9], [Math.PI / 2, 0, 0]], [G.sph(.16, 8, 6), '#e8262c', [0, 1.98, .4]], [G.sph(.13, 8, 6), '#e8262c', [0, 1.95, .2]], [G.sph(.05, 6, 5), '#2a1a2e', [.16, 1.68, .74]], [G.sph(.05, 6, 5), '#2a1a2e', [-.16, 1.68, .74]], [G.cone(.4, 1.1, 8), '#2f7df0', [0, 1.3, -.75], [-.6, 0, 0]], [G.cone(.3, 1, 8), '#2fae4f', [.2, 1.1, -.8], [-.9, 0, -.2]]]), d.mat), 0, 0, -7.6), ring = new THREE.Mesh(new THREE.RingGeometry(.9, 1.15, 36), new THREE.MeshBasicMaterial({ color: '#7fe6ff', transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; scene.add(ring); const throwing = {}; let fly = 0, pos = new THREE.Vector3(0, 3, 0), show = 0, crow = 0;
    return {
      camera: { look: [0, .3, .1], tilt: .95, halfW: 8.4, halfH: 7.2 },
      event(e) {
        const v = e.id && st.pilots[e.id].root.position; if (e.t === 'pass' || e.t === 'bouh') { throwing[e.id] = .35; st.burst({ x: v.x, y: 1.5, z: v.z }, 5, ['#d9a050', '#ffffff']); st.beat(1); if (e.to === st.me) { st.float(st.me, 'Fantôme !', true); st.shake(.3); st.beat(0, true); } else if (e.t === 'pass' && e.id === st.me) st.float(st.me, 'Passé !', false); }
        if (e.t === 'coq') { crow = 1.6; const w = st.pilots[e.who].root.position; st.float(e.who, 'Hanté !', true); st.burst({ x: w.x, y: 1.6, z: w.z }, 26, ['#ffffff', '#7fe6ff', '#c9b6ff']); if (e.who === st.me) { st.shake(.5); st.beat(0, true); } else st.beat(3); }
      },
      update(dt, T) {
        const rest = sim.rest || sim.n >= NIGHTS, h = sim.p[sim.holder], mine = sim.holder === st.me && !rest, vis = mine || (sim.seen && !rest); show += ((vis ? 1 : 0) - show) * Math.min(1, dt * 9); scene.background.lerp(rest ? day : night, Math.min(1, dt * 4)); if (sun) sun.intensity += ((rest ? base * 1.35 : base) - sun.intensity) * Math.min(1, dt * 4); crow = Math.max(0, crow - dt); cock.position.y = crow > 0 ? Math.abs(Math.sin(T * 12)) * .5 : 0; cock.rotation.x = crow > 0 ? -.25 : .1;
        pos.lerp(new THREE.Vector3(h.x, 2.85 + Math.sin(T * 3) * .12, h.z), Math.min(1, dt * 11)); ghost.position.copy(pos); ghost.rotation.y = Math.sin(T * 2) * .4; ghost.material.opacity = show * .92; ghost.visible = show > .03; potato.visible = mine; potato.position.set(h.x + Math.sin(h.dir) * .6, 1.35, h.z + Math.cos(h.dir) * .6); ring.visible = mine; if (mine) { const w = sim.target(h), q = w && sim.p[w]; ring.visible = !!q; if (q) ring.position.set(q.x, .07, q.z); }
        sim.ids.forEach((id, i) => { const p = sim.p[id]; throwing[id] = Math.max(0, (throwing[id] || 0) - dt); st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); const k = throwing[id]; st.pilots[id].hands(...(k ? [[-.36, 1.5 + k, .85], [.36, 1.5 + k, .85]] : id === st.me && mine ? U.HANDS.hold : p.stun > 0 ? U.HANDS.sad : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(rest ? '' : mine ? (sim.target(h) ? 'Tu as le fantôme ! Appuie pour le passer !' : 'Tu as le fantôme ! Approche quelqu\'un !') : sim.t < 5 ? 'Le fantôme se cache... Qui l\'a ?' : sim.left < 1.5 ? 'Le coq va chanter !' : sim.n === 0 && sim.t < 9 ? 'Le bouton : fais semblant de le lancer' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (e.t === 'bouh') return { t: 'bouh', id }; if (e.t === 'bump' || e.t === 'dash') return null; return e.t === 'pass' && sim.holder === id && !sim.rest && e.to !== id && sim.ids.includes(e.to) && U.when(sim, e, x) && U.near(sim.p[id], sim.p[e.to], REACH + 1.8 * x) ? { t: 'pass', id, to: e.to, at: e.at } : null; }
  return { id: 'patate', legal, name: 'La Patate Fantôme', button: 'Lancer', stick: true, clock: false, cool: (sim, id) => sim.p[id].cool / CFG.cool, chip: (sim, id) => (sim.lost[id] ? `${sim.lost[id]} 👻` : ''), unit: (n) => (n ? `hanté ${n} fois` : 'jamais hanté'), rules: ['Un fantôme est caché sur un joueur.', 'C\'est toi ? Approche quelqu\'un et lance-le !', 'Au chant du coq, ne l\'aie pas sur toi.'], Sim, view, BOTS };
});
