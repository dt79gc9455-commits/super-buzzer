/* Bataille de Purée : on se lance des boules de purée dans la cour de la cantine. Un point par joueur touché, pendant 45 s.
   Règles en haut (testées dans Node), image en bas. En ligne : le lanceur annonce sa boule, celui qui la reçoit dit qu'il est touché (« splat »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).puree = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const X = 7.4, Z = 5, V = 11, RANGE = 11, POTS = [[0, 0, 1], [-3.9, -2.2, .8], [3.9, 2.2, .8], [-3.9, 2.2, .8], [3.9, -2.2, .8]], box = U.rect(X, Z);
  const CFG = { time: 45, speed: 5, cool: .75, spot: (i) => [[-6, -3.6], [6, 3.6], [6, -3.6], [-6, 3.6]][i], bound(p) { for (const [x, z, r] of POTS) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01; if (d < r + .4) { p.x = x + dx / d * (r + .4); p.z = z + dz / d * (r + .4); } } box(p); } };
  const BOTS = { tranquille: { react: .7, off: .34, wait: 1.1, dodge: 0 }, sport: { react: .4, off: .19, wait: .5, dodge: .45 }, zinzin: { react: .28, off: .14, wait: .36, dodge: .75 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.balls = []; this.hits = {}; this.points = {}; this.n = {}; for (const id of this.ids) this.points[id] = this.n[id] = 0; }
    // La boule file tout droit jusqu'à une marmite, un mur ou sa portée : même trajet sur tous les téléphones.
    add(e) { let l = 0; const ux = Math.sin(e.a), uz = Math.cos(e.a); while (l < RANGE) { const x = e.x + ux * l, z = e.z + uz * l; if (Math.abs(x) > X + .3 || Math.abs(z) > Z + .3 || POTS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .1)) break; l += .1; } this.balls.push({ ...e, k: e.id + ':' + e.n, ux, uz, end: e.at + l / V, seen: 0, len: l }); }
    far(b) { return U.clamp((this.t - b.at) * V, 0, b.len); }
    get live() { return this.balls.filter((b) => this.t <= b.end && this.hits[b.k] === undefined); }
    aim(p, wide) { let best = null, v = 99; for (const id of this.ids) if (id !== p.id) { const q = this.p[id], d = Math.hypot(q.x - p.x, q.z - p.z), k = d / V * .8, a = Math.atan2(q.x + q.vx * k - p.x, q.z + q.vz * k - p.z), off = Math.abs(Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir))); if (off < wide && d < RANGE && off * 4 + d < v) { v = off * 4 + d; best = a; } } return best; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; this.move(p, { x: inp.x, z: inp.z }, dt, ev);
        if (inp.press && p.cool <= 0 && p.stun <= 0) { p.cool = CFG.cool; const a = inp.a !== undefined ? inp.a : this.aim(p, .5), e = { t: 'throw', id, n: this.n[id], x: p.x, z: p.z, a: a === null ? p.dir : a, at: this.t }; p.dir = e.a; this.apply(e); ev.push(e); } // un petit coup de pouce pour viser
      }
      for (const b of this.balls) if (this.hits[b.k] === undefined && b.seen < b.len) {
        const to = this.far(b); for (const id of this.mine) { const p = this.p[id]; if (id === b.id || p.safe > 0) continue; const l = U.clamp((p.x - b.x) * b.ux + (p.z - b.z) * b.uz, b.seen, to); if (Math.hypot(b.x + b.ux * l - p.x, b.z + b.uz * l - p.z) < .72) { const e = { t: 'splat', id, by: b.id, n: b.n, at: this.t }; this.apply(e); ev.push(e); break; } } b.seen = to;
      }
      return ev;
    }
    apply(e) {
      if (e.t === 'throw') { if (e.n < this.n[e.id]) return; this.n[e.id] = e.n + 1; this.add(e); }
      else if (e.t === 'splat') { const k = e.by + ':' + e.n; if (this.hits[k] !== undefined) return; this.hits[k] = e.id; this.points[e.by]++; if (this.mine.includes(e.id)) { const p = this.p[e.id]; p.stun = .5; p.safe = 1.5; } } else super.apply(e);
    }
    score(id) { return this.points[id]; }
    result() { return { scores: { ...this.points } }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]]; p.think -= dt; p.hold = (p.hold || 0) - dt;
      if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6); let q = null, v = 99; for (const id of this.ids) if (id !== p.id) { const o = this.p[id], d = Math.hypot(o.x - p.x, o.z - p.z) + (o.safe > 0 || o.stun > 0 ? 4 : 0) + p.r(); if (d < v) { v = d; q = o; } }
        const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01, s = p.r() < .5 ? 1 : -1, k = d > 5.5 ? 1 : d < 3 ? -1 : 0; p.goal = [U.clamp(p.x + dx / d * k * 2.4 - dz / d * s * 1.8, -X + 1, X - 1), U.clamp(p.z + dz / d * k * 2.4 + dx / d * s * 1.8, -Z + 1, Z - 1)]; p.prey = q;
        for (const b of this.live) if (b.id !== p.id && p.r() < L.dodge) { const rx = p.x - b.x, rz = p.z - b.z, on = rx * b.ux + rz * b.uz - this.far(b), off = rx * -b.uz + rz * b.ux; if (on > 0 && on < 5 && Math.abs(off) < 1) { const w = off < 0 ? -1 : 1; p.goal = [p.x - b.uz * w * 2, p.z + b.ux * w * 2]; } } // un pas de côté
      }
      const o = this.toward(p, ...p.goal, .3), q = p.prey; if (p.cool <= 0 && p.hold <= 0 && this.t > .6) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01, clear = !POTS.some(([x, z, r]) => { const l = U.clamp(((x - p.x) * dx + (z - p.z) * dz) / d, 0, d); return Math.hypot(p.x + dx / d * l - x, p.z + dz / d * l - z) < r + .15; }); if (clear && d < 9) { p.hold = CFG.cool + L.wait * (.5 + p.r()); const k = d / V * .8; o.press = true; o.a = Math.atan2(dx + q.vx * k, dz + q.vz * k) + (p.r() + p.r() - 1) * L.off * 1.6; } } return o;
    }
  }

  /* ---------- Image : la cour de la cantine ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#bfe8ff', ground: '#8ecf6a', props: [['cabin', -12, -7.6, .9, -.8], ['cabin', 12, -7.8, .9, -.8], ['parasol', -5, -8.6, 1, -.8], ['parasol', 5, -8.6, 1, -.8], ['stall', 0, -9.4, .9, -.8]] });
    d.solid([[G.box(X * 2 + 1, .8, Z * 2 + 1), '#c46a43', [0, -.41, 0]]]); d.flat(X * 2 + .6, Z * 2 + .6, { map: canvasTex(1024, 700, (c, w, h) => { const n = w / 14; for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) { c.fillStyle = (i + j) % 2 ? '#fff2dc' : '#ffd9c2'; c.fillRect(i * n, j * n, n + 1, n + 1); } c.strokeStyle = '#e2573b'; c.lineWidth = 16; c.strokeRect(8, 8, w - 16, h - 16); }) }, 0, .02, 0);
    for (const [x, z, r] of POTS) d.solid([[G.cyl(r, r * .86, 1.1, 28), '#5d7fb8', [0, .55, 0]], [G.cyl(r + .08, r + .08, .16, 28), '#dfe8f5', [0, 1.1, 0]], [G.sph(r * .9, 20, 10), '#ffe08a', [0, 1.06, 0], [0, 0, 0], [1, .42, 1]], [G.cyl(.08, .08, .5, 8), '#dfe8f5', [r + .16, .8, 0]], [G.cyl(.08, .08, .5, 8), '#dfe8f5', [-r - .16, .8, 0]]], x, 0, z);
    const geo = G.ico(.34), mats = Object.fromEntries(sim.ids.map((id) => [id, new THREE.MeshLambertMaterial({ color: '#ffe48f', emissive: id === st.me ? '#ff2fb0' : '#7a5a00', emissiveIntensity: id === st.me ? .35 : .15 })])), pool = {}, mess = {}, splash = [], spot = new THREE.CircleGeometry(.62, 18); spot.rotateX(-Math.PI / 2); const smear = new THREE.MeshLambertMaterial({ color: '#ffe48f' });
    const stain = (x, z) => { const m = d.add(new THREE.Mesh(spot, smear), x, .035 + splash.length % 9 * .001, z, false); m.scale.set(.7 + (splash.length % 4) * .15, 1, .6 + (splash.length % 3) * .2); splash.push(m); if (splash.length > 26) st.scene.remove(splash.shift()); };
    return {
      camera: { look: [0, .5, .3], tilt: .86, halfW: 8.3, halfH: 5.7 },
      event(e) { if (e.t === 'throw' && e.id === st.me) st.beat(1); if (e.t === 'splat') { const p = sim.p[e.id]; mess[e.id] = 1.5; stain(p.x, p.z); st.burst({ x: p.x, y: 1.6, z: p.z }, 14, ['#ffe48f', '#fff6d0']); if (e.by === st.me) { st.float(e.by, '+1'); st.beat(3); } if (e.id === st.me) { st.float(e.id, 'Splatch !', true); st.shake(.25); st.beat(0, true); } } },
      update(dt, T) {
        const live = sim.live, seen = new Set(); for (const b of live) { seen.add(b.k); const m = pool[b.k] || (pool[b.k] = d.add(new THREE.Mesh(geo, mats[b.id]))), l = sim.far(b); m.position.set(b.x + b.ux * l, 1.05 + Math.sin(l / Math.max(1, b.len) * Math.PI) * .35, b.z + b.uz * l); m.rotation.set(T * 9, T * 7, 0); }
        for (const k in pool) if (!seen.has(k)) { if (sim.hits[k] === undefined) stain(pool[k].position.x, pool[k].position.z); st.scene.remove(pool[k]); delete pool[k]; }
        sim.ids.forEach((id, i) => { const p = sim.p[id]; mess[id] = Math.max(0, (mess[id] || 0) - dt); st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(mess[id] > .9 ? U.HANDS.up : p.cool > .5 ? [[-.45, .9, .3], [.4, 1.5, .85]] : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(sim.t < 4 ? 'Tourne-toi vers quelqu\'un et lance !' : sim.time - sim.t < 8 && sim.t < sim.time - .5 ? 'Dernières boules !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    if (e.t === 'throw') { const last = sim.balls.filter((b) => b.id === id).pop(); return Number.isInteger(e.n) && e.n === sim.n[id] && [e.x, e.z, e.a].every(Number.isFinite) && U.when(sim, e, x) && U.near(sim.p[id], e, 3 * x) && (!last || e.at - last.at > CFG.cool * .85) ? { t: 'throw', id, n: e.n, x: e.x, z: e.z, a: e.a, at: e.at } : null; }
    if (e.t === 'splat') return e.by !== id && sim.balls.some((b) => b.id === e.by && b.n === e.n) && U.when(sim, e, x) ? { t: 'splat', id, by: e.by, n: e.n, at: e.at } : null; return U.Walk.legal(sim, id, e, x);
  }
  return { id: 'puree', legal, name: 'Bataille de Purée', button: 'Lancer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, unit: (n) => `${n} touché${n > 1 ? 's' : ''}`, rules: ['Lance ta purée sur les autres.', '1 point par joueur touché.', 'Cache-toi derrière les marmites.'], Sim, view, BOTS };
});
