/* Chacun Son Coffre : 5 manches. Quatre coffres, leur prix est écrit dessus. Tout le monde choisit en secret : seul sur un coffre, on gagne tout ; à plusieurs, rien.
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).coffres = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const SETS = [[7, 5, 3, 2], [8, 6, 4, 2], [9, 5, 4, 3], [10, 6, 5, 2], [12, 8, 5, 3]];
  const CFG = {
    rounds: 5, ask: 6, show: 2.8, look: () => 1, make: (r, m) => ({ v: U.mix(SETS[m].slice(), r) }),
    // Tranquille choisit au hasard ; les autres visent plus souvent les gros coffres, mais pas toujours.
    plan(q, level, r) { const pow = { tranquille: 0, sport: .9, zinzin: 1.8 }[level], w = q.v.map((v) => v ** pow); let k = r() * w.reduce((a, b) => a + b), c = 0; while (c < 3 && (k -= w[c]) > 0) c++; return { at: 1.4 + r() * 3, c }; },
    points: (sim, id, m) => { const c = sim.picks[m][id].c; return Object.values(sim.picks[m]).filter((p) => p.c === c).length === 1 ? sim.qs[m].v[c] : 0; },
  };
  class Sim extends U.Rounds { constructor(o) { super(o, CFG); } }

  /* ---------- Image : la plage des pirates ---------- */
  const COLORS = ['#e8262c', '#2f7df0', '#ffc21f', '#2fae4e'];
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffd08a', ground: '#24b3cf', props: [['palm', -8.6, -3.2, 1], ['palm', 9, -3.6, 1.15], ['wreck', 0, -13, 1.1, -.6], ['rock', -10.5, 1, .7], ['rock', 10.8, .6, .6], ['parasol', 6.6, -4.2, .8]] }), n = sim.ids.length;
    d.solid([[G.cyl(1, 1.05, .9, 60), '#f7dc97', [0, -.46, 0], [0, 0, 0], [14, 1, 7.4]], [G.cyl(1, 1.04, .3, 60), '#c8f3f2', [0, -.8, 0], [0, 0, 0], [15.2, 1, 8.6]]]);
    const sign = (v, c) => canvasTex(256, 160, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = c; x.fillRect(0, 0, w, 14); x.fillRect(0, h - 14, w, 14); x.font = '400 104px "Titan One",Fredoka,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#2a1a2e'; x.fillText(String(v), w / 2 - 30, h / 2 + 6); x.fillStyle = '#ffc21f'; x.strokeStyle = '#a35f00'; x.lineWidth = 8; x.beginPath(); x.arc(w / 2 + 68, h / 2, 34, 0, 7); x.fill(); x.stroke(); });
    const chests = COLORS.map((c, i) => { const g = new THREE.Group(), body = new THREE.Mesh(bake([[G.round(2, 1, 1.4, .14), '#9a5b2c', [0, .5, 0]], [G.round(2.08, .2, 1.48, .06), '#ffc83a', [0, .92, 0]], [G.round(.2, 1.04, 1.48, .06), '#ffc83a', [-.72, .5, 0]], [G.round(.2, 1.04, 1.48, .06), '#ffc83a', [.72, .5, 0]]]), d.mat), lid = new THREE.Group(), top = new THREE.Mesh(bake([[G.cyl(.72, .72, 1.98, 22), c, [0, 0, .7], [0, 0, Math.PI / 2], [.72, 1, 1]], [G.cyl(.75, .75, .2, 22), '#ffc83a', [-.72, 0, .7], [0, 0, Math.PI / 2], [.72, 1, 1]], [G.cyl(.75, .75, .2, 22), '#ffc83a', [.72, 0, .7], [0, 0, Math.PI / 2], [.72, 1, 1]]]), d.mat), gold = new THREE.Mesh(bake([...Array(9)].map((_, k) => [G.sph(.3, 10, 8), k % 2 ? '#ffd94a' : '#ffbe1a', [(k % 5 - 2) * .34, .95 + (k % 3) * .08, (k % 3 - 1) * .3]])), d.mat); const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.06), new THREE.MeshBasicMaterial({ map: null })); tag.position.set(0, 2.2, -.3); tag.rotation.x = -.3; lid.position.set(0, 1, -.7); lid.add(top); for (const m of [body, top, gold]) m.castShadow = true; g.add(body, lid, gold, tag); g.position.set((i - 1.5) * 3.5, 0, -1.2); st.scene.add(g); return { g, lid, gold, tag, open: 0, position: g.position }; });
    const where = {}; sim.ids.forEach((id, i) => { where[id] = (i - (n - 1) / 2) * 2.6; }); let shown = -1;
    return {
      camera: { look: [0, 1.75, .6], tilt: .5, halfW: 7.8, halfH: 4.2 }, pick: U.touch(chests, 1),
      event(e) { if (e.t === 'pick' && e.id === st.me) st.beat(1); if (e.t !== 'show') return; for (const id of sim.ids) { const p = sim.points(id, e.m), q = sim.picks[e.m][id], same = q ? sim.ids.filter((o) => (sim.picks[e.m][o] || {}).c === q.c) : []; /* le pilote court encore vers son coffre : le texte l'y attend */ st.float(id, p ? `+${p}` : q ? 'Zut !' : 'Pas choisi !', !p, q && { x: chests[q.c].position.x + (same.indexOf(id) - (same.length - 1) / 2) * .95, z: .6 }); if (id === st.me) { if (p) { st.beat(2); setTimeout(() => st.beat(3), 130); } else st.beat(0, true); } } chests.forEach((c, i) => { if (sim.ids.filter((id) => (sim.picks[e.m][id] || {}).c === i).length === 1) st.burst({ x: c.position.x, y: 1.2, z: c.position.z }, 16, ['#ffd94a', '#fff3b0']); }); },
      update(dt, T) {
        const m = sim.round, end = sim.kind === 'end', picks = sim.picks[m], mine = picks[st.me]; if (shown !== m) { shown = m; chests.forEach((c, i) => { if (c.tag.material.map) c.tag.material.map.dispose(); c.tag.material.map = sign(sim.qs[m].v[i], COLORS[i]); c.tag.material.needsUpdate = true; }); }
        chests.forEach((c, i) => { const who = sim.ids.filter((id) => (picks[id] || {}).c === i), won = end && who.length === 1; c.open += ((won ? 1 : 0) - c.open) * Math.min(1, dt * 9); c.lid.rotation.x = -c.open * 1.5; c.gold.visible = c.open > .1; const sel = mine && mine.c === i && !end; c.g.scale.setScalar(sel ? 1.12 : 1); c.g.rotation.z = end && who.length > 1 && sim.k < .8 ? Math.sin(T * 40) * .06 : sim.kind === 'ask' && !mine ? Math.sin(T * 3 + i) * .015 : 0; });
        sim.ids.forEach((id, i) => { const p = picks[id], at = end && p, same = at ? sim.ids.filter((o) => (picks[o] || {}).c === p.c) : [], off = at ? (same.indexOf(id) - (same.length - 1) / 2) * .95 : 0, k = at ? Math.min(1, sim.k * 3) : 0, x = where[id] + (at ? (chests[p.c].position.x + off - where[id]) * k : 0), z = 3.7 - (at ? 3.1 * k : 0), won = at && same.length === 1; st.place(id, x, won && k === 1 ? Math.abs(Math.sin(T * 9)) * .4 : 0, z, at && k === 1 ? 0 : Math.PI, at && k < 1 ? 1 : 0, false); st.pilots[id].hands(...(won ? U.HANDS.up : at && same.length > 1 ? U.HANDS.sad : U.HANDS.run(Math.sin(T * 4 + i)))); st.tag(id, sim.kind === 'ask' && p ? '✔' : '', 'good'); });
        st.hint(end ? (mine && sim.points(st.me, m) ? `Tout pour toi : +${sim.points(st.me, m)} !` : mine ? 'Vous étiez plusieurs : rien !' : '') : mine ? 'Les autres choisissent…' : m < 2 ? 'Choisis : sois seul dessus !' : 'Touche un coffre !');
      },
    };
  }
  return { id: 'coffres', legal: U.Rounds.legal, name: 'Chacun Son Coffre', pick: true, verb: 'touche un coffre', keys: '1, 2, 3 ou 4', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(CFG.ask - sim.k)) : null), rules: ['Choisis un coffre en secret.', 'Seul dessus : tu gagnes ses points.', 'À plusieurs : personne ne gagne rien !'], Sim, view };
});
