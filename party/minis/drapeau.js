/* Prends le Drapeau, 2 contre 2 : aller chercher le drapeau d'en face et le ramener chez soi. Chez l'adversaire, s'il te touche, tu es sonné et le drapeau rentre. 50 s. Règles en haut, image en bas. En ligne : chacun annonce ce qu'il prend, ramène ou touche ; le serveur tient les comptes (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).drapeau = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, MORE = 10, HX = 8.6, HZ = 4.7, FLAG = 7.3, HOME = 6, GRAB = 1, TAG = 1.05, STUN = 1.5, CFG = { time: TIME, speed: 5.3, cool: 2.4, spot: (i) => [(i < 2 ? -1 : 1) * 5, i % 2 ? 2 : -2], bound: U.rect(HX, HZ) }, BOTS = { tranquille: { react: .55, see: 2.2, guard: .55, pace: .9 }, sport: { react: .32, see: 2.7, guard: .8, pace: 1 }, zinzin: { react: .16, see: 3.2, guard: 1, pace: 1 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.pts = [0, 0]; this.has = [null, null]; this.moved = [-9, -9]; } // has[k] : qui porte le drapeau de l'équipe k
    get over() { return this.t >= TIME + MORE || (this.t >= TIME && this.pts[0] !== this.pts[1]); } // égalité : on continue, le prochain drapeau gagne
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    sign(k) { return k ? 1 : -1; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME + MORE, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], k = this.side(id), o = 1 - k, say = (e) => { this.apply(e); ev.push(e); }, carry = this.has[o] === id; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev, carry ? 4.9 : CFG.speed); if (p.stun > 0) continue;
        if (this.has[o] === null && U.near(p, { x: this.sign(o) * FLAG, z: 0 }, GRAB) && this.t > this.moved[o] + .6) say({ t: 'prise', id, at: U.r3(this.t) }); if (carry && p.x * this.sign(k) > HOME) say({ t: 'retour', id, at: U.r3(this.t) });
        for (const q of this.teams[o]) { const v = this.p[q]; if (v.stun <= 0 && (v.free || 0) < this.t && v.x * this.sign(k) > .3 && p.x * this.sign(k) > 0 && U.near(p, v, TAG)) say({ t: 'attrape', id, to: q, at: U.r3(this.t) }); }
      }
      return ev;
    }
    shove(e) { if (this.side(e.id) !== this.side(e.to)) super.shove(e); }
    apply(e) {
      const k = e.id && this.side(e.id), o = 1 - k; if (e.t === 'prise') { if (this.has[o] === null) { this.has[o] = e.id; this.moved[o] = this.t; } } else if (e.t === 'retour') { if (this.has[o] === e.id) { this.has[o] = null; this.moved[o] = this.t; this.pts[k]++; } }
      else if (e.t === 'attrape') { const v = this.p[e.to]; v.stun = STUN; v.free = this.t + STUN + 1.3; v.kx = v.kz = 0; if (this.has[k] === e.to) { this.has[k] = null; this.moved[k] = this.t; } } else super.apply(e);
    }
    world() { return { a: this.pts[0], b: this.pts[1], f: this.has[0] === null ? -1 : this.ids.indexOf(this.has[0]), g: this.has[1] === null ? -1 : this.ids.indexOf(this.has[1]) }; }
    setWorld(w, s) { const f = [w.f, w.g]; [0, 1].forEach((k) => { if (s !== null && this.t - this.moved[k] < .9) return; this.has[k] = f[k] < 0 ? null : this.ids[f[k]]; this.pts[1 - k] = k ? w.a : w.b; }); }
    score(id) { return this.pts[this.side(id)]; }
    result() { const [a, b] = this.pts; return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], k = this.side(p.id), o = 1 - k, s = this.sign(k), carry = this.has[o] === p.id, mate = this.p[this.teams[k].find((q) => q !== p.id)]; if ((p.think -= dt) <= 0) {
        p.think = L.react * (.6 + p.r() * .8); const foes = this.teams[o].map((q) => this.p[q]), deep = foes.filter((q) => q.x * s > -.6 && q.stun <= 0 && (q.free || 0) < this.t + .3).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0], guard = p.k % 2 === (Math.floor(this.t / 12) % 2), thief = this.has[k] && this.p[this.has[k]];
        if (carry) p.goal = [s * 7.2, U.clamp(p.z, -3.6, 3.6)]; else if (thief && (guard || p.x * s > -1)) p.goal = [thief.x + s * 1.2, thief.z]; else if (deep && p.r() < L.guard && (guard || Math.hypot(deep.x - p.x, deep.z - p.z) < 2.6)) p.goal = [deep.x, deep.z]; else if (guard || this.has[o] === mate.id) p.goal = [s * (2.4 + p.r() * 2), (p.r() - .5) * 5]; else p.goal = [-s * FLAG, (p.r() - .5) * .8];
        p.dodge = null; if (carry || p.x * s < .5) { const f = foes.filter((q) => q.stun <= 0).map((q) => [q, Math.hypot(q.x - p.x, q.z - p.z)]).sort((a, b) => a[1] - b[1])[0]; if (f && f[1] < L.see && (p.free || 0) < this.t) p.dodge = [(p.x - f[0].x) / f[1], (p.z - f[0].z) / f[1]]; }
      }
      const q = this.toward(p, ...p.goal, .2); if (q.x === undefined) return q; if (p.dodge) { q.x += p.dodge[0] * .7; q.z += p.dodge[1] * 1.1; if (Math.abs(p.z) > HZ - 1) q.z = -Math.sign(p.z); } q.x *= L.pace; q.z *= L.pace; if (p.cool <= 0 && p.r() < dt * (carry || p.x * s < 0 ? .9 : .35)) q.press = true; return q;
    }
  }
  /* ---------- Image : deux camps de vacances ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#a8e4ff', ground: '#5fb04a', props: [['pine', -10.6, -6.4, 1, -.6], ['pine', 10.6, -6.4, 1, -.6], ['mango', -5, -7.6, .8, -.6], ['mango', 5, -7.6, .8, -.6]] }); d.solid([[G.round(HX * 2 + 1.2, .6, HZ * 2 + 1.2, .2), '#fff3d6', [0, -.32, 0]]]);
    d.flat(HX * 2 + .5, HZ * 2 + .5, { map: canvasTex(1024, 560, (c, w, h) => { [0, 1].forEach((k) => { c.fillStyle = st.TEAM[k].color; c.globalAlpha = .42; c.fillRect(k * w / 2, 0, w / 2, h); c.globalAlpha = .3; const a = w / 2 * (HOME / HX); c.fillRect(k ? w / 2 + a : 0, 0, w / 2 - a, h); }); c.globalAlpha = .5; c.fillStyle = '#eaffd8'; for (let i = 0; i < 70; i++) c.fillRect(i * 97 % w, i * 61 % h, 10, 4); c.globalAlpha = 1; c.fillStyle = '#fff'; for (let y = 0; y < h; y += 40) c.fillRect(w / 2 - 6, y, 12, 24); }) }, 0, .02, 0);
    const flag = [0, 1].map((k) => { const g = new THREE.Group(), cloth = new THREE.Mesh(G.box(1.1, .7, .07), new THREE.MeshLambertMaterial({ color: st.TEAM[k].color })); cloth.position.set(.6, 1.85, 0); g.add(new THREE.Mesh(bake([[G.cyl(.07, .07, 2.3, 8), '#fff', [0, 1.15, 0]], [G.sph(.14, 10, 8), '#ffd23f', [0, 2.35, 0]]]), d.mat), cloth); st.scene.add(g); g.cloth = cloth; return g; }), base = [0, 1].map((k) => { const m = U.halo(st, .75, .95, '#fff', .9); m.position.set(sim.sign(k) * FLAG, .05, 0); return m; });
    return {
      camera: { look: [0, .6, -.1], tilt: .92, halfW: 9.2, halfH: 5.5 },
      event(e) { if (e.t === 'prise') { st.float(e.id, 'Drapeau !'); if (e.id === st.me) st.beat(2); } else if (e.t === 'retour') { st.float(e.id, '+1 !'); const k = sim.side(e.id); st.burst({ x: sim.p[e.id].x, y: 1.6, z: sim.p[e.id].z }, 20, [st.TEAM[k].color, '#ffd23f', '#fff']); if (st.side(st.me) === k) st.beat(3); } else if (e.t === 'attrape') { st.float(e.to, 'Attrapé !', true); if (e.to === st.me) { st.beat(0, true); st.shake(.3); } else if (e.id === st.me) st.beat(2); } },
      update(dt, T) {
        flag.forEach((g, k) => { const c = sim.has[k], p = c && sim.p[c]; g.position.set(p ? p.x - Math.sin(p.dir) * .5 : sim.sign(k) * FLAG, p ? .7 : 0, p ? p.z - Math.cos(p.dir) * .5 : 0); g.rotation.z = p ? .15 : 0; g.cloth.rotation.y = Math.sin(T * 5) * .25; base[k].material.opacity = c ? .35 : .9; });
        sim.ids.forEach((id, i) => { const p = sim.p[id]; st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(sim.has.includes(id) ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 13 + i)))); });
        const k = st.side(st.me), me = sim.p[st.me]; st.hint(sim.t >= TIME && !sim.over ? 'Égalité ! Le prochain drapeau gagne !' : k < 0 || !me ? '' : sim.has[1 - k] === st.me ? 'Ramène-le chez toi !' : sim.has[k] ? 'Rattrape celui qui a ton drapeau !' : sim.t < 5 ? 'Va prendre le drapeau d\'en face !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id], k = sim.side(id), o = 1 - k; if (!['prise', 'retour', 'attrape'].includes(e.t)) return U.Walk.legal(sim, id, e, x); if (!U.when(sim, e, x)) return null; if (e.t === 'prise') return U.near(p, { x: sim.sign(o) * FLAG, z: 0 }, GRAB + 1 + 1.6 * x) ? { t: 'prise', id, at: e.at } : null; if (e.t === 'retour') return p.x * sim.sign(k) > HOME - 1.5 - 1.5 * x ? { t: 'retour', id, at: e.at } : null;
    return sim.teams[o].includes(e.to) && U.near(p, sim.p[e.to], TAG + 1.2 + 2.2 * x) ? { t: 'attrape', id, to: e.to, at: e.at } : null;
  }
  return { id: 'drapeau', legal, name: 'Prends le Drapeau', button: 'Foncer', stick: true, chip: () => '', points: (sim, k) => sim.pts[k], cool: (sim, id) => sim.p[id].cool / CFG.cool, unit: (n) => `${n} drapeau${n > 1 ? 'x' : ''}`, rules: ['Va prendre le drapeau dans le camp d\'en face.', 'Ramène-le dans ton camp : 1 point.', 'Dans ton camp, touche les voleurs pour les arrêter !'], Sim, view, BOTS };
});
