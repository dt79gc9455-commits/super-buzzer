/* Au Feu !, 2 contre 2 : en bas, on remplit le seau au puits ; on le donne par-dessus la barrière ; en haut, on éteint la fenêtre qui brûle. Le seau fuit : il faut faire vite. On échange à la moitié. 46 s. Règles en haut, image en bas. En ligne : chacun annonce ce qu'il fait. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).pompiers = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 46, W = 3.7, HZ = 4.5, MID = .35, FILL = .55, FULL = 10, LEAK = 1.25, NEAR = 1.75, SPEED = 4.9, OFF = [-4.5, 4.5], WX = [-2.7, 0, 2.7], BOTS = { tranquille: { pace: .78, wait: .5 }, sport: { pace: .9, wait: .25 }, zinzin: { pace: 1, wait: .06 } };
  class Sim extends U.Lanes {
    constructor(o) { super(o, { time: TIME, start: (i) => ({ x: i % 2 ? 1 : -1, z: i % 2 ? -1.2 : 2.2, vx: 0, vz: 0, dir: i % 2 ? Math.PI : 0, fill: 0, full: null, got: 0 }), pose: ['x', 'z', 'vx', 'vz', 'dir', 'fill'] }); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.pts = [0, 0]; this.n = [0, 0]; this.m = [0, 0]; const r = U.random((o.seed || 1) * 13 + 27), list = () => { const l = [1]; while (l.length < 40) { const v = Math.floor(r() * 3); if (v !== l[l.length - 1]) l.push(v); } return l; }; this.wells = list(); this.fires = list(); }
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    get half() { return this.t < TIME / 2 ? 0 : 1; }
    low(id) { return (this.ids.indexOf(id) % 2 === 0) === (this.half === 0); } // en bas, côté puits ?
    well(k) { return { x: WX[this.wells[this.n[k] % 40]], z: HZ - .7 }; }
    fire(k) { return { x: WX[this.fires[this.m[k] % 40]], z: -HZ + .5 }; }
    water(p) { return p.full === null ? 0 : Math.max(1, FULL - (this.t - p.full) * LEAK); } // le seau fuit
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; const half = this.half; this.t = Math.min(TIME, this.t + dt); if (half !== this.half) for (const id of this.ids) { const p = this.p[id]; if (p.full < TIME / 2) p.full = null; p.fill = 0; }
      for (const id of this.mine) {
        const p = this.p[id], k = this.side(id), low = this.low(id), say = (e) => { e.at = U.r3(this.t); this.apply(e); ev.push(e); }, o = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; let x = o.x || 0, z = o.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l > .15) p.dir = Math.atan2(x, z); const q = Math.min(1, dt * 14); p.vx += (x * SPEED - p.vx) * q; p.vz += (z * SPEED - p.vz) * q; p.x = U.clamp(p.x + p.vx * dt, -W + .4, W - .4); let to = p.z + p.vz * dt; if (low && p.z < MID + .5) to = Math.max(to, p.z + 6 * dt); else if (!low && p.z > MID - .5) to = Math.min(to, p.z - 6 * dt); else to = low ? Math.max(MID + .5, to) : Math.min(MID - .5, to); p.z = U.clamp(to, -HZ + .7, HZ - .5);
        if (low) { if (p.full === null) { p.fill = U.near(p, this.well(k), 1.15) ? p.fill + dt : 0; if (p.fill >= FILL) { p.fill = 0; say({ t: 'puise', id, n: this.n[k] }); } } else { const mate = this.teams[k].find((m) => m !== id), v = this.p[mate]; if (v.full === null && U.near(p, v, NEAR)) say({ t: 'donne', id }); } }
        else if (p.full !== null && U.near(p, this.fire(k), 1.25)) say({ t: 'jette', id, n: this.m[k], v: Math.round(this.water(p)) });
      }
      return ev;
    }
    apply(e) { const p = this.p[e.id], k = this.side(e.id), old = e.at < TIME / 2 && this.half === 1; /* arrivé après l'échange : les seaux d'avant sont déjà vidés */ if (e.t === 'puise') { if (!old) p.full = e.at; if (e.n === this.n[k]) this.n[k]++; } else if (e.t === 'donne') { if (old) return; const v = this.p[this.teams[k].find((m) => m !== e.id)]; v.full = p.full === null ? e.at - 2 : p.full; v.got = e.at; p.full = null; } else if (e.t === 'jette') { p.full = null; if (e.n === this.m[k]) { this.m[k]++; this.pts[k] += e.v; } } }
    score(id) { return this.pts[this.side(id)]; }
    result() { const [a, b] = this.pts; return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) { const L = BOTS[this.bots[p.id]], k = this.side(p.id), low = this.low(p.id), mate = this.p[this.teams[k].find((m) => m !== p.id)], state = `${low}${p.full === null}`; if (p.was !== state) { p.was = state; p.wait = L.wait * (.5 + p.r()); p.gap = (p.r() - .5) * .8; } if ((p.wait -= dt) > 0) return {}; const w = this.well(k), f = this.fire(k); let g; if (low) g = p.full === null ? [w.x + p.gap, w.z - .5] : [U.clamp(mate.x, -W, W), MID + .6]; else g = p.full === null ? [mate.full !== null ? mate.x : (w.x + f.x) / 2, MID - .6] : [f.x + p.gap, f.z + .6]; const x = g[0] - p.x, z = g[1] - p.z, l = Math.hypot(x, z); return l < .15 ? {} : { x: x / l * L.pace, z: z / l * L.pace }; }
  }
  /* ---------- Image : deux maisons qui fument ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffc7a0', ground: '#7ab85a' }), wells = [], fires = []; [0, 1].forEach((k) => {
      const X = OFF[k], c = st.TEAM[k].color; d.solid([[G.round(W * 2 + .5, .6, HZ * 2 + .8, .2), '#e8cf9a', [0, -.3, 0]], [G.round(W * 2 + .3, 3.1, 1.1, .12), '#fff1da', [0, 1.5, -HZ - .6]], [G.box(W * 2 + .9, .4, 1.6), c, [0, 3.15, -HZ - .6]], ...WX.flatMap((x) => [[G.round(1.35, 1.5, .2, .08), '#6d4527', [x, 1.45, -HZ - .1]], [G.round(1.05, 1.2, .24, .05), '#3a2b4c', [x, 1.45, -HZ - .08]], [G.cyl(.8, .88, .7, 20), '#9a93a8', [x, .3, HZ + .05]], [G.cyl(.62, .62, .05, 20), '#22a7ff', [x, .66, HZ + .05]]]), ...[...Array(9)].map((_, i) => [G.round(.18, .85, .18, .05), '#ffffff', [-W + .1 + i * .9, .4, MID]]), [G.box(W * 2, .14, .1), c, [0, .6, MID]]], X, 0, 0);
      const h = U.halo(st, .95, 1.14, '#22a7ff'); wells.push(h); const g = new THREE.Group(); [0, 1, 2].forEach((i) => { const m = new THREE.Mesh(G.cone(.42 - i * .1, 1.35 - i * .3, 9), new THREE.MeshBasicMaterial({ color: ['#ff4a1f', '#ff9a1f', '#ffe14a'][i] })); m.position.set((i - 1) * .12, .1 - i * .1, i * .14); g.add(m); }); st.scene.add(g); const r = U.halo(st, .95, 1.14, '#ff4a1f'); g.r = r; fires.push(g); });
    const pail = Object.fromEntries(sim.ids.map((id) => { const g = new THREE.Group(), w = new THREE.Mesh(G.cyl(.3, .26, .1, 18), new THREE.MeshLambertMaterial({ color: '#22a7ff' })); g.add(new THREE.Mesh(bake([[G.cyl(.36, .26, .55, 18), '#c7d0db', [0, 0, 0]], [G.tor(.36, .04, 20), '#8894a3', [0, .28, 0], [Math.PI / 2, 0, 0]]]), d.mat), w); g.w = w; st.scene.add(g); return [id, g]; })); let half = 0;
    return {
      camera: { look: [0, .9, .75], tilt: .82, halfW: 9.8, halfH: 6.3 },
      event(e) { const k = sim.side(e.id); if (e.t === 'puise' && e.id === st.me) { st.beat(1); } if (e.t === 'donne' && st.side(st.me) === k) st.beat(2); if (e.t === 'jette') { const x = OFF[k] + WX[sim.fires[e.n % 40]]; st.burst({ x, y: 1.6, z: -HZ + .5 }, 16, ['#22a7ff', '#bfe9ff', '#fff']); st.float(e.id, `+${e.v}`); if (st.side(st.me) === k) st.beat(3); } },
      update(dt, T) {
        if (half !== sim.half) { half = sim.half; if (st.side(st.me) >= 0) st.float(st.me, 'On échange !'); } [0, 1].forEach((k) => { const w = sim.well(k), f = sim.fire(k); wells[k].position.set(OFF[k] + w.x, .05, w.z + .1); wells[k].material.opacity = .6 + Math.sin(T * 7) * .3; fires[k].position.set(OFF[k] + f.x, 1.5, f.z - .3); fires[k].children.forEach((m, i) => { m.scale.set(1, 1 + Math.sin(T * 13 + i * 2) * .22, 1); }); fires[k].r.position.set(OFF[k] + f.x, .05, f.z + .6); });
        sim.ids.forEach((id, i) => { const p = sim.p[id], k = sim.side(id), x = OFF[k] + p.x, has = p.full !== null, g = pail[id]; st.place(id, x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / SPEED, false); st.pilots[id].root.scale.setScalar(.85); st.pilots[id].hands(...(has ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 13 + i)))); g.visible = has || p.fill > 0; g.position.set(x + Math.sin(p.dir) * .75, 1, p.z + Math.cos(p.dir) * .75); g.w.position.y = has ? -.2 + sim.water(p) / FULL * .45 : -.2 + p.fill / FILL * .45; });
        const me = sim.p[st.me], k = st.side(st.me); st.hint(k < 0 || !me ? '' : (sim.t < 9 || (sim.half && sim.t < TIME / 2 + 6)) ? (sim.low(st.me) ? (me.full === null ? 'Remplis le seau au puits !' : 'Donne le seau au copain !') : me.full === null ? 'Attends le seau à la barrière !' : 'Vite, jette l\'eau sur le feu !') : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id], k = sim.side(id); if (!U.when(sim, e, x)) return null; if (e.t === 'puise') return Number.isInteger(e.n) && Math.abs(e.n - sim.n[k]) < 2 && p.z > 0 ? { t: 'puise', id, n: e.n, at: e.at } : null; if (e.t === 'donne') return p.full !== null && U.near(p, sim.p[sim.teams[k].find((m) => m !== id)], NEAR + 1.5 + 2.5 * x) ? { t: 'donne', id, at: e.at } : null;
    return e.t === 'jette' && p.full !== null && e.n === sim.m[k] && Number.isInteger(e.v) && e.v >= 1 && e.v <= Math.round(FULL - (e.at - p.full) * LEAK) + 1 && U.near(p, sim.fire(k), 1.25 + 1.2 + 1.5 * x) ? { t: 'jette', id, n: e.n, v: e.v, at: e.at } : e.t === 'jette' && p.full !== null && e.n === sim.m[k] && e.v === 1 ? { t: 'jette', id, n: e.n, v: 1, at: e.at } : null;
  }
  return { id: 'pompiers', legal, name: 'Au Feu !', stick: true, chip: () => '', points: (sim, k) => sim.pts[k], unit: (n) => `${n} litre${n > 1 ? 's' : ''}`, rules: ['En bas, remplis le seau au puits bleu.', 'Donne-le par-dessus la barrière. En haut, jette-le sur le feu.', 'Le seau fuit : faites vite ! On échange à la moitié.'], Sim, view, BOTS };
});
