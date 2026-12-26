/* Gonfle, Pas Trop ! 4 manches de 6 secondes. Chaque appui gonfle le ballon : 1 point par coup. Mais il éclate à une taille secrète, la même pour tous, et on perd tout.
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).gonfle = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const ROUNDS = 4, INTRO = 1, PLAY = 6, SHOW = 2.4, LAP = INTRO + PLAY + SHOW, GAP = .08, BOTS = { tranquille: { rate: 3.6, nerve: [1, 7] }, sport: { rate: 4.6, nerve: [1, 5] }, zinzin: { rate: 5.6, nerve: [1, 3] } }; // nerve : coups osés après le premier tremblement
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.time = ROUNDS * LAP; this.t = 0; this.net = ''; const r = U.random(seed); this.rounds = Array.from({ length: ROUNDS }, () => { const max = 13 + Math.floor(r() * 17); return { max, warn: max - 2 - Math.floor(r() * 5), n: Object.fromEntries(ids.map((id) => [id, 0])) }; }); // warn : le ballon se met à trembler, 2 à 6 coups avant
      this.p = {}; ids.forEach((id, i) => { const b = U.random(seed * 31 + i * 7919 + 5); this.p[id] = { id, last: -1, due: 0, next: 0, r: b, stop: [] }; });
    }
    get over() { return this.t >= this.time; }
    get round() { return Math.min(ROUNDS - 1, Math.floor(this.t / LAP)); }
    get k() { return this.t - this.round * LAP; }
    get kind() { return this.k < INTRO ? 'intro' : this.k < INTRO + PLAY ? 'play' : 'end'; }
    burst(id, m = this.round) { return this.rounds[m].n[id] >= this.rounds[m].max; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; const was = this.kind; this.t = Math.min(this.time, this.t + dt); const m = this.round, q = this.rounds[m];
      if (this.kind === 'play') for (const id of this.mine) if (!this.burst(id)) {
        const p = this.p[id]; let press = (inputs[id] || {}).press; if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.stop[m] === undefined) p.stop[m] = q.warn + L.nerve[0] + Math.floor(p.r() * (L.nerve[1] - L.nerve[0] + 1)) - 1; press = this.t >= p.next && q.n[id] < p.stop[m]; if (press) p.next = this.t + (.7 + p.r() * .6) / L.rate; }
        if (p.m !== m) { p.m = m; p.due = 0; } if (press) p.due = Math.min(2, p.due + Number(press)); /* deux pouces très rapides : aucun appui perdu */ if (p.due && this.t - p.last >= GAP) { p.due--; p.last = this.t; const e = { t: 'pump', id, m, at: this.t }; this.apply(e); ev.push(e); } p.due = Math.min(1, p.due); // un seul coup d'avance : on peut s'arrêter net
      }
      if (was === 'play' && this.kind === 'end') ev.push({ t: 'show', m }); return ev;
    }
    apply(e) { if (e.t === 'pump' && this.rounds[e.m] && this.p[e.id]) this.rounds[e.m].n[e.id]++; }
    points(id, m) { return this.burst(id, m) ? 0 : this.rounds[m].n[id]; }
    score(id) { let s = 0; for (let m = 0; m < ROUNDS; m++) if (m < this.round || (m === this.round && this.kind === 'end')) s += this.points(id, m); return s; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.rounds.reduce((s, _, m) => s + this.points(id, m), 0)])) }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
  }

  /* ---------- Image : la fête foraine ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#8a5be0', ground: null, props: [['candy', -9.4, -4.6, .9], ['candy', 9.6, -4.6, .9], ['lolly', -6.6, -7.4, .8], ['lolly', 7, -7.4, .8]] }), n = sim.ids.length, X = (i) => (i - (n - 1) / 2) * 3.7, balls = {}, seen = {}, pop = {};
    const tent = canvasTex(1024, 256, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#ff5f8f' : '#fff2dc'; c.fillRect(i * w / 16, 0, w / 16 + 1, h); } }), wall = d.add(new THREE.Mesh(new THREE.PlaneGeometry(46, 13), new THREE.MeshLambertMaterial({ map: tent })), 0, 5, -8.5, false); wall.receiveShadow = false; d.flat(60, 40, { color: '#ffcf5c' }, 0, 0, 0); d.solid([[G.round(16, .4, 4.4, .16), '#7a3fc4', [0, .2, 0]], [G.round(16.2, .12, 4.6, .05), '#ffd23f', [0, .42, 0]]]);
    const pump = bake([[G.round(1, .18, .8, .06), '#e8262c', [0, .56, 0]], [G.cyl(.2, .22, 1, 16), '#d7dde6', [0, 1.1, 0]]]), rod = bake([[G.cyl(.07, .07, .8, 8), '#8b95a5', [0, 0, 0]], [G.cap(.1, .7), '#2a1a2e', [0, .42, 0], [0, 0, Math.PI / 2]]]), rods = {};
    sim.ids.forEach((id, i) => { d.add(new THREE.Mesh(pump, d.mat), X(i) - .55, 0, .9); rods[id] = d.add(new THREE.Mesh(rod, d.mat), X(i) - .55, 1.8, .9); const m = balls[id] = d.add(new THREE.Mesh(bake([[G.sph(1, 28, 20), '#fff', [0, 1.05, 0], [0, 0, 0], [1, 1.12, 1]], [G.cone(.16, .24, 10), '#fff', [0, -.08, 0]]]), new THREE.MeshStandardMaterial({ vertexColors: true, color: st.info[id].kart, roughness: .28 })), X(i) + .85, .55, .7); m.userData.c = new THREE.Color(st.info[id].kart); seen[id] = 0; pop[id] = 9; });
    const red = new THREE.Color('#ff1f1f'); let kick = {};
    return {
      camera: { look: [0, 1.75, 0], tilt: .2, halfW: 7.8, halfH: 3.9 },
      event(e) { if (e.t === 'pump') { kick[e.id] = 0; if (sim.rounds[e.m].n[e.id] === sim.rounds[e.m].max) { pop[e.id] = 0; const b = balls[e.id].position; st.burst({ x: b.x, y: 2.2, z: b.z }, 22, [st.info[e.id].kart, '#ffffff']); st.float(e.id, 'BOUM !', true); if (e.id === st.me) { st.shake(.35); st.beat(0, true); } } else if (e.id === st.me) st.beat(Math.min(3, Math.floor(sim.rounds[e.m].n[e.id] / 7))); } if (e.t === 'show') for (const id of sim.ids) if (!sim.burst(id, e.m)) st.float(id, `+${sim.points(id, e.m)}`); },
      update(dt, T) {
        const m = sim.round, q = sim.rounds[m]; sim.ids.forEach((id, i) => {
          const c = q.n[id], boom = sim.burst(id), hot = c >= q.warn && !boom, b = balls[id]; kick[id] = (kick[id] === undefined ? 9 : kick[id]) + dt; pop[id] += dt; seen[id] += (.32 + c * .042 - seen[id]) * Math.min(1, dt * 14); b.visible = !boom; b.scale.setScalar(seen[id] * (1 + Math.max(0, .12 - kick[id]) * .8)); const j = hot ? Math.sin(T * 45) * .05 : 0; b.position.x = X(i) + .85 + j; b.material.color.copy(b.userData.c).lerp(red, hot ? .45 + Math.sin(T * 18) * .3 : 0);
          const down = Math.max(0, 1 - kick[id] * 7); rods[id].position.y = 1.95 - down * .4; const end = sim.kind === 'end'; st.place(id, X(i) - .75, .4 + (end && !boom && c ? Math.abs(Math.sin(T * 9)) * .3 : 0), -.05, 0, 0, boom && pop[id] < 2); st.pilots[id].hands(...(end && !boom ? U.HANDS.up : boom ? U.HANDS.sad : [[-.3, 1.75 - down * .4, .85], [.3, 1.75 - down * .4, .85]])); st.tag(id, sim.kind === 'intro' ? '' : boom ? '0' : String(c), boom ? 'bad' : '');
        });
        const c = q.n[st.me], boom = sim.burst(st.me); st.hint(sim.kind === 'intro' ? `Ballon ${m + 1} sur ${ROUNDS}` : sim.kind === 'end' ? '' : boom ? 'Éclaté ! Zéro point.' : c >= q.warn ? 'DANGER ! Stop : garde tes points' : m === 0 && c > 11 ? 'Arrête-toi quand tu veux' : m === 0 && c < 6 ? 'Appuie vite, plusieurs fois !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id], k = e.at - e.m * LAP; if (e.t !== 'pump' || !Number.isInteger(e.m) || !sim.rounds[e.m] || !U.when(sim, e, x) || k < INTRO - .02 || k > INTRO + PLAY + .05 || sim.burst(id, e.m) || e.at < p.last + GAP * .7) return null; p.last = e.at; return { t: 'pump', id, m: e.m, at: e.at }; }
  return { id: 'gonfle', legal, name: 'Gonfle, Pas Trop !', button: 'Gonfler', tap: true, verb: 'gonfler', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, left: (sim) => (sim.kind === 'play' ? Math.ceil(INTRO + PLAY - sim.k) : null), rules: ['Appuie vite : 1 point par coup.', 'Trop gonflé, il éclate : zéro point !', 'Il tremble ? Il va bientôt éclater.'], Sim, view, BOTS };
});
