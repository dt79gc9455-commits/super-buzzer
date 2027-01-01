/* En Plein Mille : le viseur se promène tout seul sur la cible. Un appui tire la flèche. 6 flèches, et la cible finit par bouger aussi. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).cible = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const ERR = { tranquille: .16, sport: .095, zinzin: .05 }, aim = (q, k) => [Math.sin(k * q.w + q.a) * 2.9, Math.sin(k * q.w * q.f + q.b) * 1.9], spot = (q, k) => [q.move ? Math.sin(k * 1.5 + q.b) * q.move : 0, 0], off = (q, at) => { const [x, y] = aim(q, at), [u, v] = spot(q, at); return Math.hypot(x - u, y - v); };
  const CFG = {
    rounds: 6, len: 5.4, from: .7, make: (r, m) => ({ w: 1.5 + m * .17 + r() * .3, f: 1.37 + r() * .5, a: r() * 6.28, b: r() * 6.28, move: m < 3 ? 0 : .7 + m * .2 }),
    plan: (q, l, r) => { let best = 1, v = 99; for (let k = .9 + r() * .8; k < 4.5; k += .02) { const o = off(q, k) + k * .06; if (o < v) { v = o; best = k; } } return Math.max(.72, best + (r() + r() - 1) * ERR[l] * 2); },
    value: (q, at) => { const o = off(q, at); return o > 2.1 ? 0 : o < .2 ? 50 : Math.max(5, Math.round(44 - o * 19)); },
  };
  class Sim extends U.Tries { constructor(o) { super(o, CFG); } }
  /* ---------- Image : une clairière, une grande cible ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#b8ecff', ground: '#7cc957', props: [['jungleTree', -8.6, -6, .8, -.4], ['jungleTree', 8.6, -6.4, .9, -.4], ['mango', -5.8, -7.6, .8, -.4], ['mango', 5.8, -7.8, .8, -.4]] }), n = sim.ids.length, Y = 4; d.solid([[G.round(19, .8, 11, .3), '#a5dc72', [0, -.42, 0]]]);
    const board = d.solid([...[[2.1, '#ffffff'], [1.7, '#2a2440'], [1.3, '#2f7df0'], [.9, '#e8262c'], [.5, '#ffc21f'], [.2, '#fff6df']].map(([r, c], i) => [G.cyl(r, r, .16, 44), c, [0, 0, i * .05], [Math.PI / 2, 0, 0]]), [G.tor(2.14, .13, 44), '#8a5a37', [0, 0, 0]], [G.cyl(.12, .12, 4, 8), '#8a5a37', [-1, -2.6, -.3], [.12, 0, .1]], [G.cyl(.12, .12, 4, 8), '#8a5a37', [1, -2.6, -.3], [.12, 0, -.1]]], 0, Y, -2.5);
    const sight = new THREE.Group(), red = new THREE.MeshBasicMaterial({ color: '#ff12c4' }); sight.add(new THREE.Mesh(new THREE.TorusGeometry(.48, .08, 8, 36), red), ...[0, 1, 2, 3].map((i) => { const b = new THREE.Mesh(G.box(.5, .1, .05), red); b.rotation.z = i * Math.PI / 2; b.position.set(Math.cos(i * Math.PI / 2) * .62, Math.sin(i * Math.PI / 2) * .62, 0); return b; })); st.scene.add(sight);
    const arrow = Object.fromEntries(sim.ids.map((id) => [id, d.add(new THREE.Mesh(bake([[G.cyl(.05, .05, 1.5, 7), '#8a5a37', [0, 0, .75], [Math.PI / 2, 0, 0]], [G.cone(.22, .5, 4), st.info[id].kart, [0, 0, 1.45], [-Math.PI / 2, 0, 0]], [G.sph(.17, 10, 8), st.info[id].kart, [0, 0, 1.75]]]), d.mat))]));
    return {
      camera: { look: [.9, 2.85, -1], tilt: .14, halfW: 8.4, halfH: 4.7 },
      event(e) { if (e.t !== 'tap') return; const p = sim.points(e.id, e.i); setTimeout(() => { st.float(e.id, p === 50 ? 'En plein mille !' : p ? `+${p}` : 'À côté !', !p); if (e.id === st.me) st.beat(p === 50 ? 3 : p ? 2 : 0, !p); }, 320); if (e.id === st.me) st.beat(1); },
      update(dt, T) {
        const m = sim.m, q = sim.qs[m], k = sim.k, [bx, by] = spot(q, k), mine = sim.picks[m][st.me], [x, y] = aim(q, k); board.position.set(bx, Y + by, -2.5); sight.visible = !mine && k < CFG.len - .6; sight.position.set(x, Y + y, -1.7); red.color.set(off(q, k) < .5 ? '#25e06a' : '#ff12c4');
        sim.ids.forEach((id, i) => { const a = sim.picks[m][id], o = arrow[id], px = (i < n / 2 ? -1 : 1) * (n === 2 ? 5 : i % 2 ? 3.6 : 5.8), pz = n === 2 ? 1.4 : i % 2 ? 2.2 : 1; o.visible = !!a; if (a) { const f = U.clamp((k - a.at) / .3, 0, 1), [ax, ay] = aim(q, a.at), [u, v] = spot(q, a.at), hit = off(q, a.at) < 2.2; const tx = ax + (hit ? bx - u : 0), ty = Y + ay + (hit ? by - v : 0), tz = hit ? -2.25 : -7; o.position.set(px + (tx - px) * f, 1.5 + (ty - 1.5) * f, pz + (tz - pz) * f); } const s = a && k - a.at < .35; st.place(id, px, 0, pz, Math.PI + (px > 0 ? .5 : -.5), 0, false); st.pilots[id].hands(...(s ? U.HANDS.up : U.HANDS.hold)); });
        st.hint(m === 0 && !mine ? 'Appuie quand le viseur est au milieu !' : m === 3 && k < 2 ? 'Maintenant, la cible bouge !' : '');
      },
    };
  }
  return { id: 'cible', legal: U.Tries.legal, name: 'En Plein Mille', button: 'Tirer', tap: true, stick: false, unit: U.pts, rules: ['Le viseur bouge tout seul.', 'Appuie quand il passe au milieu de la cible.', 'Tu as 6 flèches, et la cible va bouger !'], Sim, view };
});
