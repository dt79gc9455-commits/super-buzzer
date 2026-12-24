/* Toc la Taupe : neuf trous, des taupes qui sortent. Le premier qui la touche marque. Dorée : 3 points. Hérisson : on se pique, 2 points de moins. 35 s.
   Règles en haut (testées dans Node), image en bas. En ligne : la touche la plus tôt gagne la taupe, à l'heure du serveur. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).taupes = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 35, REST = .28, KINDS = { taupe: 1, doree: 3, herisson: -2 };
  const BOTS = { tranquille: { fast: .92, vary: .45, miss: .38, bad: .22 }, sport: { fast: .73, vary: .42, miss: .23, bad: .12 }, zinzin: { fast: .67, vary: .4, miss: .19, bad: .07 } };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.claims = []; this.last = {}; const r = U.random(seed * 11 + 1), free = Array(9).fill(0); this.moles = []; let t = 1, n = 0;
      while (t < TIME - 1.6) { const h = t / TIME, k = 1 + (r() < .35 + h * .5 ? 1 : 0) + (r() < h * .6 ? 1 : 0); for (let j = 0; j < k; j++) { const l = free.map((f, i) => (f <= t ? i : -1)).filter((i) => i >= 0); if (!l.length) break; const hole = l[Math.floor(r() * l.length)], q = r(), kind = ++n % 13 === 0 ? 'doree' : q < .2 && n > 3 ? 'herisson' : 'taupe', up = (kind === 'doree' ? 1.05 : 1.75 - h * .5) + (kind === 'herisson' ? .3 : 0); free[hole] = t + up + .5; this.moles.push({ i: this.moles.length, hole, at: t + j * .13, up, kind }); } t += 1.05 - h * .4; }
      this.plan = {}; ids.forEach((id, i) => { const b = U.random(seed * 31 + i * 7919 + 5); this.plan[id] = this.moles.map((q) => { const d = [b(), b(), b()]; return Object.fromEntries(Object.entries(BOTS).map(([l, L]) => [l, d[0] < (q.kind === 'herisson' ? 1 - L.bad : L.miss) ? null : q.at + L.fast + (d[1] + d[2] - 1) * L.vary])); }); });
    }
    get over() { return this.t >= TIME; }
    rank(c) { return (this.ids.indexOf(c.id) + c.i) % this.ids.length; } // même instant : chacun son tour
    owner(i) { let o = null; for (const c of this.claims) if (c.i === i && (!o || c.at < o.at || (c.at === o.at && this.rank(c) < this.rank(o)))) o = c; return o; } // la plus tôt gagne
    out(q, t = this.t) { return t >= q.at && t <= q.at + q.up; }
    tap(id, i, ev) { const q = this.moles[i]; if (this.t < (this.last[id] || 0) + REST || !this.out(q) || (q.kind !== 'herisson' && (this.owner(i) || { at: this.t }).at < this.t) || this.claims.some((c) => c.i === i && c.id === id)) return; const e = { t: 'toc', id, i, at: this.t }; this.last[id] = this.t; this.apply(e); ev.push(e); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); const live = this.moles.filter((q) => this.out(q));
      for (const id of this.mine) if (this.bots[id]) { for (const q of live) { const at = this.plan[id][q.i][this.bots[id]]; if (at !== null && this.t >= at) this.tap(id, q.i, ev); } } else { const c = (inputs[id] || {}).pick; if (Number.isInteger(c)) { const q = live.find((o) => o.hole === c && !this.claims.some((k) => k.i === o.i && (k.id === id || o.kind !== 'herisson'))); if (q) this.tap(id, q.i, ev); } }
      return ev;
    }
    apply(e) { if (e.t === 'toc' && !this.claims.some((c) => c.i === e.i && c.id === e.id)) this.claims.push({ i: e.i, id: e.id, at: e.at }); }
    score(id) { let s = 0; for (const c of this.claims) if (c.id === id) { const q = this.moles[c.i]; if (q.kind === 'herisson' || this.owner(c.i).id === id) s += KINDS[q.kind]; } return Math.max(0, s); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
  }

  /* ---------- Image : le potager ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#bdeaff', ground: '#6fbf4a', props: [['cabin', -11.6, -7, .8, -.8], ['mango', 11.4, -7.4, .8, -.8], ['fern', -9.4, 3.4, .8, -.8], ['fern', 9.6, 3.2, .8, -.8]] }), n = sim.ids.length;
    d.solid([[G.round(11.4, .9, 7.4, .3), '#8a5a34', [0, -.5, .5]], [G.round(11, .3, 7, .14), '#7cc84f', [0, -.12, .5]]]);
    const holes = [...Array(9)].map((_, i) => { const x = (i % 3 - 1) * 3.4, z = (Math.floor(i / 3) - 1) * 2.15 + .5; d.solid([[new THREE.TorusGeometry(.95, .24, 10, 26), '#a66c3d', [0, .06, 0], [Math.PI / 2, 0, 0]], [G.cyl(.9, .9, .06, 26), '#3a2417', [0, .05, 0]]], x, 0, z); return { position: new THREE.Vector3(x, 0, z) }; });
    const face = [[G.sph(.1, 10, 8), '#22141c', [-.24, 1.12, .62]], [G.sph(.1, 10, 8), '#22141c', [.24, 1.12, .62]], [G.sph(.15, 12, 10), '#ff7f9d', [0, .95, .74]]], body = (c, belly) => [[G.cap(.62, .62), c, [0, .62, 0]], [G.sph(.42, 14, 10), belly, [0, .82, .36], [0, 0, 0], [1, .8, .7]], ...face], paw = (c) => [[G.sph(.17, 10, 8), c, [-.55, .42, .5]], [G.sph(.17, 10, 8), c, [.55, .42, .5]]];
    const GEO = { taupe: bake([...body('#7a5674', '#e7c4d8'), ...paw('#ffb3c4')]), doree: bake([...body('#ffc21f', '#fff0b0'), ...paw('#ff9f1a'), [G.cyl(.36, .3, .26, 8), '#ff4f6d', [0, 1.6, 0]]]), herisson: bake([...body('#d8343a', '#ffd9c2'), ...[...Array(26)].map((_, i) => { const a = i * 2.4, y = .35 + i / 26 * 1.15, r = .62 * Math.sqrt(Math.max(.05, 1 - ((y - .7) / .95) ** 2)); return [G.cone(.11, .55, 5), i % 2 ? '#3a1220' : '#7d1524', [Math.cos(a) * r * 1.12, y, -Math.abs(Math.sin(a)) * r - .02], [-.9, 0, -Math.cos(a) * 1.25]]; })]) }, pool = {}, bonk = {};
    return {
      camera: { look: [0, .9, 0], tilt: .8, halfW: 7.6, halfH: 5.2 }, pick: U.touch(holes, .7),
      event(e) { if (e.t !== 'toc') return; const q = sim.moles[e.i], h = holes[q.hole].position, bad = q.kind === 'herisson'; if (!bad && sim.owner(e.i).id !== e.id) return; bonk[e.i] = bonk[e.i] || 0; st.burst({ x: h.x, y: 1.3, z: h.z }, bad ? 6 : 12, bad ? ['#e2474b', '#fff'] : q.kind === 'doree' ? ['#ffd94a', '#fff3b0'] : ['#ffffff', st.info[e.id].kart]); st.float(e.id, bad ? 'Aïe ! -2' : `+${KINDS[q.kind]}`, bad); if (e.id === st.me) { if (bad) { st.shake(.35); st.beat(0, true); } else st.beat(q.kind === 'doree' ? 3 : 1); } },
      update(dt, T) {
        for (const q of sim.moles) { const o = pool[q.i], k = sim.t - q.at, hit = q.kind !== 'herisson' && sim.owner(q.i); if (k < -.05 || k > q.up + .35) { if (o) { st.scene.remove(o); delete pool[q.i]; } continue; } const m = o || (pool[q.i] = d.add(new THREE.Mesh(GEO[q.kind], d.mat), holes[q.hole].position.x, -2, holes[q.hole].position.z)); if (bonk[q.i] !== undefined) bonk[q.i] += dt; const up = U.clamp(k / .16, 0, 1) * U.clamp((q.up + .18 - k) / .18, 0, 1), b = hit ? U.clamp(1 - (bonk[q.i] || 0) / .28, 0, 1) : 1; m.position.y = -1.75 + 1.8 * up * b; m.scale.set(hit ? 1.2 : 1, hit ? .7 : 1, hit ? 1.2 : 1); m.rotation.y = Math.sin(T * 5 + q.i) * .25; m.visible = up * b > .02; }
        sim.ids.forEach((id, i) => { const j = sim.claims.filter((c) => c.id === id).pop(), k = j ? sim.t - j.at : 9; st.place(id, (i - (n - 1) / 2) * 2.5, k < .3 ? Math.sin(k / .3 * Math.PI) * .5 : 0, -4.1, 0, 0, !!j && sim.moles[j.i].kind === 'herisson' && k < .8); st.pilots[id].hands(...(k < .25 ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 4 + i)))); });
        st.hint(sim.t < 4 ? 'Touche les taupes !' : sim.t < 9 ? 'Pas les hérissons rouges !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const q = Number.isInteger(e.i) && sim.moles[e.i]; if (e.t !== 'toc' || !q || !U.when(sim, e, x) || !sim.out(q, e.at) || sim.claims.some((c) => c.i === e.i && c.id === id)) return null; return sim.claims.some((c) => c.id === id && Math.abs(c.at - e.at) < REST * .8) ? null : { t: 'toc', id, i: e.i, at: e.at }; }
  return { id: 'taupes', legal, name: 'Toc la Taupe', pick: true, picks: 9, verb: 'touche les taupes', keys: '1 à 9', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Touche les taupes avant les autres.', 'La dorée vaut 3 points.', 'Le hérisson pique : 2 points de moins !'], Sim, view, BOTS };
});
