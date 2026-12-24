/* Rubans Fous : on court sans jamais s'arrêter, un ruban derrière soi. Toucher un ruban, même le sien, élimine de la manche. Un saut passe par-dessus. 4 manches ; 1 point par joueur éliminé avant soi.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun juge s'il touche un ruban (« fall », avec la manche et l'heure) ; le classement d'une manche ne dépend que des heures. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).rubans = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const ROUNDS = 4, LIMIT = 15, WAIT = 1, REST = 2, HX = 8.4, HZ = 5, SPEED = 4.9, TURN = 4.6, JUMP = 6.4, GRAV = 20, COOL = 2.6, GAP = .2, TOUCH = .33, OWN = .6;
  const BOTS = { tranquille: { react: .3, see: 2.2, noise: 1.3, jump: .45 }, sport: { react: .18, see: 3.4, noise: .6, jump: .8 }, zinzin: { react: .09, see: 5.5, noise: .2, jump: 1 } };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) { this.ids = ids; this.bots = bots; this.mine = mine; this.time = ROUNDS * (LIMIT + REST); this.t = 0; this.m = -1; this.falls = []; this.starts = []; this.p = {}; ids.forEach((id, i) => { this.p[id] = { id, k: i, r: U.random(seed * 31 + i * 7919 + 5) }; }); this.begin(0); }
    begin(at) { const m = ++this.m, n = this.ids.length; this.starts[m] = at; this.falls[m] = {}; this.trail = {}; this.ids.forEach((id, i) => { const a = (i + m + .5) / n * 6.2832, x = Math.cos(a) * 6, z = Math.sin(a) * 3.4; Object.assign(this.p[id], { x, z, y: 0, vx: 0, vz: 0, vy: 0, dir: Math.atan2(-x, -z) + (m < 2 ? 1.25 : -1.25), air: false, cool: 0, think: 0, want: null }); this.trail[id] = []; }); }
    endOf(m) { const l = Object.values(this.falls[m]).sort((a, b) => a - b), n = Math.max(1, this.ids.length - 1); return Math.min(this.starts[m] + LIMIT, l.length >= n ? l[n - 1] : Infinity); } // ne dépend que des heures, pas de l'ordre des messages
    get over() { return this.m === ROUNDS - 1 && this.t >= this.endOf(this.m) + 1.2; }
    get rest() { return this.t >= this.endOf(this.m); }
    get life() { return 1.6 + (this.t - this.starts[this.m]) * .34; } // les rubans s'allongent au fil de la manche
    out(id) { return this.falls[this.m][id] <= this.endOf(this.m) && this.falls[this.m][id] <= this.t + 1; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; const end = this.endOf(this.m); if (this.m < ROUNDS - 1 && this.t >= end + REST) { this.begin(end + REST); ev.push({ t: 'show', m: this.m }); }
      const run = this.t - this.starts[this.m] > WAIT; if (this.rest) return ev;
      const order = (this.odd = !this.odd) ? this.mine : this.mine.slice().reverse(); // personne n'est servi en premier
      for (const id of order) if (!this.out(id)) {
        const p = this.p[id], inp = this.bots[id] ? (run ? this.brain(p, dt) : {}) : inputs[id] || {}, l = Math.hypot(inp.x || 0, inp.z || 0); p.cool = Math.max(0, p.cool - dt);
        if (l > .25) { const w = Math.atan2(inp.x, inp.z), d = Math.atan2(Math.sin(w - p.dir), Math.cos(w - p.dir)); p.dir += U.clamp(d, -TURN * dt, TURN * dt); } if (!run) continue;
        if (inp.press && p.cool <= 0 && !p.air) { p.cool = COOL; p.air = true; p.vy = JUMP; ev.push({ t: 'jump', id }); }
        p.vx = Math.sin(p.dir) * SPEED; p.vz = Math.cos(p.dir) * SPEED; p.x += p.vx * dt; p.z += p.vz * dt; if (p.air) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = p.vy = 0; p.air = false; } }
        const X = HX - .4, Z = HZ - .4; if (Math.abs(p.x) > X) { p.x = Math.sign(p.x) * X; if (Math.sin(p.dir) * p.x > 0) p.dir = Math.cos(p.dir) * (Math.abs(p.z) > Z - .1 ? -Math.sign(p.z) * Math.sign(Math.cos(p.dir)) : 1) >= 0 ? 0 : Math.PI; } if (Math.abs(p.z) > Z) { p.z = Math.sign(p.z) * Z; if (Math.cos(p.dir) * p.z > 0) p.dir = Math.sin(p.dir) * (Math.abs(p.x) > X - .1 ? -Math.sign(p.x) * Math.sign(Math.sin(p.dir)) : 1) >= 0 ? Math.PI / 2 : -Math.PI / 2; } // au bord, on glisse le long
      }
      this.draw(); if (run) for (const id of this.mine) if (!this.out(id) && this.p[id].y < .35 && this.hits(this.p[id], this.p[id].x, this.p[id].z)) { const e = { t: 'fall', id, m: this.m, at: this.t }; this.apply(e); ev.push(e); } return ev;
    }
    draw() { // chaque pilote laisse un point tous les 20 cm, sauf en l'air ; un message en retard ne fait pas de trou
      if (this.t - this.starts[this.m] < WAIT) return; const old = this.t - this.life;
      for (const id of this.ids) { const l = this.trail[id], p = this.p[id], e = l[l.length - 1]; while (l.length && l[0].t < old) l.shift(); if (this.out(id)) continue; if (p.air) { if (e) e.cut = true; continue; } const d = e ? Math.hypot(p.x - e.x, p.z - e.z) : 9; if (d < GAP) continue; if (e && !e.cut && d < 2.5) for (let k = GAP * 1.5; k < d; k += GAP) l.push({ x: e.x + (p.x - e.x) * k / d, z: e.z + (p.z - e.z) * k / d, t: this.t }); l.push({ x: p.x, z: p.z, t: this.t, new: !e || e.cut || d >= 2.5 }); }
    }
    hits(p, x, z, r = TOUCH) { for (const id of this.ids) for (const q of this.trail[id]) if (this.t - q.t > (id === p.id ? OWN : .1) && Math.abs(q.x - x) < r && Math.abs(q.z - z) < r && Math.hypot(q.x - x, q.z - z) < r) return id; return null; }
    apply(e) { if (e.t === 'fall' && this.falls[e.m] && this.p[e.id] && this.falls[e.m][e.id] === undefined) this.falls[e.m][e.id] = e.at; }
    points(id, m) { const end = this.endOf(m), at = (q) => (this.falls[m][q] <= end && this.falls[m][q] <= this.t + 1 ? this.falls[m][q] : Infinity); return this.ids.filter((q) => q !== id && at(q) < at(id) - .02).length; }
    score(id) { return this.falls.reduce((s, _, m) => s + this.points(id, m), 0); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    pose(id) { const { x, z, y, vx, vz, vy, dir, air } = this.p[id]; return { x, z, y, vx, vz, vy, dir, air }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }
    free(p, a, far) { for (let d = .5; d < far; d += .3) { const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (Math.abs(x) > HX - .5 || Math.abs(z) > HZ - .5) return d; if (this.hits(p, x, z, TOUCH + .12) || this.ids.some((id) => id !== p.id && !this.out(id) && Math.hypot(this.p[id].x + Math.sin(this.p[id].dir) * d - x, this.p[id].z + Math.cos(this.p[id].dir) * d - z) < .8)) return d; } return far; }
    brain(p, dt) { // regarde dans 11 directions, puis un virage plus loin, et prend la plus dégagée
      const L = BOTS[this.bots[p.id]], out = {}; p.think -= dt;
      if (p.think <= 0 || p.want === null) { p.think = L.react * (.7 + p.r() * .6); let best = -9; p.room = 0; for (let i = -5; i <= 5; i++) { const a = p.dir + i * .32, f = this.free(p, a, L.see); let v = f - Math.abs(i) * .09 + p.r() * L.noise; if (f > .9) { const g = Math.min(f - .5, 2.2), q = { id: p.id, x: p.x + Math.sin(a) * g, z: p.z + Math.cos(a) * g }; v += .6 * Math.max(...[-1.3, -.5, .5, 1.3].map((b) => this.free(q, a + b, L.see))); } if (v > best) { best = v; p.want = a; p.room = f; } } p.ahead = this.free(p, p.dir, L.see); }
      out.x = Math.sin(p.want); out.z = Math.cos(p.want); if (!p.air && p.cool <= 0 && p.ahead < .95 && p.room < 1.7 && p.r() < L.jump * dt * 25) out.press = true; return out;
    }
  }

  /* ---------- Image : une piste de danse ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#3b2470', ground: '#2b1a57', light: { HemisphereLight: ['#d9c8ff', 1.5], DirectionalLight: ['#fff0d8', 2] }, props: [['lolly', -10.6, -7, .8, -.7], ['lolly', 10.6, -7, .8, -.7], ['candy', -5, -8.6, .8, -.7], ['candy', 5, -8.6, .8, -.7], ['gum', 0, -9, .8, -.7]] });
    d.solid([[G.round(HX * 2 + 1, .7, HZ * 2 + 1, .2), '#ff5fa2', [0, -.42, 0]]]); d.flat(HX * 2 + .1, HZ * 2 + .1, { map: canvasTex(1024, 610, (c, w, h) => { for (let i = 0; i < 14; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#fff6ff' : '#eedcff'; c.fillRect(i * w / 14, j * h / 8, w / 14 + 1, h / 8 + 1); } }) }, 0, .02, 0);
    const MAX = 260, col = (id) => st.info[id].kart, tapes = Object.fromEntries(sim.ids.map((id) => { const g = new THREE.BufferGeometry(), c = new THREE.Color(col(id)), dark = c.clone().multiplyScalar(.6), tint = new Float32Array(MAX * 54); for (let i = 0; i < MAX * 18; i++) (i % 18 < 12 ? dark : c).toArray(tint, i * 3); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 54), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(tint, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); return [id, m]; })), gone = {}; let round = -1;
    const H = .5, W = .16; // un ruban debout : deux côtés et un dessus
    const paint = (m, l, p, live) => { const a = m.geometry.attributes.position, v = a.array; let n = 0; const quad = (...q) => { for (const k of [0, 1, 2, 2, 1, 3]) { v[n++] = q[k * 3]; v[n++] = q[k * 3 + 1]; v[n++] = q[k * 3 + 2]; } }, off = (l, i) => { const o = l[i], a = i && !o.new ? l[i - 1] : o, b = l[i + 1] && !l[i + 1].new ? l[i + 1] : o, dx = b.x - a.x, dz = b.z - a.z, q = Math.hypot(dx, dz) || 1; return [-dz / q * W, dx / q * W]; }, pts = live && !p.air && l.length ? l.concat({ x: p.x, z: p.z }) : l; for (let i = Math.max(1, pts.length - MAX); i < pts.length; i++) { const s = pts[i - 1], e = pts[i]; if (e.new || (s.cut && i === pts.length - 1 && live)) continue; if (n + 54 > v.length) break; const [ox, oz] = off(pts, i - 1), [px, pz] = off(pts, i); quad(s.x + ox, 0, s.z + oz, s.x + ox, H, s.z + oz, e.x + px, 0, e.z + pz, e.x + px, H, e.z + pz); quad(s.x - ox, 0, s.z - oz, s.x - ox, H, s.z - oz, e.x - px, 0, e.z - pz, e.x - px, H, e.z - pz); quad(s.x + ox, H, s.z + oz, s.x - ox, H, s.z - oz, e.x + px, H, e.z + pz, e.x - px, H, e.z - pz); } m.geometry.setDrawRange(0, n / 3); a.needsUpdate = true; };
    return {
      camera: { look: [0, .4, 0], tilt: 1, halfW: 9.4, halfH: 5.8 },
      event(e) { if (e.t === 'fall') { const v = st.pilots[e.id].root.position; st.float(e.id, 'Touché !', true); st.burst({ x: v.x, y: 1, z: v.z }, 16, [col(e.id), '#ffffff']); if (e.id === st.me) { st.shake(.35); st.beat(0, true); } else if (!sim.out(st.me)) st.beat(2); } if (e.t === 'jump' && e.id === st.me) st.beat(3); },
      update(dt, T) {
        if (round !== sim.m) { round = sim.m; for (const id of sim.ids) gone[id] = 0; }
        sim.ids.forEach((id, i) => { const p = sim.p[id], off = sim.out(id); gone[id] = off ? (gone[id] || 0) + dt : 0; paint(tapes[id], sim.trail[id], p, !off); st.place(id, p.x, p.y, p.z, p.dir, off || sim.t - sim.starts[sim.m] < WAIT || sim.rest ? 0 : 1, off); st.pilots[id].root.scale.setScalar(off ? Math.max(.001, 1 - Math.max(0, gone[id] - .5) * 2.5) : 1); st.pilots[id].hands(...(off ? U.HANDS.sad : p.air ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        const q = sim.t - sim.starts[sim.m]; st.hint(q < 1.6 ? `Manche ${sim.m + 1} sur ${ROUNDS}` : sim.rest ? '' : sim.out(st.me) ? 'Touché ! Attends la suite.' : sim.m === 0 && q < 5 ? 'Ne touche aucun ruban !' : sim.m === 0 && q < 8 ? 'Coincé ? Saute !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (e.t === 'jump') return { t: 'jump', id }; return e.t === 'fall' && Number.isInteger(e.m) && e.m >= 0 && e.m <= sim.m && sim.falls[e.m][id] === undefined && U.when(sim, e, x) && e.at >= sim.starts[e.m] + WAIT - .05 ? { t: 'fall', id, m: e.m, at: e.at } : null; }
  return { id: 'rubans', legal, grav: GRAV, name: 'Rubans Fous', button: 'Sauter', stick: true, move: 'tourner', clock: false, cool: (sim, id) => sim.p[id].cool / COOL, out: (sim, id) => !!sim.out(id), unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Tu cours tout seul : tourne avec le pouce.', 'Ne touche aucun ruban, même le tien !', 'Coincé ? Saute par-dessus.'], Sim, view, BOTS };
});
