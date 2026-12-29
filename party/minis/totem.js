/* Le Faux Totem, 1 contre 3 : trois joueurs sont déguisés en totems, au milieu de quinze vrais. Le tambour joue : tous les totems glissent ; il s'arrête : plus personne ne bouge. Le Chasseur a 7 coups pour trouver les trois.
   Règles en haut (testées dans Node), image en bas. En ligne : les vrais totems ne dépendent que de l'heure ; le Chasseur annonce ses coups (« toc »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).totem = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const HX = 8.2, HZ = 4.7, N = 12, TRIES = 7, PLAY = 2.7, REST = 3.1, LOOP = PLAY + REST, START = 1, ROUNDS = 8, TIME = START + LOOP * ROUNDS, SLIDE = 2.7, RUN = 5.2, REACH = 1.25, COOL = .8;
  const BOTS = { tranquille: { late: .75, stop: .5, twitch: .12 }, sport: { late: .58, stop: .49, twitch: .03 }, zinzin: { late: .52, stop: .6, twitch: 0 } }, HUNT = { tranquille: { eye: .5, sure: .65 }, sport: { eye: .62, sure: .3 }, zinzin: { eye: .8, sure: .28 } };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 1), ids.slice(1)]; this.boss = ids[0]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.found = {}; this.broken = {}; this.used = 0; this.p = {}; const r = U.random(seed * 13 + 7), at = [];
      const spot = (l, from) => { let q, n = 0; do { q = from ? [from[0] + (r() * 2 - 1) * 5.4, from[1] + (r() * 2 - 1) * 4.4] : [(r() * 2 - 1) * 7.4, (r() * 2 - 1) * 4]; } while (n++ < 80 && (Math.abs(q[0]) > 7.5 || Math.abs(q[1]) > 4.1 || l.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < 1.35) || (from && Math.hypot(q[0] - from[0], q[1] - from[1]) < 1.6))); return [U.clamp(q[0], -7.5, 7.5), U.clamp(q[1], -4.1, 4.1)]; };
      for (let i = 0; i < N + 3; i++) at.push(spot(at)); this.way = [...Array(N)].map((_, i) => ({ stops: [at[i]], go: [] })); for (let m = 0; m < ROUNDS; m++) { const l = []; for (const w of this.way) { const to = spot(l, w.stops[m]); l.push(to); w.stops.push(to); const a = .1 + r() * .75, b = PLAY - r() * .75 + (r() < .22 ? .2 : 0); w.go.push([a, Math.max(b, a + .9)]); } } // chaque faux départ un peu en retard ressemble à un joueur
      ids.forEach((id, i) => { const [x, z] = i ? at[N + i - 1] : [0, 5.2]; this.p[id] = { id, k: i, x, z, vx: 0, vz: 0, dir: i ? 0 : Math.PI, cool: 0, stun: 0, think: 0, goal: null, r: U.random(seed * 31 + i * 7919 + 5), doubt: {} }; });
    }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    out(id) { return this.found[id] !== undefined; }
    get round() { return Math.max(0, Math.min(ROUNDS - 1, Math.floor((this.t - START) / LOOP))); }
    beat(t = this.t) { const k = (t - START) % LOOP; return t >= START && k < PLAY; } // le tambour joue
    fake(i, t = this.t) { const w = this.way[i], s = Math.max(0, t - START), m = Math.min(ROUNDS - 1, Math.floor(s / LOOP)), [a, b] = w.go[m], k = U.clamp((s - m * LOOP - a) / (b - a), 0, 1), e = k * k * (3 - 2 * k), p = w.stops[m], q = w.stops[m + 1]; return { x: p[0] + (q[0] - p[0]) * e, z: p[1] + (q[1] - p[1]) * e, on: k > 0 && k < 1 }; }
    get left() { return TRIES - this.used; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], boss = id === this.boss; if (!boss && this.out(id)) continue; const inp = this.done !== undefined ? {} : this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; p.cool = Math.max(0, p.cool - dt); p.stun = Math.max(0, p.stun - dt); let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z), v = boss ? RUN : SLIDE; if (l > 1) { x /= l; z /= l; } if (p.stun > 0) x = z = 0;
        const k = Math.min(1, dt * (boss ? 14 : 9)); p.vx += (x * v - p.vx) * k; p.vz += (z * v - p.vz) * k; if (Math.hypot(p.vx, p.vz) < .04 && !l) p.vx = p.vz = 0; p.x = U.clamp(p.x + p.vx * dt, -HX + .5, HX - .5); p.z = U.clamp(p.z + p.vz * dt, -HZ + .4, HZ - .4 + (boss ? .5 : 0)); if (l > .15 && !p.stun) p.dir = Math.atan2(x, z);
        if (boss && inp.press && p.cool <= 0 && p.stun <= 0 && this.left > 0) { const c = this.target(p); if (c) { const e = { t: 'toc', id, n: this.used, w: c, at: this.t }; this.apply(e); ev.push(e); } }
      }
      return ev;
    }
    target(p) { let best = REACH, c = null; for (let i = 0; i < N; i++) if (!this.broken[i]) { const q = this.fake(i), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < best) { best = d; c = String(i); } } for (const id of this.teams[1]) if (!this.out(id)) { const q = this.p[id], d = Math.hypot(q.x - p.x, q.z - p.z); if (d < best) { best = d; c = id; } } return c; }
    apply(e) {
      if (e.t !== 'toc' || e.n < this.used) return; this.used = e.n + 1; const p = this.p[this.boss]; p.cool = COOL; if (this.teams[1].includes(e.w)) { if (!this.out(e.w)) this.found[e.w] = e.at; } else { this.broken[e.w] = e.at; if (this.mine.includes(this.boss)) p.stun = .7; }
      if (this.done === undefined && (this.left <= 0 || this.teams[1].every((id) => this.out(id)))) this.done = Math.min(TIME, this.t + 1.8);
    }
    score(id) { return id === this.boss ? Object.keys(this.found).length : Math.floor(this.out(id) ? this.found[id] : this.t); }
    result() { return { winner: this.teams[1].every((id) => this.out(id)) ? 0 : 1 }; }
    pose(id) { const { x, z, vx, vz, dir, stun } = this.p[id]; return { x, z, vx, vz, dir, stun }; }
    setPose(id, q) { Object.assign(this.p[id], q); }
    brain(p, dt) {
      const go = (x, z, stop) => U.Walk.prototype.toward(p, x, z, stop), k = (this.t - START) % LOOP, on = this.beat(); p.think -= dt;
      if (p.id === this.boss) { // il note ceux qui partent tard, s'arrêtent tard ou bougent dans le silence
        const L = HUNT[this.bots[p.id]], all = [...[...Array(N)].map((_, i) => (this.broken[i] ? null : [String(i), this.fake(i), this.fake(i).on])), ...this.teams[1].map((id) => (this.out(id) ? null : [id, this.p[id], Math.hypot(this.p[id].vx, this.p[id].vz) > .35]))].filter(Boolean);
        if (this.t > START) for (const [w, , go2] of all) { const odd = on ? (k > .95 && k < PLAY - .8 && !go2 ? .5 : 0) : k > PLAY + .12 && go2 ? 3 : 0; p.doubt[w] = (p.doubt[w] || 0) + odd * dt * L.eye * (.3 + p.r() * 1.4); }
        let best = null, m = -1; for (const q of all) { const v = (p.doubt[q[0]] || 0) - Math.hypot(q[1].x - p.x, q[1].z - p.z) * .015; if (v > m) { m = v; best = q; } } if (!best) return {};
        const press = this.t > TIME - 9 ? .1 : this.t > TIME - 18 ? .5 : 1; if (m > L.sure * press) { const o = go(best[1].x, best[1].z, .5); if (o.x === undefined && this.target(p) === best[0] && p.r() < dt * 5) { p.doubt[best[0]] = 0; o.press = true; } return o; }
        if (p.think <= 0 || !p.goal) { p.think = .8 + p.r(); p.goal = [(p.r() - .5) * 12, (p.r() - .5) * 7]; } return go(...p.goal, .4);
      }
      const L = BOTS[this.bots[p.id]]; if (p.m !== this.round) { p.m = this.round; p.a = .1 + p.r() * (.5 + L.late); p.b = PLAY - .35 - p.r() * .5 + p.r() * L.stop * 1.4; p.goal = null; } if (this.t < START || k < p.a || k > p.b) return p.r() < dt * L.twitch * .5 ? { x: 1 } : {};
      if (!p.goal) { let v = -1; for (let i = 0; i < 12; i++) { const x = U.clamp(p.x + (p.r() * 2 - 1) * 5, -7.4, 7.4), z = U.clamp(p.z + (p.r() * 2 - 1) * 4, -4, 4), b = this.p[this.boss]; let n = Math.min(3, Math.hypot(x - b.x, z - b.z)) + Math.min(3, Math.hypot(x - p.x, z - p.z)); for (let j = 0; j < N; j++) { const q = this.way[j].stops[this.round + 1]; if (Math.hypot(q[0] - x, q[1] - z) < 1.3) n -= 3; } if (n > v) { v = n; p.goal = [x, z]; } } } return go(...p.goal, .25);
    }
  }

  /* ---------- Image : une clairière pleine de totems ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#ffcf9a', ground: '#4d9a55', props: [['jungleTree', -10.8, -7.8, .85, -.5], ['jungleTree', 10.8, -8, .9, -.5], ['fern', -5, -7.6, .9, -.4], ['fern', 5, -7.6, .9, -.4], ['fern', -10.6, 2.6, .8, -.4], ['fern', 10.6, 2.6, .8, -.4], ['drum', 0, -7, 1.2, -.3]] }), boss = st.me === sim.boss;
    d.flat(HX * 2 + .8, HZ * 2 + 1.2, { map: canvasTex(1024, 620, (c, w, h) => { c.fillStyle = '#d9b072'; c.fillRect(0, 0, w, h); for (let i = 0; i < 80; i++) { c.fillStyle = i % 2 ? 'rgba(160,110,60,.25)' : 'rgba(255,230,170,.35)'; c.beginPath(); c.ellipse((i * 173) % w, (i * 97) % h, 20 + i % 5 * 8, 9 + i % 4 * 4, i, 0, 7); c.fill(); } c.strokeStyle = '#8a5a2f'; c.lineWidth = 14; c.strokeRect(7, 7, w - 14, h - 14); }) }, 0, .02, 0);
    const tg = bake([[G.cyl(.52, .58, .8, 14), '#c4553d', [0, .4, 0]], [G.cyl(.55, .52, .7, 14), '#ffc13d', [0, 1.12, 0]], [G.cyl(.48, .54, .6, 14), '#2f9fa8', [0, 1.75, 0]], [G.box(1.5, .3, .2), '#2f9fa8', [0, 1.75, -.05]], [G.sph(.13, 8, 6), '#ffffff', [-.2, 1.2, .5]], [G.sph(.13, 8, 6), '#ffffff', [.2, 1.2, .5]], [G.sph(.07, 6, 5), '#2a1a2e', [-.2, 1.2, .62]], [G.sph(.07, 6, 5), '#2a1a2e', [.2, 1.2, .62]], [G.box(.5, .12, .1), '#ffffff', [0, .55, .57]], [G.cone(.2, .5, 5), '#8ed14b', [0, 2.3, 0]], [G.cone(.14, .4, 5), '#ff7f50', [.24, 2.2, 0], [0, 0, -.5]], [G.cone(.14, .4, 5), '#ff7f50', [-.24, 2.2, 0], [0, 0, .5]]]);
    const mk = () => d.add(new THREE.Mesh(tg, d.mat)), fakes = [...Array(N)].map(mk), masks = Object.fromEntries(sim.teams[1].map((id) => [id, mk()])), club = new THREE.Mesh(bake([[G.cyl(.07, .07, 1.1, 8), '#8a5a37', [0, .4, 0]], [G.cyl(.3, .3, .7, 16), '#e8262c', [0, 1, 0], [Math.PI / 2, 0, 0]]]), d.mat), hit = { v: 0 }, gone = {}, aim = new THREE.Mesh(new THREE.RingGeometry(.75, .95, 32), new THREE.MeshBasicMaterial({ color: '#ff2f1f', transparent: true, opacity: .9, depthWrite: false })), mine = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 32), new THREE.MeshBasicMaterial({ color: '#ff12c4', transparent: true, opacity: .9, depthWrite: false })); club.position.set(.55, 1.2, .5); st.pilots[sim.boss].body.add(club); for (const m of [aim, mine]) { m.rotation.x = -Math.PI / 2; scene.add(m); } let was = false, beat = 9;
    return {
      camera: { look: [0, .8, -.7], tilt: .92, halfW: 8.9, halfH: 6 },
      event(e) { if (e.t !== 'toc') return; hit.v = 1; const real = sim.teams[1].includes(e.w), q = real ? sim.p[e.w] : sim.fake(+e.w), at = { x: q.x, y: 1.3, z: q.z }; st.burst(at, 18, real ? ['#ffd23f', '#ff4f6d', '#ffffff'] : ['#c4553d', '#ffc13d', '#2f9fa8']); st.float(real ? e.w : sim.boss, real ? 'Trouvé !' : 'Un vrai totem !', real === (e.w === st.me || !boss), { x: q.x, y: .6, z: q.z }); if (e.w === st.me) { st.shake(.4); st.beat(0, true); } else if (real && boss) st.beat(3); },
      update(dt, T) {
        const on = sim.beat() && sim.done === undefined; if (on !== was) { was = on; beat = on ? 0 : 9; if (!on && sim.t > START) st.beat(0); } if (on && (beat -= dt) <= 0) { beat = .3; st.beat(1 + Math.floor(T * 3.3) % 2); }
        const wob = (m, go, i) => { m.rotation.z = go ? Math.sin(T * 15 + i) * .09 : 0; m.position.y = go ? Math.abs(Math.sin(T * 15 + i)) * .1 : 0; };
        fakes.forEach((m, i) => { if (sim.broken[i]) { gone[i] = Math.min(1, (gone[i] || 0) + dt * 3); m.scale.set(1 + gone[i] * .3, Math.max(.08, 1 - gone[i]), 1 + gone[i] * .3); m.visible = sim.t - sim.broken[i] < 2; return; } const q = sim.fake(i); m.position.x = q.x; m.position.z = q.z; wob(m, q.on, i); });
        hit.v = Math.max(0, hit.v - dt * 4); club.rotation.x = Math.sin(hit.v * Math.PI) * 1.7;
        for (const id of sim.ids) { const p = sim.p[id], v = st.pilots[id]; if (id === sim.boss) { st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / RUN, p.stun > 0); v.hands([-.4, 1, .4], [.55, 1.2 + hit.v * .5, .5]); continue; } const out = sim.out(id), m = masks[id]; m.visible = !out; v.root.visible = out; if (out) { st.place(id, p.x, 0, p.z, 0, 0, true); v.hands(...U.HANDS.up); } else { v.root.position.set(p.x, 0, p.z); m.position.x = p.x; m.position.z = p.z; wob(m, Math.hypot(p.vx, p.vz) > .35, id.length + p.k * 5); } }
        const p = sim.p[st.me], b = sim.p[sim.boss]; mine.visible = !!p && !boss && !sim.out(st.me); if (mine.visible) { mine.position.set(p.x, .06, p.z); mine.scale.setScalar(1 + Math.sin(T * 6) * .06); } aim.visible = false; if (boss) { const w = sim.target(b), q = w && (sim.p[w] || sim.fake(+w)); if (q) { aim.visible = true; aim.position.set(q.x, .06, q.z); } }
        const n = 3 - Object.keys(sim.found).length; st.hint(sim.done !== undefined ? (n ? 'Plus de coups : les totems gagnent !' : 'Tous trouvés !') : !boss && sim.out(st.me) ? 'Trouvé ! Les autres tiennent bon ?' : sim.t < START + PLAY ? (boss ? 'Cherche qui bouge bizarrement !' : 'Le tambour joue : glisse !') : boss ? (sim.left <= 2 ? `Plus que ${sim.left} coup${sim.left > 1 ? 's' : ''} !` : '') : on ? 'Glisse !' : 'Ne bouge plus !');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (e.t !== 'toc' || id !== sim.boss || e.n !== sim.used || sim.left <= 0 || typeof e.w !== 'string' || !U.when(sim, e, x)) return null; const real = sim.teams[1].includes(e.w), i = Number(e.w); if (real ? sim.out(e.w) : !Number.isInteger(i) || i < 0 || i >= N || sim.broken[i]) return null; const q = real ? sim.p[e.w] : sim.fake(i, e.at); return U.near(sim.p[id], q, REACH + 1.5 * x) ? { t: 'toc', id, n: e.n, w: e.w, at: e.at } : null; }
  const boss = (r) => r === 0;
  return { id: 'totem', legal, name: 'Le Faux Totem', button: (r) => (boss(r) ? 'Taper' : null), stick: true, move: (r) => (boss(r) ? 'courir' : 'glisser'), cool: (sim, id) => (id === sim.boss ? sim.p[id].cool / COOL : 1), out: (sim, id) => sim.out(id), camps: ['Le Chasseur gagne', 'Les Totems gagnent'], chip: (sim, id) => (id === sim.boss ? `${sim.left} coup${sim.left > 1 ? 's' : ''}` : ''), unit: () => '', rules: (r) => (boss(r) ? ['Trois joueurs se cachent parmi les totems.', 'Qui part en retard, ou bouge sans tambour ?', 'Tu as 7 coups pour trouver les trois.'] : ['Tu es déguisé en totem : fais comme eux.', 'Le tambour joue : glisse. Il s\'arrête : ne bouge plus !', 'Si un seul de vous trois tient, vous gagnez.']), Sim, view, BOTS };
});
