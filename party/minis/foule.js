/* Trouve-Moi ! : un petit monstre est recherché. On le retrouve dans la foule et on le touche ; un seul essai par manche. 5 manches.
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).foule = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const N = 20, LOOK = 1.7, COLORS = 5, HATS = 4, GOOD = { tranquille: .72, sport: .87, zinzin: .96 };
  const CFG = {
    rounds: 5, ask: 6.4, show: 2, look: () => LOOK, choices: N,
    make(r, m) { // de plus en plus de sosies : une seule chose change
      const one = () => [Math.floor(r() * COLORS), Math.floor(r() * HATS), Math.floor(r() * 2)], star = one(), same = (a, b) => a.every((v, i) => v === b[i]), l = []; while (l.length < N) { let a = one(); if (r() < .25 + m * .14) { a = star.slice(); const k = Math.floor(r() * 3); a[k] = (a[k] + 1 + Math.floor(r() * ([COLORS, HATS, 2][k] - 1))) % [COLORS, HATS, 2][k]; } if (!same(a, star)) l.push(a); }
      const c = Math.floor(r() * N); l[c] = star; return { l, c, star, spots: U.mix([...Array(N).keys()], r), go: l.map(() => [r() * 6.28, .5 + r() * .6 + m * .15, r() * 6.28]) };
    },
    plan: (q, level, r) => ({ at: ({ tranquille: 2.9, sport: 2.1, zinzin: 1.4 })[level] + r() * 2.3, c: r() < GOOD[level] ? q.c : (q.c + 1 + Math.floor(r() * (N - 1))) % N }), points: U.quick((q, c) => q.c === c),
  };
  class Sim extends U.Rounds { constructor(o) { super(o, CFG); } }
  const spot = (q, i, t) => { const s = q.spots[i], [a, w, b] = q.go[i]; return [-3.1 + (s % 5) * 2.55 + Math.sin(t * w + a) * .6, -3.9 + Math.floor(s / 5) * 2.2 + Math.cos(t * w * .8 + b) * .45]; };

  /* ---------- Image : la place un jour de fête ---------- */
  const SKIN = ['#ff5a4e', '#3f8dff', '#ffc62b', '#43bf5a', '#a45be8'];
  function monster([c, hat, specs]) {
    const l = [[G.cap(.5, .55), SKIN[c], [0, .75, 0]], [G.sph(.34, 12, 9), '#fff3df', [0, .62, .3], [0, 0, 0], [1, 1.1, .6]], ...[-1, 1].flatMap((k) => [[G.sph(.17, 10, 8), '#fff', [k * .2, 1.12, .4]], [G.sph(.09, 8, 6), '#1c1420', [k * .2, 1.12, .54]], [G.sph(.17, 8, 6), SKIN[c], [k * .27, .14, .12], [0, 0, 0], [1, .7, 1.3]], [G.cap(.1, .3), SKIN[c], [k * .56, .72, .1], [0, 0, k * .6]]])];
    if (hat === 1) l.push([G.cone(.36, .75, 14), '#ff4fb0', [0, 1.85, 0]], [G.sph(.12, 8, 6), '#fff', [0, 2.24, 0]]); if (hat === 2) l.push([G.cyl(.36, .36, .5, 16), '#2a2438', [0, 1.75, 0]], [G.cyl(.6, .6, .07, 20), '#2a2438', [0, 1.52, 0]], [G.cyl(.37, .37, .12, 16), '#e8262c', [0, 1.6, 0]]); if (hat === 3) l.push(...[-1, 1].map((k) => [G.cone(.14, .55, 8), '#fff3df', [k * .34, 1.65, 0], [0, 0, -k * .5]]));
    if (specs) l.push(...[-1, 1].map((k) => [G.tor(.21, .055, 18), '#1c1420', [k * .22, 1.12, .56]]), [G.box(.12, .05, .05), '#1c1420', [0, 1.14, .58]]); return bake(l);
  }
  function view(sim, st) {
    const d = U.decor(st, { sky: '#a7e2ff', ground: '#7cc66a', props: [['stall', -9.6, -7.4, .8, -.4], ['stall', 1.4, -8.6, .8, -.4], ['carousel', 9.4, -8.2, .7, -.4], ['lamp', -4.4, -6.6, .8, -.4], ['lamp', 6, -6.8, .8, -.4]] }), n = sim.ids.length;
    d.solid([[G.round(20, .7, 12.4, .3), '#e8c79a', [0, -.36, -.6]]]); const tiles = []; for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2) tiles.push([G.box(1.58, .02, 1.58), '#f5dcb6', [-8.8 + i * 1.6, .005, -5.4 + j * 1.6]]); d.solid(tiles); d.solid([[G.cyl(1.5, 1.65, .5, 30), '#7a3fd0', [0, .25, 0]], [G.cyl(1.35, 1.35, .06, 30), '#ffe9a8', [0, .52, 0]]], -7.3, 0, .6);
    const crowd = [...Array(N)].map(() => d.add(new THREE.Mesh(new THREE.BufferGeometry(), d.mat))), star = d.add(new THREE.Mesh(new THREE.BufferGeometry(), d.mat)), ring = new THREE.Mesh(new THREE.RingGeometry(.75, 1, 32), new THREE.MeshBasicMaterial({ color: '#ff12c4', transparent: true, depthWrite: false })); ring.rotation.x = -Math.PI / 2; st.scene.add(ring); let shown = -1, wait = 0;
    return {
      camera: { look: [0, .9, -.5], tilt: .74, halfW: 9.3, halfH: 5.4 }, pick(point) { return sim.kind === 'ask' ? touch(point) : null; },
      event(e) { if (e.t === 'pick' && e.id === st.me) st.beat(1); if (e.t !== 'show') return; for (const id of sim.ids) { const p = sim.points(id, e.m); st.float(id, p ? `+${p}` : 'Raté !', !p); if (id === st.me) { if (p) st.beat(3); else st.beat(0, true); } } },
      update(dt, T) {
        const m = sim.round, q = sim.qs[m], end = sim.kind === 'end', look = sim.kind === 'look', mine = sim.picks[m][st.me]; if (shown !== m) { shown = m; wait = 0; const made = {}; q.l.forEach((a, i) => { const k = a.join(); crowd[i].geometry = made[k] = made[k] || monster(a); }); star.geometry = made[q.star.join()]; } wait += dt;
        crowd.forEach((o, i) => { const [x, z] = spot(q, i, sim.t), hit = end && i === q.c; o.visible = !look || sim.k > LOOK - .3; o.position.set(x, hit ? Math.abs(Math.sin(T * 9)) * .8 : Math.abs(Math.sin(T * 6 + i)) * .12, z); o.rotation.y = Math.sin(T * 1.3 + i * 2) * .35; o.scale.setScalar(hit ? 1.45 : end ? .8 : 1.12); });
        const k = look ? 0 : U.clamp((sim.kind === 'ask' ? sim.k : 9) / .35, 0, 1); star.position.set(-7.3 * k + 1.2 * (1 - k), .55 * k + Math.abs(Math.sin(T * 5)) * .1, .6 * k + 1 * (1 - k)); star.scale.setScalar((look ? Math.min(1, wait / .25) * 3 : 3 - k * 1.2)); star.rotation.y = Math.sin(T * 2) * .4;
        ring.visible = !!mine; if (mine) { const [x, z] = spot(q, mine.c, sim.t); ring.position.set(x, .05, z); }
        sim.ids.forEach((id, i) => { const a = sim.picks[m][id], good = end && a && a.c === q.c; st.place(id, -8.7 + (i % 2) * 1.9, good ? Math.abs(Math.sin(T * 9)) * .4 : 0, 2.7 + (i >> 1) * 1.6, 0, 0, false); st.pilots[id].hands(...(good ? U.HANDS.up : U.HANDS.run(Math.sin(T * 3 + i)))); st.pilots[id].root.rotation.y = end || look ? 0 : 2.2 + Math.sin(T * 2 + i) * .5; st.tag(id, a && !end ? 'Trouvé ?' : ''); });
        st.hint(look ? 'Retiens bien ce petit monstre !' : !mine && !end && sim.t < 7 ? 'Il est où ? Touche-le !' : '');
      },
    };
    function touch([x, y]) { let best = null, l = 70; crowd.forEach((o, i) => { const [a, b] = Scene.project(o.position, 1), v = Math.hypot(a - x, (b - y) * .8); if (v < l) { l = v; best = i; } }); return best; }
  }
  return { id: 'foule', legal: U.Rounds.legal, name: 'Trouve-Moi !', pick: true, verb: 'touche le petit monstre', keys: 'souris', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(CFG.ask - sim.k)) : null), rules: ['Regarde bien le petit monstre recherché.', 'Retrouve-le dans la foule et touche-le.', 'Un seul essai : attention aux sosies !'], Sim, view };
});
