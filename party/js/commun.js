/* Outils partagés par les mini-jeux récents. En haut : les règles (Node et navigateur). En bas : de quoi monter un décor vite.
   Rounds : des manches « regarde, puis choisis 1 réponse sur 4 ». Walk : des pilotes qui courent, foncent et se bousculent. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ZPCommun = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const mix = (l, r) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r3 = (v) => Math.round(v * 1000) / 1000;
  const when = (sim, e, x = 1) => Number.isFinite(e.at) && e.at >= sim.t - 3 * x && e.at <= sim.t + .6 * x, near = (p, o, d) => Math.hypot(p.x - o.x, p.z - o.z) < d; // contrôles du serveur

  /* C : rounds, ask, show (s), look(m) (s), make(r, m) → la manche, plan(q, niveau, r, m) → { at, c } pour un robot, points(sim, id, m). */
  class Rounds {
    constructor({ ids, seed = 1, bots = {}, mine = ids }, C) {
      this.C = C; this.ids = ids; this.bots = bots; this.mine = mine; this.t = this.k = 0; this.round = 0; this.kind = 'look'; this.net = ''; this.stop = {}; this.finished = false; const r = random(seed); this.qs = Array.from({ length: C.rounds }, (_, m) => C.make(r, m)); this.time = this.qs.reduce((s, _, m) => s + C.look(m) + C.ask + C.show + .8, 0);
      this.picks = this.qs.map(() => ({})); this.plan = Object.fromEntries(ids.map((id, i) => { const b = random(seed * 31 + i * 7919 + 5); return [id, bots[id] || mine.length < ids.length ? this.qs.map((q, m) => ({ tranquille: C.plan(q, 'tranquille', random(b() * 1e9), m), sport: C.plan(q, 'sport', random(b() * 1e9), m), zinzin: C.plan(q, 'zinzin', random(b() * 1e9), m) })) : null]; }));
    }
    get over() { return this.finished; }
    answered(id) { return !!this.picks[this.round][id]; }
    closed(m) { return m < this.round || (m === this.round && this.kind === 'end'); }
    step(dt, inputs = {}) {
      const ev = [], C = this.C; if (this.over) return ev; this.t += dt; this.k += dt; const m = this.round;
      if (this.kind === 'look' && this.k >= C.look(m)) { this.kind = 'ask'; this.k -= C.look(m); }
      else if (this.kind === 'ask') {
        if (this.k < C.ask) for (const id of this.mine) if (!this.answered(id)) { let c = (inputs[id] || {}).pick; if (this.bots[id] && this.plan[id]) { const b = this.plan[id][m][this.bots[id]]; c = this.k >= b.at ? b.c : null; } if (Number.isInteger(c) && c >= 0 && c < (C.choices || 4)) { const e = { t: 'pick', id, m, c, at: r3(this.k) }; this.apply(e); ev.push(e); } }
        if (this.last === undefined && this.ids.every((id) => this.answered(id))) this.last = this.k;
        if (this.net !== 'ami' && this.stop[m] === undefined && (this.k >= C.ask + .4 || this.k >= this.last + .4)) { const e = { t: 'end', m, at: this.t + (this.net ? .3 : 0) }; this.apply(e); ev.push(e); }
        if (this.t >= this.stop[m]) { this.kind = 'end'; this.k = this.t - this.stop[m]; this.last = undefined; ev.push({ t: 'show', m }); }
      } else if (this.kind === 'end' && this.k >= C.show) { if (m + 1 >= C.rounds) this.finished = true; else { this.round++; this.kind = 'look'; this.k -= C.show; } }
      return ev;
    }
    apply(e) { if (e.t === 'end') { if (this.stop[e.m] === undefined) this.stop[e.m] = e.at; } else if (e.t === 'pick' && this.picks[e.m] && !this.picks[e.m][e.id]) this.picks[e.m][e.id] = { c: e.c, at: e.at }; }
    points(id, m) { return this.picks[m][id] ? this.C.points(this, id, m) : 0; }
    score(id) { return this.qs.reduce((s, _, m) => s + (this.closed(m) ? this.points(id, m) : 0), 0); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.qs.reduce((s, _, m) => s + this.points(id, m), 0)])) }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
    static legal(sim, id, e, x = 1) { const C = sim.C; return e.t === 'pick' && e.m === sim.round && sim.kind !== 'end' && !sim.answered(id) && Number.isInteger(e.c) && e.c >= 0 && e.c < (C.choices || 4) && Number.isFinite(e.at) && e.at >= 0 && e.at <= C.ask + .05 && e.at <= (sim.kind === 'ask' ? sim.k : sim.k - C.look(e.m)) + .6 * x ? { t: 'pick', id, m: e.m, c: e.c, at: e.at } : null; }
  }
  const quick = (good) => (sim, id, m) => (good(sim.qs[m], sim.picks[m][id].c) ? 100 + Math.round(50 * (1 - sim.picks[m][id].at / sim.C.ask)) : 0); // juste : 100, et jusqu'à 50 selon la vitesse

  /* C : time, speed, cool, spot(i, n) → [x, z], bound(p). La classe fille ajoute ses règles dans step, apply et brain. */
  class Walk {
    constructor({ ids, seed = 1, bots = {}, mine = ids }, C) {
      this.C = C; this.ids = ids; this.bots = bots; this.mine = mine; this.time = C.time; this.t = 0; this.net = ''; this.p = {}; this.seed = seed;
      ids.forEach((id, i) => { const [x, z] = C.spot(i, ids.length); this.p[id] = { id, k: i, x, z, vx: 0, vz: 0, kx: 0, kz: 0, dir: Math.atan2(-x, -z), stun: 0, safe: 0, cool: 0, dash: 0, hit: {}, r: random(seed * 31 + i * 7919 + 5), think: 0, goal: null }; });
    }
    get over() { return this.t >= this.time; }
    move(p, inp, dt, ev, speed = this.C.speed) {
      let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } for (const k of ['stun', 'safe', 'cool', 'dash']) p[k] = Math.max(0, p[k] - dt); if (p.stun > 0) { x = z = 0; p.dash = 0; } else if (l > .15) p.dir = Math.atan2(x, z);
      if (inp.press && p.cool <= 0 && p.stun <= 0) { p.cool = this.C.cool; p.dash = .22; p.hit = {}; ev.push({ t: 'dash', id: p.id }); }
      const k = Math.min(1, dt * 15); if (p.dash > 0) { p.vx = Math.sin(p.dir) * 11; p.vz = Math.cos(p.dir) * 11; } else { p.vx += (x * speed - p.vx) * k; p.vz += (z * speed - p.vz) * k; }
      const f = Math.exp(-6 * dt); p.kx *= f; p.kz *= f; p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt;
      for (const id of this.ids) if (id !== p.id && !(this.out && this.out(id))) { const q = this.p[id], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < .95) { p.x += dx / d * (.95 - d) * .5; p.z += dz / d * (.95 - d) * .5; } if (p.dash > 0 && d < 1.35 && !p.hit[id]) { p.hit[id] = 1; const e = { t: 'bump', id: p.id, to: id, x: Math.sin(p.dir), z: Math.cos(p.dir) }; ev.push(e); this.apply(e); } }
      this.C.bound(p);
    }
    shove(e) { if (!this.mine.includes(e.to)) return; const p = this.p[e.to]; if (p.safe > 0) return; p.kx = e.x * 12; p.kz = e.z * 12; p.stun = .4; p.safe = 1.4; } // bousculé
    apply(e) { if (e.t === 'bump') this.shove(e); else if (e.t === 'dash' && !this.mine.includes(e.id)) this.p[e.id].dash = .22; }
    toward(p, x, z, stop = .2) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); return d < stop ? {} : { x: dx / d, z: dz / d }; }
    pose(id) { const { x, z, vx, vz, dir, stun } = this.p[id]; return { x, z, vx, vz, dir, stun }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }
    static legal(sim, id, e, x = 1) { if (e.t === 'dash') return { t: 'dash', id }; if (e.t !== 'bump' || e.to === id || !sim.ids.includes(e.to)) return null; const l = Math.hypot(e.x, e.z); return near(sim.p[id], sim.p[e.to], 3.5 * x) && l > .5 && l < 1.5 ? { t: 'bump', id, to: e.to, x: e.x / l, z: e.z / l } : null; }
  }
  /* Chacun sur sa piste, sans se toucher. C : time, start(i, n) → l'état d'un pilote, pose : ce qui voyage en ligne. */
  class Lanes {
    constructor({ ids, seed = 1, bots = {}, mine = ids }, C) { this.C = C; this.ids = ids; this.bots = bots; this.mine = mine; this.time = C.time; this.t = 0; this.net = ''; this.seed = seed; this.p = {}; ids.forEach((id, i) => { this.p[id] = { id, k: i, r: random(seed * 31 + i * 7919 + 5), think: 0, ...C.start(i, ids.length) }; }); }
    get over() { return this.t >= this.time; }
    pose(id) { return Object.fromEntries(this.C.pose.map((k) => [k, this.p[id][k]])); }
    setPose(id, q) { Object.assign(this.p[id], q); }
  }
  // Une course : arrivé, on affiche son temps ; sinon, ses mètres. Elle s'arrête quand tous sont arrivés, ou 10 s après le premier.
  class Race extends Lanes {
    constructor(o, C) { super(o, C); this.fin = {}; }
    get over() { const l = Object.values(this.fin); return this.t >= this.time || (l.length > 0 && this.t >= Math.min(l.length === this.ids.length ? Math.max(...l) + 1 : 99, Math.min(...l) + 10)); }
    cross(p, ev) { if (p.d >= this.C.len && this.fin[p.id] === undefined) { p.d = this.C.len; const e = { t: 'fin', id: p.id, at: r3(this.t) }; this.apply(e); ev.push(e); } }
    apply(e) { if (e.t === 'fin' && this.fin[e.id] === undefined) { this.fin[e.id] = e.at; this.p[e.id].d = this.C.len; } }
    rank(id) { return 1 + this.ids.filter((q) => this.score(q) > this.score(id) + 1e-6).length; }
    score(id) { return this.fin[id] !== undefined ? 1000 - this.fin[id] : Math.min(this.C.len, this.p[id].d); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    static legal(sim, id, e, x, first) { return e.t === 'fin' && sim.fin[id] === undefined && when(sim, e, x) && e.at >= first && sim.p[id].d > sim.C.len - 6 - 4 * x ? { t: 'fin', id, at: e.at } : null; }
  }
  /* Des essais à la même heure pour tous, un seul appui par essai. C : rounds, len (s), from (s : on ne peut pas appuyer avant), make(r, m), plan(q, niveau, r) → quand appuie un robot, value(q, at) → points. */
  class Tries {
    constructor({ ids, seed = 1, bots = {}, mine = ids }, C) { this.C = C; this.ids = ids; this.bots = bots; this.mine = mine; this.t = 0; this.net = ''; this.time = C.rounds * C.len; const r = random(seed); this.qs = Array.from({ length: C.rounds }, (_, m) => C.make(r, m)); this.picks = this.qs.map(() => ({})); this.plan = Object.fromEntries(ids.map((id, i) => { const b = random(seed * 31 + i * 7919 + 5); return [id, this.qs.map((q) => { const s = b() * 1e9; return Object.fromEntries(['tranquille', 'sport', 'zinzin'].map((l) => [l, C.plan(q, l, random(s))])); })]; })); }
    get over() { return this.t >= this.time; }
    get m() { return Math.min(this.C.rounds - 1, Math.floor(this.t / this.C.len)); }
    get k() { return this.t - this.m * this.C.len; }
    step(dt, inputs = {}) { const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt); const m = this.m, k = this.k; if (k >= this.C.from && k < this.C.len - .6) for (const id of this.mine) if (!this.picks[m][id] && (this.bots[id] ? k >= this.plan[id][m][this.bots[id]] : (inputs[id] || {}).press)) { const e = { t: 'tap', id, i: m, at: r3(k) }; this.apply(e); ev.push(e); } return ev; }
    apply(e) { if (e.t === 'tap' && this.picks[e.i] && !this.picks[e.i][e.id]) this.picks[e.i][e.id] = { at: e.at }; }
    points(id, m) { const a = this.picks[m][id]; return a ? this.C.value(this.qs[m], a.at) : 0; }
    score(id) { return this.qs.reduce((s, _, m) => s + (this.t > m * this.C.len + (this.C.seen ? this.C.seen(this.qs[m], this.picks[m][id]) : 0) ? this.points(id, m) : 0), 0); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.qs.reduce((s, _, m) => s + this.points(id, m), 0)])) }; }
    pose() { return {}; }
    setPose() { /* tout vient des appuis annoncés */ }
    static legal(sim, id, e, x = 1) { const C = sim.C; return e.t === 'tap' && Number.isInteger(e.i) && sim.picks[e.i] && !sim.picks[e.i][id] && Number.isFinite(e.at) && e.at >= C.from && e.at <= C.len - .5 && when(sim, { at: e.i * C.len + e.at }, x) ? { t: 'tap', id, i: e.i, at: e.at } : null; }
  }
  const pts = (n) => `${n} point${Math.abs(n) > 1 ? 's' : ''}`;
  const metres = (n) => (n > 500 ? `${(1000 - n).toFixed(1).replace('.', ',')} s` : `${Math.floor(n)} m`), rankOf = (sim, id) => `${sim.rank(id)}${sim.rank(id) === 1 ? 'er' : 'e'}`;
  const round = (R) => (p) => { const e = Math.hypot(p.x, p.z), m = R - .45; if (e > m) { p.x *= m / e; p.z *= m / e; } }, rect = (X, Z) => (p) => { p.x = clamp(p.x, -X + .45, X - .45); p.z = clamp(p.z, -Z + .45, Z - .45); }, ring = (R) => (i, n) => { const a = (i + .5) / n * 6.2832; return [Math.cos(a) * R, Math.sin(a) * R]; };

  /* ---------- Décor ---------- */
  function decor(st, { sky = '#7fd6f5', ground = '#35bfe0', props = [], light }) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0, cast = true) => { m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color(sky);
    const flat = (w, h, o, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial(o)); m.rotation.x = -Math.PI / 2; return add(m, x, y, z, false); }, disc = (R, o, y = .02) => { const g = new THREE.CircleGeometry(R, 64); g.rotateX(-Math.PI / 2); return add(new THREE.Mesh(g, new THREE.MeshLambertMaterial(o)), 0, y, 0, false); }, solid = (parts, x, y, z, m = mat) => add(new THREE.Mesh(bake(parts), m), x, y, z);
    if (ground) flat(140, 140, { color: ground }, 0, -.9, 0); if (light) for (const l of scene.children) if (light[l.type]) { const [c, i] = light[l.type]; l.color.set(c); l.intensity = i; }
    for (const [k, x, z, s = 1, y = 0] of props) solid([[SCENERY[k](), '#fff']], x, y, z).scale.setScalar(s); return { add, mat, flat, disc, solid };
  }
  const HANDS = { up: [[-.6, 1.95, .2], [.6, 1.95, .2]], run: (s) => [[-.45, .95 + s * .12, .45], [.45, .95 - s * .12, .45]], hold: [[-.36, 1.25, .7], [.36, 1.25, .7]], sad: [[-.42, .62, .3], [.42, .62, .3]] };
  const halo = (st, a, b, color, opacity = .9) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); st.scene.add(m); return m; }; // cercle au sol
  // Choisir en touchant l'objet le plus proche du doigt
  const touch = (list, up = .6) => ([x, y]) => { let best = null, d = 110; list.forEach((g, i) => { const [a, b] = Scene.project(g.position, up), l = Math.hypot(a - x, (b - y) * .8); if (l < d) { d = l; best = i; } }); return best; };
  return { random, mix, clamp, r3, when, near, Rounds, quick, Walk, Lanes, Race, Tries, pts, halo, metres, rankOf, round, rect, ring, decor, HANDS, touch };
});
