/* Passe-Passe Coco : une mangue sous une des 4 noix de coco. Elles échangent leurs places, de plus en plus vite. Où est la mangue ?
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).cocos = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const SWAPS = [4, 6, 8, 10], PACE = [.62, .5, .41, .34], SHOW = 1.5, GOOD = { tranquille: [.75, .55, .4, .3], sport: [.92, .78, .6, .45], zinzin: [.98, .92, .82, .68] };
  const CFG = {
    rounds: 4, ask: 4, show: 2.3, look: (m) => SHOW + SWAPS[m] * PACE[m] + .15,
    make(r, m) { const from = Math.floor(r() * 4), swaps = []; let at = from, last = ''; while (swaps.length < SWAPS[m]) { const a = Math.floor(r() * 4), b = (a + 1 + Math.floor(r() * 3)) % 4, key = [a, b].sort().join(); if (key === last || (swaps.length % 2 && a !== at && b !== at)) continue; last = key; swaps.push([Math.min(a, b), Math.max(a, b)]); at = at === a ? b : at === b ? a : at; } return { from, swaps, c: at }; },
    plan: (q, level, r, m) => ({ at: .5 + r() * 1.6, c: r() < GOOD[level][m] ? q.c : (q.c + 1 + Math.floor(r() * 3)) % 4 }), points: U.quick((q, c) => q.c === c),
  };
  class Sim extends U.Rounds {
    constructor(o) { super(o, CFG); }
    // Place de chaque noix (0 à 3 au départ) : [x en cases, avancée du croisement]
    spots() { const q = this.qs[this.round], look = this.kind === 'look', n = look ? Math.max(0, (this.k - SHOW) / PACE[this.round]) : 99, l = [0, 1, 2, 3], out = []; q.swaps.forEach(([a, b], i) => { if (i + 1 <= n) { [l[a], l[b]] = [l[b], l[a]]; } }); l.forEach((c, i) => { out[c] = [i, 0]; }); const i = Math.floor(n), s = q.swaps[i]; if (look && s && n > 0) { const k = n - i, e = k * k * (3 - 2 * k), [a, b] = s; out[l[a]] = [a + (b - a) * e, Math.sin(e * Math.PI)]; out[l[b]] = [b + (a - b) * e, -Math.sin(e * Math.PI)]; } return out; }
  }

  /* ---------- Image : un bar de plage, vu du client ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#8fdcf2', ground: '#35bfe0', props: [['palm', -9.5, -5, 1.1], ['palm', 9.8, -5.4, 1.2], ['parasol', -6, -6.5, 1], ['parasol', 6.4, -7, 1.1], ['fern', -8, -2.4, .7], ['fern', 8.4, -2.6, .7]] }), n = sim.ids.length, X = (k) => (k - 1.5) * 2.7;
    d.solid([[G.cyl(1, 1.05, .9, 60), '#f7dc97', [0, -.46, -1], [0, 0, 0], [15, 1, 10]]]); d.solid([[G.round(12.4, .35, 3.4, .14), '#c98a4b', [0, 1.25, .6]], [G.round(12, .06, 3, .02), '#e2ab6a', [0, 1.44, .6]], ...[...Array(20)].map((_, i) => [G.cyl(.3, .3, 1.2, 10), i % 2 ? '#e8c179' : '#d9ab5c', [-5.7 + i * .6, .6, 2.1]])]);
    const coco = bake([[G.sph(.92, 24, 18), '#7b4a28', [0, .78, 0]], ...[...Array(26)].map((_, i) => { const a = i * 2.4, y = -.6 + (i % 13) * .11, r = Math.sqrt(Math.max(0, .84 - y * y)); return [G.box(.05, .24, .05), i % 2 ? '#a06a3d' : '#5d351a', [Math.cos(a) * r, .78 + y, Math.sin(a) * r], [Math.sin(a) * .6, 0, -Math.cos(a) * .6]]; }), [G.sph(.11, 8, 6), '#2a1a12', [-.2, 1.12, .82]], [G.sph(.11, 8, 6), '#2a1a12', [.2, 1.12, .82]], [G.sph(.13, 8, 6), '#2a1a12', [0, .82, .9]]]);
    const nuts = [0, 1, 2, 3].map((i) => d.add(new THREE.Mesh(coco, d.mat), X(i), 1.47, .6)), mango = d.solid([[G.sph(.42, 18, 14), '#ff9d1f', [0, .42, 0], [0, 0, .3], [1.12, 1, 1]], [G.sph(.3, 14, 10), '#ff5f3a', [.18, .55, .1]], [G.cone(.1, .4, 6), '#3fa04a', [.1, .98, 0], [0, 0, -.7]]], 0, 1.47, .6);
    const mark = d.add(new THREE.Mesh(new THREE.RingGeometry(1, 1.22, 40), new THREE.MeshBasicMaterial({ color: '#ff12c4', depthWrite: false })), 0, 1.49, .6, false); mark.rotation.x = -Math.PI / 2; const spots = [0, 1, 2, 3].map((i) => ({ position: new THREE.Vector3(X(i), 1.5, .6) }));
    return {
      camera: { look: [0, 2.15, .4], tilt: .42, halfW: 6.9, halfH: 3.7 }, pick: U.touch(spots, .8),
      event(e) { if (e.t === 'pick' && e.id === st.me) st.beat(1); if (e.t !== 'show') return; for (const id of sim.ids) { const p = sim.points(id, e.m); st.float(id, p ? `+${p}` : 'Raté !', !p); if (id === st.me) { if (p) { st.beat(2); setTimeout(() => st.beat(3), 130); } else st.beat(0, true); } } },
      update(dt, T) {
        const m = sim.round, q = sim.qs[m], pos = sim.spots(), end = sim.kind === 'end', picks = sim.picks[m], mine = picks[st.me], first = sim.kind === 'look' && sim.k < SHOW, lift = first ? Math.sin(Math.min(1, sim.k / SHOW) * Math.PI) : end ? Math.min(1, sim.k * 4) : 0;
        pos.forEach(([x, k], i) => { const right = i === q.from, me = mine && Math.round(x) === mine.c; nuts[i].position.set(X(x), 1.47 + (right || (end && me) ? lift * 1.7 : 0), .6 + k * 1.05); nuts[i].rotation.z = sim.kind === 'ask' && me ? Math.sin(T * 14) * .1 : 0; nuts[i].scale.setScalar(sim.kind === 'ask' && me ? 1.12 : 1); }); mark.visible = !!mine && sim.kind !== 'look'; if (mine) mark.position.x = X(mine.c); mango.visible = first || end; mango.position.set(X(first ? q.from : q.c), 1.47 + (end ? Math.abs(Math.sin(T * 7)) * .25 : 0), .6);
        sim.ids.forEach((id, i) => { const good = end && picks[id] && picks[id].c === q.c; st.place(id, (i - (n - 1) / 2) * 2.5, .9 + (good ? Math.abs(Math.sin(T * 9)) * .4 : 0), -2.4, 0, 0, false); st.pilots[id].hands(...(good ? U.HANDS.up : end ? U.HANDS.sad : U.HANDS.run(0))); st.tag(id, sim.kind === 'ask' && picks[id] ? '✔' : '', 'good'); });
        st.hint(first ? 'Regarde bien où est la mangue !' : sim.kind === 'look' ? 'Ne la quitte pas des yeux…' : end ? (!sim.ids.includes(st.me) ? '' : !mine ? 'Trop tard ! Elle était là' : mine.c === q.c ? `Bravo ! +${sim.points(st.me, m)}` : 'Raté ! Elle était là') : mine ? 'Les autres cherchent…' : 'Où est la mangue ? Touche une noix !');
      },
    };
  }
  return { id: 'cocos', legal: U.Rounds.legal, name: 'Passe-Passe Coco', pick: true, verb: 'touche une noix', keys: '1, 2, 3 ou 4', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(CFG.ask - sim.k)) : null), rules: ['Une mangue se cache sous une noix.', 'Les noix se mélangent : suis la bonne !', 'Touche-la vite pour plus de points.'], Sim, view };
});
