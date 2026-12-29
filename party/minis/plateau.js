/* Le Grand Plateau, 2 contre 2 : à deux, porter un plateau de fruits du tas jusqu'à son panier. Trop loin l'un de l'autre, tout tombe ; bousculé, on perd un fruit.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun court chez soi ; le serveur compte ce qui est sur les plateaux et dans les paniers (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).plateau = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, HX = 8.4, HZ = 4.9, FULL = 6, LONG = 3.3, WARN = 2.7, NEAR = 1.9, PILES = [[0, -3.5], [0, 3.5]], BASES = [[-7, 0], [7, 0]], CFG = { time: TIME, speed: 5, cool: 2.4, spot: (i) => [i < 2 ? -4.6 : 4.6, i % 2 ? 1 : -1], bound: U.rect(HX, HZ) };
  const BOTS = { tranquille: { full: 3, slip: .5, dash: .25, slow: .8 }, sport: { full: 5, slip: .25, dash: .5, slow: .92 }, zinzin: { full: 6, slip: .1, dash: 1.1, slow: 1 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.load = [0, 0]; this.pts = [0, 0]; this.broke = [0, 0]; this.fill = [0, 0]; this.safe = [0, 0]; }
    side(id) { return this.teams[0].includes(id) ? 0 : 1; }
    pair(k) { return this.teams[k].map((id) => this.p[id]); }
    gap(k) { const [a, b] = this.pair(k); return Math.hypot(a.x - b.x, a.z - b.z); }
    mid(k) { const [a, b] = this.pair(k); return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      const order = (this.odd = !this.odd) ? this.mine : this.mine.slice().reverse(); for (const id of order) this.move(this.p[id], this.bots[id] ? this.brain(this.p[id], dt) : inputs[id] || {}, dt, ev, CFG.speed - this.load[this.side(id)] * .13);
      if (this.net !== 'ami') for (const k of [0, 1]) {
        this.broke[k] = Math.max(0, this.broke[k] - dt); this.safe[k] = Math.max(0, this.safe[k] - dt); const d = this.gap(k), m = this.mid(k); if (d > LONG && this.load[k]) { this.load[k] = 0; this.broke[k] = 1.2; }
        if (d < WARN + .2 && !this.broke[k] && this.load[k] < FULL && PILES.some(([x, z]) => Math.hypot(m.x - x, m.z - z) < NEAR)) { this.fill[k] += dt; if (this.fill[k] > .42) { this.fill[k] = 0; this.load[k]++; } }
        if (this.load[k] && Math.hypot(m.x - BASES[k][0], m.z - BASES[k][1]) < NEAR) { this.pts[k] += this.load[k]; this.load[k] = 0; }
      }
      return ev;
    }
    shove(e) { if (!this.mine.includes(e.to)) return; const p = this.p[e.to]; if (p.safe > 0) return; const own = this.side(e.id) === this.side(e.to); p.kx = e.x * (own ? 2 : 6); p.kz = e.z * (own ? 2 : 6); if (!own) p.stun = .25; p.safe = 1.4; }
    apply(e) { super.apply(e); if (e.t === 'bump' && this.net !== 'ami' && this.side(e.id) !== this.side(e.to)) { const k = this.side(e.to); if (this.load[k] && this.safe[k] <= 0) { this.load[k]--; this.safe[k] = 1; } } }
    world() { return { l: this.load.slice(), p: this.pts.slice() }; }
    setWorld(w) { this.load = w.l.slice(); this.pts = w.p.slice(); }
    score(id) { return this.pts[this.side(id)]; }
    result() { const [a, b] = this.pts; return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], k = this.side(p.id), mate = this.p[this.teams[k].find((id) => id !== p.id)], n = this.load[k], d = this.gap(k), man = !this.bots[mate.id], m = this.mid(k); p.think -= dt; const trip = U.random(Math.imul(this.seed * 97 + this.pts[k] * 131 + k * 17 + 3, 2654435761)), a1 = trip(), a2 = trip(), a3 = trip(), full = Math.min(FULL, L.full + (a1 < .35 ? -1 : a1 > .75 ? 1 : 0)); // le même tirage pour les deux équipiers, à chaque voyage
      if (n >= full || (n && TIME - this.t < 6)) p.home = true; else if (!n) p.home = false;
      const near = PILES.map(([x, z]) => Math.hypot(m.x - x, m.z - z)), g = p.home ? BASES[k] : PILES[man ? (near[0] < near[1] ? 0 : 1) : a2 < .5 ? 0 : 1], s = p.k % 2 ? 1 : -1;
      let x = g[0], z = g[1]; const ax = g[0] - m.x, az = g[1] - m.z, l = Math.hypot(ax, az); if (l > .8) { x += -az / l * s; z += ax / l * s; } else z += s * .9; x = U.clamp(x, -HX + .6, HX - .6); z = U.clamp(z, -HZ + .6, HZ - .6);
      if (p.think <= 0) { p.think = .5 + p.r() * .8; p.drift = p.r() < L.slip ? (p.r() - .5) * 2.4 : 0; } const o = this.toward(p, x, z + (p.drift || 0), .25); if (o.x !== undefined) { const q = L.slow * (.66 + a3 * .34); o.x *= q; o.z *= q; }
      if (d > 2.4) { const q = this.toward(p, mate.x, mate.z, .1), c = Math.min(1, (d - 2.4) * 1.6); o.x = (o.x || 0) * (1 - c) + q.x * c; o.z = (o.z || 0) * (1 - c) + q.z * c; } // rester près de l'autre
      if (p.cool <= 0 && !n) for (const id of this.teams[1 - k]) { const q = this.p[id]; if (this.load[1 - k] && U.near(p, q, 2.2) && p.r() < dt * L.dash) { const e = Math.hypot(q.x - p.x, q.z - p.z) || 1; o.x = (q.x - p.x) / e; o.z = (q.z - p.z) / e; o.press = true; } } return o;
    }
  }

  /* ---------- Image : un marché de fruits ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffe3a8', ground: '#7cc46a', props: [['mango', -10.6, -7.6, .95, -.5], ['mango', 10.8, -7.8, 1, -.5], ['parasol', -5.4, -7.6, 1, -.4], ['parasol', 5.4, -7.6, 1, -.4], ['fern', 0, -8, .8, -.4], ['fern', -10.6, 3, .8, -.4], ['fern', 10.6, 3, .8, -.4]] });
    d.flat(HX * 2 + .8, HZ * 2 + .8, { map: canvasTex(1024, 620, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 13; x++) { c.fillStyle = (x + y) % 2 ? '#f6d3a0' : '#efc48a'; c.fillRect(x * w / 13, y * h / 8, w / 13 + 1, h / 8 + 1); } for (const [k, x] of [[0, 0], [1, w]]) { c.fillStyle = st.TEAM[k].color; c.globalAlpha = .45; c.beginPath(); c.arc(x + (k ? -90 : 90), h / 2, 118, 0, 7); c.fill(); c.globalAlpha = 1; } c.strokeStyle = '#c4763a'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); }) }, 0, .02, 0);
    const ball = (x, y, z, i) => [G.sph(.3, 12, 9), ['#ff9d1f', '#ff5a4a', '#ffd23f', '#8ed14b'][i % 4], [x, y, z]], heap = PILES.flatMap(([x, z]) => [...Array(14)].map((_, i) => ball(x + Math.cos(i * 2.4) * (i < 9 ? .75 : .3), i < 9 ? .28 : .7, z + Math.sin(i * 2.4) * (i < 9 ? .75 : .3), i))); d.solid(heap);
    BASES.forEach(([x, z], k) => d.solid([[G.cyl(1.05, .8, .8, 24), '#c98a4b', [x, .4, z]], [G.tor(1.05, .1, 28), st.TEAM[k].color, [x, .82, z], [Math.PI / 2, 0, 0]], [G.cyl(.92, .92, .06, 24), '#7a4a21', [x, .74, z]]]));
    const kept = [0, 1].map((k) => [...Array(12)].map((_, i) => { const m = d.add(new THREE.Mesh(bake([ball(0, 0, 0, i + k)]), d.mat), BASES[k][0] + Math.cos(i * 2.4) * (i < 8 ? .6 : .25), i < 8 ? .9 : 1.25, BASES[k][1] + Math.sin(i * 2.4) * (i < 8 ? .6 : .25)); m.visible = false; return m; }));
    const trays = [0, 1].map((k) => { const g = new THREE.Group(), b = new THREE.Mesh(bake([[G.round(1, .1, .95, .04), '#fff4dc', [0, 0, 0]]]), new THREE.MeshLambertMaterial({ vertexColors: true })), f = [...Array(FULL)].map((_, i) => { const m = new THREE.Mesh(bake([ball(0, 0, 0, i)]), d.mat); m.position.set((i % 3 - 1) * .5, .3, i < 3 ? -.24 : .24); m.castShadow = true; g.add(m); return m; }); b.castShadow = true; g.add(b); st.scene.add(g); return { g, b, f, was: 0, pts: 0 }; });
    return {
      camera: { look: [0, .5, -.6], tilt: .95, halfW: 9, halfH: 6 },
      event(e) { if (e.t === 'bump' && sim.side(e.id) !== sim.side(e.to)) { const v = st.pilots[e.to].root.position; st.burst({ x: v.x, y: 1.3, z: v.z }, 8, ['#ffffff', '#ffd23f']); if (e.to === st.me) st.shake(.25); else if (e.id === st.me) st.beat(3); } },
      update(dt, T) {
        trays.forEach((q, k) => { const [a, b] = sim.pair(k), l = sim.gap(k), m = sim.mid(k), n = sim.load[k], mine = sim.teams[k].includes(st.me), hot = l > WARN; q.g.visible = l < LONG + .1; q.g.position.set(m.x, 1.18 + (n && hot ? Math.sin(T * 34) * .05 : 0), m.z); q.g.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, n && hot ? Math.sin(T * 26) * .12 : 0); q.b.scale.set(Math.max(.8, l - .75), 1, 1); q.b.material.emissive.set(hot && Math.sin(T * 18) > 0 ? '#c81e1e' : '#000000'); q.f.forEach((f, i) => { f.visible = i < n; });
          if (n < q.was) { const w = sim.pts[k] > q.pts; if (w) { st.float(mine ? st.me : sim.teams[k][0], `+${sim.pts[k] - q.pts}`, false); st.burst({ x: BASES[k][0], y: 1.2, z: BASES[k][1] }, 18, ['#ffd23f', '#ffffff']); } else { st.burst({ x: m.x, y: 1.1, z: m.z }, 6 + (q.was - n) * 3, ['#ff9d1f', '#ff5a4a', '#8ed14b']); st.float(mine ? st.me : sim.teams[k][0], n ? 'Oups !' : 'Tout est tombé !', true); if (mine) st.shake(.25); } } else if (n > q.was && mine) st.beat(2); q.was = n; q.pts = sim.pts[k]; kept[k].forEach((f, i) => { f.visible = i < Math.ceil(sim.pts[k] / 2); }); });
        sim.ids.forEach((id, i) => { const p = sim.p[id], k = sim.side(id), o = sim.pair(k).find((q) => q.id !== id), hold = sim.gap(k) < LONG; st.place(id, p.x, 0, p.z, hold && sim.load[k] ? Math.atan2(o.x - p.x, o.z - p.z) : p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(hold ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 13 + i)))); });
        const k = st.me && sim.ids.includes(st.me) ? sim.side(st.me) : -1; st.hint(k < 0 ? '' : sim.gap(k) > WARN && (sim.load[k] || sim.t < 10) ? 'Reste près de ton équipier !' : sim.t < 5 ? 'Allez ensemble au tas de fruits !' : sim.load[k] >= FULL ? 'Plein ! Vite, au panier !' : sim.t < 14 && sim.load[k] >= 3 ? 'Rapportez-les à votre panier !' : sim.t > TIME - 8 && sim.t < TIME - 5 && sim.load[k] ? 'Vite, au panier !' : '');
      },
    };
  }
  return { id: 'plateau', legal: U.Walk.legal, name: 'Le Grand Plateau', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, chip: () => '', points: (sim, k) => sim.pts[k], unit: (n) => `${n} fruit${n > 1 ? 's' : ''}`, rules: ['À deux, allez au tas : le plateau se remplit.', 'Trop loin l\'un de l\'autre ? Tout tombe !', 'Rapportez les fruits à votre panier.'], Sim, view, BOTS };
});
