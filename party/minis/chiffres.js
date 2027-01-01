/* Dans l'Ordre ! : 9 ballons numérotés, on les éclate du plus petit au plus grand, trois fois de suite. Une erreur fait attendre. Chacun a les mêmes ballons. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).chiffres = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const PER = 9, SETS = 3, REST = .1, OOPS = .75, CFG = { time: 50, len: PER * SETS, start: () => ({ d: 0, wait: 0, last: 0, bad: -9 }), pose: ['d'] }, BOTS = { tranquille: { fast: 1.15, miss: .1 }, sport: { fast: .82, miss: .06 }, zinzin: { fast: .58, miss: .03 } };
  class Sim extends U.Race {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 11 + 3); this.sets = Array.from({ length: SETS }, (_, m) => { let v = 0; const l = Array.from({ length: PER }, (_, i) => (m === 0 ? i + 1 : v += 1 + Math.floor(r() * (m === 1 ? 4 : 9)))); return U.mix(l, r); }); this.order = this.sets.map((s) => s.slice().sort((a, b) => a - b)); } // 1 à 9, puis des nombres qui sautent
    set(d) { return Math.min(SETS - 1, Math.floor(d / PER)); }
    next(d) { const m = this.set(d); return this.sets[m].indexOf(this.order[m][d - m * PER]); } // la place du bon ballon
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(CFG.time, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; p.wait = Math.max(0, p.wait - dt); if (this.fin[id] !== undefined || p.wait > 0 || this.t < .3) continue; let c = (inputs[id] || {}).pick; const good = this.next(p.d);
        if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.go === undefined) p.go = this.t + L.fast * (.6 + p.r() * .8) * (1 + this.set(p.d) * .15); if (this.t < p.go) continue; p.go = undefined; c = p.r() < L.miss ? (good + 1) % PER : good; }
        if (!Number.isInteger(c) || c < 0 || c >= PER) continue; if (this.sets[this.set(p.d)][c] < this.order[this.set(p.d)][p.d % PER]) continue; /* déjà éclaté */ if (c !== good) { p.wait = OOPS; const e = { t: 'rate', id }; this.apply(e); ev.push(e); continue; } const e = { t: 'pop', id, n: p.d, at: U.r3(this.t) }; this.apply(e); ev.push(e); this.cross(p, ev);
      }
      return ev;
    }
    apply(e) { const p = this.p[e.id]; if (e.t === 'pop') { if (e.n === p.d) { p.d++; p.last = e.at; p.wait = REST; } } else if (e.t === 'rate') p.bad = this.t; else super.apply(e); }
    setPose() { /* tout vient des ballons éclatés */ }
  }
  /* ---------- Image : la tente aux ballons ---------- */
  const COLORS = ['#ff4f6d', '#3f8dff', '#ffc21f', '#37b24d', '#a45be8', '#ff8a1f', '#16b8b0', '#ff7fc0', '#7a5cff'];
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffe0b0', ground: '#e8b070', props: [['marquee', -9.6, -7, .7, -.4], ['marquee', 9.8, -7.4, .7, -.4]] }), me = sim.ids.includes(st.me) ? st.me : sim.ids[0], n = sim.ids.length; d.solid([[G.round(19, .8, 9, .3), '#c9744a', [0, -.42, 0]], [G.round(11.4, 7.6, .4, .2), '#5a3fa8', [0, 3.7, -2.6]], [G.round(10.7, 6.9, .3, .15), '#7b5fd6', [0, 3.7, -2.45]]]);
    const P = [...Array(PER)].map((_, i) => [(i % 3 - 1) * 3.2, 5.55 - Math.floor(i / 3) * 2.05, -1.6]), geo = COLORS.map((c) => bake([[G.sph(.95, 22, 16), c, [0, 0, 0], [0, 0, 0], [1, 1.1, .8]], [G.cone(.16, .24, 8), c, [0, -1.1, 0]], [G.sph(.2, 8, 6), '#ffffff', [-.4, .5, .55], [0, 0, .5], [.6, 1, .4]]])), pic = {}, label = (v) => pic[v] || (pic[v] = canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.font = '400 92px "Titan One",Fredoka,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 16; c.lineJoin = 'round'; c.strokeStyle = '#2a1a3e'; c.strokeText(v, 64, 70); c.fillStyle = '#fff'; c.fillText(v, 64, 70); }));
    const balls = P.map((p, i) => { const g = new THREE.Group(), b = new THREE.Mesh(geo[i], d.mat), t = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); t.position.z = .82; g.add(b, t); g.position.set(...p); st.scene.add(g); return g; }); let shown = -1;
    return {
      camera: { look: [0, 3.95, -.5], tilt: .12, halfW: 8.4, halfH: 5 }, pick: U.touch(balls, 0),
      event(e) { if (e.t === 'rate' && e.id === st.me) { st.float(e.id, 'Pas celui-là !', true); st.beat(0, true); st.shake(.2); } if (e.t === 'pop' && e.id === me) { const m = sim.set(e.n), i = sim.sets[m].indexOf(sim.order[m][e.n % PER]); st.burst({ x: P[i][0], y: P[i][1], z: P[i][2] + .8 }, 10, [COLORS[i], '#fff']); if (e.id === st.me) st.beat(1 + e.n % 3); } if (e.t === 'fin') st.float(e.id, 'Fini !'); },
      update(dt, T) {
        const q = sim.p[me], m = sim.set(q.d), done = sim.fin[me] !== undefined, min = done ? 1e9 : sim.order[m][q.d - m * PER]; if (shown !== m) { shown = m; balls.forEach((b, i) => { b.children[1].material.map = label(sim.sets[m][i]); b.children[1].material.needsUpdate = true; }); }
        balls.forEach((b, i) => { b.visible = sim.sets[m][i] >= min; b.position.y = P[i][1] + Math.sin(T * 1.6 + i) * .1; b.rotation.z = Math.sin(T * 1.2 + i * 2) * .06 + (sim.t - q.bad < OOPS ? Math.sin(T * 40) * .05 : 0); });
        sim.ids.forEach((id, i) => { const o = sim.p[id], f = sim.fin[id] !== undefined, x = (i < n / 2 ? -1 : 1) * (n === 2 ? 6.9 : i % 2 ? 6.3 : 7.7); st.place(id, x, f ? Math.abs(Math.sin(T * 9)) * .4 : 0, n === 2 ? 1 : i % 2 ? .2 : 2.2, 0, 0, sim.t - o.bad < OOPS); st.pilots[id].hands(...(f ? U.HANDS.up : U.HANDS.run(Math.sin(T * 9 + i)))); });
        st.hint(sim.t < 4 ? 'Du plus petit au plus grand !' : m && q.d === m * PER && !done ? 'Attention, des nombres manquent !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id]; return e.t === 'rate' ? { t: 'rate', id } : e.t === 'pop' ? (e.n === p.d && e.n < CFG.len && U.when(sim, e, x) && e.at >= p.last + REST * .8 ? { t: 'pop', id, n: e.n, at: e.at } : null) : U.Race.legal(sim, id, e, x, 3); }
  return { id: 'chiffres', legal, name: 'Dans l\'Ordre !', pick: true, picks: 9, verb: 'touche les ballons', keys: '1 à 9', stick: false, unit: (n) => (n > 500 ? U.metres(n) : `${n} ballon${n > 1 ? 's' : ''}`), rules: ['Touche les ballons du plus petit au plus grand.', 'Il y a trois séries de neuf ballons.', 'Une erreur te fait attendre un peu.'], Sim, view, BOTS };
});
