/* La Grande Scie, 2 contre 2 : une scie à deux poignées. Chacun tire quand elle arrive de son côté. Plus c'est juste, plus on coupe. 38 s. Règles en haut, image en bas. En ligne : celui dont c'est le tour annonce son coup (« coup ») ; le trajet de la scie cache le délai. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).scie = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 38, LOG = 60, LATE = .55, JAM = .95, travel = (n) => Math.max(.56, .84 - n * .006), CM = [[.07, 6], [.15, 4], [.3, 2]], BOTS = { tranquille: .15, sport: .105, zinzin: .065 };
  class Sim extends U.Lanes {
    constructor(o) { super(o, { time: TIME, start: () => ({}), pose: [] }); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.saw = [0, 1].map(() => ({ n: 0, from: 1.2, at: 2.1, cm: 0, jam: 0 })); }
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    turn(k) { return this.teams[k][this.saw[k].n % 2]; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], k = this.side(id), s = this.saw[k]; if (this.turn(k) !== id || this.t < s.from + .12) continue; let press = (inputs[id] || {}).press; if (this.bots[id]) { if (p.seen !== s.n) { p.seen = s.n; p.go = s.at + (p.r() + p.r() - 1) * BOTS[this.bots[id]] * 1.7; } press = this.t >= p.go; }
        const off = Math.abs(this.t - s.at); if (!press && this.t < s.at + LATE) continue; const q = press ? CM.find(([w]) => off <= w) : null, e = { t: 'coup', id, n: s.n, v: q ? q[1] : 0, at: U.r3(this.t) }; this.apply(e); ev.push(e);
      }
      return ev;
    }
    apply(e) { if (e.t !== 'coup') return; const k = this.side(e.id), s = this.saw[k]; if (e.n !== s.n) return; s.n++; s.cm += e.v; s.last = { at: e.at, v: e.v }; s.jam = e.v ? 0 : e.at + JAM; s.from = e.at + (e.v ? 0 : JAM - .3); s.at = s.from + travel(s.n); } // raté : la scie se coince un instant
    score(id) { return this.saw[this.side(id)].cm; }
    result() { const [a, b] = this.saw.map((s) => s.cm); return { winner: a > b ? 0 : b > a ? 1 : null }; }
  }
  /* ---------- Image : deux grosses bûches dans la forêt ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffd9a0', ground: '#6fae4c', props: [['pine', -10.6, -5.5, 1.1, -.6], ['pine', -3.4, -7.4, 1.2, -.6], ['pine', 3.6, -7.2, 1.1, -.6], ['pine', 10.6, -5.4, 1.2, -.6]] }), X = [-4.6, 4.6], R = 1.25, rim = [-1, 1].map(() => null); d.solid([[G.round(19.5, .8, 8.5, .3), '#9fd268', [0, -.42, 0]], ...X.flatMap((x) => [-1.3, 1.3].flatMap((z) => [[G.box(.25, 1.5, .25), '#6d4527', [x - .5, .5, z], [0, 0, -.6]], [G.box(.25, 1.5, .25), '#6d4527', [x + .5, .5, z], [0, 0, .6]]]))]); void rim;
    const logG = bake([[G.cyl(R, R, 3.6, 30), '#9a6236', [0, 0, 0], [Math.PI / 2, 0, 0]], [G.cyl(R * .9, R * .9, 3.64, 30), '#f0cf96', [0, 0, 0], [Math.PI / 2, 0, 0]], [G.tor(R * .55, .05, 30), '#c99a5c', [0, 0, 1.83]], [G.tor(R * .25, .05, 24), '#c99a5c', [0, 0, 1.83]]]), logs = X.map((x) => d.add(new THREE.Mesh(logG, d.mat), x, 2.2, 0)), teeth = [...Array(16)].map((_, i) => [G.cone(.12, .26, 3), '#aeb9c6', [-2.1 + i * .28, -.28, 0], [Math.PI, 0, 0]]), saws = X.map((x, k) => d.add(new THREE.Mesh(bake([[G.box(4.5, .5, .07), '#dfe7ee', [0, 0, 0]], ...teeth, ...[-1, 1].flatMap((s) => [[G.cyl(.1, .1, .95, 10), st.TEAM[k].color, [s * 2.3, .25, 0]], [G.sph(.15, 10, 8), '#fff', [s * 2.3, .75, 0]]])]), d.mat), x, 3, 2.05)), ring = X.map((_, k) => [U.halo(st, .9, 1.06, '#ffffff'), U.halo(st, .93, 1.06, st.TEAM[k].color)]), chips = [0, 0];
    return {
      camera: { look: [.7, 2, 0], tilt: .32, halfW: 10.2, halfH: 4.4 },
      event(e) { if (e.t !== 'coup') return; const k = sim.side(e.id), mine = e.id === st.me; if (mine || !e.v) st.float(e.id, e.v === 6 ? 'Parfait !' : e.v ? `+${e.v} cm` : 'Coincé !', !e.v); if (mine) st.beat(e.v === 6 ? 3 : e.v ? 2 : 0, !e.v); if (e.v) { st.burst({ x: X[k], y: 1.2, z: 1.9 }, 4, ['#f0cf96', '#ffe9c0']); if (Math.floor(sim.saw[k].cm / LOG) > chips[k]) { chips[k] = Math.floor(sim.saw[k].cm / LOG); st.burst({ x: X[k], y: 2.2, z: 1.4 }, 20, ['#9a6236', '#f0cf96', '#fff']); } } },
      update(dt, T) {
        [0, 1].forEach((k) => {
          const s = sim.saw[k], f = U.clamp((sim.t - s.from) / (s.at - s.from), 0, 1), to = s.n % 2 ? 1 : -1, x = to * (-1 + 2 * (f * f * (3 - 2 * f))) * .85, cut = s.cm % LOG / LOG, stuck = sim.t < s.jam - .3; saws[k].position.set(X[k] + x + (stuck ? Math.sin(T * 50) * .05 : 0), 2.2 + R - cut * R * 2 + .2, 2.02); logs[k].position.y = 2.2;
          sim.teams[k].forEach((id, i) => { const side = i ? 1 : -1, on = sim.turn(k) === id; st.place(id, X[k] + side * 3.15 + x * .25, 0, 2.2, -side * 1.25, 0, stuck); const v = st.pilots[id]; v.body.rotation.x = (x * side > 0 ? -.2 : .2) * Math.abs(x); v.hands([-.3, 1.5, .7 - x * side * .25], [.3, 1.5, .7 - x * side * .25]); if (!on) return; const left = Math.max(0, s.at - sim.t) / (s.at - s.from), [a, b] = ring[k]; a.position.set(X[k] + side * 3.15, .06, 2.2); b.position.set(X[k] + side * 3.15, .07, 2.2); b.scale.setScalar(1 + left * 1.3); b.material.color.set(Math.abs(sim.t - s.at) < .15 ? '#25e06a' : st.TEAM[k].color); });
        });
        const k = st.side(st.me), mine = k >= 0 && sim.turn(k) === st.me; st.hint(k < 0 ? '' : sim.saw[k].n < 8 ? (mine ? 'Tire quand le cercle est vert !' : 'C\'est à ton copain…') : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const s = sim.saw[sim.side(id)]; if (e.t !== 'coup' || e.n !== s.n || sim.turn(sim.side(id)) !== id || !U.when(sim, e, x) || e.at < s.from + .1) return null; const off = Math.abs(e.at - s.at), q = CM.find(([w]) => off <= w + .002), v = q ? q[1] : 0; return { t: 'coup', id, n: e.n, v: Math.min(v, [0, 2, 4, 6].includes(e.v) ? e.v : 0), at: e.at }; }
  return { id: 'scie', legal, name: 'La Grande Scie', button: 'Tirer', tap: true, stick: false, chip: () => '', points: (sim, k) => sim.saw[k].cm, unit: (n) => `${n} cm`, rules: ['Vous sciez à deux, chacun son tour.', 'Tire quand le cercle devient vert.', 'L\'équipe qui coupe le plus de bois gagne.'], Sim, view, BOTS };
});
