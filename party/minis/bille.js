/* La Bille Têtue, 2 contre 2 : une bille roule sur une barre. Chacun monte ou descend un bout de la barre. Il faut amener la bille dans le trou allumé, sans tomber dans les autres. 50 s. Règles en haut, image en bas. En ligne : chacun envoie la hauteur de son bout ; le serveur fait rouler la bille (world) et dit où elle tombe (« trou »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).bille = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, W = 3.3, TOP = 6.2, UP = 2.7, MAX = 1.7, HOLE = .36, PAUSE = .9, HOLES = [[-2.3, 1.5], [0, 1.9], [2.3, 1.5], [-1.2, 3], [1.2, 3.1], [-2.4, 4.3], [0, 4.5], [2.4, 4.3], [-1.3, 5.6], [1.3, 5.6]], BOTS = { tranquille: { react: .36, wob: .9 }, sport: { react: .26, wob: .7 }, zinzin: { react: .16, wob: .5 } };
  class Sim extends U.Lanes {
    constructor(o) { super(o, { time: TIME, start: () => ({ y: .6, iy: 0 }), pose: ['y'] }); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.pts = [0, 0]; const r = U.random((o.seed || 1) * 53 + 3), l = [3 + Math.floor(r() * 2)]; while (l.length < 30) { const v = Math.floor(r() * HOLES.length); if (v !== l[l.length - 1]) l.push(v); } this.goals = l; this.b = [0, 1].map(() => ({ x: 0, v: 0, n: 0, wait: .6 })); }
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    bar(k) { const [a, b] = this.teams[k].map((id) => this.p[id].y); return { a, b, s: (b - a) / (W * 2) }; }
    high(k, x = this.b[k].x) { const q = this.bar(k); return q.a + (q.b - q.a) * (x + W) / (W * 2) + .3; }
    goal(k) { return this.goals[this.pts[k] % 30]; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) { const p = this.p[id], z = this.bots[id] ? this.brain(p, dt) : U.clamp(-((inputs[id] || {}).z || 0), -1, 1), mate = this.p[this.teams[this.side(id)].find((q) => q !== id)]; let y = U.clamp(p.y + z * UP * dt, .2, TOP); if (Math.abs(y - mate.y) > MAX) y = U.clamp(y, Math.min(p.y, mate.y - MAX), Math.max(p.y, mate.y + MAX)); p.y = y; }
      [0, 1].forEach((k) => {
        const b = this.b[k]; if (b.wait > 0) { b.wait -= dt; b.v = 0; return; } const q = this.bar(k); b.v += -q.s * 15 * dt; b.v *= Math.exp(-.55 * dt); b.v = U.clamp(b.v, -6, 6); b.x += b.v * dt; if (Math.abs(b.x) > W - .25) { b.x = Math.sign(b.x) * (W - .25); b.v *= -.35; }
        if (this.net === 'ami') return; const y = this.high(k), i = HOLES.findIndex(([x, h]) => Math.hypot(b.x - x, y - h) < HOLE); if (i >= 0) { const e = { t: 'trou', id: this.teams[k][0], k, i, n: b.n, ok: i === this.goal(k) ? 1 : 0, at: U.r3(this.t) }; this.apply(e); ev.push(e); }
      }); return ev;
    }
    apply(e) { if (e.t !== 'trou') return; const b = this.b[e.k]; b.n = e.n + 1; if (e.ok) this.pts[e.k]++; b.drop = { i: e.i, at: this.t, ok: e.ok }; b.wait = PAUSE; b.v = 0; b.x = 0; }
    world() { const [a, b] = this.b; return { ax: a.x, av: a.v, an: a.n, bx: b.x, bv: b.v, bn: b.n, p: this.pts[0], q: this.pts[1] }; }
    setWorld(w, s) { [0, 1].forEach((k) => { const b = this.b[k], l = k ? 'b' : 'a'; if (s === null) { b.n = w[l + 'n']; b.x = w[l + 'x']; b.v = w[l + 'v']; this.pts[k] = k ? w.q : w.p; return; } if (b.wait > 0 || w[l + 'n'] !== b.n) return; const late = U.clamp(this.t - s, 0, .5), x = U.clamp(w[l + 'x'] + w[l + 'v'] * late, -W + .25, W - .25), f = Math.abs(x - b.x) > 1.5 ? 1 : .12; b.x += (x - b.x) * f; b.v += (w[l + 'v'] - b.v) * f; }); if (this.over) this.pts = [w.p, w.q]; }
    score(id) { return this.pts[this.side(id)]; }
    result() { const [a, b] = this.pts; return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) { // de couloir en couloir, par les passages libres, jusque sous le bon trou
      const L = BOTS[this.bots[p.id]], k = this.side(p.id), b = this.b[k], right = p.k % 2; if ((p.think -= dt) > 0) return p.iy; p.think = L.react * (.6 + p.r() * .8); const [hx, gy] = HOLES[this.goal(k)], y = this.high(k), LANE = [.85, 2.45, 3.75, 5.05], GAPS = [[-1.15, 1.15], [0, -2.5, 2.5], [-1.2, 1.2], [0]], at = LANE.reduce((m, h, i) => (Math.abs(h - y) < Math.abs(LANE[m] - y) ? i : m), 0), end = LANE.filter((h) => h < gy).length - 1, up = end > at ? 1 : end < at ? -1 : 0, gx = up ? GAPS[up > 0 ? at : at - 1].slice().sort((m, n) => Math.abs(m - b.x) - Math.abs(n - b.x))[0] : hx, near = Math.abs(b.x - gx) < .4 && Math.abs(b.v) < 1.2, want = near ? (up ? LANE[at + up] : gy) : LANE[at];
      const tilt = U.clamp((b.x - gx) * .42 + b.v * .5, -1, 1) * (near ? .5 : .75), mid = want - .3 - tilt * b.x / W * .5; const to = mid + (right ? 1 : -1) * tilt * .5 * 1.3 + (p.r() - .5) * L.wob, e = to - p.y; p.iy = Math.abs(e) < .04 ? 0 : U.clamp(e * 4, -1, 1); return p.iy;
    }
  }
  /* ---------- Image : deux grands jeux de bois côte à côte ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#bfeee0', ground: '#6bbf9a' }), OFF = [-4.55, 4.55]; d.solid([[G.round(19.5, .8, 6, .3), '#a5e0c0', [0, -.52, 0]]]); const lit = [], balls = [], bars = []; [0, 1].forEach((k) => {
      const X = OFF[k]; d.solid([[G.round(W * 2 + 1.9, 7.1, .4, .25), st.TEAM[k].color, [0, 3.35, -.5]], [G.round(W * 2 + .8, 6.6, .3, .15), '#f3d6a2', [0, 3.35, -.38]], ...HOLES.map(([x, y]) => [G.cyl(HOLE + .06, HOLE + .06, .06, 26), '#4a2f22', [x, y, -.21], [Math.PI / 2, 0, 0]])], X, 0, 0);
      const g = new THREE.Mesh(new THREE.CircleGeometry(HOLE + .08, 28), new THREE.MeshBasicMaterial({ color: '#25e06a' })), r = new THREE.Mesh(new THREE.RingGeometry(.55, .7, 34), new THREE.MeshBasicMaterial({ color: '#25e06a', transparent: true })); g.position.z = -.16; r.position.z = -.14; st.scene.add(g, r); lit.push([g, r]); balls.push(d.add(new THREE.Mesh(bake([[G.sph(.3, 20, 14), '#ff3b6b', [0, 0, 0]], [G.sph(.1, 8, 6), '#fff', [.1, .14, .2]]]), d.mat))); bars.push(d.add(new THREE.Mesh(G.round(W * 2 + .5, .18, .5, .07), new THREE.MeshLambertMaterial({ color: '#5b3a9a' })))); });
    return {
      camera: { look: [-1.2, 2.7, 0], tilt: .08, halfW: 10.8, halfH: 5 },
      event(e) { if (e.t !== 'trou') return; const mine = st.side(st.me) === e.k, [x, y] = HOLES[e.i]; st.float(sim.teams[e.k][0], e.ok ? '+1 !' : 'Mauvais trou !', !e.ok, { x: OFF[e.k] + x, y: y - 2, z: 0 }); if (e.ok) st.burst({ x: OFF[e.k] + x, y, z: .2 }, 16, ['#25e06a', '#ffd23f', '#fff']); if (mine) st.beat(e.ok ? 3 : 0, !e.ok); },
      update(dt, T) {
        [0, 1].forEach((k) => { const b = sim.b[k], q = sim.bar(k), X = OFF[k], [gx, gy] = HOLES[sim.goal(k)], [g, r] = lit[k]; g.position.x = r.position.x = X + gx; g.position.y = r.position.y = gy; r.scale.setScalar(1 + Math.sin(T * 6) * .12); bars[k].position.set(X, (q.a + q.b) / 2 - .08, .1); bars[k].rotation.z = Math.atan2(q.b - q.a, W * 2); const m = balls[k], w = b.wait > 0 && b.drop, f = w ? 1 - b.wait / PAUSE : 0; if (w && f < .6) { const [x, y] = HOLES[b.drop.i]; m.position.set(X + x, y, .1 - f); m.scale.setScalar(Math.max(.01, 1 - f * 1.7)); } else { m.position.set(X + b.x, sim.high(k), .12); m.scale.setScalar(1); m.rotation.z = -b.x / .3; }
          sim.teams[k].forEach((id, i) => { const p = sim.p[id]; st.place(id, X + (i ? 1 : -1) * (W + .55), p.y - 1.15, .7, (i ? -1 : 1) * .5, 0, false); st.pilots[id].root.scale.setScalar(.62); st.pilots[id].hands(...U.HANDS.up); }); });
        const k = st.side(st.me), p = sim.p[st.me]; st.hint(k < 0 || !p ? '' : sim.t < 7 ? `Tu tiens le bout ${p.k % 2 ? 'DROIT' : 'GAUCHE'} !` : sim.t < 13 ? 'La bille dans le trou vert !' : '');
      },
    };
  }
  function legal() { return null; }
  return { id: 'bille', legal, name: 'La Bille Têtue', stick: true, move: 'monter ou descendre ton bout', chip: () => '', points: (sim, k) => sim.pts[k], unit: U.pts, rules: ['Chacun tient un bout de la barre.', 'Joystick vers le haut : ton bout monte.', 'Faites rouler la bille dans le trou vert, pas dans les autres !'], Sim, view, BOTS };
});
