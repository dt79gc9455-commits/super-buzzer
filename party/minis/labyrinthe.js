/* Le Labyrinthe : cinq fruits cachés dans les couloirs. Le premier qui a touché les cinq gagne. Tout le monde part du milieu et a les mêmes fruits. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).labyrinthe = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const NX = 11, NZ = 7, S = 1.5, FR = 5, R = .36, W = .12, X = (i) => (i - (NX - 1) / 2) * S, Z = (j) => (j - (NZ - 1) / 2) * S, MID = [5, 3], CFG = { time: 50, speed: 4.3, cool: 9, spot: () => [0, 0], bound: () => {} }, BOTS = { tranquille: { lost: .3, pace: .8 }, sport: { lost: .13, pace: .92 }, zinzin: { lost: .03, pace: 1 } };
  class Sim extends U.Walk {
    constructor(o) {
      super(o, CFG); const r = U.random((o.seed || 1) * 37 + 5), id = (i, j) => j * NX + i; this.open = new Set(); const seen = new Set([id(...MID)]), stack = [MID], link = (a, b) => { this.open.add(a + '-' + b); this.open.add(b + '-' + a); };
      while (stack.length) { const [i, j] = stack[stack.length - 1], l = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < NX && b < NZ && !seen.has(id(a, b))); if (!l.length) { stack.pop(); continue; } const n = l[Math.floor(r() * l.length)]; seen.add(id(...n)); link(id(i, j), id(...n)); stack.push(n); }
      for (let k = 0; k < 16; k++) { const i = Math.floor(r() * (NX - 1)), j = Math.floor(r() * (NZ - 1)); if (r() < .5) link(id(i, j), id(i + 1, j)); else link(id(i, j), id(i, j + 1)); } // quelques passages de plus : jamais un seul chemin
      const far = this.from(id(...MID)); this.fruits = U.mix([[0, 0], [NX - 1, 0], [0, NZ - 1], [NX - 1, NZ - 1], [Math.floor(r() * 2) * 4 + 3, r() < .5 ? 0 : NZ - 1]], r).map(([i, j]) => id(i, j)); void far; this.got = Object.fromEntries(this.ids.map((q) => [q, []])); this.fin = {};
      this.walls = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { if (i < NX - 1 && !this.open.has(`${id(i, j)}-${id(i + 1, j)}`)) this.walls.push([X(i) + S / 2, Z(j), W, S / 2 + W]); if (j < NZ - 1 && !this.open.has(`${id(i, j)}-${id(i, j + 1)}`)) this.walls.push([X(i), Z(j) + S / 2, S / 2 + W, W]); } const hx = NX * S / 2, hz = NZ * S / 2; this.walls.push([0, -hz, hx + W, W], [0, hz, hx + W, W], [-hx, 0, W, hz + W], [hx, 0, W, hz + W]);
    }
    out() { return true; } // on se traverse : personne ne bouche un couloir
    from(a) { const d = { [a]: 0 }, q = [a]; while (q.length) { const c = q.shift(); for (const n of [c + 1, c - 1, c + NX, c - NX]) if (this.open.has(c + '-' + n) && d[n] === undefined) { d[n] = d[c] + 1; q.push(n); } } return d; }
    cell(p) { return U.clamp(Math.round(p.z / S + (NZ - 1) / 2), 0, NZ - 1) * NX + U.clamp(Math.round(p.x / S + (NX - 1) / 2), 0, NX - 1); }
    get over() { const l = Object.values(this.fin); return this.t >= this.time || (l.length > 0 && this.t >= Math.min(...l) + (l.length === this.ids.length ? 1 : 8)); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; if (this.fin[id] !== undefined) { p.vx = p.vz = 0; continue; } const o = this.bots[id] ? this.brain(p) : inputs[id] || {}; this.move(p, { x: o.x, z: o.z }, dt, ev);
        for (let k = 0; k < 2; k++) for (const [x, z, a, b] of this.walls) { const dx = p.x - U.clamp(p.x, x - a, x + a), dz = p.z - U.clamp(p.z, z - b, z + b), l = Math.hypot(dx, dz); if (l < R && l > 0) { p.x += dx / l * (R - l); p.z += dz / l * (R - l); } }
        this.fruits.forEach((f, i) => { if (!this.got[id].includes(i) && U.near(p, { x: X(f % NX), z: Z(Math.floor(f / NX)) }, .75)) { const e = { t: 'touche', id, i, at: U.r3(this.t) }; this.apply(e); ev.push(e); } });
      }
      return ev;
    }
    apply(e) { if (e.t === 'touche') { const l = this.got[e.id]; if (!l.includes(e.i)) { l.push(e.i); if (l.length === FR) this.fin[e.id] = e.at; } } }
    score(id) { return this.fin[id] !== undefined ? 1000 - this.fin[id] : this.got[id].length; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    brain(p) {
      const L = BOTS[this.bots[p.id]], c = this.cell(p); if (p.at !== c || p.goal === null) { p.at = c; const left = this.fruits.filter((_, i) => !this.got[p.id].includes(i)), best = left.map((f) => [f, this.from(f)]).sort((a, b) => a[1][c] - b[1][c] + (a[0] === p.aim ? -3 : 0) + (b[0] === p.aim ? 3 : 0))[0]; if (!best) return {}; p.aim = best[0]; const near = [c + 1, c - 1, c + NX, c - NX].filter((n) => this.open.has(c + '-' + n)), n = best[1][c] === 0 ? c : p.r() < L.lost ? near[Math.floor(p.r() * near.length)] : near.sort((a, b) => best[1][a] - best[1][b])[0]; p.goal = [X(n % NX), Z(Math.floor(n / NX))]; }
      const o = this.toward(p, ...p.goal, .1); if (o.x === undefined) { p.goal = null; return {}; } return { x: o.x * L.pace, z: o.z * L.pace };
    }
  }
  /* ---------- Image : un labyrinthe de haies ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#b8ecd0', ground: '#58a84a' }), hx = NX * S, hz = NZ * S; d.solid([[G.round(hx + 1.4, .7, hz + 1.4, .3), '#e9cf94', [0, -.36, 0]]]); d.solid(sim.walls.map(([x, z, a, b], i) => [G.round(a * 2 + .1, .62, b * 2 + .1, .1), i % 2 ? '#2f8f3e' : '#37a048', [x, .3, z]]));
    const pal = ['#ff3b2f', '#ffc21f', '#ff8a1f', '#a45be8', '#ff4fa0'], fruit = sim.fruits.map((f, i) => d.add(new THREE.Mesh(bake([[G.sph(.42, 16, 12), pal[i], [0, .5, 0]], [G.cyl(.04, .04, .25, 5), '#6d4527', [0, .98, 0]], [G.cone(.13, .36, 6), '#3fa04a', [.18, 1.02, 0], [0, 0, -1.1]]]), d.mat), X(f % NX), 0, Z(Math.floor(f / NX)))), rings = sim.fruits.map((f, i) => { const m = U.halo(st, .5, .68, pal[i]); m.position.set(X(f % NX), .03, Z(Math.floor(f / NX))); return m; });
    return {
      camera: { look: [0, .2, .1], tilt: 1.12, halfW: hx / 2 + .6, halfH: hz / 2 + .9 },
      event(e) { if (e.t !== 'touche') return; const n = sim.got[e.id].length; st.float(e.id, n === FR ? 'Les 5 !' : `${n}/${FR}`); if (e.id === st.me) { st.beat(n === FR ? 3 : 2); const f = sim.fruits[e.i]; st.burst({ x: X(f % NX), y: .6, z: Z(Math.floor(f / NX)) }, 12, [pal[e.i], '#fff']); } },
      update(dt, T) {
        const me = sim.ids.includes(st.me) ? st.me : sim.ids[0], k = .72; fruit.forEach((m, i) => { const has = sim.got[me].includes(i); m.visible = rings[i].visible = !has; m.position.y = Math.abs(Math.sin(T * 3 + i)) * .2; m.rotation.y = T + i; });
        sim.ids.forEach((id, i) => { const p = sim.p[id], f = sim.fin[id] !== undefined; st.place(id, p.x, f ? Math.abs(Math.sin(T * 9)) * .4 : 0, p.z, f ? 0 : p.dir, f ? 0 : Math.hypot(p.vx, p.vz) / CFG.speed, false); st.pilots[id].root.scale.setScalar(k); st.pilots[id].hands(...(f ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(sim.fin[st.me] !== undefined ? 'Tu as les 5 fruits !' : sim.t < 5 ? 'Va toucher les 5 fruits !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const f = e.t === 'touche' && Number.isInteger(e.i) && sim.fruits[e.i]; return f !== false && f !== undefined && !sim.got[id].includes(e.i) && U.when(sim, e, x) && U.near(sim.p[id], { x: X(f % NX), z: Z(Math.floor(f / NX)) }, 1.6 + 1.6 * x) ? { t: 'touche', id, i: e.i, at: e.at } : null; }
  return { id: 'labyrinthe', legal, name: 'Le Labyrinthe', stick: true, chip: (sim, id) => `${sim.got[id].length}/${FR}`, unit: (n) => (n > 500 ? U.metres(n) : `${n} fruit${n > 1 ? 's' : ''}`), rules: ['Cinq fruits sont cachés dans le labyrinthe.', 'Va tous les toucher, dans l\'ordre que tu veux.', 'Le premier qui a les cinq gagne.'], Sim, view, BOTS };
});
