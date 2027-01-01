/* Glisse Pingouin : chacun lance ses pingouins sur la glace, tous en même temps. À la fin de la manche, plus ils sont près du centre, plus ils rapportent. Deux manches de trois lancers.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun annonce son lancer (« tir ») ; le serveur donne le départ avec les quatre lancers (« go »), et chaque téléphone calcule la même glissade. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).pingouin = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const SETS = 2, THROWS = 3, AIM = 4.4, SLIDE = 3.4, SHOW = 2.2, FROM = 6.4, DEC = 4.2, VMAX = 9.6, VMIN = 4.6, PR = .5, RING = [.95, 2, 3.2], WORTH = [5, 3, 1], TICK = 1 / 60, SPAN = .5, EARLY = .4, START = .8, power = (k, n) => .5 - .5 * Math.cos(k * (2.6 + n * .35)); // la jauge va et vient, un peu plus vite à chaque lancer
  const BOTS = { tranquille: { a: .13, v: .13, tries: 0 }, sport: { a: .075, v: .075, tries: 8 }, zinzin: { a: .03, v: .03, tries: 26 } };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.net = ''; this.t = 0; this.n = 0; this.from = START; this.kind = 'vise'; this.birds = []; this.run = null; this.tirs = {}; this.later = []; this.sets = []; this.time = START + SETS * (THROWS * (AIM + SLIDE) + SHOW) + 4; this.p = {}; this.finished = false;
      ids.forEach((id, i) => { const a = (ids.length === 2 ? i : (i + .5) / 2) * Math.PI; this.p[id] = { id, k: i, x: Math.cos(a) * FROM, z: Math.sin(a) * FROM * .78, turn: 0, r: U.random(seed * 31 + i * 7919 + 5) }; });
    }
    get over() { return this.finished; }
    get set() { return Math.floor(this.n / THROWS); }
    get k() { return this.t - this.from; }
    get force() { return power(Math.max(0, this.k), this.n); }
    dirOf(p) { return Math.atan2(-p.x, -p.z) + p.turn; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt;
      if (this.kind === 'vise') {
        for (const id of this.mine) { const p = this.p[id]; if (this.tirs[id]) continue; if (this.k < 0) continue; const inp = this.bots[id] ? this.brain(p) : inputs[id] || {}; const x = U.clamp(inp.x || 0, -1, 1), z = U.clamp(inp.z || 0, -1, 1), a = Math.atan2(-p.x, -p.z), side = x * Math.cos(a) - z * Math.sin(a); if (Math.abs(side) > .1) p.turn = U.clamp(p.turn + side * 1.1 * dt, -SPAN, SPAN); if (inp.press || this.k >= AIM) { const e = { t: 'tir', id, n: this.n, a: U.r3(p.turn), v: U.r3(this.force) }; this.apply(e); ev.push(e); } }
        const all = this.ids.every((id) => this.tirs[id]); if (this.net !== 'ami' && !this.go && ((all && this.k > .5) || this.k > AIM + .7)) { const e = { t: 'go', n: this.n, at: this.t + (this.net ? .3 : 0), l: this.ids.map((id) => (this.tirs[id] ? [this.tirs[id].a, this.tirs[id].v] : [0, .5])).flat(), b: this.birds.flatMap((b) => [b.k, U.r3(b.x), U.r3(b.z)]) }; this.apply(e); ev.push(e); }
        if (this.go && this.t >= this.go.at) { this.kind = 'glisse'; this.launch(this.go); this.from = this.go.at; this.go = null; ev.push({ t: 'show', w: 'part' }); /* « show » : pour l'image seulement, jamais envoyé ; reçu trop tôt, il figeait l'écran */ }
      }
      if (this.kind === 'glisse') { const f = this.run, i = Math.min(f.length - 1, Math.floor(this.k / TICK)); this.birds.forEach((b, j) => { [b.x, b.z] = f[i][j]; }); if (this.k >= SLIDE) { this.birds.forEach((b, j) => { [b.x, b.z] = f[f.length - 1][j]; }); this.birds = this.birds.filter((b) => Math.hypot(b.x, b.z) < 6.2); const last = this.n % THROWS === THROWS - 1; if (last) { this.sets[this.set] = Object.fromEntries(this.ids.map((id, k) => [id, this.worth(k)])); ev.push({ t: 'show', w: 'compte', s: this.set }); } this.kind = last ? 'compte' : 'vise'; this.from += SLIDE; if (!last) this.next(); } }
      else if (this.kind === 'compte' && this.k >= SHOW) { this.from += SHOW; if (this.set + 1 >= SETS) this.finished = true; else { this.birds = []; this.kind = 'vise'; this.next(); } }
      return ev;
    }
    next() { this.n++; this.tirs = {}; for (const id of this.ids) { this.p[id].turn = 0; this.p[id].plan = this.p[id].dream = null; } const l = this.later; this.later = []; for (const e of l) this.apply(e); }
    // Un téléphone un peu en avance sur le serveur peut déjà lancer pour le tour qui arrive : on garde son lancer.
    get soon() { return this.kind === 'glisse' ? this.n % THROWS < THROWS - 1 && SLIDE - this.k < EARLY : this.kind === 'compte' && this.set + 1 < SETS && SHOW - this.k < EARLY; }
    worth(k) { return this.birds.reduce((s, b) => { const i = b.k === k ? RING.findIndex((r) => Math.hypot(b.x, b.z) < r) : -1; return s + (i < 0 ? 0 : WORTH[i]); }, 0); }
    // Toute la glissade d'un coup, à pas fixes : le même résultat sur chaque téléphone.
    launch(e) {
      const l = []; for (let i = 0; i < e.b.length; i += 3) l.push({ k: e.b[i], x: e.b[i + 1], z: e.b[i + 2], vx: 0, vz: 0 }); this.ids.forEach((id, k) => { const p = this.p[id], a = Math.atan2(-p.x, -p.z) + e.l[k * 2], v = VMIN + (VMAX - VMIN) * e.l[k * 2 + 1]; l.push({ k, x: p.x, z: p.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v }); }); this.birds = l.map((b) => ({ k: b.k, x: b.x, z: b.z })); this.run = []; this.hits = [];
      for (let i = 0; i <= SLIDE / TICK; i++) {
        this.run.push(l.map((b) => [b.x, b.z])); for (const b of l) { const v = Math.hypot(b.vx, b.vz), w = Math.max(0, v - DEC * TICK); if (v) { b.vx *= w / v; b.vz *= w / v; } b.x += b.vx * TICK; b.z += b.vz * TICK; }
        for (let a = 0; a < l.length; a++) for (let c = a + 1; c < l.length; c++) { const p = l[a], q = l[c], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || .01; if (d >= PR * 2) continue; const nx = dx / d, nz = dz / d, m = (PR * 2 - d) / 2, v = (p.vx - q.vx) * nx + (p.vz - q.vz) * nz; p.x -= nx * m; p.z -= nz * m; q.x += nx * m; q.z += nz * m; if (v > 0) { const j = v * .95; p.vx -= nx * j; p.vz -= nz * j; q.vx += nx * j; q.vz += nz * j; if (v > .6) this.hits.push({ at: i * TICK, x: (p.x + q.x) / 2, z: (p.z + q.z) / 2 }); } }
      }
    }
    apply(e) { if ((e.t === 'tir' || e.t === 'go') && e.n === this.n + 1) { this.later.push(e); return; } if (e.t === 'tir') { if (e.n === this.n && !this.tirs[e.id] && this.kind === 'vise') this.tirs[e.id] = { a: e.a, v: e.v }; } else if (e.t === 'go') { if (e.n === this.n && this.kind === 'vise') { this.go = e; if (e.at < this.t) this.go.at = Math.max(e.at, this.t - .4); } } }
    score(id) { const s = this.sets.reduce((n, o) => n + o[id], 0); return this.kind === 'compte' || this.sets.length > this.set ? s : s + this.worth(this.ids.indexOf(id)); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.sets.reduce((n, o) => n + o[id], 0)])) }; }
    pose(id) { return { turn: this.p[id].turn }; }
    setPose(id, q) { this.p[id].turn = q.turn; }
    // Un tir imaginé par un robot, si les autres visent à peu près le centre : ses points, moins une part de ceux des autres.
    guess(p, c) {
      const DT = 1 / 30, l = this.birds.map((b) => ({ k: b.k, x: b.x, z: b.z, vx: 0, vz: 0 })); this.ids.forEach((id, k) => { const q = this.p[id], me = q === p, a = Math.atan2(-q.x, -q.z) + (me ? c.a : (p.r() - .5) * .2), v = me ? VMIN + (VMAX - VMIN) * c.v : Math.sqrt(2 * DEC * Math.hypot(q.x, q.z)) + (p.r() - .5) * .8; l.push({ k, x: q.x, z: q.z, vx: Math.sin(a) * v, vz: Math.cos(a) * v }); });
      for (let i = 0; i < 75; i++) { for (const b of l) { const v = Math.hypot(b.vx, b.vz), w = Math.max(0, v - DEC * DT); if (v) { b.vx *= w / v; b.vz *= w / v; } b.x += b.vx * DT; b.z += b.vz * DT; } for (let a = 0; a < l.length; a++) for (let e = a + 1; e < l.length; e++) { const q = l[a], o = l[e], dx = o.x - q.x, dz = o.z - q.z; if (Math.abs(dx) >= PR * 2 || Math.abs(dz) >= PR * 2) continue; const d = Math.hypot(dx, dz) || .01; if (d >= PR * 2) continue; const nx = dx / d, nz = dz / d, m = (PR * 2 - d) / 2, v = (q.vx - o.vx) * nx + (q.vz - o.vz) * nz; q.x -= nx * m; q.z -= nz * m; o.x += nx * m; o.z += nz * m; if (v > 0) { const j = v * .95; q.vx -= nx * j; q.vz -= nz * j; o.vx += nx * j; o.vz += nz * j; } } }
      return l.reduce((s, b) => { const i = RING.findIndex((r) => Math.hypot(b.x, b.z) < r); return s + (i < 0 ? 0 : b.k === p.k ? WORTH[i] : -WORTH[i] * .25); }, 0);
    }
    brain(p) { // viser le centre, ou un pingouin gênant déjà dedans
      const L = BOTS[this.bots[p.id]], g = () => (p.r() + p.r() + p.r() - 1.5) / 1.5; if (!p.plan && L.tries) { const s = p.dream || (p.dream = { n: 0, best: -99 }); if (s.n++ < L.tries) { const c = { a: (p.r() - .5) * .5, v: .2 + p.r() * .75 }; let w = 0; for (let i = 0; i < 2; i++) w += this.guess(p, c); if (w > s.best) { s.best = w; s.c = c; } return {}; } p.plan = { a: s.c.a + g() * L.a * 2, v: U.clamp(s.c.v + g() * L.v * 2, .03, .97), wait: .6 + p.r() * 1.4 }; p.dream = null; }
      if (!p.plan) { const foe = this.birds.filter((b) => b.k !== p.k && Math.hypot(b.x, b.z) < RING[1]), d = Math.hypot(p.x, p.z), q = foe.length && p.r() < .45 ? foe[Math.floor(p.r() * foe.length)] : null, x = q ? q.x : 0, z = q ? q.z : 0, l = Math.hypot(x - p.x, z - p.z) + (q ? 1.2 : 0); p.plan = { a: Math.atan2(Math.sin(Math.atan2(x - p.x, z - p.z) - Math.atan2(-p.x, -p.z)), Math.cos(Math.atan2(x - p.x, z - p.z) - Math.atan2(-p.x, -p.z))) + g() * L.a * 2, v: U.clamp((Math.sqrt(2 * DEC * l) - VMIN) / (VMAX - VMIN) + g() * L.v * 2, .03, .97), wait: .6 + p.r() * 1.4 }; }
      const da = p.plan.a - p.turn, o = {}, a = Math.atan2(-p.x, -p.z); if (Math.abs(da) > .02 && this.k < 3.6) { const s = U.clamp(da * 12, -1, 1); o.x = Math.cos(a) * s; o.z = -Math.sin(a) * s; } else if (this.k > p.plan.wait && Math.abs(this.force - p.plan.v) < .05) o.press = true; return o;
    }
  }

  /* ---------- Image : une patinoire sur la banquise ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#b5e8ff', ground: '#3fa9e0', props: [['pine', -11, -7.4, .9, -.8], ['pine', 11.2, -7.6, 1, -.8], ['snowman', -10.2, -2.6, .8, -.6], ['ice', 10.4, -3, .8, -.8], ['ice', -5, -10.4, 1, -.8], ['pine', 5, -10.6, .9, -.8]] }); d.solid([[G.cyl(1, 1.03, .9, 60), '#ffffff', [0, -.48, 0], [0, 0, 0], [8.4, 1, 6.9]]]);
    const zone = (r, c, y) => { const g = new THREE.CircleGeometry(r, 64); g.rotateX(-Math.PI / 2); return d.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: c })), 0, y, 0, false); }; const ice = zone(6.2, '#d3f1ff', .01); zone(RING[2], '#7ccbf5', .02); zone(RING[1], '#ffffff', .03); zone(RING[0], '#ff5a4a', .04); void ice;
    const bird = (c) => bake([[G.sph(.46, 18, 14), '#27344f', [0, .48, 0], [0, 0, 0], [1, 1.05, 1.1]], [G.sph(.36, 16, 12), '#ffffff', [0, .46, .2], [0, 0, 0], [.95, 1.05, .95]], [G.sph(.3, 16, 12), '#27344f', [0, 1.02, .08]], [G.sph(.075, 8, 6), '#ffffff', [-.12, 1.1, .32]], [G.sph(.075, 8, 6), '#ffffff', [.12, 1.1, .32]], [G.sph(.04, 6, 5), '#111827', [-.12, 1.1, .39]], [G.sph(.04, 6, 5), '#111827', [.12, 1.1, .39]], [G.cone(.09, .24, 8), '#ffb01f', [0, 1, .42], [Math.PI / 2, 0, 0]], [G.tor(.3, .1, 20), c, [0, .8, .08], [Math.PI / 2, 0, 0]], [G.cyl(.56, .56, .1, 22), c, [0, .06, 0]]]), geo = sim.ids.map((id) => bird(id === st.me ? '#ff12c4' : st.info[id].kart)), pool = sim.ids.map((_, k) => [...Array(THROWS)].map(() => { const m = d.add(new THREE.Mesh(geo[k], d.mat)); m.visible = false; return m; })), wait = sim.ids.map((_, k) => d.add(new THREE.Mesh(geo[k], d.mat)));
    const arrows = Object.fromEntries(sim.ids.map((id) => { const me = id === st.me, g = new THREE.Group(), a = new THREE.Mesh(new THREE.PlaneGeometry(me ? .42 : .2, 1), new THREE.MeshBasicMaterial({ color: me ? '#ff12c4' : st.info[id].kart, transparent: true, opacity: me ? .95 : .55, depthWrite: false })), h = new THREE.Mesh(new THREE.CircleGeometry(me ? .5 : .26, 3), a.material); a.rotation.x = h.rotation.x = -Math.PI / 2; h.rotation.z = -Math.PI / 6 - Math.PI; g.add(a, h); scene.add(g); return [id, { g, a, h }]; })); let hit = 0;
    return {
      camera: { look: [0, .3, -.4], tilt: 1.02, halfW: 8.6, halfH: 6.8 },
      event(e) {
        if (e.t === 'tir') { if (e.id === st.me) st.beat(2); st.float(e.id, 'Prêt !', false); } if (e.w === 'part') { hit = 0; st.beat(3); } if (e.w === 'compte') for (const id of sim.ids) { const n = sim.sets[e.s][id]; st.float(id, n ? `+${n}` : '0', !n); if (id === st.me) { if (n) { st.beat(2); setTimeout(() => st.beat(3), 130); } else st.beat(0, true); } }
      },
      update(dt, T) {
        const aim = sim.kind === 'vise', used = sim.ids.map(() => 0); for (const l of pool) for (const m of l) m.visible = false; for (const b of sim.birds) { const m = pool[b.k][used[b.k]++]; if (!m) continue; m.visible = true; const dx = b.x - m.position.x, dz = b.z - m.position.z, v = Math.hypot(dx, dz) / Math.max(dt, .001); if (v > .5 && v < 40) m.rotation.y = Math.atan2(dx, dz); m.rotation.x = v > 2 && v < 40 ? .5 : 0; m.position.set(b.x, .04 + (sim.kind === 'compte' && Math.hypot(b.x, b.z) < RING[2] ? Math.abs(Math.sin(T * 8 + b.k)) * .3 : 0), b.z); }
        if (sim.kind === 'glisse') while (sim.hits[hit] && sim.k >= sim.hits[hit].at) { const h = sim.hits[hit++]; st.burst({ x: h.x, y: .7, z: h.z }, 7, ['#ffffff', '#8fdcff']); st.shake(.12); }
        sim.ids.forEach((id, k) => {
          const p = sim.p[id], a = sim.dirOf(p), done = sim.tirs[id], out = Math.hypot(p.x, p.z), q = arrows[id], f = id === st.me ? (done ? done.v : sim.force) : .4, len = .9 + f * 4.2; wait[k].visible = aim; wait[k].position.set(p.x, .04, p.z); wait[k].rotation.y = a; q.g.visible = aim && sim.k > 0; q.g.position.set(p.x, .12, p.z); q.g.rotation.y = a; q.a.scale.y = len; q.a.position.z = .7 + len / 2; q.h.position.z = .7 + len; if (id === st.me) q.a.material.color.set(done ? '#ffffff' : '#ff12c4');
          const win = sim.kind === 'compte' && sim.sets[sim.set] && sim.sets[sim.set][id] > 0; st.place(id, p.x * (1 + 1.05 / out), win ? Math.abs(Math.sin(T * 9)) * .4 : 0, p.z * (1 + 1.05 / out), a, 0, false); st.pilots[id].hands(...(win ? U.HANDS.up : aim ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 4 + k))));
        });
        const n = sim.n % THROWS; st.hint(aim ? (sim.tirs[st.me] ? 'Lancé ! On attend les autres...' : sim.k > 2.6 ? 'Touche « Lancer » !' : sim.n === 0 ? sim.k < 1.4 ? 'Vise le rond rouge !' : 'Lance quand la flèche a la bonne taille !' : n === 0 ? 'Nouvelle manche !' : n === THROWS - 1 ? 'Dernier lancer : cogne-les !' : '') : '');
      },
    };
  }
  function legal(sim, id, e) { return e.t === 'tir' && ((e.n === sim.n && sim.kind === 'vise' && !sim.go && !sim.tirs[id]) || (e.n === sim.n + 1 && sim.soon && !sim.later.some((o) => o.id === id))) && Number.isFinite(e.a) && Math.abs(e.a) <= SPAN + .01 && e.v >= 0 && e.v <= 1 ? { t: 'tir', id, n: e.n, a: e.a, v: e.v } : null; }
  return { id: 'pingouin', legal, name: 'Glisse Pingouin', button: 'Lancer', stick: true, move: 'viser', clock: false, cool: (sim, id) => (sim.kind === 'vise' && !sim.tirs[id] ? 0 : 1), left: (sim) => (sim.kind === 'vise' && sim.k >= 0 ? Math.max(0, Math.ceil(AIM - sim.k)) : null), unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Vise avec le joystick.', 'La flèche grandit et rétrécit : lance au bon moment.', 'Près du centre, ça rapporte. Cogne les autres !'], Sim, view, BOTS };
});
