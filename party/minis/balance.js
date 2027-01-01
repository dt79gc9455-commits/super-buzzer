/* Le Plus Lourd : trois balances comparent quatre objets. Il faut trouver le plus lourd des quatre (ou le plus léger). 5 manches. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).balance = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const THINGS = ['cupcake', 'donut', 'drum', 'pyramid', 'snowman', 'lolly', 'mango', 'bear', 'tyres', 'lantern', 'rock', 'sundae'], GOOD = { tranquille: .66, sport: .85, zinzin: .96 };
  const CFG = {
    rounds: 5, ask: 9, show: 2, look: () => .4,
    make(r, m) { const l = U.mix(THINGS.slice(), r).slice(0, 4), w = U.mix([1, 2, 3, 4], r), light = m === 2 || m === 4, best = (a, b) => ((w[a] > w[b]) !== light ? a : b), p = U.mix([0, 1, 2, 3], r), pairs = m % 2 ? [[p[0], p[1]], [best(p[0], p[1]), p[2]], [best(best(p[0], p[1]), p[2]), p[3]]] : [[p[0], p[1]], [p[2], p[3]], [best(p[0], p[1]), best(p[2], p[3])]]; return { l, w, light, pairs: U.mix(pairs, r).map((q) => (r() < .5 ? q : [q[1], q[0]])), c: w.indexOf(light ? 1 : 4) }; }, // trois pesées suffisent toujours
    plan: (q, l, r) => ({ at: ({ tranquille: 4, sport: 2.8, zinzin: 1.8 })[l] + r() * 2.8, c: r() < GOOD[l] ? q.c : (q.c + 1 + Math.floor(r() * 3)) % 4 }), points: U.quick((q, c) => q.c === c),
  };
  class Sim extends U.Rounds { constructor(o) { super(o, CFG); } }
  /* ---------- Image : l'étal du marché ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#bfe9f5', ground: '#d9a86a', props: [['stall', -10, -6.6, .8, -.4], ['stall', 10, -6.6, .8, -.4]] }), n = sim.ids.length, X = (i) => (i - 1.5) * 3; d.solid([[G.round(20, .8, 11, .3), '#b9743f', [0, -.42, 0]], [G.round(15.4, 1, 2.6, .2), '#7a4a2a', [0, .9, -2.6]], [G.round(15.8, .2, 3, .08), '#f0c98a', [0, 1.45, -2.6]]]);
    const scales = [0, 1, 2].map((i) => { const g = new THREE.Group(), base = new THREE.Mesh(bake([[G.cone(.75, .5, 20), '#e8262c', [0, .2, 0]], [G.cyl(.1, .1, 1.7, 8), '#ffd23f', [0, 1, 0]], [G.sph(.18, 10, 8), '#ffd23f', [0, 1.9, 0]]]), d.mat), beam = new THREE.Mesh(G.box(3.1, .12, .16), new THREE.MeshLambertMaterial({ color: '#ffd23f' })), pans = [0, 1].map(() => new THREE.Mesh(bake([[G.cyl(.78, .6, .14, 24), '#fff6df', [0, 0, 0]], [G.cyl(.03, .03, .55, 5), '#b98a2a', [-.6, .33, 0], [0, 0, -.9]], [G.cyl(.03, .03, .55, 5), '#b98a2a', [.6, .33, 0], [0, 0, .9]]]), d.mat)), items = [0, 1].map(() => new THREE.Mesh(new THREE.BufferGeometry(), d.mat)); beam.position.y = 1.85; g.add(base, beam, ...pans, ...items); g.position.set((i - 1) * 5, 1.55, -2.6); st.scene.add(g); return { beam, pans, items }; });
    const stands = [0, 1, 2, 3].map((i) => d.solid([[G.cyl(1.15, 1.3, .4, 28), ['#e8262c', '#2f7df0', '#ffc21f', '#2fae4e'][i], [0, .2, 0]], [G.cyl(1, 1, .06, 28), '#fff6df', [0, .42, 0]]], X(i), 0, 2)), things = stands.map(() => d.add(new THREE.Mesh(new THREE.BufferGeometry(), d.mat))); let shown = -1;
    const model = (k) => { const g = SCENERY[k](); g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), f = 1.75 / Math.max(s.y, Math.hypot(s.x, s.z) * .8); g.translate(-c.x, -b.min.y, -c.z); g.scale(f, f, f); return g; };
    return {
      camera: { look: [0, 2.75, -.4], tilt: .22, halfW: 8.6, halfH: 4.9 }, pick: U.touch(stands, 1.2),
      event(e) { if (e.t === 'pick' && e.id === st.me) st.beat(1); if (e.t !== 'show') return; for (const id of sim.ids) { const p = sim.points(id, e.m); st.float(id, p ? `+${p}` : 'Raté !', !p); if (id === st.me) st.beat(p ? 3 : 0, !p); } },
      update(dt, T) {
        const m = sim.round, q = sim.qs[m], end = sim.kind === 'end', mine = sim.picks[m][st.me]; if (shown !== m) { shown = m; const g = q.l.map(model); g.forEach((o, i) => { things[i].geometry = o; }); scales.forEach((s, i) => s.items.forEach((o, j) => { o.geometry = g[q.pairs[i][j]]; })); } const tip = Math.min(1, sim.kind === 'look' ? sim.k / .4 : 1);
        scales.forEach((s, i) => { const [a, b] = q.pairs[i], r = (q.w[a] > q.w[b] ? 1 : -1) * .3 * tip + Math.sin(T * 2 + i) * .012; s.beam.rotation.z = r; [-1, 1].forEach((k, j) => { const x = Math.cos(r) * 1.45 * k, y = 1.85 + Math.sin(r) * 1.45 * k - .62; s.pans[j].position.set(x, y, 0); s.items[j].position.set(x, y + .08, 0); s.items[j].scale.setScalar(.72); }); });
        things.forEach((o, i) => { const good = end && i === q.c, off = end && !good; o.position.set(X(i), .45 + (good ? Math.abs(Math.sin(T * 8)) * .5 : 0), 2); o.rotation.y = Math.sin(T * .8 + i) * .4; o.scale.setScalar((off ? .6 : 1) * (mine && mine.c === i && !end ? 1.2 : 1)); stands[i].scale.setScalar(mine && mine.c === i ? 1.15 : 1); });
        sim.ids.forEach((id, i) => { const a = sim.picks[m][id], good = end && a && a.c === q.c; st.place(id, (i < n / 2 ? -1 : 1) * (n === 2 ? 7 : i % 2 ? 6.5 : 7.9), good ? Math.abs(Math.sin(T * 9)) * .4 : 0, i % 2 ? .6 : 2.2, 0, 0, false); st.pilots[id].hands(...(good ? U.HANDS.up : U.HANDS.run(Math.sin(T * 3 + i)))); st.tag(id, a && !end ? 'Choisi !' : ''); });
        st.hint(end ? '' : q.light ? 'Touche le plus LÉGER' : 'Touche le plus LOURD');
      },
    };
  }
  return { id: 'balance', legal: U.Rounds.legal, name: 'Le Plus Lourd', pick: true, verb: 'touche le bon objet', keys: '1, 2, 3 ou 4', stick: false, unit: U.pts, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(CFG.ask - sim.k)) : null), rules: ['Regarde les trois balances.', 'Le plus lourd fait descendre son plateau.', 'Touche le plus lourd… ou le plus léger, lis bien !'], Sim, view };
});
