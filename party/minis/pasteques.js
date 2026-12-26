/* Gare aux Pastèques : des pastèques géantes roulent à travers la cour, de tous les côtés. Trois cœurs chacun, 42 s. On peut pousser les autres dessous.
   Règles en haut (testées dans Node), image en bas. En ligne : les tirs viennent de la graine, identiques partout ; chacun juge s'il est touché (« aie »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).pasteques = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 42, X = 7, Z = 5, HEARTS = 3, WARN = 1.15, SIDE = 2, HIT = .92, ROWS = [-4, -2, 0, 2, 4], COLS = [-6, -4, -2, 0, 2, 4, 6], CFG = { time: TIME, speed: 5, cool: 2.4, spot: (i) => [[-3, -2], [3, 2], [3, -2], [-3, 2]][i], bound: U.rect(X, Z) };
  const BOTS = { tranquille: { react: .42, see: .75, slip: .3, dash: .15 }, sport: { react: .26, see: 1.15, slip: .13, dash: .4 }, zinzin: { react: .13, see: 1.7, slip: .03, dash: .9 } };
  function plan(seed) { // { t : départ, ax : 'x' ou 'z', lane, s : sens, v }
    const r = U.random(seed * 17 + 3), l = []; let t = 1.6, n = 0, busy = {}; const shot = (at, ax, lane, s, v) => { const k = ax + lane; if (busy[k] > at) return; busy[k] = at + 1.6; l.push({ i: l.length, t: at, ax, lane, s, v }); };
    while (t < TIME - 2.6) { const h = t / TIME, v = 7 + h * 4, ax = r() < .55 ? 'x' : 'z', lanes = ax === 'x' ? ROWS : COLS, s = r() < .5 ? 1 : -1; n++; if (n % 5 === 0) { const hole = Math.floor(r() * lanes.length); lanes.forEach((q, i) => { if (Math.abs(i - hole) > (h < .5 && ax === 'z' ? 1 : 0)) shot(t, ax, q, s, v * .85); }); t += 2.1; } else { const k = h < .3 ? 1 : h < .7 ? 2 : 3, m = U.mix(lanes.slice(), r); for (let i = 0; i < k; i++) shot(t + i * .12, ax, m[i], r() < .5 ? s : -s, v); t += 1.35 - h * .6; } }
    return l;
  }
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.shots = plan(o.seed || 1); this.hurt = {}; this.falls = {}; for (const id of this.ids) this.hurt[id] = 0; }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    out(id) { return this.falls[id] !== undefined; }
    at(q, t = this.t) { const u = (-((q.ax === 'x' ? X : Z) + SIDE) + (t - q.t - WARN) * q.v) * q.s; return q.ax === 'x' ? [u, q.lane] : [q.lane, u]; }
    get live() { return this.shots.filter((q) => this.t >= q.t && this.t < q.t + WARN + 2 * ((q.ax === 'x' ? X : Z) + SIDE) / q.v); }
    danger(x, z, a, b) { let v = 0; for (const q of this.shots) { if (q.t > this.t + .02 || q.t + WARN + 2 * (X + SIDE) / q.v < this.t) continue; const off = Math.abs((q.ax === 'x' ? z : x) - q.lane); if (off > HIT + .25) continue; const u = (q.ax === 'x' ? x : z) * q.s, when = q.t + WARN + (u + (q.ax === 'x' ? X : Z) + SIDE) / q.v - this.t; if (when > a - .15 && when < b + .3) v += 1 + (HIT + .25 - off) + (b - when) * .3; } return v; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); const live = this.live;
      for (const id of this.mine) { if (this.out(id)) continue; const p = this.p[id]; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev); if (p.inv > 0) { p.inv -= dt; continue; } for (const q of live) { const [x, z] = this.at(q); if (Math.hypot(x - p.x, z - p.z) < HIT) { const e = { t: 'aie', id, i: q.i, n: this.hurt[id] + 1, at: this.t }; this.apply(e); ev.push(e); break; } } }
      return ev;
    }
    apply(e) {
      if (e.t !== 'aie') return super.apply(e); if (this.out(e.id) || e.n <= this.hurt[e.id]) return; this.hurt[e.id] = e.n; const p = this.p[e.id], q = this.shots[e.i]; if (this.mine.includes(e.id)) { p.stun = .55; p.safe = 1; p.inv = 1.8; if (q.ax === 'x') p.kx = q.s * 9; else p.kz = q.s * 9; }
      if (e.n >= HEARTS) { this.falls[e.id] = e.at; if (this.ids.filter((id) => !this.out(id)).length < Math.min(2, this.ids.length)) this.done = Math.min(TIME, Math.max(...Object.values(this.falls)) + 1.6); }
    }
    score(id) { return this.out(id) ? HEARTS + Math.floor(this.falls[id]) / 1000 : this.hurt[id]; } // écrasé : la seconde, en décimales
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.out(id) ? Math.round(this.falls[id] * 10) / 10 : 100 - this.hurt[id] * 10])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]]; p.think -= dt; if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6); if (p.r() < L.slip) p.think += .35; else { let best = 1e9; p.goal = [p.x, p.z]; for (const [a, l] of [[0, 0], ...[1.1, 2.1, 3.4].flatMap((l) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [k * .785, l]))]) { const x = p.x + Math.cos(a) * l, z = p.z + Math.sin(a) * l; if (Math.abs(x) > X - .4 || Math.abs(z) > Z - .4) continue; const w = l / CFG.speed, v = this.danger(x, z, w, L.see + w) * 10 + (l ? this.danger((x + p.x) / 2, (z + p.z) / 2, 0, w) * 6 : 0) + l * .3 + Math.hypot(x, z) * .12 + p.r() * .2; if (v < best) { best = v; p.goal = [x, z]; } } }
      }
      const o = this.toward(p, ...(p.goal || [p.x, p.z]), .15); if (p.cool <= 0 && p.r() < dt * L.dash) for (const id of this.ids) if (id !== p.id && !this.out(id)) { const q = this.p[id], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < 2.2 && this.danger(q.x + dx / d * 1.6, q.z + dz / d * 1.6, 0, .8)) return { x: dx / d, z: dz / d, press: true }; } return o; // une petite poussée au mauvais moment
    }
  }

  /* ---------- Image : la cour de la ferme ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#c9f0ff', ground: '#79bf4d', props: [['cabin', -13, -9, .9, -.8], ['jungleTree', 12.6, -9.4, .8, -.8], ['mango', 0, -11.4, .9, -.8], ['fern', -11.6, 5.4, .9, -.8], ['fern', 11.8, 5.2, .9, -.8]] });
    d.solid([[G.box(X * 2 + .7, .8, Z * 2 + .7), '#9a6233', [0, -.41, 0]]]); d.flat(X * 2 + .3, Z * 2 + .3, { map: canvasTex(1024, 740, (c, w, h) => { c.fillStyle = '#eccb8b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) { c.fillStyle = '#e2bb74'; c.fillRect(i * w / 7, j * h / 5, w / 7, h / 5); } c.strokeStyle = '#a86a34'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); }) }, 0, .02, 0);
    const tex = canvasTex(256, 128, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#2f9e3f' : '#8fdc5a'; c.fillRect(i * 16, 0, 16, h); } }), band = canvasTex(1024, 128, (c, w, h) => { c.fillStyle = '#ff1414'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, 0, w, 9); c.fillRect(0, h - 9, w, 9); c.lineWidth = 20; c.strokeStyle = '#fff'; for (let i = 0; i < 6; i++) { const x = 70 + i * 170; c.beginPath(); c.moveTo(x, 34); c.lineTo(x + 34, 64); c.lineTo(x, 94); c.stroke(); } }), geo = new THREE.SphereGeometry(.85, 24, 16), mat = new THREE.MeshLambertMaterial({ map: tex }), pool = {}, plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2); const gone = {}, blink = {};
    const drop = (k) => { for (const m of pool[k]) st.scene.remove(m); delete pool[k]; };
    return {
      camera: { look: [0, .4, .3], tilt: .9, halfW: 8.4, halfH: 5.9 },
      event(e) { if (e.t === 'aie') { const p = sim.p[e.id], v = { x: p.x, y: 1, z: p.z }; blink[e.id] = 1.8; st.burst(v, 16, ['#ff4d5e', '#2f9e3f', '#fff']); st.float(e.id, sim.out(e.id) ? 'Écrasé !' : 'Aïe !', true); if (e.id === st.me) { st.shake(.5); st.beat(0, true); } if (sim.out(e.id)) gone[e.id] = 0; } if (e.t === 'bump' && e.to === st.me) st.shake(.2); },
      update(dt, T) {
        const seen = new Set(); for (const q of sim.live) { seen.add(String(q.i)); if (!pool[q.i]) { const m = new THREE.Mesh(geo, mat), w = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: band, transparent: true, opacity: .4, depthWrite: false })), g = new THREE.Group(); m.castShadow = true; if (q.ax === 'x') { g.rotation.y = 0; w.scale.set(X * 2, 1, 1.7); w.position.set(0, .04, q.lane); w.rotation.y = q.s > 0 ? 0 : Math.PI; } else { w.scale.set(Z * 2, 1, 1.7); w.rotation.y = q.s > 0 ? -Math.PI / 2 : Math.PI / 2; w.position.set(q.lane, .041, 0); } /* les flèches montrent d'où elle vient */ g.add(m); st.scene.add(g, w); pool[q.i] = [g, w]; }
          const [g, w] = pool[q.i], [x, z] = sim.at(q), k = sim.t - q.t, a = (k - WARN) * q.v / .85 * q.s; if (k < WARN) { const e = (q.ax === 'x' ? X : Z) + 1.1, u = -e * q.s; g.position.set(q.ax === 'x' ? u : q.lane, .85 + Math.abs(Math.sin(T * 14)) * .15, q.ax === 'x' ? q.lane : u); } else g.position.set(x, .85, z); const m = g.children[0]; m.rotation.set(q.ax === 'z' ? a : 0, 0, q.ax === 'x' ? -a : 0); w.material.opacity = k < WARN ? .5 + Math.abs(Math.sin(k * 9)) * .45 : .3; }
        for (const k in pool) if (!seen.has(k)) drop(k);
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; blink[id] = Math.max(0, (blink[id] || 0) - dt); if (sim.out(id)) { gone[id] = (gone[id] === undefined ? 9 : gone[id]) + dt; const k = Math.min(1, gone[id] * 3); st.place(id, p.x, 0, p.z, p.dir, 0, gone[id] < 2); v.root.scale.set(1 + k * .4, 1 - k * .8, 1 + k * .4); v.root.visible = gone[id] < 3; return; } v.root.visible = !(blink[id] > 0 && Math.sin(T * 34) > .3); st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); v.hands(...(p.stun > 0 ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(sim.out(st.me) ? '' : sim.t < 4.5 ? 'Quitte les bandes rouges !' : HEARTS - sim.hurt[st.me] === 1 ? 'Dernier cœur : attention !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'aie' ? (sim.shots[e.i] && Number.isInteger(e.i) && e.n === sim.hurt[id] + 1 && !sim.out(id) && U.when(sim, e, x) ? { t: 'aie', id, i: e.i, n: e.n, at: e.at } : null) : U.Walk.legal(sim, id, e, x); }
  return { id: 'pasteques', legal, name: 'Gare aux Pastèques', button: 'Pousser', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, out: (sim, id) => sim.out(id), chip: (sim, id) => (sim.out(id) ? 'Perdu' : '♥'.repeat(HEARTS - sim.hurt[id])), unit: (n) => (n >= HEARTS ? `écrasé à ${Math.round((n - HEARTS) * 1000)} s` : n ? `touché ${n} fois` : 'jamais touché'), rules: ['Une bande rouge ? Sauve-toi !', 'Tu as 3 cœurs.', 'Pousse les autres sous les pastèques !'], Sim, view, BOTS };
});
