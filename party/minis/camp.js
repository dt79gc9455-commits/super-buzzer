/* Pas Chez Nous !, 2 contre 2 : des noix de coco traînent dans les deux camps. On les ramasse et on les jette chez l'autre. À la fin, le camp qui en a le moins gagne. 40 s.
   Règles en haut (testées dans Node), image en bas. En ligne : une noix revient au premier qui la ramasse ; le serveur envoie la place de toutes (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).camp = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 40, HX = 7.8, HZ = 4.4, NUTS = 11, FLY = .85, REACH = 1, FAR = 7.6, HURT = 1.05, SLOW = .8, CFG = { time: TIME, speed: 5.6, cool: .45, spot: (i) => [i < 2 ? -4 : 4, i % 2 ? 2 : -2], bound: (p) => { const s = p.k < 2 ? -1 : 1; p.x = s * U.clamp(p.x * s, .7, HX - .4); p.z = U.clamp(p.z, -HZ + .4, HZ - .4); } };
  const BOTS = { tranquille: { react: .7, wait: .8, aim: 0 }, sport: { react: .4, wait: .4, aim: .3 }, zinzin: { react: .2, wait: .12, aim: .8 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; const r = U.random((o.seed || 1) * 5 + 3); this.nuts = [{ x: 0, z: 0 }]; for (let i = 0; i < (NUTS - 1) / 2; i++) { const x = 1.6 + r() * 5.4, z = (r() - .5) * 7; this.nuts.push({ x: -x, z }, { x, z: -z }); } this.nuts.forEach((q, i) => Object.assign(q, { i, h: null, at: -9, fx: q.x, fz: q.z, fly: false, by: null, hit: {} })); this.hold = {}; }
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    home(q) { const x = q.h ? this.p[q.h].x : q.x; return x < 0 ? 0 : x > 0 ? 1 : -1; }
    count(k) { return this.nuts.filter((q) => this.home(q) === k).length; }
    lies(q) { return !q.h && (!q.fly || this.t >= q.at + FLY); }
    has(id) { return this.nuts.find((q) => q.h === id); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); this.odd = !this.odd;
      for (const id of this.odd ? this.mine : this.mine.slice().reverse()) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, own = this.has(id); this.move(p, { x: inp.x, z: inp.z }, dt, ev, CFG.speed * (own ? SLOW : 1)); if (own) p.held = (p.held || 0) + dt; else p.held = 0;
        for (const q of this.nuts) if (q.fly && q.by && this.side(q.by) !== this.side(id) && !q.hit[id] && this.t >= q.at + FLY && this.t < q.at + FLY + .2) { q.hit[id] = 1; if (p.safe <= 0 && U.near(p, q, HURT)) { p.stun = .8; p.safe = 1.8; ev.push({ t: 'aie', id }); } }
        if (p.stun > 0) continue;
        if (own) { if (inp.press && p.held > .15) { const s = this.side(id) ? -1 : 1, z = Math.abs(inp.z || 0) > .3 ? inp.z * 2.6 : 0, e = { t: 'jet', id, i: own.i, fx: U.r3(p.x), fz: U.r3(p.z), x: U.r3(s * U.clamp(s * p.x + FAR, 1.3, HX - .7)), z: U.r3(U.clamp(p.z + z, -HZ + .6, HZ - .6)), at: U.r3(this.t) }; this.apply(e); ev.push(e); } }
        else { let best = null, l = REACH; for (const q of this.nuts) if (this.lies(q) && U.near(p, q, l)) { l = Math.hypot(p.x - q.x, p.z - q.z); best = q; } if (best) { const e = { t: 'prend', id, i: best.i, at: U.r3(this.t) }; this.apply(e); ev.push(e); } }
      }
      return ev;
    }
    apply(e) {
      const q = this.nuts[e.i]; if (e.t === 'prend') { if (q.h ? q.h !== e.id && e.at < q.at : e.at >= q.at) { q.h = e.id; q.at = e.at; q.fly = false; } }
      else if (e.t === 'jet') { if (q.h && q.h !== e.id) return; Object.assign(q, { h: null, at: e.at, fly: true, by: e.id, fx: e.fx, fz: e.fz, x: e.x, z: e.z, hit: {} }); } else if (e.t === 'aie') { if (!this.mine.includes(e.id)) this.p[e.id].stun = .8; } else super.apply(e);
    }
    shove(e) { if (this.side(e.id) !== this.side(e.to)) super.shove(e); }
    world() { return { n: this.nuts.map((q) => [q.h ? this.ids.indexOf(q.h) : -1, Math.round(q.x * 100), Math.round(q.z * 100)]) }; }
    setWorld(w, s) { w.n.forEach(([h, x, z], i) => { const q = this.nuts[i], id = h < 0 ? null : this.ids[h]; if (s !== null && this.t - q.at < 1.1) return; if (q.h !== id || Math.hypot(q.x - x / 100, q.z - z / 100) > .3) Object.assign(q, { h: id, x: x / 100, z: z / 100, fly: false }); }); }
    score(id) { return this.count(this.side(id)); }
    result() { const a = this.count(0), b = this.count(1); return { winner: a < b ? 0 : b < a ? 1 : null }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], me = this.side(p.id), own = this.has(p.id), o = {}; p.think -= dt; if (own) { if (!p.busy) { p.busy = true; p.plan = this.t + L.wait * (.5 + p.r()); p.dirz = 0; if (p.r() < L.aim) { const f = this.ids.filter((id) => this.side(id) !== me).map((id) => this.p[id])[Math.floor(p.r() * 2)]; p.dirz = U.clamp((f.z - p.z) / 2.6, -1, 1); } } o.x = me ? -1 : 1; o.z = p.dirz; if (this.t >= p.plan) { o.press = true; } return o; } p.busy = false;
      if (p.think <= 0 || !p.goal || this.home(this.nuts[p.goal]) !== me || this.nuts[p.goal].h) { p.think = L.react * (.7 + p.r() * .6); let best = 99; p.goal = null; const mate = this.p[this.teams[me].find((id) => id !== p.id)]; for (const q of this.nuts) { if (q.h || (this.home(q) !== me && this.home(q) >= 0)) continue; const l = Math.hypot(q.x - p.x, q.z - p.z) + p.r() + (Math.hypot(q.x - mate.x, q.z - mate.z) < 1.8 ? 2 : 0); if (l < best) { best = l; p.goal = q.i; } } }
      const q = p.goal === null ? null : this.nuts[p.goal]; return q ? this.toward(p, q.x, q.z, .1) : this.toward(p, (me ? 1 : -1) * 3.5, p.k % 2 ? 1.6 : -1.6, .4);
    }
  }

  /* ---------- Image : deux jardins et une haie. Mon camp est toujours à gauche. ---------- */
  function view(sim, st) {
    const flip = st.role === 1, s = flip ? -1 : 1, C = st.TEAM.map((t) => t.color), d = U.decor(st, { sky: '#b5ecff', ground: '#63b04a', props: [['cabin', -8.8 * s, -8 * s, .8, -.4], ['cabin', 8.8 * s, -8 * s, .8, -.4], ['palm', -3.6 * s, -7.6 * s, 1, -.4], ['palm', 3.8 * s, -7.8 * s, 1.1, -.4]] });
    d.flat(HX * 2, HZ * 2, { map: canvasTex(1024, 580, (c, w, h) => { C.forEach((k, i) => { for (let a = 0; a < 6; a++) for (let b = 0; b < 7; b++) { c.fillStyle = (a + b) % 2 ? '#a9df72' : '#9bd563'; c.fillRect(i * w / 2 + a * w / 12, b * h / 7, w / 12 + 1, h / 7 + 1); } c.globalAlpha = .2; c.fillStyle = k; c.fillRect(i * w / 2, 0, w / 2, h); c.globalAlpha = 1; c.strokeStyle = k; c.lineWidth = 16; c.strokeRect(i * w / 2 + 10, 10, w / 2 - 20, h - 20); }); }) }, 0, .02, 0);
    const hedge = []; for (let i = 0; i < 11; i++) hedge.push([G.sph(.5, 12, 9), i % 2 ? '#2f8f3e' : '#3aa54a', [0, .32, -HZ + .3 + i * .82], [0, 0, 0], [.62, 1, 1.05]], ...(i % 2 ? [[G.sph(.1, 7, 5), '#ff7fc0', [.2, .75, -HZ + .3 + i * .82]]] : [])); d.solid(hedge);
    const nutG = bake([[G.sph(.44, 16, 12), '#7a4a21'], [G.sph(.45, 16, 6), '#946032', [0, .02, 0], [0, 0, 0], [1, .5, 1]], ...[[.12, .24], [-.12, .24], [0, .06]].map(([x, y]) => [G.sph(.085, 7, 6), '#2f1a0a', [x, y, .37]])]), nuts = sim.nuts.map(() => d.add(new THREE.Mesh(nutG, d.mat))), spot = sim.nuts.map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1.02, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: .8, depthWrite: false })); m.visible = false; st.scene.add(m); return m; });
    return {
      flip, camera: { look: [0, .5, 0], tilt: .88, halfW: 8.6, halfH: 4.9 },
      event(e) { if (e.t === 'jet' && e.id === st.me) st.beat(3); if (e.t === 'prend' && e.id === st.me) st.beat(1); if (e.t === 'aie') { st.float(e.id, 'Aïe !', true); const v = st.pilots[e.id].root.position; st.burst({ x: v.x, y: 2, z: v.z }, 10, ['#7a4a21', '#fff']); if (e.id === st.me) { st.shake(.35); st.beat(0, true); } } },
      update(dt, T) {
        sim.nuts.forEach((q, i) => { const m = nuts[i], k = q.fly ? U.clamp((sim.t - q.at) / FLY, 0, 1) : 1; if (q.h) { const p = sim.p[q.h]; m.position.set(p.x + Math.sin(p.dir) * .3, 2.75, p.z + Math.cos(p.dir) * .3); } else m.position.set(q.fx * (q.fly ? 1 - k : 0) + q.x * (q.fly ? k : 1), .42 + (q.fly ? Math.sin(k * Math.PI) * 3.2 + (1 - k) * 2 : 0), q.fz * (q.fly ? 1 - k : 0) + q.z * (q.fly ? k : 1)); m.rotation.x = q.fly && k < 1 ? T * 11 : 0; m.rotation.y = i; spot[i].visible = q.fly && k < 1; if (spot[i].visible) { spot[i].position.set(q.x, .05, q.z); spot[i].scale.setScalar(.6 + k * .4); } });
        sim.ids.forEach((id, i) => { const p = sim.p[id], own = sim.has(id); st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(own ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        const own = sim.has(st.me), a = sim.count(st.role), b = sim.count(1 - st.role); st.hint(sim.t < 3.5 ? 'Ramasse les noix de ton camp, à gauche !' : own && sim.t < 12 ? 'Lance-la chez eux !' : TIME - sim.t < 8 ? (a < b ? 'Vous en avez moins : tenez bon !' : 'Vite, vous en avez trop !') : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    if (e.t === 'aie') return { t: 'aie', id }; const q = Number.isInteger(e.i) && sim.nuts[e.i]; if (e.t !== 'prend' && e.t !== 'jet') return U.Walk.legal(sim, id, e, x); if (!q || !U.when(sim, e, x)) return null;
    if (e.t === 'prend') return U.near(sim.p[id], q.h ? sim.p[q.h] : q, REACH + 1.6 * x) || q.h || q.fly ? { t: 'prend', id, i: e.i, at: e.at } : null; /* prise en même temps par un autre : la plus tôt gagne */
    const s = sim.side(id) ? -1 : 1; return [e.x, e.z, e.fx, e.fz].every(Number.isFinite) && e.x * s >= 1.2 && e.x * s <= HX && Math.abs(e.z) <= HZ && U.near(sim.p[id], { x: e.fx, z: e.fz }, 1.5 + 2 * x) ? { t: 'jet', id, i: e.i, x: e.x, z: e.z, fx: e.fx, fz: e.fz, at: e.at } : null;
  }
  return { id: 'camp', legal, name: 'Pas Chez Nous !', button: 'Lancer', stick: true, chip: () => '', points: (sim, k) => sim.count(k), unit: (n) => `${n} noix chez soi`, rules: ['Ramasse les noix de coco de ton camp.', 'Jette-les chez les autres !', 'À la fin, il faut en avoir le moins.'], Sim, view, BOTS };
});
