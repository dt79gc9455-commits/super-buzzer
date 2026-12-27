/* Tous à l'Eau ! : un radeau rond perd ses planches du bord, anneau après anneau. On fonce sur les autres pour les pousser à l'eau. Le dernier dessus gagne.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun juge sa propre chute (« fall ») ; le classement vient des heures de chute. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).radeau = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, WARN = 1.8, PUSH = 14.5, RINGS = [[0, 6.6], [9, 5.6], [17, 4.6], [25, 3.6], [33, 2.7], [39, 1.9], [44, 1.2]], CFG = { time: TIME, speed: 5, cool: 1.7, spot: U.ring(4), bound: () => {} };
  const BOTS = { tranquille: { react: .5, dash: .7, edge: .2, dodge: .2 }, sport: { react: .3, dash: 2, edge: .6, dodge: .5 }, zinzin: { react: .15, dash: 6, edge: .75, dodge: .7 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.falls = {}; }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    out(id) { return this.falls[id] !== undefined; }
    ring(t = this.t) { let k = 0; while (k + 1 < RINGS.length && t >= RINGS[k + 1][0]) k++; return k; }
    get R() { return RINGS[this.ring()][1]; }
    get soon() { return RINGS[this.ring(this.t + WARN)][1]; } // le bord dans un instant : ce qui est au-delà clignote
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) if (!this.out(id)) { const p = this.p[id]; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev); if (Math.hypot(p.x, p.z) > this.R + .15) { const e = { t: 'fall', id, at: this.t }; this.apply(e); ev.push(e); } }
      return ev;
    }
    shove(e) { if (!this.mine.includes(e.to) || this.out(e.to)) return; const p = this.p[e.to]; if (p.safe > 0) return; p.kx = e.x * PUSH; p.kz = e.z * PUSH; p.stun = .4; p.safe = 1.6; }
    apply(e) { if (e.t === 'fall') { if (!this.p[e.id] || this.out(e.id)) return; this.falls[e.id] = e.at; this.p[e.id].vx = this.p[e.id].vz = 0; const left = this.ids.filter((id) => !this.out(id)).length; if (left <= 1) this.done = Math.min(TIME, Math.max(...Object.values(this.falls)) + 1.4); } else super.apply(e); }
    score(id) { return Math.floor(this.out(id) ? this.falls[id] : this.t); }
    result() { const at = (id) => (this.out(id) ? this.falls[id] : Infinity), l = this.ids.slice().sort((a, b) => at(a) - at(b)), scores = {}; let n = 0; l.forEach((id, i) => { if (i && at(id) - at(l[i - 1]) >= .034) n++; scores[id] = n; }); return { scores }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], R = L.edge > .5 ? this.soon : this.R, me = Math.hypot(p.x, p.z), foes = this.ids.filter((id) => id !== p.id && !this.out(id)).map((id) => this.p[id]); p.think -= dt;
      if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6); let best = 99, q = null; for (const o of foes) { const v = Math.hypot(o.x - p.x, o.z - p.z) - Math.hypot(o.x, o.z) * .6 + p.r(); if (v < best) { best = v; q = o; } } p.prey = q ? q.id : null;
        const threat = foes.find((o) => o.cool <= .2 && Math.hypot(o.x - p.x, o.z - p.z) < 2.3 && Math.hypot(o.x, o.z) < me);
        if (me > R - .5 - L.edge * .5) p.goal = [p.x * .3, p.z * .3]; else if (threat && me > 1.5 && p.r() < L.dodge) { const s = p.r() < .5 ? 1 : -1; p.goal = [-p.z * s * .9 - p.x * .6, p.x * s * .9 - p.z * .6]; } // quelqu'un s'apprête à me pousser dehors : on tourne vers le milieu
        else if (q) { const e = Math.hypot(q.x, q.z) || .01, k = Math.max(0, e - 1.3) / e; p.goal = me < e - .3 ? [q.x, q.z] : [q.x * k, q.z * k]; } else p.goal = [0, 0]; // se placer entre le milieu et lui
      }
      const o = this.toward(p, ...p.goal, .2), q = p.prey && this.p[p.prey]; if (q && p.cool <= 0 && !this.out(q.id)) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01, k = 2.4 + L.edge * .2, land = Math.hypot(p.x + dx / d * k, p.z + dz / d * k), outw = (dx * q.x + dz * q.z) / d / (Math.hypot(q.x, q.z) || 1); if (d < 2.4 && (land < R - L.edge * .3 || p.r() < .02 * (1 - L.edge)) && outw > -.2 && p.r() < dt * L.dash) { o.x = dx / d; o.z = dz / d; o.press = true; } } return o;
    }
  }

  /* ---------- Image : un radeau rond sur la mer ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffd9a0', ground: null, props: [['palm', -12, -9, .9, -1.5], ['palm', 12.4, -9.4, 1, -1.5], ['parasol', -10, -7.4, .9, -1.4], ['rock', 10, -7, .8, -1.5]] }); d.flat(140, 140, { color: '#1fa9c9' }, 0, -1.6, 0); d.solid([[G.cyl(4, 4.6, .8, 24), '#f7d99a', [-11.6, -1.55, -8.6]], [G.cyl(4, 4.6, .8, 24), '#f7d99a', [11.8, -1.55, -8.8]]]);
    // Un anneau de planches par étape ; le dernier est le cœur du radeau.
    const rings = RINGS.map(([, R], k) => { const r = k + 1 < RINGS.length ? RINGS[k + 1][1] : 0, n = Math.max(8, Math.round(R * 5)), parts = []; for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(R, R - .1, .5, 4, 1, false, i / n * 6.2832, 6.2832 / n * .95); if (!r) { parts.push([g, i % 2 ? '#e2a55c' : '#d29149', [0, -.27, 0]]); continue; } const s = new THREE.Shape(), a = i / n * 6.2832, b = (i + .94) / n * 6.2832; s.absarc(0, 0, R, a, b, false); s.absarc(0, 0, r + .05, b, a, true); parts.push([new THREE.ExtrudeGeometry(s, { depth: .5, bevelEnabled: false, curveSegments: 3 }), (i + k) % 2 ? '#e2a55c' : '#cf8d46', [0, 0, 0], [Math.PI / 2, 0, 0]]); } const m = d.solid(parts, 0, 0, 0, MATTE()); return { m, fall: 0 }; });
    const rope = d.add(new THREE.Mesh(G.tor(1, .02, 60), new THREE.MeshLambertMaterial({ color: '#fff4dc' })), 0, .05, 0, false); rope.rotation.x = Math.PI / 2; d.disc(1.1, { color: '#ff7f50' }, .03); d.disc(.8, { color: '#fff4dc' }, .04); const gone = {};
    return {
      camera: { look: [0, .3, -.4], tilt: .84, halfW: 8, halfH: 6.5 },
      event(e) { if (e.t === 'bump') { const v = st.pilots[e.to].root.position; st.float(e.to, 'Boum !', e.to === st.me); st.burst({ x: v.x, y: 1, z: v.z }, 8, ['#ffffff', '#ffd23f']); if (e.to === st.me) { st.shake(.3); st.beat(0, true); } else if (e.id === st.me) st.beat(3); } if (e.t === 'fall') { const p = sim.p[e.id], l = Math.hypot(p.x, p.z) || 1; gone[e.id] = { t: 0, x: p.x, z: p.z, dx: p.x / l, dz: p.z / l }; st.float(e.id, 'Plouf !', true); } },
      update(dt, T) {
        const k = sim.ring(), w = sim.ring(sim.t + WARN); rings.forEach((r, i) => { const warn = i < w && i >= k; if (i < k) { r.fall += dt; r.m.position.y = -r.fall * r.fall * 3; r.m.visible = r.fall < 1; } else r.m.position.y = warn ? Math.sin(T * 34) * .05 : 0; r.m.material.emissive.set(warn && Math.sin(T * 16) > 0 ? '#c81e1e' : '#000000'); }); rope.scale.set(sim.soon - .12, sim.soon - .12, 1);
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; if (sim.out(id)) { const o = gone[id] = gone[id] || { t: 9, x: p.x, z: p.z, dx: 0, dz: 1 }; o.t += dt; const q = Math.min(1, o.t / .7); if (q === 1 && !o.wet) { o.wet = true; st.burst({ x: o.x + o.dx * 1.4, y: -1.1, z: o.z + o.dz * 1.4 }, 14, ['#ffffff', '#8fd3f2']); } st.place(id, o.x + o.dx * 1.4 * q, q < 1 ? Math.sin(q * Math.PI) * 1.2 - 2.1 * q : -2.1 + Math.sin(T * 2 + i) * .08, o.z + o.dz * 1.4 * q, 0, 0, false); v.hands(...U.HANDS.up); return; } st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); v.hands(...(p.dash > 0 ? U.HANDS.hold : p.stun > 0 ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        const me = sim.p[st.me]; st.hint(sim.out(st.me) ? 'À l\'eau ! Qui va rester ?' : w > k && me && Math.hypot(me.x, me.z) > sim.soon - .6 ? 'Vite, vers le milieu !' : sim.t < 4 ? 'Fonce sur les autres !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (sim.out(id)) return null; return e.t === 'fall' ? { t: 'fall', id, at: U.when(sim, e, x) ? e.at : sim.t } : U.Walk.legal(sim, id, e, x); }
  function cheat(sim, id, p, t) { return !sim.out(id) && Math.hypot(p.x, p.z) > RINGS[sim.ring(Math.max(0, t - 1))][1] + 1.2 ? { t: 'fall', id, at: t } : null; } // loin au-delà du bord sans rien dire : il est tombé
  return { id: 'radeau', legal, cheat, name: 'Tous à l\'Eau !', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, out: (sim, id) => sim.out(id), chip: (sim, id) => (sim.out(id) ? 'Plouf' : ''), unit: (n) => `${n} s`, rules: ['Fonce sur les autres pour les pousser à l\'eau.', 'Le bord clignote ? Il va tomber !', 'Le dernier sur le radeau gagne.'], Sim, view, BOTS };
});
