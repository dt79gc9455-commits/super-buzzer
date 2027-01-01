/* Quatre à la Suite, 2 contre 2 : chacun son tour, on lâche un jeton dans une colonne. La première équipe qui en aligne quatre gagne. Plateau plein ou temps fini : on compte les lignes de trois. Règles en haut, image en bas. En ligne : seul celui dont c'est le tour joue (« pion »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).quatre = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const W = 7, H = 5, TIME = 60, THINK = 5, DROP = .5, LINES = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const l = [0, 1, 2, 3].map((i) => [x + a * i, y + b * i]); if (l.every(([u, v]) => u >= 0 && u < W && v >= 0 && v < H)) LINES.push(l.map(([u, v]) => v * W + u)); }
  const BOTS = { tranquille: { see: .62, think: 1.1 }, sport: { see: .86, think: .9 }, zinzin: { see: 1, think: .7 } };
  class Sim extends U.Lanes {
    constructor(o) { super(o, { time: TIME, start: () => ({}), pose: [] }); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.g = Array(W * H).fill(-1); this.log = []; this.from = .8; const f = U.random((o.seed || 1) * 5 + 9)() < .5 ? 0 : 1; this.order = [this.teams[f][0], this.teams[1 - f][0], this.teams[f][1], this.teams[1 - f][1]]; }
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    get turn() { return this.order[this.log.length % 4]; }
    get over() { return this.t >= (this.done === undefined ? TIME : this.done); }
    row(c, g = this.g) { for (let y = 0; y < H; y++) if (g[y * W + c] < 0) return y; return -1; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); const id = this.turn; if (this.done !== undefined || !this.mine.includes(id) || this.t < this.from) return ev;
      const p = this.p[id]; let c = (inputs[id] || {}).pick; if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.seen !== this.log.length) { p.seen = this.log.length; p.go = this.from + L.think * (.5 + p.r()); } if (this.t < p.go) return ev; c = this.best(this.side(id), L, p.r); } else if (this.t > this.from + THINK) c = this.best(this.side(id), BOTS.tranquille, p.r); // trop long : il joue tout seul
      if (!Number.isInteger(c) || c < 0 || c >= W || this.row(c) < 0) return ev; const e = { t: 'pion', id, n: this.log.length, c, at: U.r3(this.t) }; this.apply(e); ev.push(e); return ev;
    }
    apply(e) { if (e.t !== 'pion' || e.n !== this.log.length || this.done !== undefined) return; const y = this.row(e.c), k = this.side(e.id); if (y < 0) return; const i = y * W + e.c; this.g[i] = k; this.log.push({ i, c: e.c, y, k, at: e.at }); this.from = e.at + DROP; this.win = LINES.find((l) => l.includes(i) && l.every((q) => this.g[q] === k)); if (this.win || this.log.length === W * H) { this.won = this.win ? k : undefined; this.done = Math.min(TIME, e.at + 2.4); } }
    wins(c, k) { const y = this.row(c); if (y < 0) return false; const i = y * W + c; return LINES.some((l) => l.includes(i) && l.every((q) => q === i || this.g[q] === k)); }
    best(k, L, r) { const can = [...Array(W).keys()].filter((c) => this.row(c) >= 0), w = can.filter((c) => this.wins(c, k)), b = can.filter((c) => this.wins(c, 1 - k)); if (w.length && r() < L.see) return w[0]; if (b.length && r() < L.see) return b[0]; let top = -99, out = can[0]; for (const c of can) { const i = this.row(c) * W + c; let v = r() * 2.4; for (const l of LINES) if (l.includes(i)) { const a = l.filter((q) => this.g[q] === k).length, f = l.filter((q) => this.g[q] === 1 - k).length; if (!f) v += [.3, 1, 3][a] || 0; if (!a) v += [0, .7, 2.2][f] || 0; } if (L.see > .7) { this.g[i] = k; if (this.wins(c, 1 - k)) v -= 8; this.g[i] = -1; } if (v > top) { top = v; out = c; } } return out; }
    threes(k) { return LINES.filter((l) => l.filter((q) => this.g[q] === k).length === 3 && !l.some((q) => this.g[q] === 1 - k)).length; } // des lignes de trois encore possibles
    pts(k) { return this.win ? (this.won === k ? 4 : 0) : this.threes(k); }
    score(id) { return this.pts(this.side(id)); }
    result() { const a = this.pts(0), b = this.pts(1); return { winner: a > b ? 0 : b > a ? 1 : null }; }
  }
  /* ---------- Image : un grand jeu en bois, dans le salon ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffe2b8', ground: '#c98a5b' }), C = 1.2, X = (c) => (c - 3) * C, Y = (y) => 1.15 + y * C, me = st.side(st.me); d.solid([[G.round(19, .8, 8, .3), '#e8b27a', [0, -.42, 0]]]);
    const shape = new THREE.Shape(); shape.moveTo(-4.35, -.75); shape.lineTo(4.35, -.75); shape.lineTo(4.35, H * C - .45); shape.lineTo(-4.35, H * C - .45); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const h = new THREE.Path(); h.absarc(X(x), y * C, .48, 0, 6.2832, true); shape.holes.push(h); } const board = d.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: .4, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2, curveSegments: 18 }), new THREE.MeshLambertMaterial({ color: '#8a5bc9' })), 0, 1.15, -1.4); void board; d.solid([[G.round(9, 7.2, .1, .05), '#4a2f7a', [0, 3.2, -1.75]], [G.round(9.6, .4, 1.4, .15), '#5b3a9a', [0, .2, -1.2]]]);
    const coin = [0, 1].map((k) => bake([[G.cyl(.53, .53, .3, 30), st.TEAM[k].color, [0, 0, 0], [Math.PI / 2, 0, 0]], [G.tor(.34, .05, 26), '#ffffff', [0, 0, .16]]])), coins = [], ghost = new THREE.Mesh(coin[0], new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .9 })), cols = [...Array(W)].map((_, c) => ({ position: new THREE.Vector3(X(c), 3.4, -1) })); st.scene.add(ghost); const P = {}; sim.ids.forEach((id, i) => { P[id] = [(i < 2 ? -1 : 1) * (i % 2 ? 6 : 7.5), i % 2 ? .3 : 1.9]; });
    return {
      camera: { look: [0, 3.95, -.5], tilt: .1, halfW: 8.5, halfH: 5.1 }, pick([x]) { let b = null, w = 60; cols.forEach((o, i) => { const [a] = Scene.project(o.position, 0), l = Math.abs(a - x); if (l < w) { w = l; b = i; } }); return b; },
      event(e) { if (e.t !== 'pion') return; st.beat(sim.side(e.id) + 1); if (sim.win) { st.float(e.id, 'Quatre !'); st.beat(3); } },
      update(dt, T) {
        while (coins.length < sim.log.length) { const q = sim.log[coins.length], m = d.add(new THREE.Mesh(coin[q.k], d.mat), X(q.c), 8, -1.2); coins.push(m); } coins.forEach((m, i) => { const q = sim.log[i], f = Math.max(0, sim.t - q.at), y = Math.max(Y(q.y), 7.4 - 16 * f * f), hit = sim.win && sim.win.includes(q.i); m.position.y = y; m.scale.setScalar(hit ? 1 + Math.sin(T * 10) * .12 : 1); m.rotation.y = hit ? Math.sin(T * 5) * .6 : 0; });
        const id = sim.turn, mine = id === st.me && sim.done === undefined, k = sim.side(id); ghost.visible = sim.done === undefined; ghost.geometry = coin[k]; ghost.position.set(Math.sin(T * 1.6) * (mine ? 3.4 : 2), 7.3, -1.2);
        sim.ids.forEach((q) => { const on = q === id && sim.done === undefined, w = sim.won !== undefined && sim.side(q) === sim.won; st.place(q, P[q][0], w ? Math.abs(Math.sin(T * 9)) * .5 : on ? Math.abs(Math.sin(T * 6)) * .2 : 0, P[q][1], 0, 0, false); st.pilots[q].hands(...(w || on ? U.HANDS.up : U.HANDS.run(Math.sin(T * 3)))); st.tag(q, on ? (q === st.me ? 'À toi !' : 'Il joue…') : ''); });
        st.hint(sim.done !== undefined ? '' : mine && sim.t >= sim.from && sim.log.length < 8 ? 'Touche une colonne !' : me >= 0 && sim.log.length < 3 ? 'Alignez 4 jetons, chacun son tour !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'pion' && e.n === sim.log.length && sim.turn === id && sim.done === undefined && Number.isInteger(e.c) && e.c >= 0 && e.c < W && sim.row(e.c) >= 0 && U.when(sim, e, x) && e.at >= sim.from - .05 ? { t: 'pion', id, n: e.n, c: e.c, at: e.at } : null; }
  return { id: 'quatre', legal, name: 'Quatre à la Suite', pick: true, picks: W, verb: 'touche une colonne', keys: '1 à 7', stick: false, chip: () => '', points: (sim, k) => sim.pts(k), left: (sim) => (sim.done === undefined ? Math.max(0, Math.ceil(THINK - Math.max(0, sim.t - sim.from))) : null), unit: (n) => (n === 4 ? '4 à la suite' : `${n} ligne${n > 1 ? 's' : ''} de 3`), rules: ['Chacun son tour, lâche un jeton dans une colonne.', 'Alignez 4 jetons : en ligne, debout ou en biais.', 'Pense à bloquer les autres ! 5 secondes par tour.'], Sim, view, BOTS };
});
