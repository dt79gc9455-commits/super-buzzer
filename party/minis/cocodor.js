/* Le Coco d'Or : garder la noix d'or le plus longtemps possible. Qui la porte court un peu moins vite ; foncer sur lui la vole. Les 10 dernières secondes comptent double.
   Règles en haut (testées dans Node), image en bas. En ligne : le serveur compte ; il envoie qui la porte et le temps de chacun (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).cocodor = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, LAST = 10, HX = 8, HZ = 4.9, REACH = 1, GRACE = .9, SLOW = 4.7, CFG = { time: TIME, speed: 5.3, cool: 2, spot: (i, n) => { const a = (i + .5) / n * 6.2832; return [Math.cos(a) * 5.6, Math.sin(a) * 3.6]; }, bound: U.rect(HX, HZ) };
  const BOTS = { tranquille: { react: .5, lead: 0, dash: .8, fear: 2.4 }, sport: { react: .3, lead: .15, dash: 2, fear: 3.4 }, zinzin: { react: .15, lead: .28, dash: 4.5, fear: 4.4 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); const r = U.random(o.seed || 1); this.nut = { x: (r() - .5) * .6, z: (r() - .5) * .6 }; this.holder = null; this.first = null; this.since = -9; this.held = {}; for (const id of this.ids) this.held[id] = 0; }
    get twice() { return this.t >= TIME - LAST; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); if (this.holder) this.held[this.holder] += dt * (this.twice ? 2 : 1);
      for (const id of this.mine) { const p = this.p[id]; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev, id === this.holder ? SLOW : CFG.speed); if (!this.first && this.t > .6 && p.stun <= 0 && U.near(p, this.nut, REACH)) { const e = { t: 'take', id, at: this.t }; this.apply(e); ev.push(e); } }
      return ev;
    }
    give(id) { this.holder = id; this.since = this.t; if (this.mine.includes(id)) this.p[id].safe = Math.max(this.p[id].safe, GRACE); }
    apply(e) {
      if (e.t === 'take') { if (!this.first || (e.at < this.first.at && this.holder === this.first.id)) { this.first = { id: e.id, at: e.at }; this.give(e.id); this.touched = this.t; } } // le premier arrivé, même si son message arrive après
      else if (e.t === 'bump') { if (e.to === this.holder && this.t - this.since > GRACE) { this.give(e.id); if (this.mine.includes(e.id) || this.mine.includes(e.to)) this.touched = this.t; } this.shove(e); } else super.apply(e);
    }
    world() { return { h: this.ids.indexOf(this.holder), ...Object.fromEntries(this.ids.map((id, i) => ['s' + i, this.held[id]])) }; }
    setWorld(w, s) { if (s !== null && this.t - (this.touched === undefined ? -9 : this.touched) < .9) return; const h = this.ids[w.h] || null; if (h !== this.holder) { this.holder = h; this.since = this.t; if (h && !this.first) this.first = { id: h, at: this.t }; } const late = s === null ? 0 : Math.max(0, this.t - s) * (this.twice ? 2 : 1); this.ids.forEach((id, i) => { this.held[id] = w['s' + i] + (id === h ? late : 0); }); }
    score(id) { return Math.floor(this.held[id]); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], me = this.holder === p.id, h = this.holder && this.p[this.holder]; p.think -= dt;
      if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6);
        if (me) { let x = 0, z = 0, near = 9; for (const id of this.ids) if (id !== p.id) { const q = this.p[id], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; near = Math.min(near, d); const k = Math.max(0, L.fear + 1.5 - d) / d; x += dx * k; z += dz * k; } x -= p.x * .22 * (Math.abs(p.x) > HX - 2.2 ? 3 : 1); z -= p.z * .3 * (Math.abs(p.z) > HZ - 1.6 ? 3 : 1); if (near < L.fear) { const s = p.x * z - p.z * x > 0 ? 1 : -1; x += -p.z * .25 * s; z += p.x * .15 * s; } const l = Math.hypot(x, z) || 1; p.goal = [p.x + x / l * 3, p.z + z / l * 3]; p.hot = near; } // fuir tout le monde sans se coincer dans un coin
        else if (h) { p.goal = [h.x + h.vx * L.lead, h.z + h.vz * L.lead]; p.hot = Math.hypot(h.x - p.x, h.z - p.z); } else { p.goal = [this.nut.x, this.nut.z]; p.hot = 9; }
      }
      const o = this.toward(p, ...p.goal, .15); if (p.cool <= 0 && p.hot < 2.4 && (me || this.t - this.since > GRACE) && p.r() < dt * L.dash) { o.press = true; if (!me && h) { const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1; o.x = dx / d; o.z = dz / d; } } return o;
    }
  }

  /* ---------- Image : une clairière avec un totem ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#8fdcc0', ground: '#3f9d5a', props: [['jungleTree', -11, -8.6, .8, -.6], ['jungleTree', 11, -9, .85, -.6], ['tiki', -5.4, -7.6, .75, -.4], ['tiki', 5.4, -7.6, .75, -.4], ['fern', -10.4, -3, .8, -.4], ['fern', 10.6, -2.6, .8, -.4], ['fern', 0, -8.6, 1, -.4]] });
    d.flat(HX * 2 + .8, HZ * 2 + .8, { map: canvasTex(1024, 640, (c, w, h) => { c.fillStyle = '#f0c987'; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { c.fillStyle = i % 2 ? 'rgba(205,150,84,.35)' : 'rgba(255,236,190,.5)'; c.beginPath(); c.ellipse((i * 137.5) % w, (i * 89.3) % h, 16 + i % 5 * 8, 8 + i % 4 * 5, i, 0, 7); c.fill(); } c.strokeStyle = '#c4763a'; c.lineWidth = 14; for (const r of [70, 130]) { c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke(); } c.lineWidth = 18; c.strokeRect(9, 9, w - 18, h - 18); }) }, 0, .02, 0);
    const logs = []; for (let i = 0; i < 17; i++) for (const k of [-1, 1]) logs.push([G.cyl(.2, .22, .95, 9), i % 2 ? '#a8693a' : '#8e5530', [-8 + i, .2, k * (HZ + .55)], [0, 0, Math.PI / 2]]); d.solid(logs);
    const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .25, metalness: .35, emissive: '#ffb300', emissiveIntensity: .25 }), nut = d.add(new THREE.Mesh(bake([[G.sph(.5, 22, 16), '#ffc928', [0, 0, 0], [0, 0, 0], [1, 1.08, 1]], ...[[-.16, .16], [.16, .16], [0, -.08]].map(([x, y]) => [G.sph(.09, 8, 6), '#7a4a00', [x, y, .46]]), [G.cone(.1, .32, 5), '#fff0a8', [0, .62, 0]]]), gold)), halo = new THREE.Mesh(new THREE.RingGeometry(.95, 1.25, 40), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .85, depthWrite: false })); halo.rotation.x = -Math.PI / 2; st.scene.add(halo); const pos = new THREE.Vector3(sim.nut.x, 5, sim.nut.z); let double = false;
    return {
      camera: { look: [0, .5, -.9], tilt: .9, halfW: 9.2, halfH: 6.7 },
      event(e) { if (e.t === 'take' && e.id === sim.holder) { st.float(e.id, 'À moi !', false); if (e.id === st.me) st.beat(3); } if (e.t === 'bump') { const v = st.pilots[e.to].root.position; st.burst({ x: v.x, y: 1.3, z: v.z }, 10, ['#ffd23f', '#ffffff']); if (sim.holder === e.id && sim.since === sim.t) { st.float(e.id, 'Volé !', e.to === st.me); if (e.id === st.me) st.beat(3); } if (e.to === st.me) { st.shake(.3); st.beat(0, true); } } },
      update(dt, T) {
        const h = sim.holder && sim.p[sim.holder], to = h ? [h.x, 3.55 + Math.sin(T * 8) * .08, h.z] : [sim.nut.x, sim.t < .6 ? 5 - sim.t / .6 * 4 : 1 + Math.sin(T * 4) * .12, sim.nut.z]; pos.lerp(new THREE.Vector3(...to), Math.min(1, dt * 14)); nut.position.copy(pos); nut.rotation.y = Math.sin(T * 2) * .6; nut.scale.setScalar(h ? .95 : 1.2); halo.position.set(h ? h.x : sim.nut.x, .05, h ? h.z : sim.nut.z); halo.scale.setScalar(1 + Math.sin(T * (sim.twice ? 14 : 6)) * .08); halo.material.color.set(sim.twice ? '#ff4f2e' : '#ffd23f'); gold.emissiveIntensity = sim.twice ? .45 + Math.sin(T * 12) * .25 : .25; if (sim.twice && !double) { double = true; if (h) st.float(h.id, 'Points doubles !', false); }
        sim.ids.forEach((id, i) => { const p = sim.p[id], me = id === sim.holder; st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(me ? U.HANDS.up : p.dash > 0 ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(sim.twice && sim.t < TIME - LAST + 3 ? 'Points doubles !' : !h && sim.t < 4 ? 'Attrape le coco d\'or !' : sim.holder === st.me && sim.held[st.me] < 3 ? 'Tu l\'as : sauve-toi !' : h && sim.t < 8 && sim.holder !== st.me ? 'Fonce sur lui pour le voler !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'take' ? (U.when(sim, e, x) && e.at > .55 && (!sim.first || Math.abs(e.at - sim.first.at) < 2 * x) && U.near(sim.p[id], sim.nut, REACH + 1.5 * x) ? { t: 'take', id, at: e.at } : null) : U.Walk.legal(sim, id, e, x); }
  return { id: 'cocodor', legal, name: 'Le Coco d\'Or', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Attrape le coco d\'or et garde-le !', 'Fonce sur celui qui l\'a pour le voler.', 'Les 10 dernières secondes comptent double.'], Sim, view, BOTS };
});
