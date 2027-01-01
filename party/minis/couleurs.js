/* Piège à Couleurs : un nom de couleur, écrit avec une autre couleur. Parfois il faut suivre le mot, parfois la peinture. 9 manches très rapides. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).couleurs = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const NAMES = ['ROUGE', 'BLEU', 'JAUNE', 'VERT'], GOOD = { tranquille: .74, sport: .88, zinzin: .96 };
  const CFG = {
    rounds: 9, ask: 3.2, show: 1, look: () => .35, make(r, m) { const word = Math.floor(r() * 4), ink = (word + 1 + Math.floor(r() * 3)) % 4, paint = m < 2 ? false : m < 4 ? true : r() < .5; return { word, ink, paint, spots: U.mix([0, 1, 2, 3], r), c: 0 }; }, // spots : la couleur de chaque ballon
    plan: (q, l, r) => ({ at: ({ tranquille: 1.15, sport: .85, zinzin: .6 })[l] + r() * 1.1, c: r() < GOOD[l] ? q.c : (q.c + 1 + Math.floor(r() * 3)) % 4 }), points: U.quick((q, c) => q.c === c),
  };
  class Sim extends U.Rounds { constructor(o) { super(o, CFG); } }
  const make = CFG.make; CFG.make = (r, m) => { const q = make(r, m); q.c = q.spots.indexOf(q.paint ? q.ink : q.word); return q; };
  /* ---------- Image : un plateau de télé ---------- */
  const COL = ['#f0262f', '#2f7df0', '#ffc61a', '#2fae4e'];
  function view(sim, st) {
    const d = U.decor(st, { sky: '#1d3a5f', ground: '#16304f', props: [], light: { HemisphereLight: ['#eef4ff', 1.8], DirectionalLight: ['#fff0d8', 1.8] } }), n = sim.ids.length, X = (i) => (i - 1.5) * 3.1; d.solid([[G.round(19, .8, 9, .3), '#2b5b8c', [0, -.42, 0]], [G.round(10.6, 4.6, .4, .25), '#ffd23f', [0, 4.1, -2.8]]]);
    const tex = (w, h, f) => canvasTex(w, h, f), pics = {}, sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 4), new THREE.MeshBasicMaterial()); sign.position.set(0, 4.1, -2.56); st.scene.add(sign); const pic = (q) => pics[[q.word, q.ink, q.paint]] || (pics[[q.word, q.ink, q.paint]] = tex(1000, 400, (c) => { c.fillStyle = q.paint ? '#fff6df' : '#ffffff'; c.fillRect(0, 0, 1000, 400); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 190px "Titan One",Fredoka,sans-serif'; c.lineWidth = 14; c.lineJoin = 'round'; c.strokeStyle = '#1c1420'; c.strokeText(NAMES[q.word], 500, 150); c.fillStyle = COL[q.ink]; c.fillText(NAMES[q.word], 500, 150); c.fillStyle = q.paint ? '#7a3fd0' : '#1c1420'; c.fillRect(0, 282, 1000, 118); c.fillStyle = '#fff'; c.font = '400 72px "Titan One",Fredoka,sans-serif'; c.fillText(q.paint ? 'Suis la PEINTURE' : 'Suis le MOT', 500, 346); }));
    const geo = COL.map((c) => bake([[G.sph(1.15, 26, 18), c, [0, 1.3, 0]], [G.sph(.26, 10, 8), '#ffffff', [-.45, 1.85, .7], [0, 0, .5], [.6, 1, .4]], [G.cyl(1.05, 1.25, .36, 28), '#fff6df', [0, .18, 0]]])), balls = [0, 1, 2, 3].map((i) => d.add(new THREE.Mesh(geo[i], d.mat), X(i), 0, 1.5)); let shown = -1;
    return {
      camera: { look: [0, 3.75, -.5], tilt: .2, halfW: 8.5, halfH: 5.1 }, pick: U.touch(balls, 1.2),
      event(e) { if (e.t === 'pick' && e.id === st.me) st.beat(1); if (e.t !== 'show') return; for (const id of sim.ids) { const p = sim.points(id, e.m); st.float(id, p ? `+${p}` : 'Raté !', !p); if (id === st.me) st.beat(p ? 3 : 0, !p); } },
      update(dt, T) {
        const m = sim.round, q = sim.qs[m], end = sim.kind === 'end', mine = sim.picks[m][st.me], look = sim.kind === 'look'; if (shown !== m) { shown = m; sign.material.map = pic(q); sign.material.needsUpdate = true; balls.forEach((b, i) => { b.geometry = geo[q.spots[i]]; }); } sign.scale.setScalar(look ? .4 + sim.k / .35 * .6 : 1);
        balls.forEach((b, i) => { const hit = end && i === q.c; b.position.y = hit ? Math.abs(Math.sin(T * 9)) * .6 : 0; b.scale.setScalar(end && !hit ? .65 : mine && mine.c === i ? 1.2 : 1); });
        sim.ids.forEach((id, i) => { const a = sim.picks[m][id], good = end && a && a.c === q.c; st.place(id, (i < n / 2 ? -1 : 1) * (n === 2 ? 7.1 : i % 2 ? 6.5 : 7.8), good ? Math.abs(Math.sin(T * 9)) * .4 : 0, n === 2 ? 1 : i % 2 ? -.2 : 1.7, 0, 0, false); st.pilots[id].hands(...(good ? U.HANDS.up : U.HANDS.run(Math.sin(T * 3 + i)))); });
        st.hint(m === 2 && !end ? 'Maintenant, regarde la peinture !' : m === 0 && !end ? 'Touche la bonne couleur !' : '');
      },
    };
  }
  return { id: 'couleurs', legal: U.Rounds.legal, name: 'Piège à Couleurs', pick: true, verb: 'touche la bonne couleur', keys: '1, 2, 3 ou 4', stick: false, unit: U.pts, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(CFG.ask - sim.k)) : null), rules: ['Un mot est écrit avec une drôle de couleur.', '« Suis le MOT » : touche la couleur écrite.', '« Suis la PEINTURE » : touche la couleur de l\'encre.'], Sim, view };
});
