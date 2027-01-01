/* Freine ! : un chariot file vers le vide. Un seul appui pour freiner, le plus près possible du bord. 5 essais, de plus en plus rapides, parfois sur la glace. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).frein = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const L = 19, GO = 1, GOOD = { tranquille: .2, sport: .13, zinzin: .07 }, gap = (q, at) => L - q.v * (at - GO) - q.v * q.v / 2 / q.a, place = (q, at, k) => { const b = at === undefined ? 1e9 : at, t = Math.max(0, Math.min(k, b) - GO), s = U.clamp(k - b, 0, q.v / q.a); return q.v * t + q.v * s - q.a * s * s / 2; }; // où en est le chariot
  const CFG = {
    rounds: 5, len: 6.2, from: GO + .05, make: (r, m) => { const ice = m === 2 || m === 4; return { v: 7 + m * 1.1 + r() * 1.5, a: ice ? 10 + r() * 2 : 17 + r() * 4, ice }; },
    plan: (q, l, r) => GO + (L - q.v * q.v / 2 / q.a) / q.v - .05 - GOOD[l] * .35 + (r() + r() - 1) * GOOD[l] * 1.5,
    value: (q, at) => { const g = gap(q, at); return g < 0 ? 0 : Math.max(5, Math.round(100 - g * 11)); }, seen: (q, a) => (a ? a.at + q.v / q.a + .2 : 9),
  };
  class Sim extends U.Tries { constructor(o) { super(o, CFG); } }
  /* ---------- Image : quatre rails au bord de la falaise ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffcf9a', ground: null }), n = sim.ids.length, Z = (i) => (i - (n - 1) / 2) * 2.1, X0 = -10.5; d.flat(200, 120, { color: '#4aa3c7' }, 0, -24, -20);
    d.solid([[G.round(L + 9, 12, n * 2.1 + 3, .4), '#b0623f', [X0 + L / 2 - 4.5, -6.1, 0]], [G.round(L + 9.2, .5, n * 2.1 + 3.2, .2), '#e0a860', [X0 + L / 2 - 4.5, -.22, 0]], [G.box(.35, .06, n * 2.1 + 3), '#ff2f3f', [X0 + L - .2, .06, 0]], [G.box(.35, .05, n * 2.1 + 3), '#ffffff', [X0 + L - .55, .06, 0]]]);
    const rails = []; for (let i = 0; i < n; i++) { for (const s of [-.45, .45]) rails.push([G.box(L + 8, .1, .1), '#6c6a78', [X0 + L / 2 - 4, .1, Z(i) + s]]); for (let j = 0; j < 20; j++) rails.push([G.box(.3, .06, 1.3), '#7a4f30', [X0 - 6 + j * 1.3, .04, Z(i)]]); } d.solid(rails); for (const [k, x, z, s] of [['mango', -9, -n - 2.3, .8], ['lamp', -3, -n - 1.6, .8], ['mango', 2.4, -n - 2.3, .7]]) d.solid([[SCENERY[k](), '#fff']], x, 0, z).scale.setScalar(s); const ice = d.flat(L, n * 2.1 + 2.4, { color: '#bfeaff', transparent: true, opacity: .8 }, X0 + L / 2 - .6, .05, 0);
    const cart = Object.fromEntries(sim.ids.map((id) => [id, d.add(new THREE.Mesh(bake([[G.round(1.7, .75, 1.25, .15), st.info[id].kart, [0, .72, 0]], [G.box(1.4, .1, .95), '#2a2030', [0, 1.1, 0]], ...[-.5, .5].flatMap((x) => [-.55, .55].map((z) => [G.cyl(.28, .28, .12, 14), '#2a2030', [x, .36, z], [Math.PI / 2, 0, 0]]))]), d.mat))])); let said = -1;
    return {
      camera: { look: [2, .6, 0], tilt: .52, halfW: 13, halfH: 3.6 + n * .4 },
      event(e) { if (e.t === 'tap' && e.id === st.me) st.beat(2); },
      update(dt, T) {
        const m = sim.m, q = sim.qs[m], k = sim.k; ice.visible = q.ice;
        sim.ids.forEach((id, i) => { const a = sim.picks[m][id], x = place(q, a && a.at, k), fall = Math.max(0, x - L), f = fall / q.v, c = cart[id], stop = a && k > a.at + q.v / q.a, good = stop && gap(q, a.at) >= 0; c.position.set(X0 + Math.min(x, L + 3), -f * f * 16, Z(i)); c.rotation.z = -Math.min(1.4, f * 2.4) + (a && !stop ? .07 : 0); c.visible = f < 1.3; st.place(id, c.position.x - .1, c.position.y + .55, Z(i), Math.PI / 2, 0, false); st.pilots[id].root.visible = f < 1.3; st.pilots[id].hands(...(f || (k < GO + .3 && k > GO) || good ? U.HANDS.up : U.HANDS.hold)); });
        const s = m * 10 + 1; if (said !== s && sim.ids.every((id) => { const a = sim.picks[m][id]; return a ? k > a.at + q.v / q.a + .15 : place(q, undefined, k) > L + 1; })) { said = s; for (const id of sim.ids) { const a = sim.picks[m][id], g = a ? gap(q, a.at) : -1; st.float(id, g < 0 ? 'Plouf !' : `+${sim.points(id, m)}`, g < 0); if (id === st.me) st.beat(g < 0 ? 0 : 3, g < 0); } }
        st.hint(k < GO ? (q.ice ? 'Attention, ça glisse !' : m ? 'Encore plus vite !' : 'Freine le plus près du bord !') : m < 2 && !sim.picks[m][st.me] ? 'Appuie pour freiner !' : '');
      },
    };
  }
  return { id: 'frein', legal: U.Tries.legal, name: 'Freine !', button: 'Freiner', tap: true, stick: false, unit: U.pts, rules: ['Ton chariot fonce vers le vide.', 'Appuie une fois pour freiner.', 'Le plus près du bord gagne, mais ne tombe pas !'], Sim, view };
});
