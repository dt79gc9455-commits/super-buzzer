/* Bataille de Neige, 2 contre 2 : courir, lancer des boules de neige, se cacher derrière les murs. 1 point pour l'équipe à chaque adversaire touché.
   Règles en haut (testées dans Node), image en bas. En ligne : le lanceur annonce son tir (« throw »), celui qui est touché l'annonce (« hit ») ; les points se comptent dans ce journal. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).neige = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HX = 8.4, HZ = 5, FLY = 12.5, FAR = 9.5, HIT = .68, RELOAD = .75, WALLS = [[0, 0, .95], [-3.4, -2.6, .8], [3.4, -2.6, .8], [-3.4, 2.6, .8], [3.4, 2.6, .8]], side = U.rect(HX, HZ);
  const CFG = { time: TIME, speed: 4.9, cool: RELOAD, spot: (i) => [i < 2 ? -6.8 : 6.8, i % 2 ? 1.9 : -1.9], bound(p) { side(p); for (const [x, z, r] of WALLS) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01, m = r + .42; if (d < m) { p.x = x + dx / d * m; p.z = z + dz / d * m; } } side(p); } };
  const BOTS = { tranquille: { react: .5, miss: .34, fire: .9, dodge: .15 }, sport: { react: .3, miss: .18, fire: 1.9, dodge: .45 }, zinzin: { react: .15, miss: .08, fire: 4, dodge: .85 } };
  const reach = (x, z, dx, dz) => { let best = FAR; for (const [wx, wz, r] of WALLS) { const ox = wx - x, oz = wz - z, on = ox * dx + oz * dz, off = Math.abs(ox * dz - oz * dx); if (on > 0 && off < r) best = Math.min(best, on - Math.sqrt(r * r - off * off)); } return Math.max(.1, best); }; // un mur arrête la boule
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; this.balls = []; this.hits = []; this.n = {}; this.last = {}; for (const id of this.ids) { this.n[id] = 0; this.last[id] = -9; } }
    side(id) { return this.teams[0].includes(id) ? 0 : 1; }
    pts(k) { return this.hits.filter((h) => this.side(h.id) !== k).length; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      const order = (this.odd = !this.odd) ? this.mine : this.mine.slice().reverse(); // aucun côté n'est servi en premier
      for (const id of order) { const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; this.move(p, { x: inp.x, z: inp.z }, dt, ev); if (inp.press && p.cool <= 0 && p.stun <= 0) { p.cool = RELOAD; const a = inp.aim === undefined ? this.aim(p) : inp.aim, dx = Math.sin(a), dz = Math.cos(a), e = { t: 'throw', id, n: ++this.n[id], x: p.x, z: p.z, dx, dz, at: this.t }; p.dir = a; this.apply(e); ev.push(e); } }
      for (const b of this.balls) { // une boule annoncée en retard rattrape son chemin
        const to = Math.min((this.t - b.at) * FLY, b.far); for (; !b.hit && b.d < to; ) { b.d = Math.min(to, b.d + .2); const x = b.x + b.dx * b.d, z = b.z + b.dz * b.d; for (const id of this.mine) { const p = this.p[id]; if (this.side(id) !== this.side(b.id) && p.safe <= 0 && Math.hypot(p.x - x, p.z - z) < HIT) { const e = { t: 'hit', id, by: b.id, n: b.n, at: this.t }; this.apply(e); ev.push(e); break; } } }
      }
      this.balls = this.balls.filter((b) => this.t - b.at < 3); return ev;
    }
    aim(p) { let a = p.dir, best = 1.05; for (const id of this.teams[1 - this.side(p.id)]) { const q = this.p[id], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01, w = Math.atan2(dx + q.vx * d / FLY * .6, dz + q.vz * d / FLY * .6), k = Math.abs(Math.atan2(Math.sin(w - p.dir), Math.cos(w - p.dir))) + d * .03; if (d < FAR && k < best) { best = k; a = w; } } return a; } // vise tout seul l'adversaire à peu près devant
    apply(e) {
      if (e.t === 'throw') { this.balls.push({ id: e.id, n: e.n, x: e.x, z: e.z, dx: e.dx, dz: e.dz, at: e.at, d: 0, far: reach(e.x, e.z, e.dx, e.dz) }); this.n[e.id] = Math.max(this.n[e.id], e.n); this.last[e.id] = e.at; }
      else if (e.t === 'hit') { const b = this.balls.find((q) => q.id === e.by && q.n === e.n); if (b) b.hit = true; this.hits.push({ id: e.id, by: e.by, n: e.n }); if (this.mine.includes(e.id)) { const p = this.p[e.id]; p.stun = .7; p.safe = 1.8; if (b) { p.kx = b.dx * 7; p.kz = b.dz * 7; } } } else super.apply(e);
    }
    score(id) { return this.pts(this.side(id)); }
    result() { const a = this.pts(0), b = this.pts(1); return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], foes = this.teams[1 - this.side(p.id)].map((id) => this.p[id]), out = {}; p.think -= dt; let q = foes[0], far = 99; for (const f of foes) { const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < far) { far = d; q = f; } }
      if (p.think <= 0 || !p.goal) {
        p.think = L.react * (1.2 + p.r()); const dx = p.x - q.x, dz = p.z - q.z, d = far || .01, s = Math.sin(this.t * .9 + p.k * 2) > 0 ? 1 : -1, w = p.cool > .3 ? 6.2 : 4.6; p.goal = [q.x + dx / d * w - dz / d * s * 2.2, q.z + dz / d * w + dx / d * s * 2.2]; const mate = this.teams[this.side(p.id)].find((id) => id !== p.id); if (mate && U.near(p, this.p[mate], 1.8)) p.goal[1] += p.z > this.p[mate].z ? 2 : -2; p.goal = [U.clamp(p.goal[0], -HX + .6, HX - .6), U.clamp(p.goal[1], -HZ + .6, HZ - .6)]; p.dodge = null;
        for (const b of this.balls) if (!b.hit && b.d < b.far && this.side(b.id) !== this.side(p.id)) { const ox = p.x - b.x - b.dx * b.d, oz = p.z - b.z - b.dz * b.d, on = ox * b.dx + oz * b.dz, off = ox * b.dz - oz * b.dx; if (on > 0 && on < 6 && Math.abs(off) < 1 && p.r() < L.dodge) p.dodge = [b.dz * (off < 0 ? -1 : 1), -b.dx * (off < 0 ? -1 : 1)]; } // un pas de côté
      }
      Object.assign(out, p.dodge ? { x: p.dodge[0], z: p.dodge[1] } : this.toward(p, ...p.goal, .3)); if (p.cool <= 0 && far < 8 && q.safe <= .3 && p.r() < dt * L.fire) { const a = Math.atan2(q.x + q.vx * far / FLY * .8 - p.x, q.z + q.vz * far / FLY * .8 - p.z) + (p.r() + p.r() - 1) * L.miss; if (reach(p.x, p.z, Math.sin(a), Math.cos(a)) > far - .8) { out.press = true; out.aim = a; } } return out;
    }
  }

  /* ---------- Image : une cour enneigée. Mon équipe part toujours de la gauche. ---------- */
  function view(sim, st) {
    const { scene } = st, flip = st.role === 1, s = flip ? -1 : 1, C = st.TEAM.map((t) => t.color), d = U.decor(st, { sky: '#bfe6ff', ground: '#b9d6ea', props: [['pine', -10.8 * s, -7.8 * s, .9, -.5], ['pine', 10.8 * s, -8 * s, 1, -.5], ['pine', -4 * s, -9 * s, .9, -.5], ['lodge', 3.4 * s, -10.6 * s, .6, -.5], ['snowman', -8 * s, -7 * s, .8, -.4], ['snowman', 8 * s, -7 * s, .8, -.4]] });
    d.flat(HX * 2 + .6, HZ * 2 + .6, { map: canvasTex(1024, 620, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#f3bd92'); g.addColorStop(.32, '#c3dcec'); g.addColorStop(.68, '#c3dcec'); g.addColorStop(1, '#94bdf2'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 70; i++) { c.beginPath(); c.ellipse((i * 211) % w, (i * 97) % h, 12 + i % 4 * 6, 6 + i % 3 * 3, 0, 0, 7); c.fill(); } c.strokeStyle = '#ffffff'; c.lineWidth = 12; c.strokeRect(8, 8, w - 16, h - 16); c.setLineDash([28, 24]); c.lineWidth = 8; c.beginPath(); c.moveTo(w / 2, 10); c.lineTo(w / 2, h - 10); c.stroke(); }) }, 0, .02, 0);
    d.solid(WALLS.flatMap(([x, z, r]) => [[G.cyl(r, r * 1.08, 1, 26), '#cfe8fb', [x, .5, z]], [G.cyl(r * .96, r, .28, 26), '#ffffff', [x, 1.12, z]], [G.sph(r * .3, 12, 8), '#ffffff', [x + r * .35, 1.3, z]], [G.sph(r * .24, 12, 8), '#ffffff', [x - r * .4, 1.28, z + r * .2]]]));
    const ballG = G.ico(.4, 2), ballM = new THREE.MeshBasicMaterial({ color: '#ffffff' }), edgeM = C.map((c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide })), trailM = C.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .7, depthWrite: false })), tailG = new THREE.ConeGeometry(.34, 1.5, 12); tailG.rotateX(-Math.PI / 2); tailG.translate(0, 0, -.85); const shown = new Map(), arms = {}, white = {};
    return {
      flip, camera: { look: [0, .5, -.6], tilt: .95, halfW: 9.4, halfH: 6.5 },
      event(e) { if (e.t === 'throw') { arms[e.id] = .25; if (e.id === st.me) st.beat(1); } if (e.t === 'hit') { const v = st.pilots[e.id].root.position; white[e.id] = .9; st.float(e.id, 'Paf !', e.id === st.me); st.burst({ x: v.x, y: 1.4, z: v.z }, 18, ['#ffffff', '#dff1ff', '#a9d6f7']); if (e.id === st.me) { st.shake(.35); st.beat(0, true); } else if (e.by === st.me) st.beat(3); } },
      update(dt, T) {
        const live = new Set(); for (const b of sim.balls) { const k = `${b.id} ${b.n}`; let m = shown.get(k); const x = Math.min((sim.t - b.at) * FLY, b.far); if (b.hit || x >= b.far) { if (m && !b.hit && !b.end) { b.end = true; st.burst({ x: b.x + b.dx * b.far, y: .7, z: b.z + b.dz * b.far }, 6, ['#ffffff', '#cfe8fb']); } continue; } live.add(k); if (!m) { m = new THREE.Group(); const o = new THREE.Mesh(ballG, ballM); o.castShadow = true; const edge = new THREE.Mesh(ballG, edgeM[sim.side(b.id)]); edge.scale.setScalar(1.25); m.add(o, edge, new THREE.Mesh(tailG, trailM[sim.side(b.id)])); m.rotation.y = Math.atan2(b.dx, b.dz); scene.add(m); shown.set(k, m); } m.position.set(b.x + b.dx * x, 1.15 + Math.sin(Math.min(1, x / FAR) * Math.PI) * .35, b.z + b.dz * x); } for (const [k, m] of shown) if (!live.has(k)) { scene.remove(m); shown.delete(k); }
        sim.ids.forEach((id, i) => { const p = sim.p[id]; arms[id] = Math.max(0, (arms[id] || 0) - dt); white[id] = Math.max(0, (white[id] || 0) - dt); st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); const v = st.pilots[id]; v.root.visible = !(p.safe > 0 && p.stun <= 0 && sim.mine.includes(id) && Math.sin(T * 30) > .3); v.hands(...(p.stun > 0 ? U.HANDS.sad : arms[id] ? [[-.5, 1, .3], [.35, 1.7 - (.25 - arms[id]) * 3, .9]] : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(sim.t < 4 ? 'Lance sur l\'autre équipe !' : sim.t < 8 && sim.n[st.me] === 0 ? 'Tourne-toi vers eux et lance !' : sim.t > TIME - 8 && sim.pts(0) === sim.pts(1) ? 'Égalité ! Encore un point !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id]; if (e.t === 'throw') { const l = Math.hypot(e.dx, e.dz); return U.when(sim, e, x) && Number.isInteger(e.n) && e.n > sim.n[id] && e.n < sim.n[id] + 20 && e.at >= sim.last[id] + RELOAD * .85 && U.near(p, e, 1.2 + 1.6 * x) && l > .9 && l < 1.1 ? { t: 'throw', id, n: e.n, x: e.x, z: e.z, dx: e.dx / l, dz: e.dz / l, at: e.at } : null; }
    if (e.t !== 'hit' || !sim.ids.includes(e.by) || sim.side(e.by) === sim.side(id) || !U.when(sim, e, x) || sim.hits.some((h) => h.id === id && h.by === e.by && h.n === e.n)) return null; const b = sim.balls.find((q) => q.id === e.by && q.n === e.n); return b ? { t: 'hit', id, by: e.by, n: e.n, at: e.at } : null;
  }
  return { id: 'neige', legal, name: 'Bataille de Neige', button: 'Lancer', stick: true, cool: (sim, id) => sim.p[id].cool / RELOAD, chip: () => '', points: (sim, k) => sim.pts(k), unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Tourne-toi vers un adversaire et lance.', 'Touché : 1 point pour ton équipe.', 'Cache-toi derrière les murs de neige.'], Sim, view, BOTS };
});
