/* Balle au Filet, 2 contre 2 : une balle passe au-dessus du filet, son ombre montre où elle tombe. Dessous, on la renvoie ; le bouton au bon moment fait un smash. 45 s.
   Règles en haut (testées dans Node), image en bas. En ligne : celui qui la renvoie l'annonce (« ret ») ; le serveur compte les points et envoie la balle qui compte (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).filet = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HX = 7.4, HZ = 4, REACH = 1.3, EARLY = .45, LATE = .1, PAUSE = 1.1, SOFT = 1, HARD = .82, CFG = { time: TIME, speed: 5, cool: .5, spot: (i) => [i < 2 ? -3.8 : 3.8, i % 2 ? 1.9 : -1.9], bound: (p) => { const s = p.k < 2 ? -1 : 1; p.x = s * U.clamp(p.x * s, .75, HX); p.z = U.clamp(p.z, -HZ, HZ); } };
  const BOTS = { tranquille: { react: .62, miss: 2, smash: .12 }, sport: { react: .42, miss: 1.75, smash: .25 }, zinzin: { react: .28, miss: 1.4, smash: .4 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.pts = [0, 0]; this.rally = 0; this.first = U.random((o.seed || 1) * 7 + 1)() < .5 ? 0 : 1; this.ball = this.serve(0, this.first, .6); }
    side(id) { return this.ids.indexOf(id) < 2 ? 0 : 1; }
    luck(n) { return U.random(this.seed * 131 + n * 7919 + 17); }
    serve(n, side, at) { const r = this.luck(n); return { n, fx: side ? -.6 : .6, fz: 0, tx: (side ? 1 : -1) * (3 + r() * 1.8), tz: (r() - .5) * 4.6, at: U.r3(at), dur: 1.9, side, s: 0 }; }
    get land() { return this.ball.at + this.ball.dur; }
    closest(id) { const b = this.ball, d = (q) => Math.hypot(this.p[q].x - b.tx, this.p[q].z - b.tz), mate = this.teams[this.side(id)].find((q) => q !== id), a = d(id), c = d(mate); return a < c || (a === c && this.ids.indexOf(id) < this.ids.indexOf(mate)); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); const moves = {};
      for (const id of this.mine) { const p = this.p[id], inp = moves[id] = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; if (inp.press) p.hit = this.t; this.move(p, { x: inp.x, z: inp.z }, dt, ev); }
      for (const id of this.mine) {
        const b = this.ball, p = this.p[id], k = this.t - this.land; if (b.side !== this.side(id) || k < -EARLY || k > LATE || !U.near(p, { x: b.tx, z: b.tz }, REACH) || !this.closest(id)) continue; const smash = p.hit > this.t - .12 && k < .05; if (!smash && k < 0) continue;
        const r = this.luck(b.n + 1), inp = moves[id], out = b.side ? -1 : 1, aim = Math.abs(inp.z || 0) > .3 ? Math.sign(inp.z) * (2 + r() * 1.6) : (r() - .5) * 6.6, e = { t: 'ret', id, n: b.n, tx: U.r3(out * (smash ? 3.6 + r() * 3.2 : 2.2 + r() * 3.4)), tz: U.r3(aim), dur: smash ? HARD : U.r3(Math.max(SOFT, 1.65 - this.rally * .07)), s: smash ? 1 : 0, at: U.r3(this.t) }; p.hit = -9; this.apply(e); ev.push(e);
      }
      if (this.net !== 'ami' && this.t >= this.land + (this.net ? .45 : LATE + .02) && this.t < TIME) { const e = { t: 'pt', n: this.ball.n, side: 1 - this.ball.side, at: U.r3(this.t) }; this.apply(e); ev.push(e); }
      return ev;
    }
    apply(e) {
      if (e.t === 'ret') { const b = this.ball; if (e.n !== b.n || b.side !== this.side(e.id)) return; this.rally++; this.ball = { n: b.n + 1, fx: b.tx, fz: b.tz, tx: e.tx, tz: e.tz, at: e.at, dur: e.dur, side: 1 - b.side, s: e.s }; this.by = e.id; }
      else if (e.t === 'pt') { this.pts[e.side]++; this.rally = 0; this.spot = { x: this.ball.tx, z: this.ball.tz }; this.ball = this.serve(e.n + 1, 1 - e.side, e.at + PAUSE); } else super.apply(e);
    }
    world() { return { ...this.ball, a: this.pts[0], b: this.pts[1] }; }
    setWorld(w, s) { this.pts = [w.a, w.b]; const b = this.ball; if (s !== null && w.n < b.n && this.t - b.at < 1) return; if (w.n === b.n && Math.abs(w.at - b.at) < .01) return; this.ball = { n: w.n, fx: w.fx, fz: w.fz, tx: w.tx, tz: w.tz, at: w.at, dur: w.dur, side: w.side, s: w.s }; } // la balle du serveur, sauf si je viens de la renvoyer
    score(id) { return this.pts[this.side(id)]; }
    result() { const [a, b] = this.pts; return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], b = this.ball, me = this.side(p.id), s = me ? 1 : -1, home = [s * (p.k % 2 ? 4.6 : 3), p.k % 2 ? 1.6 : -1.6]; if (p.seen !== b.n) { p.seen = b.n; p.wait = L.react * (.7 + p.r() * .6) + (b.s ? .08 : 0); const a = p.r() * 6.28, m = p.r() * L.miss * (b.s ? 1.7 : 1.15); p.off = [Math.cos(a) * m, Math.sin(a) * m]; p.plan = p.r() < L.smash ? this.land - .02 - p.r() * .2 : 99; }
      if ((p.wait -= dt) > 0 || this.t < b.at) return this.toward(p, ...home, .4); if (b.side !== me || !this.closest(p.id)) return this.toward(p, ...home, .4);
      const o = this.toward(p, b.tx + p.off[0], b.tz + p.off[1], .15); if (this.t >= p.plan) { o.press = true; p.plan = 99; } return o;
    }
  }

  /* ---------- Image : une plage, un filet. Mon camp est toujours à gauche. ---------- */
  function view(sim, st) {
    const flip = st.role === 1, s = flip ? -1 : 1, C = st.TEAM.map((t) => t.color), d = U.decor(st, { sky: '#9fe4f7', ground: '#2fb8d6', props: [['palm', -9.6 * s, -7.6 * s, 1, -.4], ['palm', 9.8 * s, -7.8 * s, 1.1, -.4], ['parasol', -4.6 * s, -7.6 * s, .9, -.4], ['parasol', 4.4 * s, -7.8 * s, .9, -.4]] });
    d.solid([[G.round(HX * 2 + 7, .8, HZ * 2 + 7, .3), '#f3d79c', [0, -.42, -1.2 * s]]]); d.flat(HX * 2 + 1.2, HZ * 2 + 1.2, { map: canvasTex(1024, 580, (c, w, h) => { c.fillStyle = '#f9e3ad'; c.fillRect(0, 0, w, h); c.globalAlpha = .16; C.forEach((k, i) => { c.fillStyle = k; c.fillRect(i * w / 2, 0, w / 2, h); }); c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 12; c.strokeRect(8, 8, w - 16, h - 16); }) }, 0, .02, 0);
    d.solid([...[-1, 1].map((k) => [G.cyl(.16, .2, 3.1, 10), '#e8262c', [0, 1.5, k * (HZ + .8)]]), [G.box(.12, .26, HZ * 2 + 1.6), '#fff', [0, 2.35, 0]], [G.box(.1, .12, HZ * 2 + 1.6), '#fff', [0, 1.05, 0]]]); const net = new THREE.Mesh(new THREE.PlaneGeometry(HZ * 2 + 1.6, 1.3), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, map: canvasTex(1024, 160, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 5; for (let i = 0; i <= 32; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.stroke(); } for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0, i * 36 + 6); c.lineTo(w, i * 36 + 6); c.stroke(); } }) })); net.rotation.y = Math.PI / 2; net.position.y = 1.7; st.scene.add(net);
    const ball = d.add(new THREE.Mesh(bake([[G.sph(.52, 22, 16), '#fff'], ...[0, 1, 2].map((i) => [G.tor(.5, .075, 26), ['#ff3f6c', '#2f7df0', '#ffc21f'][i], [0, 0, 0], [i === 0 ? Math.PI / 2 : 0, i === 2 ? Math.PI / 2 : 0, 0]])]), d.mat)), flat = (g, c, o) => { const m = new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); st.scene.add(m); return m; }, shade = flat(new THREE.CircleGeometry(.5, 26), '#241433', .4), rim = flat(new THREE.RingGeometry(1.28, 1.46, 44), '#ff3f6c', .95), close = flat(new THREE.RingGeometry(1.28, 1.4, 44), '#fff', .9), swing = {};
    return {
      flip, camera: { look: [0, 1, .1 * s], tilt: .7, halfW: 8.7, halfH: 5.1 },
      event(e) { if (e.t === 'ret') { swing[e.id] = .25; const v = st.pilots[e.id].root.position; st.burst({ x: v.x, y: 2.2, z: v.z }, e.s ? 14 : 5, e.s ? ['#ff3f6c', '#ffd23f'] : ['#fff']); if (e.s) st.float(e.id, 'Smash !'); if (e.id === st.me) st.beat(e.s ? 3 : 1); } if (e.t === 'pt') { const q = sim.spot, id = sim.teams[e.side][0]; st.burst({ x: q.x, y: .4, z: q.z }, 16, ['#f3d79c', '#fff', C[e.side]]); st.float(id, 'Point !', e.side !== st.role, { x: q.x, y: 0, z: q.z }); if (e.side === st.role) st.beat(3); else st.beat(0, true); } },
      update(dt, T) {
        const b = sim.ball, k = U.clamp((sim.t - b.at) / b.dur, 0, 1), wait = sim.t < b.at, x = b.fx + (b.tx - b.fx) * k, z = b.fz + (b.tz - b.fz) * k, high = b.s ? 1.7 : 3.6, y = wait ? 4.4 : (b.n && b.fx * b.tx < 0 && Math.abs(b.fx) > .7 ? 1.7 : 4.4) * (1 - k) + .5 * k + Math.sin(k * Math.PI) * high; ball.position.set(x, y, z); ball.rotation.set(T * 5, T * 3, 0); ball.visible = sim.t > b.at - .8; shade.position.set(x, .04, z); shade.visible = ball.visible; shade.scale.setScalar(1.15 - y * .07);
        rim.visible = close.visible = !wait; rim.position.set(b.tx, .05, b.tz); close.position.set(b.tx, .06, b.tz); close.scale.setScalar(1 + (1 - k) * 1.6); rim.material.color.set(C[b.side]); close.material.color.set(k > .72 ? '#25e06a' : '#ffffff');
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; swing[id] = Math.max(0, (swing[id] || 0) - dt); st.place(id, p.x, swing[id] ? Math.sin(swing[id] / .25 * Math.PI) * .5 : 0, p.z, swing[id] || Math.hypot(p.vx, p.vz) < .6 ? (sim.side(id) ? -1.57 : 1.57) : p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, false); v.hands(...(swing[id] ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(sim.t < 4 ? 'Cours sous la balle, dans le rond !' : sim.t < 9 ? 'Appuie quand il devient vert : smash !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    if (e.t !== 'ret') return U.Walk.legal(sim, id, e, x); const b = sim.ball, side = sim.side(id), out = side ? -1 : 1; if (!Number.isInteger(e.n) || !U.when(sim, e, x) || ![e.tx, e.tz, e.dur].every(Number.isFinite) || e.tx * out < 2 || e.tx * out > 7 || Math.abs(e.tz) > HZ || (e.s ? e.s !== 1 || e.dur !== HARD : e.dur < SOFT - .01 || e.dur > 1.66)) return null;
    const c = { t: 'ret', id, n: e.n, tx: e.tx, tz: e.tz, dur: e.dur, s: e.s ? 1 : 0, at: e.at }; if (e.n < b.n && e.n > b.n - 3) return c; /* trop tard ou renvoyée par l'autre : sans effet */ return e.n === b.n && b.side === side && e.at >= sim.land - EARLY - .05 && e.at <= sim.land + LATE + .05 && U.near(sim.p[id], { x: b.tx, z: b.tz }, REACH + 1.4 * x) ? c : null;
  }
  return { id: 'filet', legal, name: 'Balle au Filet', button: 'Smash', stick: true, chip: () => '', points: (sim, k) => sim.pts[k], unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Le rond montre où la balle va tomber.', 'Cours dessous : tu la renvoies tout seul.', 'Appuie quand le rond est vert : smash !'], Sim, view, BOTS };
});
