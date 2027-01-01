/* Le Char à Deux, 2 contre 2 : l'un conduit le char, l'autre tourne le canon et tire des boules de glace. À la moitié, on échange. 50 s. Règles en haut, image en bas. En ligne : le conducteur envoie la position du char, le tireur la visée ; le serveur dit qui est touché (« splash »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).char = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, HX = 8.4, HZ = 4.7, R = .95, SPEED = 3.9, LOAD = 1.25, BALL = 9.5, LIFE = 1.5, SAFE = 2, WALLS = [[0, -2.1, .8], [0, 2.1, .8], [-4, 0, .6], [4, 0, .6]], BOTS = { tranquille: { react: .6, err: .3, turn: 2 }, sport: { react: .4, err: .17, turn: 2.8 }, zinzin: { react: .22, err: .08, turn: 3.8 } };
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  class Sim extends U.Lanes {
    constructor(o) { super(o, { time: TIME, start: (i) => ({ x: i < 2 ? -6.6 : 6.6, z: 0, dir: i < 2 ? Math.PI / 2 : -Math.PI / 2, aim: i < 2 ? Math.PI / 2 : -Math.PI / 2, v: 0, load: .8 }), pose: ['x', 'z', 'dir', 'aim', 'v'] }); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.pts = [0, 0]; this.safe = [0, 0]; this.balls = []; this.nb = 0; }
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    get half() { return this.t < TIME / 2 ? 0 : 1; }
    driver(k) { return this.teams[k][this.half]; }
    gunner(k) { return this.teams[k][1 - this.half]; }
    tank(k) { return this.p[this.driver(k)]; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], k = this.side(id), o = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; p.load = Math.max(0, p.load - dt); let x = o.x || 0, z = o.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
        if (this.driver(k) === id) {
          const stop = this.t < this.safe[k] - SAFE + .5; if (l > .2 && !stop) { const a = Math.atan2(x, z); p.dir += U.clamp(wrap(a - p.dir), -5 * dt, 5 * dt); } p.v += ((stop || l < .2 ? 0 : SPEED * Math.min(1, l)) - p.v) * Math.min(1, dt * 7); p.x += Math.sin(p.dir) * p.v * dt; p.z += Math.cos(p.dir) * p.v * dt;
          for (const [a, b, r] of [...WALLS, [this.tank(1 - k).x, this.tank(1 - k).z, R]]) { const dx = p.x - a, dz = p.z - b, m = Math.hypot(dx, dz) || .01; if (m < r + R) { p.x = a + dx / m * (r + R); p.z = b + dz / m * (r + R); } } p.x = U.clamp(p.x, -HX + R, HX - R); p.z = U.clamp(p.z, -HZ + R, HZ - R);
        } else { if (l > .2) p.aim += U.clamp(wrap(Math.atan2(x, z) - p.aim), -6 * dt, 6 * dt); if (o.press && p.load <= 0) { const c = this.tank(k), e = { t: 'tir', id, x: U.r3(c.x + Math.sin(p.aim) * 1.35), z: U.r3(c.z + Math.cos(p.aim) * 1.35), a: U.r3(p.aim), at: U.r3(this.t) }; this.apply(e); ev.push(e); } }
      }
      for (const id of this.ids) { const k = this.side(id); if (this.driver(k) !== id) { const c = this.tank(k); Object.assign(this.p[id], { x: c.x, z: c.z, dir: c.dir, v: c.v }); } else this.p[id].aim = this.p[this.gunner(k)].aim; } // celui qui ne conduit pas est toujours dans le char : l'échange se fait sans saut
      this.balls = this.balls.filter((b) => { const s = this.t - b.at, [x, z] = this.ball(b); if (s > LIFE || Math.abs(x) > HX + .3 || Math.abs(z) > HZ + .3 || WALLS.some(([a, c, r]) => Math.hypot(x - a, z - c) < r + .15)) return false; const o = 1 - b.k, c = this.tank(o); if (this.net !== 'ami' && this.t > this.safe[o] && U.near(c, { x, z }, R + .25)) { const e = { t: 'splash', id: b.id, k: o, b: b.n, x: U.r3(x), z: U.r3(z), at: U.r3(this.t) }; this.apply(e, true); ev.push(e); return false; } return true; });
      return ev;
    }
    ball(b, t = this.t) { const s = t - b.at; return [b.x + Math.sin(b.a) * BALL * s, b.z + Math.cos(b.a) * BALL * s]; }
    apply(e, keep) { if (e.t === 'tir') { this.p[e.id].load = LOAD; this.balls.push({ n: this.nb++, id: e.id, k: this.side(e.id), x: e.x, z: e.z, a: e.a, at: e.at }); } else if (e.t === 'splash') { this.pts[1 - e.k]++; this.safe[e.k] = this.t + SAFE; if (!keep) this.balls = this.balls.filter((b) => b.k === e.k || Math.hypot(this.ball(b)[0] - e.x, this.ball(b)[1] - e.z) > 3.5); } }
    world() { return { a: this.pts[0], b: this.pts[1] }; }
    setWorld(w) { if (this.over) this.pts = [w.a, w.b]; }
    score(id) { return this.pts[this.side(id)]; }
    result() { const [a, b] = this.pts; return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], k = this.side(p.id), c = this.tank(k), f = this.tank(1 - k); p.think -= dt;
      if (this.driver(k) === p.id) { if (p.think <= 0 || !p.goal) { p.think = 1 + p.r() * 1.2; p.goal = [f.x + (p.r() - .5) * 11, (p.r() - .5) * 7]; const s = k ? 1 : -1; if (p.r() < .5) p.goal[0] = s * (2 + p.r() * 5); } const b = this.balls.find((q) => q.k !== k && Math.hypot(q.x - c.x, q.z - c.z) < 9); let x = p.goal[0] - p.x, z = p.goal[1] - p.z; const l = Math.hypot(x, z); if (b && this.t > b.at + L.react) { const s = Math.sign(Math.sin(b.a) * (c.z - b.z) - Math.cos(b.a) * (c.x - b.x)) || 1; x = -Math.cos(b.a) * s; z = Math.sin(b.a) * s; } else if (l < .5) return {}; else { x /= l; z /= l; } for (const [a, q, r] of WALLS) { const dx = a - p.x, dz = q - p.z, m = Math.hypot(dx, dz); if (m < r + R + .7 && dx * x + dz * z > 0) { const s = Math.sign(dx * z - dz * x) || 1; x += dz / m * -s * 1.2; z += dx / m * s * 1.2; } } return { x, z }; }
      if (p.think <= 0) { p.think = L.react; const s = Math.hypot(f.x - c.x, f.z - c.z) / BALL, vx = Math.sin(f.dir) * f.v, vz = Math.cos(f.dir) * f.v; p.want = Math.atan2(f.x + vx * s * .8 - c.x, f.z + vz * s * .8 - c.z) + (p.r() + p.r() - 1) * L.err; } if (p.want === undefined) return {}; const q = wrap(p.want - p.aim), a = p.aim + U.clamp(q, -L.turn * dt, L.turn * dt) * 1.2; return { x: Math.sin(a), z: Math.cos(a), press: Math.abs(q) < .1 && this.t > this.safe[1 - k] - .5 && Math.hypot(f.x - c.x, f.z - c.z) < 11 };
    }
  }
  /* ---------- Image : une place enneigée de sucre glace ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffe3f1', ground: '#f5b6d0', props: [['sundae', -10.8, -6, .9, -.6], ['sundae', 10.8, -6, .9, -.6], ['lolly', -5, -7.4, 1, -.6], ['lolly', 5, -7.4, 1, -.6]] }); d.solid([[G.round(HX * 2 + 1.2, .6, HZ * 2 + 1.2, .2), '#b97ae0', [0, -.32, 0]], [G.box(HX * 2 + .5, .1, HZ * 2 + .5), '#fff4e4', [0, -.03, 0]], ...WALLS.map(([x, z, r]) => [G.cyl(r, r * 1.08, 1.1, 26), '#ff8a5c', [x, .5, z]]), ...WALLS.map(([x, z, r]) => [G.cyl(r * .98, r * .98, .16, 26), '#ffffff', [x, 1.1, z]])]);
    const tank = [0, 1].map((k) => { const c = st.TEAM[k].color, g = new THREE.Group(), gun = new THREE.Mesh(bake([[G.cyl(.55, .62, .4, 22), c, [0, 1.05, 0]], [G.cyl(.2, .24, 1.4, 16), '#ffffff', [0, 1.1, .95], [Math.PI / 2, 0, 0]], [G.cyl(.28, .28, .22, 16), c, [0, 1.1, 1.65], [Math.PI / 2, 0, 0]]]), d.mat); g.add(new THREE.Mesh(bake([[G.round(1.5, .55, 1.8, .18), c, [0, .58, 0]], ...[-1, 1].flatMap((s) => [[G.round(.42, .6, 2.05, .2), '#4a3b5c', [s * .82, .32, 0]], ...[-.6, 0, .6].map((z) => [G.cyl(.2, .2, .46, 14), '#cdbfe0', [s * .82, .3, z], [0, 0, Math.PI / 2]])])]), d.mat), gun); g.gun = gun; st.scene.add(g); return g; }), pool = [...Array(10)].map(() => { const m = d.add(new THREE.Mesh(G.sph(.27, 14, 10), new THREE.MeshLambertMaterial({ color: '#fff' }))); m.visible = false; return m; }), line = [0, 1].map((k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.14, 3.2).rotateX(-Math.PI / 2).translate(0, .06, 3.4), new THREE.MeshBasicMaterial({ color: st.TEAM[k].color, transparent: true, opacity: .5, depthWrite: false })); st.scene.add(m); return m; }); let half = 0;
    return {
      camera: { look: [0, .6, -.1], tilt: .95, halfW: 9, halfH: 5.5 },
      event(e) { if (e.t === 'tir' && e.id === st.me) st.beat(1); if (e.t === 'splash') { st.burst({ x: e.x, y: 1, z: e.z }, 20, ['#fff', '#ff9ec8', '#8fe6ff']); const mine = st.side(st.me) === e.k; st.float(sim.driver(e.k), 'Splash !', true); if (mine) { st.beat(0, true); st.shake(.35); } else if (st.side(st.me) >= 0) st.beat(3); } },
      update(dt, T) {
        if (half !== sim.half) { half = sim.half; if (st.side(st.me) >= 0) st.float(st.me, 'On échange !'); } [0, 1].forEach((k) => { const c = sim.tank(k), a = sim.p[sim.gunner(k)].aim, hit = sim.t < sim.safe[k], g = tank[k]; g.position.set(c.x, 0, c.z); g.rotation.y = c.dir; g.gun.rotation.y = a - c.dir; g.visible = !hit || Math.sin(T * 26) > -.4; line[k].position.set(c.x, 0, c.z); line[k].rotation.y = a; line[k].visible = sim.gunner(k) === st.me; [[sim.driver(k), -.1, .55, c.dir], [sim.gunner(k), .0, 1.1, a]].forEach(([id, , y, dir], i) => { st.place(id, c.x + (i ? 0 : Math.sin(c.dir) * .5), y, c.z + (i ? 0 : Math.cos(c.dir) * .5), dir, 0, sim.t < sim.safe[k] - SAFE + .5); st.pilots[id].root.scale.setScalar(i ? .7 : .6); st.pilots[id].hands(...U.HANDS.hold); }); });
        pool.forEach((m, i) => { const b = sim.balls[i]; m.visible = !!b && sim.t >= b.at; if (m.visible) { const [x, z] = sim.ball(b); m.position.set(x, 1.05, z); } }); const k = st.side(st.me), near = Math.abs(sim.t - TIME / 2); st.hint(k < 0 ? '' : sim.t < 5 || (sim.half && near < 4) ? (sim.driver(k) === st.me ? 'Tu CONDUIS le char !' : 'Tu VISES et tu TIRES !') : !sim.half && near < 3 ? 'Bientôt, on échange les rôles !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const k = sim.side(id); if (e.t !== 'tir' || !U.when(sim, e, x) || ![e.x, e.z, e.a].every(Number.isFinite) || Math.abs(e.a) > 99 || sim.p[id].load > .5 + .4 * x) return null; const late = Math.abs(e.at - TIME / 2) < 1 + x; return (sim.gunner(k) === id || late) && U.near(sim.tank(k), e, 1.35 + 1.5 + 2 * x) ? { t: 'tir', id, x: e.x, z: e.z, a: e.a, at: e.at } : null; }
  return { id: 'char', legal, name: 'Le Char à Deux', button: 'Tirer', stick: true, chip: () => '', points: (sim, k) => sim.pts[k], cool: (sim, id) => (sim.gunner(sim.side(id)) === id ? sim.p[id].load / LOAD : 1), unit: U.pts, rules: ['Un joueur conduit, l\'autre vise et tire.', 'Touche le char d\'en face avec tes boules de glace.', 'À la moitié, vous échangez !'], Sim, view, BOTS };
});
