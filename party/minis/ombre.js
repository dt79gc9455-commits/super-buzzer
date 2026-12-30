/* À Qui l'Ombre ? : une ombre tourne sur le drap. On touche l'objet à qui elle est. 6 manches.
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).ombre = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const SETS = [['palm', 'pine', 'jungleTree', 'cypres'], ['lamp', 'torch', 'lantern', 'tiki'], ['lolly', 'cupcake', 'sundae', 'cane'], ['cabin', 'lodge', 'marquee', 'stall'], ['lighthouse', 'spire', 'pyramid', 'igloo'], ['bear', 'snowman', 'gum', 'drum'], ['donut', 'tyres', 'wreck', 'carousel'], ['parasol', 'fern', 'rock', 'ice']], GOOD = { tranquille: .68, sport: .86, zinzin: .96 };
  const CFG = {
    rounds: 6, ask: 5, show: 1.8, look: () => .8,
    make(r, m) { const n = m < 4 ? Math.floor(r() * SETS.length) : -1, l = n < 0 ? U.mix(SETS.map((s) => s[Math.floor(r() * 4)]), r).slice(0, 4) : U.mix(SETS[n].slice(), r); return { l, c: Math.floor(r() * 4), turn: (r() < .5 ? -1 : 1) * (.7 + r() * .5), from: r() * 6.28, flip: m % 3 === 2 }; }, // flip : l'ombre a la tête en bas
    plan: (q, level, r) => ({ at: ({ tranquille: 2.1, sport: 1.5, zinzin: 1.05 })[level] + r() * 1.5, c: r() < GOOD[level] ? q.c : (q.c + 1 + Math.floor(r() * 3)) % 4 }), points: U.quick((q, c) => q.c === c),
  };
  class Sim extends U.Rounds { constructor(o) { super(o, CFG); } }

  /* ---------- Image : un petit théâtre d'ombres ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#3a2358', ground: '#2a1844', props: [], light: { HemisphereLight: ['#f3e6ff', 1.5], DirectionalLight: ['#ffe9c0', 1.9] } }), n = sim.ids.length, X = (i) => (i - 1.5) * 3.7;
    d.solid([[G.round(19, .8, 9, .3), '#8a4b2c', [0, -.42, 0]], ...[...Array(9)].map((_, i) => [G.box(18.6, .02, .05), '#6d3820', [0, 0, -4 + i]])]); d.solid([[G.round(8.6, 5.6, .3, .12), '#7a3fd0', [0, 3.5, -3.4]], [G.round(7.6, 4.7, .2, .08), '#fff6df', [0, 3.5, -3.25]], ...[-1, 1].flatMap((k) => [[G.cyl(.62, .8, 6.6, 12), '#d8265e', [k * 4.9, 3.3, -3.3]], [G.cyl(.4, .55, 6.6, 10), '#a81648', [k * 5.6, 3.3, -3.5]]]), [G.round(12.4, .8, .8, .2), '#ffc93c', [0, 6.7, -3.3]]]);
    const stands = [0, 1, 2, 3].map((i) => d.solid([[G.cyl(1.15, 1.3, .5, 28), ['#e8262c', '#2f7df0', '#ffc21f', '#2fae4e'][i], [0, .25, 0]], [G.cyl(1, 1, .06, 28), '#fff6df', [0, .52, 0]]], X(i), 0, 2)), things = stands.map(() => { const m = d.add(new THREE.Mesh(new THREE.BufferGeometry(), d.mat)); return m; });
    const dark = new THREE.MeshBasicMaterial({ color: '#2b1738' }), shade = new THREE.Group(), body = new THREE.Mesh(new THREE.BufferGeometry(), dark); shade.add(body); shade.position.set(0, 3.5, -3.02); shade.scale.set(1.25, 1.25, .02); st.scene.add(shade); let shown = -1;
    const model = (k) => { const g = (SCENERY[k] || SCENERY.rock)(); g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), f = 2.7 / Math.max(s.y, Math.hypot(s.x, s.z) * .92); g.translate(-c.x, -c.y, -c.z); g.scale(f, f, f); return [g, s.y * f / 2]; };
    return {
      camera: { look: [0, 3.5, -.4], tilt: .24, halfW: 8.3, halfH: 4.7 }, pick: U.touch(stands, 1.6),
      event(e) { if (e.t === 'pick' && e.id === st.me) st.beat(1); if (e.t !== 'show') return; for (const id of sim.ids) { const p = sim.points(id, e.m); st.float(id, p ? `+${p}` : 'Raté !', !p); if (id === st.me) { if (p) st.beat(3); else st.beat(0, true); } } },
      update(dt, T) {
        const m = sim.round, q = sim.qs[m], end = sim.kind === 'end', mine = sim.picks[m][st.me]; if (shown !== m) { shown = m; q.l.forEach((k, i) => { const [g, h] = model(k); things[i].geometry.dispose(); things[i].geometry = g; things[i].userData.h = h; }); body.geometry = things[q.c].geometry; }
        const k = sim.kind === 'look' ? sim.k / .8 : 1; shade.visible = !end; shade.scale.setScalar(1.25 * k); shade.scale.z = .02; shade.rotation.z = q.flip ? Math.PI : 0; body.rotation.y = q.from + sim.t * q.turn;
        things.forEach((o, i) => { const good = end && i === q.c, off = end && !good; o.position.set(X(i), .58 + o.userData.h + (good ? Math.abs(Math.sin(T * 8)) * .5 : 0), 2); o.rotation.y = Math.sin(T * .8 + i) * .5; o.scale.setScalar((off ? .55 : 1) * (mine && mine.c === i && !end ? 1.18 : 1)); stands[i].scale.setScalar(mine && mine.c === i ? 1.15 : 1); });
        sim.ids.forEach((id, i) => { const a = sim.picks[m][id], good = end && a && a.c === q.c; st.place(id, (i < n / 2 ? -1 : 1) * (n === 2 ? 7 : i % 2 ? 6.6 : 8.2), good ? Math.abs(Math.sin(T * 9)) * .4 : 0, i % 2 ? -1.4 : -.4, 0, 0, false); st.pilots[id].hands(...(good ? U.HANDS.up : U.HANDS.run(Math.sin(T * 3 + i)))); st.tag(id, a && !end ? 'Choisi !' : ''); });
        st.hint(end ? '' : sim.t < 6 ? 'À qui est cette ombre ?' : q.flip && !mine ? 'Attention, elle a la tête en bas !' : '');
      },
    };
  }
  return { id: 'ombre', legal: U.Rounds.legal, name: 'À Qui l\'Ombre ?', pick: true, verb: 'touche le bon objet', keys: '1, 2, 3 ou 4', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(CFG.ask - sim.k)) : null), rules: ['Une ombre tourne sur le drap.', 'Touche l\'objet à qui elle est.', 'Le plus rapide a plus de points.'], Sim, view };
});
