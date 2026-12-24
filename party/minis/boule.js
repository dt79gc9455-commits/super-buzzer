/* Gare à la Boule, 1 contre 3 : un joueur dans une énorme boule pousse les trois autres hors de la banquise. Il gagne s'ils tombent tous avant la fin.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun des trois juge s'il est touché (« boing ») et s'il tombe (« fall »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).boule = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 40, R = 6.8, BR = 1.2, PUSH = 9, KICK = .9, ROLL = 4.5, GRIP = 1.9, BOOST = 10.5, BCOOL = 3, CFG = { time: TIME, speed: 5, cool: 2.4, spot: (i) => (i ? [Math.cos(i * 2.094) * 4.2, Math.sin(i * 2.094) * 4.2] : [0, 0]), bound: () => {} };
  const BOTS = { tranquille: { react: .45, fear: 3, dash: .6 }, sport: { react: .28, fear: 3.6, dash: 1.4 }, zinzin: { react: .14, fear: 4.2, dash: 2.8 } }, BOSS = { tranquille: { react: .4, lead: .15, dash: 1 }, sport: { react: .34, lead: .19, dash: 1.17 }, zinzin: { react: .28, lead: .2, dash: 1.25 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 1), this.ids.slice(1)]; this.boss = this.ids[0]; this.falls = {}; this.p[this.boss].cool = 1; }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    out(id) { return this.falls[id] !== undefined; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); const b = this.p[this.boss];
      for (const id of this.mine) {
        if (this.out(id)) continue; const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {};
        if (id === this.boss) { // la boule est lourde : elle met du temps à partir et à tourner
          let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l > .15) p.dir = Math.atan2(x, z); p.cool = Math.max(0, p.cool - dt); p.dash = Math.max(0, p.dash - dt); const k = Math.min(1, dt * GRIP), start = Math.min(1, this.t / 1.5); p.vx += (x * ROLL * start - p.vx) * k; p.vz += (z * ROLL * start - p.vz) * k; if (inp.press && p.cool <= 0) { p.cool = BCOOL; p.vx = Math.sin(p.dir) * BOOST; p.vz = Math.cos(p.dir) * BOOST; ev.push({ t: 'dash', id }); } p.x += p.vx * dt; p.z += p.vz * dt;
          const e = Math.hypot(p.x, p.z), m = R - .6; if (e > m) { const nx = p.x / e, nz = p.z / e, v = p.vx * nx + p.vz * nz; p.x = nx * m; p.z = nz * m; if (v > 0) { p.vx -= nx * v * 1.5; p.vz -= nz * v * 1.5; } } continue; // un rebord invisible la retient
        }
        this.move(p, inp, dt, ev); const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || .01;
        if (d < BR + .45) { const nx = dx / d, nz = dz / d; p.x = b.x + nx * (BR + .45); p.z = b.z + nz * (BR + .45); const v = Math.max(0, b.vx * nx + b.vz * nz); if (v > 1.4 && p.safe <= 0) { const e = { t: 'boing', id, x: nx * (3 + v * PUSH / 6), z: nz * (3 + v * PUSH / 6) }; this.apply(e); ev.push(e); } }
        if (Math.hypot(p.x, p.z) > R + .1) { const e = { t: 'fall', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    shove(e) { if (e.to !== this.boss) super.shove(e); }
    apply(e) { if (e.t === 'boing') { const p = this.p[e.id]; if (!this.mine.includes(e.id)) return; p.kx = e.x * KICK; p.kz = e.z * KICK; p.stun = .35; p.safe = .5; } else if (e.t === 'fall') { if (this.out(e.id) || !this.p[e.id] || e.id === this.boss) return; this.falls[e.id] = e.at; if (this.teams[1].every((id) => this.out(id))) this.done = Math.min(TIME, Math.max(...Object.values(this.falls)) + 1.6); } else super.apply(e); }
    score(id) { return id === this.boss ? Object.keys(this.falls).length : Math.floor(this.out(id) ? this.falls[id] : this.t); }
    result() { return { winner: this.teams[1].every((id) => this.out(id)) ? 0 : 1 }; }
    brain(p, dt) {
      const L = (p.id === this.boss ? BOSS : BOTS)[this.bots[p.id]], b = this.p[this.boss]; p.think -= dt;
      if (p.id === this.boss) {
        if (p.think <= 0 || !p.goal || this.out(p.prey)) { p.think = L.react * (.8 + p.r() * .6); let best = 99; for (const id of this.teams[1]) if (!this.out(id)) { const q = this.p[id], v = Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(q.x, q.z) * .5 + p.r(); if (v < best) { best = v; p.prey = id; } } const q = this.p[p.prey]; if (!q) return {}; const k = L.lead * Math.min(1.4, Math.hypot(q.x - p.x, q.z - p.z) / 5); p.goal = [q.x + q.vx * k - p.vx * .22, q.z + q.vz * k - p.vz * .22]; }
        const o = this.toward(p, ...p.goal, .1), d = Math.hypot(p.goal[0] - p.x, p.goal[1] - p.z); if (p.cool <= 0 && d < 4.4 && p.r() < dt * L.dash * 1.6) o.press = true; return o;
      }
      if (p.think <= 0 || !p.goal) { // un pas de côté quand elle arrive, puis revenir vers le milieu, à l'opposé d'elle
        p.think = L.react * (.7 + p.r() * .6); const dx = p.x - b.x, dz = p.z - b.z, d = Math.hypot(dx, dz) || .01, v = Math.hypot(b.vx, b.vz), ux = v > 1 ? b.vx / v : dx / d, uz = v > 1 ? b.vz / v : dz / d, on = dx * ux + dz * uz, off = dx * -uz + dz * ux; p.hot = 9;
        if (on > -.6 && d < L.fear + v * .35 && Math.abs(off) < 2.7) { p.hot = d; const e = Math.hypot(p.x, p.z), mid = p.x * -uz + p.z * ux; let k = Math.sign(e > 3.4 ? -mid : off) || 1; if (Math.abs(off) > 1.2) k = Math.sign(off); p.goal = [p.x + (-uz * k * 2.4 - p.x * e * .07), p.z + (ux * k * 2.4 - p.z * e * .07)]; }
        else { const a = Math.atan2(-b.z, -b.x) + (p.k - 2) * .8 + (p.r() - .5) * .6; p.goal = [Math.cos(a) * 3, Math.sin(a) * 3]; }
      }
      const o = this.toward(p, ...p.goal, .3); if (p.cool <= 0 && p.hot < 2.6 && p.r() < dt * L.dash) o.press = true; return o;
    }
  }

  /* ---------- Image : une banquise ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#a9e4ff', ground: null, props: [['pine', -11, -8.5, .9, -1.6], ['pine', 11.4, -8, 1, -1.6], ['snowman', -9.6, -5.4, .8, -1.6], ['snowman', 9.8, -4.8, .7, -1.6], ['pine', 0, -13, 1.2, -1.6]] }); d.flat(140, 140, { color: '#2f9fdc' }, 0, -1.7, 0); d.solid([[-11, -7.4, 3.4], [11, -7, 3.6], [0, -13, 3.8], [-13, 3, 1.6], [13.4, 2.4, 1.8]].flatMap(([x, z, r]) => [[G.cyl(r, r * 1.12, .7, 22), '#f4fbff', [x, -1.5, z]]]));
    d.solid([[G.cyl(R + .05, R - .5, 1.5, 48), '#8fd3f2', [0, -.78, 0]], [G.cyl(R + .1, R + .1, .3, 48), '#ffffff', [0, -.13, 0]]]); d.disc(R - .05, { map: canvasTex(1024, 1024, (c, S) => { const m = S / 2, g = c.createRadialGradient(m, m, 60, m, m, m); g.addColorStop(0, '#d8f3ff'); g.addColorStop(1, '#f8fdff'); c.fillStyle = g; c.fillRect(0, 0, S, S); c.strokeStyle = 'rgba(110,190,230,.6)'; c.lineWidth = 6; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 90 + i * 24; c.beginPath(); c.moveTo(m + Math.cos(a) * r, m + Math.sin(a) * r); c.lineTo(m + Math.cos(a + .25) * (r + 60), m + Math.sin(a + .25) * (r + 60)); c.stroke(); } c.strokeStyle = '#ff7f50'; c.lineWidth = 16; c.setLineDash([46, 30]); c.beginPath(); c.arc(m, m, m - 26, 0, 7); c.stroke(); }) }, .03);
    const ball = d.add(new THREE.Mesh(new THREE.SphereGeometry(BR, 32, 22), new THREE.MeshStandardMaterial({ map: canvasTex(512, 256, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ff4f6d' : '#ffe14a'; c.fillRect(i * 64, 0, 64, 256); } }), transparent: true, opacity: .55, roughness: .15, depthWrite: false }))), ax = new THREE.Vector3(), q = new THREE.Quaternion(), gone = {}; let bx = 0, bz = 0; const bb = sim.p[sim.boss]; bx = bb.x; bz = bb.z;
    return {
      camera: { look: [0, .4, .2], tilt: .82, halfW: 8.2, halfH: 6 },
      event(e) { if (e.t === 'boing') { st.float(e.id, 'Boing !', e.id === st.me); const v = st.pilots[e.id].root.position; st.burst({ x: v.x, y: 1, z: v.z }, 10, ['#ffffff', '#ffe14a']); if (e.id === st.me) { st.shake(.3); st.beat(0, true); } else if (st.me === sim.boss) st.beat(3); } if (e.t === 'fall') { const p = sim.p[e.id], l = Math.hypot(p.x, p.z) || 1; gone[e.id] = { t: 0, x: p.x, z: p.z, dx: p.x / l, dz: p.z / l }; st.float(e.id, 'Plouf !', true); } },
      update(dt, T) {
        const b = sim.p[sim.boss], dx = b.x - bx, dz = b.z - bz, l = Math.hypot(dx, dz); if (l > 1e-4 && l < 2) { ax.set(dz / l, 0, -dx / l); q.setFromAxisAngle(ax, l / BR); ball.quaternion.premultiply(q); } bx = b.x; bz = b.z; ball.position.set(b.x, BR, b.z); const danger = Math.hypot(b.vx, b.vz) > 7; ball.material.emissive.set(danger ? '#ff3b00' : '#000000'); ball.material.emissiveIntensity = danger ? .5 : 0;
        for (const [i, id] of sim.ids.entries()) { const p = sim.p[id], v = st.pilots[id], g = gone[id]; if (sim.out(id) || g) { const o = gone[id] = g || { t: 9, x: p.x, z: p.z, dx: 0, dz: 1 }; o.t += dt; const k = Math.min(1, o.t / .7); if (k === 1 && !o.wet) { o.wet = true; st.burst({ x: o.x + o.dx * 1.6, y: -1.2, z: o.z + o.dz * 1.6 }, 14, ['#ffffff', '#8fd3f2']); } st.place(id, o.x + o.dx * 1.6 * k, k < 1 ? Math.sin(k * Math.PI) * 1.4 - 2.2 * k : -2.2 + Math.sin(T * 2 + i) * .08, o.z + o.dz * 1.6 * k, 0, 0, false); v.hands(...U.HANDS.up); continue; } const boss = id === sim.boss; st.place(id, p.x, boss ? .15 : 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, !boss && p.stun > 0); v.root.scale.setScalar(boss ? .92 : 1); v.hands(...(boss ? U.HANDS.run(Math.sin(T * 13)) : p.stun > 0 ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); }
        const boss = st.me === sim.boss, left = sim.teams[1].filter((id) => !sim.out(id)).length; st.hint(sim.out(st.me) ? 'À l\'eau ! Les autres tiennent bon ?' : sim.t < 4 ? (boss ? 'Pousse les trois dans l\'eau !' : 'Reste sur la glace !') : left === 1 && sim.t < TIME - 1 ? (boss ? 'Plus qu\'un !' : 'Le dernier : tiens bon !') : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id], l = Math.hypot(e.x, e.z); if (id === sim.boss) return e.t === 'dash' ? { t: 'dash', id } : null; if (e.t === 'fall') return { t: 'fall', id, at: U.when(sim, e, x) ? e.at : sim.t }; return e.t === 'boing' ? (l < 40 && U.near(p, sim.p[sim.boss], BR + 2.4 * x) ? { t: 'boing', id, x: e.x, z: e.z } : null) : U.Walk.legal(sim, id, e, x); }
  // Loin au-delà du bord sans rien dire : il est tombé.
  function cheat(sim, id, p, t) { return id !== sim.boss && !sim.out(id) && Math.hypot(p.x, p.z) > R + 1.2 ? { t: 'fall', id, at: t } : null; }
  const boss = (r) => r === 0;
  return { id: 'boule', legal, cheat, name: 'Gare à la Boule', button: (r) => (boss(r) ? 'Élan' : 'Foncer'), stick: true, move: (r) => (boss(r) ? 'rouler' : 'courir'), cool: (sim, id) => sim.p[id].cool / (id === sim.boss ? BCOOL : CFG.cool), out: (sim, id) => sim.out(id), camps: ['La Boule gagne', 'Les Trois gagnent'], chip: (sim, id) => (sim.out(id) ? 'Plouf' : ''), unit: () => '', rules: (r) => (boss(r) ? ['Tu es dans la grosse boule !', 'Pousse les trois dans l\'eau.', 'Élan : tu roules très vite.'] : ['Évite la grosse boule.', 'Reste loin du bord.', 'Si un seul tient 40 s, vous gagnez !']), Sim, view, BOTS };
});
