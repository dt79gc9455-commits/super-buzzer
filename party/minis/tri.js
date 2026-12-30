/* Le Tri Fou : des objets arrivent sur le tapis. Fruit : à gauche. Vieille chaussure : à droite. À la moitié, les deux bacs échangent leur place. 32 s.
   Règles en haut (testées dans Node), image en bas. Chacun a la même suite d'objets. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).tri = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 32, SWAP = 16, REST = .17, OOPS = .7, CFG = { time: TIME, start: () => ({ n: 0, ok: 0, no: 0, last: -9, wait: 0 }), pose: ['n'] };
  const BOTS = { tranquille: { fast: .95, miss: .11 }, sport: { fast: .68, miss: .07 }, zinzin: { fast: .5, miss: .04 } };
  class Sim extends U.Lanes {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 17 + 3); this.items = []; for (let i = 0; i < 260; i++) { const same = i > 2 && this.items[i - 1].good === this.items[i - 2].good && this.items[i - 2].good === this.items[i - 3].good, good = same ? !this.items[i - 1].good : r() < .55; this.items.push({ good, look: Math.floor(r() * 3) }); } this.log = {}; for (const id of this.ids) this.log[id] = []; }
    side(good, t = this.t) { return (good ? 0 : 1) ^ (t >= SWAP ? 1 : 0); } // 0 : à gauche
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) { const p = this.p[id]; p.wait = Math.max(0, p.wait - dt); if (p.wait > 0 || this.t < .3) continue; let c = (inputs[id] || {}).pick; if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.next === undefined) p.next = this.t + L.fast * (.7 + p.r() * .6) + (Math.abs(this.t - SWAP) < .8 ? .4 : 0); if (this.t < p.next) continue; p.next = undefined; const good = this.side(this.items[p.n].good); c = p.r() < L.miss * (this.t > SWAP && this.t < SWAP + 3 ? 2.5 : 1) ? 1 - good : good; } if (c !== 0 && c !== 1) continue; const e = { t: 'tri', id, n: p.n, c, at: U.r3(this.t) }; this.apply(e); ev.push(e); }
      return ev;
    }
    apply(e) { if (e.t !== 'tri') return; const p = this.p[e.id]; if (e.n < this.log[e.id].length) return; const ok = this.side(this.items[e.n].good, e.at) === e.c; this.log[e.id].push(ok); p.n = this.log[e.id].length; p.last = e.at; p[ok ? 'ok' : 'no']++; if (this.mine.includes(e.id)) p.wait = ok ? REST : OOPS; }
    setPose() { /* tout vient des gestes annoncés */ }
    score(id) { return Math.max(0, this.p[id].ok - this.p[id].no); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
  }

  /* ---------- Image : l'atelier, un tapis roulant et deux bacs ---------- */
  const THINGS = [[() => [[G.sph(.75, 18, 14), '#ff9d1f', [0, .7, 0], [0, 0, .3], [1.15, 1, 1]], [G.cone(.16, .55, 6), '#3fa04a', [.15, 1.6, 0], [0, 0, -.7]]], () => [[G.sph(.8, 18, 14), '#e8262c', [0, .75, 0], [0, 0, 0], [1.05, .95, 1.05]], [G.cyl(.06, .06, .5, 6), '#6d4527', [0, 1.65, 0]], [G.cone(.14, .5, 6), '#5bbf4a', [.26, 1.72, 0], [0, 0, -1.2]]], () => [[G.tor(.8, .27, 24, 3.4), '#ffd23f', [0, .35, 0], [0, 0, -.1]], [G.sph(.17, 8, 6), '#6d4527', [.82, .33, 0]], [G.sph(.17, 8, 6), '#6d4527', [-.8, .2, 0]]]],
    ['#7a5a48', '#4c6a8c', '#6a7d3c'].map((c) => () => [[G.round(1.7, .5, .75, .2), c, [.15, .4, 0]], [G.cyl(.38, .42, 1, 14), c, [-.42, 1.05, 0]], [G.round(1.85, .18, .85, .08), '#2a2030', [.15, .1, 0]], [G.tor(.38, .08, 18), '#d9c9b0', [-.42, 1.55, 0], [1.57, 0, 0]], [G.box(.3, .06, .8), '#fff', [.25, .67, 0]], [G.sph(.16, 8, 6), '#1c1420', [.8, .55, .3]]])];
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffd9a0', ground: '#c98a52', props: [['drum', -10.4, -5.4, .7, -.5], ['mango', 10.8, -7.6, .8, -.7], ['mango', -10.6, -8.6, .8, -.7]] }), me = sim.ids.includes(st.me) ? st.me : sim.ids[0], n = sim.ids.length; d.solid([[G.round(20, .8, 14, .3), '#e0a066', [0, -.42, 0]]]);
    d.solid([[G.round(3, .9, 9, .2), '#5a4a6a', [0, .45, -2.2]], [G.box(2.5, .06, 8.8), '#3a3048', [0, .92, -2.2]], [G.cyl(1.9, 2.1, .9, 32), '#7a3fd0', [0, .45, 2.4]], [G.cyl(1.7, 1.7, .08, 32), '#ffe9a8', [0, .93, 2.4]]]); const bars = [...Array(9)].map(() => d.add(new THREE.Mesh(G.box(2.4, .05, .14), new THREE.MeshLambertMaterial({ color: '#8d7ba8' })), 0, .96, 0));
    const bin = (c, sign) => { const g = new THREE.Group(), b = new THREE.Mesh(bake([[G.cyl(1.8, 1.35, 1.5, 28), c, [0, .75, 0]], [G.tor(1.8, .16, 30), '#fff', [0, 1.5, 0], [1.57, 0, 0]], [G.cyl(1.65, 1.65, .06, 28), '#2a1a2e', [0, 1.4, 0]]]), d.mat), s = new THREE.Mesh(bake(sign()), d.mat); b.castShadow = true; s.position.set(0, 2.5, -.3); s.scale.setScalar(.95); g.add(b, s); st.scene.add(g); return g; }, bins = [bin('#37b24d', THINGS[0][0]), bin('#e8543c', THINGS[1][0])];
    const geos = THINGS.map((l) => l.map((f) => bake(f()))), queue = [...Array(6)].map(() => d.add(new THREE.Mesh(geos[0][0], d.mat))), fly = d.add(new THREE.Mesh(geos[0][0], d.mat)); fly.visible = false; let shift = 0, was = 0, go = null, roll = 0;
    return {
      camera: { look: [0, 1.5, -.4], tilt: .62, halfW: 8, halfH: 5.2 }, pick: ([x]) => (x < Scene.size[0] / 2 ? 0 : 1),
      event(e) { if (e.t !== 'tri') return; const q = sim.items[e.n], ok = sim.side(q.good, e.at) === e.c; if (!ok) st.float(e.id, 'Raté !', true); if (e.id !== me) return; fly.geometry = geos[q.good ? 0 : 1][q.look]; go = { t: 0, c: e.c, ok }; shift = 1; if (e.id === st.me) { if (ok) st.beat(1 + e.n % 3); else { st.beat(0, true); st.shake(.25); } } if (ok) st.burst({ x: (e.c ? 1 : -1) * 4.7, y: 1.8, z: 2 }, 6, ['#ffd23f', '#fff']); },
      update(dt, T) {
        const p = sim.p[me], left = SWAP - sim.t, k = U.clamp((sim.t - SWAP + .35) / .7, 0, 1), a = k * Math.PI; bins.forEach((b, i) => { const s = i ? 1 : -1; b.position.set(Math.cos(a) * s * 4.7, Math.sin(a) * 1.2, 2 + Math.sin(a) * s * 1.6); }); shift = Math.max(0, shift - dt * 7); if (shift > 0) roll += dt * 7 * 2; bars.forEach((b, i) => { b.position.z = -6.4 + (i * .95 + roll) % 8.55; });
        queue.forEach((o, i) => { const q = sim.items[p.n + i]; o.visible = !!q; if (!q) return; o.geometry = geos[q.good ? 0 : 1][q.look]; const j = i + shift, s = j < 1 ? 1.25 - j * .4 : .85; o.position.set(0, .98 + (i ? 0 : Math.abs(Math.sin(T * 5)) * .08), 2.4 - Math.min(1, j) * 2.4 - Math.max(0, j - 1) * 1.6); o.scale.setScalar(s); o.rotation.y = i ? .4 : Math.sin(T * 2) * .5; });
        if (go) { go.t += dt * 3.6; const m = Math.min(1, go.t), s = go.c ? 1 : -1; fly.visible = go.t < 1; fly.position.set(s * 4.7 * m, 1 + Math.sin(m * Math.PI) * 2.6 + (go.ok ? 0 : m * 1.5), 2.4 - m * .4); fly.rotation.z = -s * m * 5; if (go.t >= 1) go = null; }
        sim.ids.forEach((id, i) => { const q = sim.p[id], f = sim.t - q.last; st.place(id, (i - (n - 1) / 2) * 3.4 + (i < n / 2 ? -1.2 : 1.2), 0, -3.4, 0, 0, sim.log[id].length > 0 && !sim.log[id].at(-1) && f < OOPS); st.pilots[id].hands(...(f < .15 ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 9 + i)))); });
        st.hint(left > 0 && left < 3 ? 'Les bacs vont changer de place !' : left <= 0 && left > -2.5 ? 'C\'est inversé !' : sim.t < 4 ? 'Touche à gauche ou à droite !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'tri' && e.n === sim.log[id].length && e.n < sim.items.length && (e.c === 0 || e.c === 1) && U.when(sim, e, x) && e.at >= sim.p[id].last + REST * .8 ? { t: 'tri', id, n: e.n, c: e.c, at: e.at } : null; }
  return { id: 'tri', legal, name: 'Le Tri Fou', pick: true, picks: 2, verb: 'touche le côté gauche ou droit', keys: '1 ou 2', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Un fruit ? Touche le côté du bac vert.', 'Une chaussure ? Le côté du bac rouge.', 'À la moitié, les bacs s\'échangent !'], Sim, view, BOTS };
});
