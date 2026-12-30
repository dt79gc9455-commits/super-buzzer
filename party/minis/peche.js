/* Ça Mord ! : chacun dans sa barque. Le bouton lâche l'hameçon ; il ramène le premier poisson touché. Petit : 1, rayé : 2, doré tout au fond : 5, vieille botte : -1. 45 s.
   Règles en haut (testées dans Node), image en bas. En ligne : à deux sur le même poisson, il revient au premier, selon l'heure. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).peche = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, W = 10.8, DOWN = 5.6, UP = 7.5, FLOOR = 6.7, RX = .62, RY = .5, SWING = 1.5, KINDS = [{ n: 1, y: [1.3, 2.6], v: [1.5, 2.4] }, { n: 2, y: [3.2, 4.6], v: [1.8, 2.9] }, { n: 5, y: [5.7, 6.2], v: [2.6, 3.4] }, { n: -1, y: [2, 5], v: [.8, 1.2] }];
  const CFG = { time: TIME, start: (i, n) => ({ x: (i - (n - 1) / 2) * 3.7, x0: (i - (n - 1) / 2) * 3.7, y: 0, s: 0, got: -1 }), pose: ['x', 'y', 's', 'got'] }; // s : 0 en haut, 1 descend, 2 remonte
  const BOTS = { tranquille: { err: .42, wait: 1.5, gold: .1 }, sport: { err: .26, wait: .75, gold: .4 }, zinzin: { err: .13, wait: .3, gold: .75 } };
  class Sim extends U.Lanes {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 19 + 11); this.fish = []; this.own = {}; const put = (at, k) => { const K = KINDS[k], v = K.v[0] + r() * (K.v[1] - K.v[0]); this.fish.push({ i: this.fish.length, k, at, dir: r() < .5 ? -1 : 1, v, y: K.y[0] + r() * (K.y[1] - K.y[0]) }); }; for (let t = -5; t < TIME - 2; t += .62) { const q = r(); put(t, q < .56 ? 0 : q < .9 ? 1 : 3); } for (let t = 0; t < TIME - 4; t += 4.6 + r() * 1.8) put(t, 2); }
    at(f, t = this.t) { return f.dir * (-W + (t - f.at) * f.v); }
    live(f, t = this.t) { return t >= f.at && Math.abs(this.at(f, t)) <= W && (!this.own[f.i] || this.own[f.i].at > t); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; if (p.s === 0) p.x = U.clamp(p.x + U.clamp(inp.x || 0, -1, 1) * 3.4 * dt, p.x0 - SWING, p.x0 + SWING);
        if (inp.press && p.s < 2) { p.s = p.s === 0 ? 1 : 2; if (p.s === 1) p.y = .3; } if (p.s === 1) { p.y += DOWN * dt; if (p.y >= FLOOR) p.s = 2; } else if (p.s === 2) { p.y -= UP * dt; if (p.y <= 0) { p.y = 0; p.s = 0; p.got = -1; } }
        if (p.s && p.got < 0) for (const f of this.fish) if (this.live(f) && Math.abs(this.at(f) - p.x) < RX && Math.abs(f.y - p.y) < RY) { const e = { t: 'prise', id, i: f.i, at: U.r3(this.t) }; this.apply(e); ev.push(e); p.s = 2; break; }
      }
      return ev;
    }
    apply(e) { if (e.t !== 'prise') return; const o = this.own[e.i]; if (!o || e.at < o.at) this.own[e.i] = { id: e.id, at: e.at }; this.p[e.id].got = e.i; }
    score(id) { let n = 0; for (const i in this.own) if (this.own[i].id === id) n += KINDS[this.fish[i].k].n; return Math.max(0, n); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]]; if (p.s) { p.think = L.wait * (.5 + p.r()); p.plan = null; return {}; } if ((p.think -= dt) > 0) return {};
      if (!p.plan) { let best = 0; for (const f of this.fish) { if (f.k === 3 || this.own[f.i]) continue; const go = f.at + (W + f.dir * p.x) / f.v - f.y / DOWN; if (go < this.t + .1 || go > this.t + 3.2) continue; const v = KINDS[f.k].n * (f.k === 2 ? L.gold : 1) / (1.6 + go - this.t + f.y * .3) * (.7 + p.r() * .6); if (v > best) { best = v; p.plan = { go: go + (p.r() + p.r() - 1) * L.err, i: f.i }; } } if (!p.plan) return {}; }
      if (this.own[p.plan.i]) { p.plan = null; return {}; } if (this.t >= p.plan.go) { p.plan = null; return { press: true }; } return {};
    }
  }

  /* ---------- Image : le lac, vu de côté ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffe2a8', ground: null }), n = sim.ids.length, wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 11), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#5fd6e8'); g.addColorStop(.35, '#2aa5d4'); g.addColorStop(1, '#123f86'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = .12; c.fillStyle = '#fff'; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(i * 130, 0); c.lineTo(i * 130 + 46, 0); c.lineTo(i * 130 - 60, h); c.lineTo(i * 130 - 170, h); c.fill(); } }) })); wall.position.set(0, -5.5, -2.6); st.scene.add(wall);
    const hills = []; for (let i = 0; i < 9; i++) hills.push([G.sph(3, 16, 10), i % 2 ? '#6fbf62' : '#5aad58', [-18 + i * 4.5, -.6, -7], [0, 0, 0], [1.2, .7 + i % 3 * .25, .6]]); d.solid(hills); const sand = [[G.box(44, 1.6, 5), '#e9cf94', [0, -8.1, -1]]]; for (let i = 0; i < 18; i++) sand.push(i % 3 ? [G.cap(.12, 1 + i % 4 * .35), i % 2 ? '#2f9e6a' : '#46b87c', [-12 + i * 1.45, -6.9, -1.6], [0, 0, Math.sin(i) * .25]] : [G.ico(.5), '#8a7f9e', [-12 + i * 1.45, -7.2, -1.2], [i, i, 0]]); d.solid(sand);
    const surf = new THREE.Mesh(new THREE.PlaneGeometry(44, .22), new THREE.MeshBasicMaterial({ color: '#eafcff' })); surf.position.set(0, -.02, .9); st.scene.add(surf);
    const boat = (c) => d.add(new THREE.Mesh(bake([[G.sph(1.25, 22, 12), c, [0, .05, 0], [0, 0, 0], [1.15, .5, .62]], [G.tor(1.12, .13, 30), '#fff4dc', [0, .3, 0], [1.5708, 0, 0], [1.22, .66, 1]], [G.cyl(.05, .07, 2.5, 7), '#8a5a37', [.72, 1.7, .3], [0, 0, -.35]]]), d.mat)), boats = Object.fromEntries(sim.ids.map((id) => [id, boat(st.info[id].kart)])), line = Object.fromEntries(sim.ids.map((id) => [id, d.add(new THREE.Mesh(G.cyl(.035, .035, 1, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' })), 0, 0, 0, false)])), hookG = bake([[G.tor(.2, .06, 14, 4), '#e9eef5', [0, -.15, 0], [0, 0, 2.8]], [G.sph(.13, 10, 8), '#ff3b2f', [0, .16, 0]]]), hook = Object.fromEntries(sim.ids.map((id) => [id, d.add(new THREE.Mesh(hookG, new THREE.MeshBasicMaterial({ vertexColors: true })))]));
    const swim = (c, belly, s, extra = []) => bake([[G.sph(.5, 18, 12), c, [0, 0, 0], [0, 0, 0], [1.25 * s, .8 * s, .5 * s]], [G.sph(.36, 14, 10), belly, [.1 * s, -.14 * s, 0], [0, 0, 0], [1.25 * s, .7 * s, 1 * s]], [G.cone(.36 * s, .55 * s, 4), c, [-.78 * s, 0, 0], [0, 0, -1.5708], [1, 1, .35]], [G.cone(.2 * s, .4 * s, 4), belly, [0, .45 * s, 0], [0, 0, .5], [1, 1, .4]], [G.sph(.12 * s, 10, 8), '#fff', [.4 * s, .1 * s, .2 * s]], [G.sph(.065 * s, 8, 6), '#111', [.43 * s, .1 * s, .29 * s]], ...extra]);
    const GEO = [swim('#ff7a45', '#ffd9b0', .85), swim('#8d5bff', '#e3d4ff', 1.15, [-.25, .1].map((x) => [G.cyl(.42, .42, .12, 16), '#ffffff', [x, 0, 0], [0, 0, 1.5708], [1, 1, .62]])), swim('#ffc21f', '#fff3b0', 1.35, [[G.cone(.12, .3, 6), '#fff', [.1, .75, 0]], [G.cone(.12, .3, 6), '#fff', [-.2, .75, 0]], [G.cone(.12, .3, 6), '#fff', [.4, .7, 0]]]), bake([[G.round(1.1, .36, .5, .14), '#6b5a4a', [.1, -.3, 0]], [G.cyl(.25, .28, .75, 12), '#6b5a4a', [-.25, .15, 0]], [G.tor(.26, .06, 14), '#c9b48f', [-.25, .52, 0], [1.57, 0, 0]]])], pool = {};
    return {
      camera: { look: [0, -1.75, 0], tilt: .05, halfW: 9.4, halfH: 5.8 },
      event(e) { if (e.t !== 'prise') return; if (sim.own[e.i].id !== e.id) { if (e.id === st.me) st.float(e.id, 'Trop tard !', true); return; } const f = sim.fish[e.i], k = KINDS[f.k].n; st.float(e.id, k > 0 ? `+${k}` : 'Une botte !', k < 0); st.burst({ x: sim.p[e.id].x, y: -f.y, z: .4 }, k > 2 ? 18 : 7, k > 2 ? ['#ffd23f', '#fff'] : ['#dff8ff', '#8fe3f5']); if (e.id === st.me) { if (k > 0) st.beat(k > 2 ? 3 : 1); else st.beat(0, true); } },
      update(dt, T) {
        const held = {}; for (const id of sim.ids) { const p = sim.p[id]; if (p.s && p.got >= 0 && sim.own[p.got] && sim.own[p.got].id === id) held[p.got] = p; }
        for (const f of sim.fish) { const h = held[f.i], on = h || sim.live(f); let m = pool[f.i]; if (!on) { if (m) { st.scene.remove(m); delete pool[f.i]; } continue; } if (!m) m = pool[f.i] = d.add(new THREE.Mesh(GEO[f.k], d.mat)); if (h) { m.position.set(h.x, -h.y - .45, .5); m.rotation.set(0, 0, 1.57 + Math.sin(T * 22) * .2); } else { m.position.set(sim.at(f), -f.y + Math.sin(T * 3 + f.i) * .1, .2); m.rotation.set(0, f.k === 3 ? T : f.dir > 0 ? Math.sin(T * 9 + f.i) * .2 : Math.PI + Math.sin(T * 9 + f.i) * .2, f.k === 3 ? Math.sin(T * 2) * .3 : 0); } }
        sim.ids.forEach((id, i) => { const p = sim.p[id], bob = Math.sin(T * 2 + i * 1.7) * .07; boats[id].position.set(p.x - .9, bob, .2); st.place(id, p.x - 1.05, .12 + bob, .2, .5, 0, false); st.pilots[id].hands(...(p.s === 2 && p.got >= 0 ? U.HANDS.up : U.HANDS.hold)); const y = p.s ? p.y : .1, top = 2.75 + bob; line[id].position.set(p.x, (top - y) / 2, .5); line[id].scale.y = top + y; hook[id].position.set(p.x, -y, .5); hook[id].visible = !(p.s && p.got >= 0); });
        st.hint(sim.t < 5 ? 'Appuie pour lâcher l\'hameçon !' : sim.t < 9 ? 'Le poisson doré du fond vaut 5 !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const f = e.t === 'prise' && Number.isInteger(e.i) && sim.fish[e.i], o = f && sim.own[e.i]; return f && U.when(sim, e, x) && e.at >= f.at && Math.abs(sim.at(f, e.at) - sim.p[id].x) < RX + 1.2 * x && !(o && o.id === id) && e.at >= (sim.p[id].last || 0) + .2 ? (sim.p[id].last = e.at, { t: 'prise', id, i: e.i, at: e.at }) : null; }
  return { id: 'peche', legal, name: 'Ça Mord !', button: 'Pêcher', stick: true, move: 'bouger la barque', unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Lâche l\'hameçon quand un poisson passe.', 'Petit : 1. Rayé : 2. Doré tout au fond : 5 !', 'Évite les vieilles bottes.'], Sim, view, BOTS };
});
