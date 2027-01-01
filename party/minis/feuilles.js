/* De Feuille en Feuille : traverser la mare en sautant. Les nénuphars vont et viennent : on saute quand le suivant est bien en face. Raté : plouf, on perd du temps. 24 sauts. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).feuilles = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const LEN = 24, HOP = .36, WET = 1.15, OK = .72, GAP = 2.1, CFG = { time: 50, len: LEN, start: () => ({ d: 0, h: 0, wet: 0, x: 0, hit: 0 }), pose: ['d', 'h', 'wet', 'x', 'hit'] }, BOTS = { tranquille: { tol: .62, err: .3, wait: .5 }, sport: { tol: .55, err: .17, wait: .28 }, zinzin: { tol: .55, err: .08, wait: .1 } };
  class Sim extends U.Race {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 7 + 13); this.pads = Array.from({ length: LEN + 1 }, (_, j) => ({ a: j === 0 || j === LEN ? 0 : j % 6 === 0 ? 0 : .7 + Math.min(.6, j * .04) + r() * .3, w: 1.3 + j * .035 + r() * .7, b: r() * 6.28 })); }
    at(j, t = this.t) { const q = this.pads[j]; return q.a * Math.sin(q.w * t + q.b); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(CFG.time, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; if (this.fin[id] !== undefined) continue; if (p.wet > 0) { p.wet = Math.max(0, p.wet - dt); p.x = this.at(p.d); continue; }
        if (p.h > 0) { p.h -= dt; if (p.h <= 0) { p.h = 0; if (p.hit) { p.d++; p.x = this.at(p.d); ev.push({ t: 'saut', id }); this.cross(p, ev); } else { p.wet = WET; ev.push({ t: 'plouf', id }); } } continue; }
        p.x = this.at(p.d); let press = (inputs[id] || {}).press; if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.seen !== p.d * 2 + p.hit) { p.seen = p.d * 2 + p.hit; p.think = L.wait * (.5 + p.r()); } p.think -= dt; press = p.think <= 0 && Math.abs(p.x - this.at(p.d + 1, this.t + HOP) + (p.r() - .5) * L.err * 4) < L.tol * .8; }
        if (press && p.d < LEN) { const to = this.at(p.d + 1, this.t + HOP); p.hit = Math.abs(p.x - to) < OK ? 1 : 0; p.h = HOP; ev.push({ t: 'hop', id }); }
      }
      return ev;
    }
    score(id) { return this.fin[id] !== undefined ? 1000 - this.fin[id] : this.p[id].d; }
  }
  /* ---------- Image : une mare au petit matin ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#c9f2e4', ground: null }), n = sim.ids.length, X = (i) => (i - (n - 1) / 2) * 3.9, Z = (j) => -j * GAP; d.flat(160, 200, { color: '#2f9fae' }, 0, -.5, -30); const bank = []; for (const z of [2.6, Z(LEN) - 2.4]) bank.push([G.round(n * 3.9 + 8, 1, 4.6, .4), '#7cc957', [0, -.5, z]]); for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, x = s * (n * 1.95 + 1.2 + i * 1.7 % 4), z = 2 - i * 1.6; bank.push([G.cap(.1, 1.4 + i % 3 * .4), '#3c8f4a', [x, .2, z]], [G.cap(.17, .4), '#7a4a2a', [x, 1.2 + i % 3 * .25, z]]); } d.solid(bank);
    const padG = bake([[G.cyl(.98, .9, .14, 26), '#3fae55', [0, 0, 0]], [G.cyl(.8, .8, .02, 26), '#62cf74', [0, .08, 0]], [G.box(.95, .03, .06), '#3fae55', [.45, .09, 0]], [G.box(.95, .03, .06), '#3fae55', [-.25, .09, .3], [0, 2.1, 0]]]), rest = bake([[G.cyl(1.25, 1.1, .2, 26), '#e0b070', [0, 0, 0]], [G.cyl(1.1, 1.1, .03, 26), '#f5d9a0', [0, .11, 0]]]), pads = sim.ids.map((_, i) => sim.pads.map((q, j) => d.add(new THREE.Mesh(q.a ? padG : rest, d.mat), X(i), -.16, Z(j))));
    const me = sim.ids.includes(st.me) ? st.me : sim.ids[0], look = [n > 2 ? .9 : .5, .8, 0]; let z = null;
    return {
      camera: { look, tilt: .72, halfW: n * 1.95 + 1.3, halfH: 4.5 },
      event(e) { const q = sim.p[e.id]; if (e.t === 'plouf') { st.float(e.id, 'Plouf !', true); st.burst({ x: X(sim.ids.indexOf(e.id)) + q.x, y: .2, z: Z(q.d + 1) }, 12, ['#ffffff', '#8fe3f5']); if (e.id === st.me) { st.beat(0, true); st.shake(.25); } } if (e.t === 'saut' && e.id === st.me) st.beat(1 + q.d % 3); if (e.t === 'fin') st.float(e.id, 'Arrivé !'); },
      update(dt, T) {
        const p = sim.p[me], to = Z(p.d + (p.h > 0 ? 1 - p.h / HOP : 0)); z = z === null ? to : z + (to - z) * Math.min(1, dt * 7); look[2] = z - 1.9;
        sim.ids.forEach((id, i) => {
          const q = sim.p[id], k = q.h > 0 ? 1 - q.h / HOP : 0, x = q.h > 0 ? q.x + (q.hit ? (sim.at(Math.min(LEN, q.d + 1)) - q.x) * k : 0) : q.wet > WET * .45 ? q.x : sim.at(q.d), sunk = q.wet > WET * .45, end = sim.fin[id] !== undefined; pads[i].forEach((m, j) => { m.position.x = X(i) + sim.at(j); m.visible = Math.abs(Z(j) - z) < 17; m.position.y = -.16 + Math.sin(T * 2 + j) * .03; });
          st.place(id, X(i) + x, sunk ? -1.1 - (WET - q.wet) : q.h > 0 ? Math.sin(k * Math.PI) * 1.2 : 0, Z(q.d + (sunk ? 1 : k)) - (end ? 1.2 : 0), end ? 0 : Math.PI, 0, false); const v = st.pilots[id]; v.root.visible = !(q.wet > 0 && !sunk && Math.sin(T * 30) > 0); v.hands(...(q.h > 0 || sunk || end ? U.HANDS.up : U.HANDS.run(Math.sin(T * 4 + i))));
        });
        const free = sim.ids.includes(st.me) && p.h <= 0 && p.wet <= 0 && sim.fin[me] === undefined; st.hint(sim.fin[st.me] !== undefined ? 'Arrivé !' : free && sim.t < 6 ? 'Saute quand elle est en face !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return ['hop', 'saut', 'plouf'].includes(e.t) ? { t: e.t, id } : U.Race.legal(sim, id, e, x, LEN * HOP * .95); }
  return { id: 'feuilles', legal, name: 'De Feuille en Feuille', button: 'Sauter', tap: true, stick: false, chip: U.rankOf, unit: (n) => (n > 500 ? U.metres(n) : `${n} saut${n > 1 ? 's' : ''}`), rules: ['Traverse la mare en sautant de feuille en feuille.', 'Saute quand la suivante est en face de toi.', 'Raté ? Plouf, tu perds du temps.'], Sim, view, BOTS };
});
