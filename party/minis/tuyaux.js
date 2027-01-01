/* Tuyaux Tordus : neuf morceaux de tuyau. On touche un morceau pour le tourner, jusqu'à ce que l'eau arrive à la fleur. 5 jardins à arroser, les mêmes pour tous. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).tuyaux = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const GAMES = 5, N = 9, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0], CFG = { time: 55, len: GAMES, start: () => ({ d: 0, r: 0, last: 0, wait: 0 }), pose: ['r'] }, BOTS = { tranquille: { fast: .92, lost: .28 }, sport: { fast: .64, lost: .2 }, zinzin: { fast: .44, lost: .14 } };
  const ends = (k, r) => (k ? [r, (r + 1) % 4] : [r % 2, r % 2 + 2]), rot = (code, i) => Math.floor(code / 4 ** i) % 4; // 0 haut, 1 droite, 2 bas, 3 gauche. Les 9 sens tiennent dans un seul nombre.
  class Sim extends U.Race {
    constructor(o) {
      super(o, CFG); const r = U.random((o.seed || 1) * 19 + 11); this.qs = Array.from({ length: GAMES }, (_, m) => this.make(r, m)); this.ids.forEach((id, i) => { this.p[id].luck = U.random((o.seed || 1) * 31 + i * 7919 + 5); this.p[id].r = this.qs[0].r; });
    }
    make(r, m) {
      for (;;) {
        let x = 0, y = Math.floor(r() * 3), from = 3; const a = y, seen = {}, way = []; for (;;) { const k = y * 3 + x; seen[k] = 1; const l = [0, 1, 2, 3].filter((q) => q !== from && (q !== 1 || x < 2 || r() < .6) && x + DX[q] >= 0 && y + DY[q] >= 0 && y + DY[q] < 3 && !seen[(y + DY[q]) * 3 + x + DX[q]]); if (!l.length) break; const to = l[Math.floor(r() * l.length)]; way.push({ k, kind: (to - from + 4) % 4 === 2 ? 0 : 1, from, to }); x += DX[to]; y += DY[to]; from = (to + 2) % 4; if (x > 2) break; }
        if (x <= 2 || way.length < (m < 2 ? 3 : 5)) continue; const kind = Array.from({ length: N }, () => (r() < .5 ? 0 : 1)), good = {}; for (const w of way) { kind[w.k] = w.kind; good[w.k] = [0, 1, 2, 3].filter((q) => { const e = ends(w.kind, q); return e.includes(w.from) && e.includes(w.to); }); }
        let code = 0; for (let i = 0; i < N; i++) { let q = Math.floor(r() * 4); if (good[i]) while (good[i].includes(q)) q = Math.floor(r() * 4); code += q * 4 ** i; } const g = { a, b: y, kind, good, way: way.map((w) => w.k), r: code }; if (!this.wet(g, code).ok) return g;
      }
    }
    wet(q, code) { let x = 0, y = q.a, from = 3; const l = []; for (let n = 0; n < 12; n++) { const k = y * 3 + x, e = ends(q.kind[k], rot(code, k)); if (!e.includes(from) || l.includes(k)) return { l, ok: false }; l.push(k); const to = e[0] === from ? e[1] : e[0]; x += DX[to]; y += DY[to]; from = (to + 2) % 4; if (x > 2) return { l, ok: y === q.b }; if (x < 0 || y < 0 || y > 2) return { l, ok: false }; } return { l, ok: false }; } // jusqu'où va l'eau
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(CFG.time, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; if (this.fin[id] !== undefined || this.t < .3) continue; if (p.wait > 0) { p.wait -= dt; continue; } const q = this.qs[p.d]; let c = (inputs[id] || {}).pick;
        if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.go === undefined) p.go = this.t + L.fast * (.6 + p.luck() * .8); if (this.t < p.go) continue; p.go = undefined; const bad = q.way.find((k) => !q.good[k].includes(rot(p.r, k))); c = bad === undefined || p.luck() < L.lost ? Math.floor(p.luck() * N) : bad; }
        if (!Number.isInteger(c) || c < 0 || c >= N) continue; p.r += (rot(p.r, c) === 3 ? -3 : 1) * 4 ** c; ev.push({ t: 'tourne', id, c }); if (this.wet(q, p.r).ok) { const e = { t: 'eau', id, n: p.d, at: U.r3(this.t) }; this.apply(e); ev.push(e); this.cross(p, ev); }
      }
      return ev;
    }
    apply(e) { const p = this.p[e.id]; if (e.t === 'eau') { if (e.n === p.d) { p.d++; p.last = e.at; p.wait = .55; p.was = p.r; if (this.qs[p.d]) p.r = this.qs[p.d].r; } } else super.apply(e); }
  }
  /* ---------- Image : un potager et son arrosage ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#c8efff', ground: '#8ccf5a', props: [['mango', -9.6, -6, .8, -.4], ['mango', 9.8, -6.2, .8, -.4]] }), me = sim.ids.includes(st.me) ? st.me : sim.ids[0], n = sim.ids.length, C = 2.05, X = (k) => (k % 3 - 1) * C, Y = (k) => 5.75 - Math.floor(k / 3) * C, Z = -1.9; d.solid([[G.round(19, .8, 9, .3), '#b0764a', [0, -.42, 0]], [G.round(6.9, 6.9, .4, .2), '#6d4527', [0, 5.75 - C, -2.5]], ...[...Array(N)].map((_, k) => [G.round(1.9, 1.9, .2, .1), '#f2dcae', [X(k), Y(k), -2.3]])]);
    const pipe = (k, c) => bake(k ? [[G.cyl(.3, .3, .98, 14), c, [0, .49, 0]], [G.cyl(.3, .3, .98, 14), c, [.49, 0, 0], [0, 0, Math.PI / 2]], [G.sph(.34, 14, 10), c, [0, 0, 0]], [G.cyl(.4, .4, .18, 14), c, [0, .9, 0]], [G.cyl(.4, .4, .18, 14), c, [.9, 0, 0], [0, 0, Math.PI / 2]]] : [[G.cyl(.3, .3, 1.96, 14), c, [0, 0, 0]], [G.cyl(.4, .4, .18, 14), c, [0, .9, 0]], [G.cyl(.4, .4, .18, 14), c, [0, -.9, 0]]]), geo = [0, 1].map((k) => [pipe(k, '#9aa7b8'), pipe(k, '#22a7ff')]), tiles = [...Array(N)].map((_, k) => { const m = d.add(new THREE.Mesh(geo[0][0], d.mat), X(k), Y(k), Z); m.a = 0; return m; });
    const tap = d.add(new THREE.Mesh(bake([[G.cyl(.36, .36, 1.3, 14), '#22a7ff', [0, 0, 0], [0, 0, Math.PI / 2]], [G.cyl(.14, .14, .6, 10), '#e8262c', [-.2, .5, 0]], [G.round(.9, .2, .2, .08), '#e8262c', [-.2, .85, 0]]]), d.mat), -C - 1.65, 0, Z), flower = d.add(new THREE.Mesh(bake([[G.cyl(.12, .12, 1.3, 8), '#3fa04a', [0, -.6, 0]], [G.sph(.34, 14, 10), '#7a4a2a', [0, .2, .12]], ...[...Array(8)].map((_, i) => [G.sph(.3, 10, 8), '#ffc21f', [Math.cos(i * .785) * .55, .2 + Math.sin(i * .785) * .55, 0], [0, 0, i * .785], [1.1, .7, .4]])]), d.mat), C + 1.95, 0, Z); let shown = -1;
    return {
      camera: { look: [0, 4.1, -.5], tilt: .1, halfW: 8.4, halfH: 5.1 }, pick: U.touch(tiles, 0),
      event(e) { if (e.t === 'tourne' && e.id === st.me) st.beat(1); if (e.t === 'eau') { st.float(e.id, `Arrosé ! ${e.n + 1}/${GAMES}`); if (e.id === st.me) { st.beat(3); st.burst({ x: C + 1.95, y: flower.position.y + .5, z: Z + .5 }, 14, ['#ffc21f', '#22a7ff', '#fff']); } } },
      update(dt, T) {
        const p = sim.p[me], wait = p.wait > 0 || p.d >= GAMES, g = Math.max(0, Math.min(GAMES - 1, wait ? p.d - 1 : p.d)), q = sim.qs[g], code = wait && p.was !== undefined ? p.was : p.r, w = sim.wet(q, code), fresh = shown !== g; shown = g;
        tiles.forEach((m, k) => { const r = rot(code, k), to = -r * Math.PI / 2; m.geometry = geo[q.kind[k]][w.l.includes(k) ? 1 : 0]; if (fresh) m.a = to; while (to > m.a + .01) m.a += Math.PI * 2; m.a += (to - m.a) * Math.min(1, dt * 16); m.rotation.z = m.a; }); tap.position.y = Y(q.a * 3); flower.position.y = Y(q.b * 3); flower.scale.setScalar(w.ok ? 1.25 + Math.sin(T * 10) * .1 : .75); flower.rotation.z = w.ok ? Math.sin(T * 6) * .2 : .35;
        sim.ids.forEach((id, i) => { const f = sim.fin[id] !== undefined, side = i < n / 2 ? -1 : 1; st.place(id, side * (n === 2 ? 7 : i % 2 ? 6.3 : 7.8), f ? Math.abs(Math.sin(T * 9)) * .4 : 0, n === 2 ? 1 : i % 2 ? .2 : 2, 0, 0, false); st.pilots[id].hands(...(f ? U.HANDS.up : U.HANDS.run(Math.sin(T * 7 + i)))); });
        st.hint(sim.t < 6 && p.d === 0 ? 'Tourne les tuyaux !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id]; return e.t === 'tourne' ? (Number.isInteger(e.c) && e.c >= 0 && e.c < N ? { t: 'tourne', id, c: e.c } : null) : e.t === 'eau' ? (e.n === p.d && e.n < GAMES && U.when(sim, e, x) && e.at >= p.last + .6 ? { t: 'eau', id, n: e.n, at: e.at } : null) : U.Race.legal(sim, id, e, x, 4); }
  return { id: 'tuyaux', legal, far: 4 ** 9, name: 'Tuyaux Tordus', pick: true, picks: 9, verb: 'touche les tuyaux', keys: '1 à 9', stick: false, chip: (sim, id) => `${sim.p[id].d}/${GAMES}`, unit: (n) => (n > 500 ? U.metres(n) : `${n} fleur${n > 1 ? 's' : ''}`), rules: ['Touche un tuyau : il tourne.', 'Fais couler l\'eau du robinet à la fleur.', 'Arrose 5 fleurs avant les autres !'], Sim, view, BOTS };
});
